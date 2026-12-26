import { ColorMatrixFilter, Container, Sprite, Texture } from 'pixi.js'
import { clamp, TAU, dist, heroById, type Point } from './content'
import { colors } from './protocol'
import type { Game } from './game'
import { warning, projectile, smash, counterRing, blastWarnings } from './vfx'
import { incoming, counterRadius } from './encounters'
import { pose, outline } from './poses'
import { graphics, displayDrops, visibleDamage } from './graphics'
import { icon } from './icons'
import { terrain } from './field'
import { heroHeight, textures, waveTexture } from './sprites'

export const el = (id: string) => document.getElementById(id)!
type Ctx = CanvasRenderingContext2D
export function textAt(
  c: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  bg = '#0a1428',
) {
  c.fillStyle = fill
  c.textAlign = 'center'
  c.font = size + 'px GamePixel, sans-serif'
  c.lineWidth = Math.max(2, size * 0.2)
  c.strokeStyle = bg
  c.strokeText(text, Math.round(x), Math.round(y))
  c.fillText(text, Math.round(x), Math.round(y))
}
function circle(c: Ctx, p: Point, r: number, color: string, width = 2, fill?: string) {
  c.beginPath()
  c.arc(p.x, p.y, r, 0, TAU)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function beam(c: Ctx, p: Point, to: Point, color: string, size: number) {
  c.beginPath()
  c.moveTo(p.x, p.y)
  c.lineTo(to.x, to.y)
  c.strokeStyle = color
  c.lineWidth = size
  c.stroke()
}
function ball(c: Ctx, x: number, y: number, r: number) {
  circle(c, { x, y }, r, '#23132c', 2, '#ff932e')
  c.fillStyle = '#782b2a'
  c.fillRect(x - 1, y - r, 2, r * 2)
  c.fillRect(x - r, y - 1, r * 2, 2)
  c.fillStyle = '#ffe88b'
  c.fillRect(x - 5, y - 5, 3, 3)
}

export class Scene {
  private projectiles: Record<string, HTMLCanvasElement> = {
    paper: icon('paper'),
    pen: icon('pen'),
    chalk: icon('chalk'),
    shoe: icon('shoe'),
    medal: icon('medal'),
  }
  private world = new Container()
  private ice = new ColorMatrixFilter()
  private icedSprite?: Sprite
  private floor = new Sprite()
  private pool: Sprite[] = []
  private used = 0
  private canvas = el('paint') as HTMLCanvasElement
  private ctx = this.canvas.getContext('2d')!
  private zoom = 1
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private playerCenter = { x: 0, y: 0 }
  private padX = 0
  private padY = 0
  constructor(stage: Container) {
    this.ice.matrix = [
      0.18, 0.26, 0.05, 0, 0, 0.3, 0.58, 0.12, 0, 0.03, 0.4, 0.75, 0.16, 0, 0.1, 0, 0, 0, 1, 0,
    ]
    stage.addChild(this.world)
    this.world.addChild(this.floor)
    this.floor.anchor.set(0.5)
    this.floor.scale.set(2)
  }
  resize(w: number, h: number) {
    this.canvas.width = w
    this.canvas.height = h
    this.zoom = Math.min(w / 472, h / 554)
    this.padX = w / this.zoom / 2
    this.padY = h / this.zoom / 2
  }
  offset(x: number, y: number) {
    return { x: (x - this.playerCenter.x) / this.zoom, y: (y - this.playerCenter.y) / this.zoom }
  }
  reset() {
    this.world.visible = false
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }
  private put(
    name: string | Texture,
    x: number,
    y: number,
    h: number,
    alpha = 1,
    tint = 0xffffff,
    rot = 0,
  ) {
    const tex = typeof name === 'string' ? textures.get(name)! : name
    let sprite = this.pool[this.used]
    if (!sprite) {
      sprite = this.world.addChild(new Sprite())
      this.pool.push(sprite)
    }
    this.used++
    sprite.visible = true
    sprite.texture = tex
    sprite.alpha = alpha
    sprite.tint = tint
    sprite.position.set(x, y)
    sprite.anchor.set(0.5)
    sprite.scale.set(h / tex.height)
    sprite.rotation = rot
    return sprite
  }
  private shadow(p: Point, w: number, y: number) {
    const s = this.put(Texture.WHITE, p.x, p.y + y, 7, 0.47, 0x030a22)
    s.width = w
  }
  get portrait() {
    return this.canvas.height > this.canvas.width * 1.12
  }
  direction(move: Point) {
    return this.portrait ? { x: move.y, y: -move.x } : move
  }
  draw(game: Game) {
    const w = this.canvas.width,
      h = this.canvas.height,
      vertical = this.portrait
    const map = game.map
    const z = (this.zoom = Math.min(
      w / (2 * (vertical ? map.y : map.x) + 36),
      h / (2 * (vertical ? map.x : map.y) + 104),
    ))
    this.padX = w / z / 2
    this.padY = h / z / 2
    const rotate = <T extends Point>(q: T) => ({ ...q, x: -q.y, y: q.x })
    const spin = <T extends Point & { dir: number }>(q: T) => ({ ...rotate(q), dir: q.dir + Math.PI / 2 })
    const g = vertical
      ? Object.assign(Object.create(game) as Game, {
          player: rotate(game.player),
          peers: game.peers.map(rotate),
          enemies: game.enemies.map(spin),
          areas: game.areas.map(spin),
          shots: game.shots.map(spin),
          books: game.books.map(rotate),
          waves: game.waves.map(rotate),
          drops: game.drops.map(rotate),
          effects: game.effects.map((f) => ({ ...rotate(f), to: f.to && rotate(f.to) })),
        })
      : game
    this.floor.rotation = vertical ? Math.PI / 2 : 0
    const c = this.ctx,
      p = g.player,
      b = g.build,
      cam = { x: 0, y: 0 }
    const recoil = this.reduced.matches
      ? 0
      : Math.max(g.impact, g.flash) * Math.min(z, 1) * [0, 10, 25][graphics.shake]
    const alpha = (a: { ally?: boolean }) => (a.ally ? graphics.ally : graphics.own) / 100
    this.floor.tint = Math.round(graphics.brightness * 2.55) * 0x10101
    const ox = Math.round(w / 2 + Math.sin(g.elapsed * 142) * recoil),
      oy = Math.round(h / 2 + Math.cos(g.elapsed * 193) * recoil * 0.68)
    this.world.visible = true
    this.world.scale.set(z)
    this.world.position.set(ox, oy)
    if (this.floor.texture !== terrain(g.campus)) this.floor.texture = terrain(g.campus)
    this.used = 0
    const seen = (a: Point, range = 50) =>
      Math.abs(a.x - cam.x) <= this.padX + range && Math.abs(a.y - cam.y) <= this.padY + range
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, w, h)
    c.setTransform(z, 0, 0, z, ox, oy)
    const t = g.elapsed
    for (const d of displayDrops(g.drops, graphics.stack))
      if (seen(d)) {
        const y = d.y + Math.sin(t * 4 + d.x) * 2
        const cash = !!d.coins
        const value = d.coins || d.xp
        const tier = value >= 20 ? 2 : value >= 5 ? 1 : 0
        const size = [17, 22, 27][tier] * Math.min(1.4, Math.max(1, 0.82 / z))
        const opacity = dist(p, d) < 175 ? 1 : 0.7 + tier * 0.1
        if (cash && tier === 2)
          for (const sign of [-1, 1]) this.put('cash', d.x + sign * 8, y + 4, size * 0.78, opacity)
        this.put(cash ? 'cash' : ['gem', 'blueGem', 'violetGem'][tier], d.x, y, size, opacity)
        if (tier > 0 && graphics.particles && Math.sin(t * 4 + d.x * 3 + d.y) > 0.957) {
          c.fillStyle = cash ? '#ffef88' : '#bffaff'
          c.fillRect(d.x + size * 0.36 - 1, y - size * 0.57, 2, 8)
          c.fillRect(d.x + size * 0.36 - 4, y - size * 0.57 + 3, 8, 2)
        }
      }
    for (const wv of g.waves) {
      if (wv.age < 0 || wv.age > 0.44 || !alpha(wv)) continue
      const size = wv.radius * (1 - (1 - Math.min(1, wv.age / 0.48)) ** 2)
      this.put(
        waveTexture(wv.gold),
        wv.x,
        wv.y,
        2 * size,
        alpha(wv) * clamp((0.44 - wv.age) / 0.24, 0, 1) * (g.waves.length > 4 ? 0.72 : 1),
      )
    }
    for (const e of g.enemies) {
      if (e.hp <= 0 || !seen(e, 85)) continue
      const high = e.boss ? e.r * 2.6 : e.r * 2.8
      const flinch = e.hurt > 0 && !this.reduced.matches
      const dy = Math.max(0, Math.sin(t * 7 + e.phase)) * 4 + (flinch ? 3 : 0)
      this.shadow(e, e.r * 2, e.r * 0.83)
      this.put(
        e.kind === 10 ? 'boss' + g.campus : 'm' + e.kind,
        e.x + (flinch ? Math.sign(e.x - p.x) * 3 : 0),
        e.y - dy - (e.boss ? 12 : 0),
        high,
        1,
        e.hurt > 0 ? 0xff8f86 : e.stun > 0 ? 0x71dcff : 0xffffff,
        flinch ? 0.12 * Math.sign(e.x - p.x) : 0,
      )
      if (e.boss && g.guarded) {
        circle(c, e, 67, '#9defff', 3, '#5bfaff1a')
        c.setLineDash([16, 9])
        c.lineDashOffset = -t * 55
        circle(c, e, 75, '#5cc9ff', 4)
        c.setLineDash([])
        c.lineDashOffset = 0
      }
      if (e.elite || e.boss) {
        const y = e.y - e.r - 22 - (e.boss ? 23 : 0)
        c.fillStyle = '#131937'
        c.fillRect(e.x - 31, y, 62, 8)
        c.fillStyle = e.boss ? '#ff3e65' : '#ffd756'
        c.fillRect(e.x - 30, y + 1, 60 * Math.max(0, e.hp / e.max), 6)
        if (e.elite) {
          textAt(c, '★', e.x, y - 5, 20, '#ffdd5f')
          circle(c, e, e.r + 4, '#ffcf42')
        }
      }
      if (e.kind === 7) {
        c.beginPath()
        c.arc(e.x, e.y, e.r + 5, e.dir - 1.23, e.dir + 1.23)
        c.strokeStyle = '#81ddff'
        c.lineWidth = 4
        c.stroke()
      }
      if (e.marked > 0) circle(c, e, e.r + 5, '#ff99cf', 3)
    }
    const local = g.peers.find((peer) => peer.id === g.self)
    const drawActor = (
      point: Point,
      id: string,
      motion: Pick<
        Game,
        'walk' | 'pose' | 'moving' | 'aim' | 'shotAngle' | 'facing' | 'down' | 'invincible'
      >,
      tint: number,
      online: boolean,
    ) => {
      const h = heroById(id),
        phase = motion.pose
      const dash = phase === 4
      const walk = motion.moving && !dash && !motion.down
      const step = walk ? Math.floor((motion.walk * 4) / Math.PI) % 8 : 0
      const stride = walk ? Math.abs(Math.sin(motion.walk)) : 0
      const returning = phase === 5
      const shot = returning || ((phase === 2 || phase === 3) && h.style !== 'bark')
      const heading = (shot ? motion.shotAngle : motion.aim) + (vertical ? Math.PI / 2 : 0)
      const facing =
        (shot || motion.moving) && Math.abs(Math.cos(heading)) > 0.06
          ? Math.sign(Math.cos(heading))
          : motion.facing
      const jump = returning ? 12 : h.style === 'rebound' ? (phase === 2 ? 11 : phase === 3 ? 5 : 0) : 0
      const lift = jump + (walk ? stride * 3 : Math.sin(t * 3) * 1.35)
      const frame = pose(h, returning ? 2 : step, returning ? 2 : phase)
      const rot = motion.down
        ? 1.32
        : returning
          ? 0.23
          : dash
            ? 0.34
            : phase === 2
              ? h.style === 'burst'
                ? -0.12
                : 0.13
              : phase === 1
                ? -0.07
                : 0
      const turn = facing * (h.art === 'scholar' ? -1 : 1)
      if (motion.down >= 0) this.shadow(point, jump ? 32 : 44, 27)
      const stamp = (back: number, alpha: number, color: number) => {
        const sprite = this.put(
          frame.texture,
          point.x - back * Math.cos(heading),
          point.y + 29 - lift - back * Math.sin(heading),
          frame.height,
          alpha,
          color,
          facing * rot,
        )
        sprite.anchor.set(frame.ax, frame.ay)
        sprite.scale.x *= turn
        return sprite
      }
      const mine = point === p
      const trail = (mine ? graphics.own : graphics.ally) / 100
      if (returning) {
        stamp(34, 0.17 * trail, 0x12d8c9)
        stamp(17, 0.37 * trail, 0x79ffef)
      } else if (dash) {
        stamp(62, 0.19 * trail, 0x32b9ff)
        stamp(30, 0.38 * trail, 0x7effdf)
      } else if (mine && graphics.particles && walk && stride > 0.6) {
        c.fillStyle = '#ffefcc77'
        c.fillRect(point.x - facing * (12 + stride * 13), point.y + 23 - stride * 3, 6, 4)
        c.fillRect(point.x - facing * (15 + stride * 18), point.y + 18 - stride * 4, 3, 3)
      }
      if (mine && !motion.down) {
        const thickness = Math.max(1.8, 1.5 / z)
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const edge = stamp(0, 1, 0xffffff)
          edge.texture = outline(frame.texture)
          edge.x += dx * thickness
          edge.y += dy * thickness
        }
        c.beginPath()
        c.ellipse(point.x, point.y + 27, 27, 8, 0, 0, TAU)
        c.strokeStyle = '#082638'
        c.lineWidth = 6
        c.stroke()
        c.strokeStyle = '#75ffda'
        c.lineWidth = 3
        c.stroke()
      }
      return stamp(
        0,
        !online || motion.down
          ? 0.55
          : !mine && !returning && motion.invincible > 0 && Math.floor(t * 10) % 2
            ? 0.65
            : 1,
        motion.down ? 0xff8080 : tint,
      )
    }
    for (const peer of g.peers) {
      if (peer.id !== g.self && peer.down >= 0 && seen(peer))
        drawActor(peer, peer.hero, peer, 0xffffff, peer.online)
    }
    const hero = drawActor(
      p,
      g.hero.id,
      local ? { ...local, walk: g.walk, moving: g.moving, aim: g.moving ? g.aim : local.aim } : g,
      g.flash > 0 ? 0xff7659 : 0xffffff,
      true,
    )
    if (g.down < 0) hero.visible = false
    const iced = g.profile.skin.includes(g.hero.id) ? hero : undefined
    if (this.icedSprite !== iced) {
      if (this.icedSprite) this.icedSprite.filters = null
      if (iced) iced.filters = [this.ice]
      this.icedSprite = iced
    }
    if (iced && g.down >= 0) {
      for (let j = 0; j < graphics.particles * 2; j++) {
        const x = p.x + Math.sin(j * 3.1 + t * 1.8) * 30,
          y = p.y + 31 - ((t * 33 + 19 * j) % 78)
        c.fillStyle = '#b5f4ff'
        c.fillRect(x - 3, y, 7, 2)
        c.fillRect(x, y - 3, 2, 7)
      }
    }
    if (b.frenzy > 0 || g.invincible > 0.95)
      circle(c, p, 39, g.invincible > 0.95 ? '#54ffac' : '#ffe064', 2, '#ffffaa15')
    for (const row of g.areas) {
      if (!seen(row, 330)) continue
      c.globalAlpha = row.type === 'venom' || row.type === 'lock' ? alpha(row) : 1
      if (
        row.type === 'serve' ||
        row.type === 'volley' ||
        row.type === 'chalk' ||
        row.type === 'pipe' ||
        row.type === 'scan' ||
        row.type === 'lunch'
      ) {
        c.save()
        c.beginPath()
        c.rect(
          -(vertical ? map.y : map.x),
          -(vertical ? map.x : map.y),
          2 * (vertical ? map.y : map.x),
          2 * (vertical ? map.x : map.y),
        )
        c.clip()
        warning(c, row, t)
        c.restore()
      } else if (row.type === 'rush') {
        const to = { x: row.x + Math.cos(row.dir) * 280, y: row.y + Math.sin(row.dir) * 280 }
        beam(c, row, to, '#ff305544', row.r * 2)
        beam(c, row, to, '#ff9192', 3)
      } else if (row.type === 'venom') {
        circle(c, row, row.r, '#98d453aa', 2, '#adff573b')
        for (let j = 0; j < graphics.particles * 3; j++) {
          c.fillStyle = '#c2e15a'
          c.fillRect(
            row.x + Math.sin(j * 4.7) * row.r * 0.68,
            row.y + Math.sin(j * 3 + t) * row.r * 0.65,
            5,
            5,
          )
        }
      } else if (row.type === 'lock') {
        if (!row.ally) beam(c, p, row, '#ffc6ed66', 3)
        circle(c, row, row.r, '#fd9ed1')
      }
    }
    for (const s of g.shots) {
      if (!seen(s)) continue
      if (s.enemy || !alpha(s)) continue
      c.globalAlpha = alpha(s)
      if (s.type === 'counter') projectile(c, s, false, z)
      else if (s.type === 'orb') this.put('orb', s.x, s.y, 9, alpha(s), 0xffffff, s.dir)
      else if (s.type === 'homing') circle(c, s, 7, '#fff6a1', 2, '#2cf7ff')
      else if (s.type === 'ball') ball(c, s.x, s.y, 9)
      else if (this.projectiles[s.type]) {
        c.save()
        c.imageSmoothingEnabled = false
        c.translate(s.x, s.y)
        c.rotate(s.type === 'shoe' || s.type === 'medal' ? s.age * 17 : s.dir + Math.PI / 4)
        c.drawImage(this.projectiles[s.type], -13, -13, 26, 26)
        c.restore()
      }
    }
    for (const q of g.books) {
      c.globalAlpha = alpha(q)
      c.fillStyle = '#14112f'
      c.fillRect(q.x - 11, q.y - 15, 22, 30)
      c.fillStyle = '#ff6652'
      c.fillRect(q.x - 9, q.y - 13, 18, 25)
      textAt(c, '53', q.x, q.y + 4, 13, '#fff0b0', '#943644')
      c.fillStyle = '#fff'
      c.fillRect(q.x - 8, q.y + 9, 16, 3)
    }
    const numbers = visibleDamage(g.effects, graphics.numbers)
    for (const f of g.effects) {
      if (!seen(f, 300)) continue
      if (f.damage && !numbers.has(f)) continue
      if (f.ally && f.type === 'text') continue
      const age = f.age / f.life
      c.globalAlpha = Math.min(1, (1 - age) * 2) * (f.type === 'text' || f.danger ? 1 : alpha(f))
      if (!c.globalAlpha) continue
      if (f.type === 'smash') smash(c, f, age, [2, 6, 10][graphics.particles])
      if (f.type === 'text') {
        const scale = f.size >= 22 ? 1 + Math.max(0, 0.31 - age) : 1
        textAt(c, f.label, f.x, f.y - 15 - age * 32, Math.round(f.size * scale), f.color)
      }
      if (f.type === 'ring') circle(c, f, f.size * Math.sqrt(age), f.color, 5 * (1 - age) + 1)
      if (f.type === 'line' && f.to) beam(c, f, f.to, f.color, f.size)
      if (f.type === 'score') {
        c.fillStyle = '#251532'
        c.fillRect(f.x + 26, f.y - 51, 56, 66)
        c.fillStyle = '#fff1cf'
        c.fillRect(f.x + 29, f.y - 48, 50, 60)
        textAt(c, '700', f.x + 54, f.y - 19, 22, '#ea3338', '#fff')
        c.fillStyle = '#e34041'
        c.fillRect(f.x + 38, f.y - 14, 33, 3)
      }
      if (f.type === 'sparks') {
        for (let i = 0; i < graphics.particles * 3; i++) {
          c.fillStyle = i % 2 ? f.color : '#ffec9d'
          c.fillRect(
            f.x + Math.sin((i * TAU) / 6) * age * f.size,
            f.y + Math.cos((i * TAU) / 6) * age * f.size,
            4,
            4,
          )
        }
      }
    }
    c.globalAlpha = 1
    blastWarnings(c, g.areas)
    let danger = Infinity
    if (g.alive)
      for (const a of g.areas)
        if ((a.type === 'fire' || a.type === 'blast') && dist(p, a) < a.r + 10)
          danger = Math.min(danger, a.life)
    if (isFinite(danger))
      textAt(
        c,
        '! ' + (Math.ceil(danger * 10) / 10).toFixed(1) + 's',
        p.x,
        p.y + 54,
        Math.max(18, 13 / z),
        '#ffeda7',
        '#780d28',
      )
    if (g.self && g.alive) {
      const top = p.y - heroHeight(g.hero) + 14
      c.fillStyle = '#0a1833'
      c.fillRect(p.x - 10, top - 11, 20, 9)
      c.fillStyle = '#83ffdc'
      for (let i = 0; i < 4; i++) c.fillRect(p.x - 8 + i * 2, top - 10 + i * 3, 16 - 4 * i, 3)
    }
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false
    for (const peer of g.peers) {
      if (peer.down < 0) continue
      const mine = peer.id === g.self
      const point = mine ? p : peer
      const tint = peer.down ? '#ff6979' : colors[peer.id - 1]
      const x = point.x,
        y = point.y - heroHeight(heroById(peer.hero)) + 21
      const name = peer.name.length > 6 ? peer.name.slice(0, 5) + '…' : peer.name
      if (peer.down || (!mine && Math.hypot(x - p.x, y - 7 - p.y) > 62))
        textAt(
          c,
          peer.down ? '救援 ' + Math.ceil(peer.down) + 's' : name + (mine ? ' · 你' : ''),
          x,
          y - 7,
          peer.down ? 16 : 12,
          tint,
        )
      if (peer.down || (!mine && peer.hp < peer.max * 0.5)) {
        c.fillStyle = '#0c192b'
        c.fillRect(x - 25, y - 4, 50, 7)
        c.fillStyle = peer.down ? '#69ffce' : tint
        c.fillRect(x - 24, y - 3, 48 * (peer.down ? peer.rescue / 3 : peer.hp / peer.max), 5)
      }
      if (peer.down) circle(c, point, 84, tint, 2, '#ff707021')
      if (peer.message) textAt(c, peer.message || peer.phrase, x, y - 26, 16, '#ffe990')
    }
    // Draw hostile rounds last. Text, explosions and friendly projectiles must never cover them.
    const ready = g.alive && b.dashCD <= 0
    const threat = ready ? game.counterTarget : undefined
    if (threat) counterRing(c, p, t, counterRadius(threat))
    if (g.alive && g.relay > 0 && !threat) circle(c, p, 54, '#ffe468', 3)
    if (threat || g.relay > 0) {
      const txt = threat ? '反击！' : '接力！'
      textAt(
        c,
        txt,
        p.x,
        p.y + (p.y < -(vertical ? map.x : map.y) + 120 ? 67 : g.self ? -102 : -79),
        Math.max(23, 16 / z),
        threat ? '#60ffcd' : '#ffda52',
      )
    }
    for (const s of g.shots) if (s.enemy) projectile(c, s, ready && incoming(p, s), z)
    c.setTransform(1, 0, 0, 1, 0, 0)
    if (g.flash > 0) {
      c.fillStyle = 'rgba(255,31,65,' + g.flash * 0.8 + ')'
      c.fillRect(0, 0, w, h)
    }
    const x = p.x * z + ox,
      y = p.y * z + oy
    this.playerCenter = { x, y }
    const talk = el('talk'),
      bark = el('woof')
    talk.hidden =
      g.speech <= 0 ||
      isFinite(danger) ||
      !!threat ||
      g.relay > 0 ||
      g.shots.some((s) => s.enemy && dist(p, s) < 186)
    if (g.speech > 0) {
      if (talk.textContent !== g.phrase) talk.textContent = g.phrase
      const a = talk.offsetWidth,
        l = clamp(x - a / 2, 8, w - a - 8)
      const top = y - (g.self ? 100 : 60) * z - talk.offsetHeight - 8
      talk.style.left = l + 'px'
      talk.style.top = (top < 4 ? y + 40 * z + 8 : top) + 'px'
      talk.classList.toggle('below', top < 4)
      talk.style.setProperty('--tail', clamp(x - l - 7, 6, a - 25) + 'px')
    }
    bark.hidden =
      !g.bark ||
      isFinite(danger) ||
      !!threat ||
      g.relay > 0 ||
      g.shots.some((s) => s.enemy && dist(p, s) < 155)
    if (g.bark) {
      bark.style.left = clamp(x + g.facing * Math.max(39, 52 * z), 25, w - 25) + 'px'
      bark.style.top = y - (46 - g.bark * 40) * z + 'px'
    }
  }
}
