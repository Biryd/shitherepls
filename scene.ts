import { ColorMatrixFilter, Container, Sprite, Texture } from 'pixi.js'
import { bounds, clamp, places, TAU, angle, dist, heroById, type Point } from './content'
import { colors } from './protocol'
import type { Game } from './game'
import { terrain } from './field'
import { heroHeight, textures, waveTexture } from './sprites'

export const el = (id: string) => document.getElementById(id)!
export const color = [
  '#ffe18a',
  '#93efff',
  '#a9ccff',
  '#6cf8ad',
  '#ffd857',
  '#d99aff',
  '#ff945a',
  '#ff6d80',
  '#b3c6e5',
]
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
export function mapView(g: Game, canvas: HTMLCanvasElement, large = false) {
  const c = canvas.getContext('2d')!,
    w = canvas.width,
    h = canvas.height
  c.fillStyle = g.campus ? '#15223e' : '#152c3c'
  c.fillRect(0, 0, w, h)
  const X = (p: Point) => ((p.x / bounds.x + 1) * w) / 2,
    Y = (p: Point) => ((p.y / bounds.y + 1) * h) / 2
  c.fillStyle = '#314763'
  for (const x of [0.16, 0.5, 0.84]) c.fillRect(x * w - w * 0.034, 0, w * 0.068, h)
  for (const y of [0.19, 0.51, 0.87]) c.fillRect(0, y * h - h * 0.042, w, h * 0.084)
  c.fillStyle = '#426491'
  c.fillRect(w * 0.37, h * 0.4, w * 0.26, h * 0.2)
  g.locations.forEach((p, i) => {
    const x = X(p),
      y = Y(p),
      marked = g.target === i
    c.fillStyle = marked ? '#fff' : g.sites[i] > g.elapsed ? '#556484' : color[i]
    const r = large ? 6 : marked ? 5 : 3
    c.fillRect(x - r, y - r, r * 2, r * 2)
    if (large) textAt(c, places[i][0], x, y - 12, 19, color[i])
    if (marked) {
      c.strokeStyle = '#ffcb38'
      c.lineWidth = 2
      c.strokeRect(x - r - 3, y - r - 3, r * 2 + 6, r * 2 + 6)
    }
  })
  if (g.boss) {
    c.fillStyle = '#fe4363'
    c.fillRect(X(g.boss) - 5, Y(g.boss) - 5, 10, 10)
  }
  for (const p of g.peers) {
    if (p.id === g.self || p.down < 0) continue
    const tint = p.down ? '#ff5468' : colors[p.id - 1]
    circle(c, { x: X(p), y: Y(p) }, large ? 8 : 5, '#0b142e', 2, tint)
    if (large) textAt(c, p.name, X(p), Y(p) - 14, 17, tint)
  }
  if (g.down < 0) return
  const x = X(g.player),
    y = Y(g.player)
  c.fillStyle = '#071323'
  c.fillRect(x - 6, y - 6, 12, 12)
  c.fillStyle = '#fff'
  c.fillRect(x - 4, y - 4, 8, 8)
  c.fillStyle = '#39ffcb'
  c.fillRect(x - 3, y - 3, 6, 6)
  if (large) textAt(c, '你', x, y + 25, 19, '#69ffcf')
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
  private world = new Container()
  private ice = new ColorMatrixFilter()
  private icedSprite?: Sprite
  private floor = new Sprite()
  private pool: Sprite[] = []
  private used = 0
  private canvas = el('paint') as HTMLCanvasElement
  private ctx = this.canvas.getContext('2d')!
  private radar = el('radar') as HTMLCanvasElement
  private zoom = 1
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
  draw(g: Game) {
    const c = this.ctx,
      p = g.player,
      b = g.build,
      z = this.zoom,
      w = this.canvas.width,
      h = this.canvas.height
    const center = g.down < 0 ? (g.peers.find((p) => !p.down) ?? p) : p
    const cam = {
      x: clamp(
        center.x,
        -bounds.x + Math.min(150, this.padX * 0.34),
        bounds.x - Math.min(150, this.padX * 0.34),
      ),
      y: clamp(center.y, -bounds.y + 110, bounds.y - 110),
    }
    const ox = Math.round(w / 2 - cam.x * z),
      oy = Math.round(h / 2 - cam.y * z)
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
    for (const d of g.drops)
      if (seen(d)) {
        this.put(
          'gem',
          d.x,
          d.y + Math.sin(4 * t + d.x) * 1.5,
          d.xp > 1 ? 23 : 17,
          1,
          d.coins ? 0xffe562 : 0xffffff,
        )
        if (d.coins) {
          c.fillStyle = '#ffce30'
          c.fillRect(d.x + 5, d.y - 7, 5, 5)
        }
      }
    for (const wv of g.waves) {
      if (wv.age < 0) continue
      const size = wv.radius * (1 - (1 - Math.min(1, wv.age / 0.48)) ** 2)
      this.put(
        waveTexture(wv.gold),
        wv.x,
        wv.y,
        2 * size,
        clamp((0.59 - wv.age) / 0.24, 0, 1) * (g.waves.length > 4 ? 0.64 : 1),
      )
    }
    for (const e of g.enemies) {
      if (e.hp <= 0 || !seen(e, 85)) continue
      const high = e.boss ? e.r * 2.6 : e.r * 2.8
      const dy = Math.max(0, Math.sin(t * 7 + e.phase)) * 4
      this.shadow(e, e.r * 2, e.r * 0.83)
      this.put(
        'm' + e.kind,
        e.x,
        e.y - dy - (e.boss ? 12 : 0),
        high,
        1,
        e.hurt > 0 ? 0xff8f86 : e.stun > 0 ? 0x71dcff : 0xffffff,
      )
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
    for (const peer of g.peers) {
      if (peer.id === g.self || peer.down < 0 || !seen(peer)) continue
      const h = heroById(peer.hero)
      this.shadow(peer, 44, 27)
      const mate = this.put(
        h.id,
        peer.x,
        peer.y + 29 - (peer.moving ? Math.abs(Math.sin(peer.walk)) * 5 : 0),
        heroHeight(h),
        !peer.online || peer.down > 0 ? 0.55 : peer.invincible > 0 && Math.floor(t * 10) % 2 ? 0.65 : 1,
        peer.down ? 0xff8080 : 0xffffff,
        (peer.moving ? Math.sin(peer.walk) * 0.08 : 0) - peer.facing * peer.bark * 0.32,
      )
      mate.anchor.set(h.art === 'scholar' ? 0.483 : h.art === 'hood' ? 0.65 : 0.5, 0.97)
      mate.scale.x *= peer.facing * (h.art === 'scholar' ? -1 : 1)
    }
    if (g.down >= 0) this.shadow(p, 44, 27)
    const hero = this.put(
      g.hero.id,
      p.x,
      p.y + 29 - (g.moving ? Math.abs(Math.sin(g.walk)) * 5 : Math.sin(t * 3) * 1.6),
      heroHeight(g.hero) * (1 + b.talents[5] * 0.035),
      g.invincible > 0 && Math.floor(t * 10) % 2 ? 0.6 : 1,
      g.flash > 0 ? 0xff7659 : 0xffffff,
      (g.moving ? Math.sin(g.walk) * 0.08 : 0) - g.facing * g.bark * 0.32,
    )
    if (g.down < 0) hero.visible = false
    else if (g.down > 0) {
      hero.alpha = 0.55
      hero.tint = 0xff8080
    }
    const iced = g.profile.skin.includes(g.hero.id) ? hero : undefined
    if (this.icedSprite !== iced) {
      if (this.icedSprite) this.icedSprite.filters = null
      if (iced) iced.filters = [this.ice]
      this.icedSprite = iced
    }
    if (iced) {
      for (let j = 0; j < 5; j++) {
        const x = p.x + Math.sin(j * 3.1 + t * 1.8) * 30,
          y = p.y + 31 - ((t * 33 + 19 * j) % 78)
        c.fillStyle = '#b5f4ff'
        c.fillRect(x - 3, y, 7, 2)
        c.fillRect(x, y - 3, 2, 7)
      }
    }
    hero.anchor.set(g.hero.art === 'scholar' ? 0.483 : g.hero.art === 'hood' ? 0.65 : 0.5, 0.97)
    hero.scale.x *= g.facing * (g.hero.art === 'scholar' ? -1 : 1)
    if (b.frenzy > 0 || g.invincible > 0.95)
      circle(c, p, 39, g.invincible > 0.95 ? '#54ffac' : '#ffe064', 2, '#ffffaa15')
    for (const row of g.areas) {
      if (!seen(row, 330)) continue
      const progress = 1 - row.life / row.full
      if (row.type === 'rush') {
        const to = { x: row.x + Math.cos(row.dir) * 280, y: row.y + Math.sin(row.dir) * 280 }
        beam(c, row, to, '#ff305544', row.r * 2)
        beam(c, row, to, '#ff9192', 3)
      } else if (row.type === 'venom') {
        circle(c, row, row.r, '#98d453aa', 2, '#adff573b')
        for (let j = 0; j < 6; j++) {
          c.fillStyle = '#c2e15a'
          c.fillRect(
            row.x + Math.sin(j * 4.7) * row.r * 0.68,
            row.y + Math.sin(j * 3 + t) * row.r * 0.65,
            5,
            5,
          )
        }
      } else if (row.type === 'lock') {
        beam(c, p, row, '#ffc6ed66', 3)
        circle(c, row, row.r, '#fd9ed1')
      } else {
        circle(c, row, row.r, '#ffb1a9', 2, '#f72b5036')
        circle(c, row, row.r * progress, '#ff405c', 4, '#ff31352b')
        textAt(c, '!', row.x, row.y + (dist(row, p) < 40 ? -52 : 6), 23, '#fff')
      }
    }
    for (const s of g.shots) {
      if (!seen(s)) continue
      if (s.enemy) circle(c, s, 7, '#ffb764', 3, '#fb3458')
      else if (s.type === 'orb') this.put('orb', s.x, s.y, 9, 1, 0xffffff, s.dir)
      else if (s.type === 'ball' || s.type === 'hoop') ball(c, s.x, s.y, 9)
      else {
        c.save()
        c.translate(s.x, s.y)
        c.rotate(s.type === 'shoe' ? s.age * 17 : s.dir)
        c.fillStyle = '#0f1531'
        c.fillRect(-9, -5, 19, 11)
        c.fillStyle = s.type === 'shoe' ? '#39d6fa' : '#fffcea'
        c.fillRect(-8, -4, 17, 9)
        c.fillStyle = s.type === 'shoe' ? '#285ab0' : '#e6ac6b'
        c.fillRect(1, -4, 5, 9)
        c.restore()
      }
    }
    for (const q of g.books) {
      c.fillStyle = '#14112f'
      c.fillRect(q.x - 11, q.y - 15, 22, 30)
      c.fillStyle = '#ff6652'
      c.fillRect(q.x - 9, q.y - 13, 18, 25)
      textAt(c, '53', q.x, q.y + 4, 13, '#fff0b0', '#943644')
      c.fillStyle = '#fff'
      c.fillRect(q.x - 8, q.y + 9, 16, 3)
    }
    for (const f of g.effects) {
      if (!seen(f, 300)) continue
      const age = f.age / f.life
      c.globalAlpha = Math.min(1, (1 - age) * 2)
      if (f.type === 'text') textAt(c, f.label, f.x, f.y - 15 - age * 32, f.size, f.color)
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
        for (let i = 0; i < 6; i++) {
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
    if (g.campus) {
      c.fillStyle = '#B6E7FF50'
      for (let i = 0; i < 88; i++) {
        const x = (i * 1847 + t * 134) % (w / z),
          y = (i * 271 + t * 401) % (h / z)
        c.fillRect(x + cam.x - this.padX, y + cam.y - this.padY, 1.5, 9)
      }
    }
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false
    for (const [i, site] of g.locations.entries()) {
      if (i === 8 || !seen(site, 110)) continue
      const left = g.sites[i] - t
      const col = left > 0 ? '#a3adc4' : color[i]
      const size = 26 + Math.sin(t * 3) * 2
      circle(c, site, size, col, 2, col + '25')
      textAt(c, left > 0 ? Math.ceil(left) + 's' : i === 7 ? '15:00' : '◆', site.x, site.y + 6, 16, col)
      textAt(c, places[i][0], site.x, site.y - 36, 19, col)
    }
    for (const peer of g.peers) {
      if (peer.down < 0) continue
      const mine = peer.id === g.self
      const point = mine ? p : peer
      const tint = peer.down ? '#ff6979' : colors[peer.id - 1]
      if (!seen(point, -32)) {
        if (!peer.down) continue
        const dir = angle(cam, point)
        const d = Math.min(
          (this.padX - 64) / Math.abs(Math.cos(dir)),
          (this.padY - 84) / Math.abs(Math.sin(dir)),
        )
        textAt(
          c,
          '救援 ' + Math.ceil(peer.down) + 's',
          cam.x + d * Math.cos(dir),
          cam.y + d * Math.sin(dir),
          18,
          tint,
        )
        continue
      }
      const x = point.x,
        y = point.y - heroHeight(heroById(peer.hero)) + 21
      const name = peer.name.length > 6 ? peer.name.slice(0, 5) + '…' : peer.name
      textAt(
        c,
        peer.down ? '救援 ' + Math.ceil(peer.down) + 's' : name + (mine ? ' · 你' : ''),
        x,
        y - 7,
        14,
        tint,
      )
      c.fillStyle = '#0c192b'
      c.fillRect(x - 25, y - 4, 50, 7)
      c.fillStyle = peer.down ? '#69ffce' : tint
      c.fillRect(x - 24, y - 3, 48 * (peer.down ? peer.rescue / 3 : peer.hp / peer.max), 5)
      if (peer.down) circle(c, point, 84, tint, 2, '#ff707021')
      if (peer.message || (!mine && peer.phrase))
        textAt(c, peer.message || peer.phrase, x, y - 26, 16, '#ffe990')
    }
    // 目的地不在屏幕上时将方向和距离固定在视野内。
    const destination = g.locations[g.target]
    const target = destination ?? g.boss
    if (target && !seen(target, -65)) {
      const dir = angle(cam, target)
      const d = Math.min(
        (this.padX - 64) / Math.abs(Math.cos(dir)),
        (this.padY - 84) / Math.abs(Math.sin(dir)),
      )
      const x = cam.x + Math.cos(dir) * d,
        y = cam.y + Math.sin(dir) * d
      c.save()
      c.translate(x, y)
      c.rotate(dir)
      c.fillStyle = destination ? '#ffe564' : '#ff687d'
      c.beginPath()
      c.moveTo(16, 0)
      c.lineTo(-9, 9)
      c.lineTo(-9, -9)
      c.fill()
      c.restore()
      textAt(
        c,
        (destination ? places[g.target][0] : '首领') + ' ' + Math.ceil(dist(target, p) / 10) + 'm',
        x,
        y + 26,
        15,
        '#fff3aa',
      )
    }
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
    talk.hidden = g.speech <= 0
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
    bark.hidden = !g.bark
    if (g.bark) {
      bark.style.left = x + (x > w * 0.56 ? -1 : 1) * Math.max(39, 52 * z) + 'px'
      bark.style.top = y - (46 - g.bark * 40) * z + 'px'
    }
    mapView(g, this.radar)
  }
}
