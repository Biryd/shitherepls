import { Container, Graphics, Sprite } from 'pixi.js'
import { drawBullet, drawEnemy, drawGem, drawPlayer, waveTexture, type Hero } from './sprites'
import { Abilities, lines } from './abilities'
import { woof } from './audio'

const byId = (id: string) => document.getElementById(id)!
const arena = byId('arena')
const talk = byId('talk')
const bark = byId('woof')
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const distance = (a: Container, b: Container) => Math.hypot(a.x - b.x, a.y - b.y)
const clock = (n: number) => String(Math.floor(n)).padStart(2, '0')
const remove = (item: Container) => item.destroy({ children: true })
const barkDuration = 0.4

type Enemy = ReturnType<typeof drawEnemy> & {
  hp: number
  speed: number
  phase: number
  vx: number
  vy: number
  stun: number
  flash: number
}
type Pulse = {
  ring: Sprite
  age: number
  radius: number
  damage: number
  hit: Set<Enemy>
}
type NumberLabel = { el: HTMLElement; x: number; y: number; age: number }
export type Input = { keys: Set<string>; pointer: { x: number; y: number } | null }

export class Game {
  private hero
  private player
  private facing = 1
  private walk = 0
  private attack = 0
  private invincible = 0
  private untilFire = 0.85
  private untilSpawn = 0.45
  private untilSpeech = 0
  private lastLine = -1
  private sinceSpecial = 0
  private elapsed = 0
  private level = 1
  private xp = 0
  private needed = 4
  private kills = 0
  private stats = new Abilities()
  private halfW = 0
  private halfH = 0
  private floor = new Container()
  private actors = new Container()
  private effects = new Container()
  private enemies: Enemy[] = []
  private pulses: Pulse[] = []
  private gems: Sprite[] = []
  private bullets: { sprite: Container; hits: number; hit: Set<Enemy> }[] = []
  private numbers: NumberLabel[] = []
  private particles: { dot: Graphics; vx: number; vy: number; life: number }[] = []
  private labelWidth = 0
  private labelHeight = 0

  constructor(
    readonly role: Hero,
    private stage: Container,
  ) {
    stage.addChild(this.floor, this.actors, this.effects)
    this.hero = drawPlayer(role)
    this.player = this.actors.addChild(this.hero.root)
    this.resize()
    this.hud()
    byId('hint').hidden = false
    for (let i = 0; i < 12; i++) {
      this.spawn((i * Math.PI) / 6, 0.56 + Math.random() * 0.35)
    }
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = arena
    if (!w || !h) return
    const zoom = Math.min(w, h) / 540
    this.stage.scale.set(zoom)
    this.stage.position.set(w / 2, h / 2)
    this.halfW = w / (2 * zoom)
    this.halfH = h / (2 * zoom)
    for (const gem of this.gems) {
      gem.x = clamp(gem.x, -this.halfW + 8, this.halfW - 8)
      gem.y = clamp(gem.y, -this.halfH * 0.56, this.halfH - 24)
    }
    if (!talk.hidden) this.measureSpeech()
  }

  destroy() {
    for (const layer of this.stage.removeChildren()) remove(layer)
    this.numbers.forEach((n) => n.el.remove())
    bark.hidden = talk.hidden = true
    byId('options').replaceChildren()
  }

  private hud() {
    byId('hp').textContent = this.stats.hp + '/' + this.stats.maxHp
    byId('kills').textContent = String(this.kills)
    byId('level').textContent = 'LV.' + this.level
    const xp = byId('xp') as HTMLProgressElement
    xp.max = this.needed
    xp.value = this.xp
    xp.title = this.xp + ' / ' + this.needed
    byId('time').textContent = clock(this.elapsed / 60) + ':' + clock(this.elapsed % 60)
  }

  private move(input: Input, dt: number) {
    const { keys, pointer } = input
    const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    let x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    let y = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp')
    if (pointer && !x && !y) {
      x = pointer.x / this.stage.scale.x - this.halfW - this.player.x
      y = pointer.y / this.stage.scale.y - this.halfH - this.player.y
      if (Math.hypot(x, y) < 12) x = y = 0
    }
    const len = Math.hypot(x, y)
    const step = (210 * dt) / (len || 1)
    const p = this.player
    p.x = clamp(p.x + x * step, -this.halfW + 32, this.halfW - 32)
    p.y = clamp(p.y + y * step, -this.halfH * 0.58, this.halfH - 42)
    if (len) {
      this.walk += dt * 14
      byId('hint').hidden = true
      if (Math.abs(x) > 0.05 * len) this.facing = Math.sign(x)
    }
    this.invincible = Math.max(0, this.invincible - dt)
    this.attack = Math.max(0, this.attack - dt)
    const art = this.hero.art
    art.scale.x = Math.abs(art.scale.x) * this.facing * (this.role === 'scholar' ? -1 : 1)
    art.rotation = (len ? Math.sin(this.walk) * 0.08 : 0) - this.facing * Math.min(0.15, this.attack * 0.65)
    art.y =
      30 - Math.round(len ? Math.abs(Math.sin(this.walk)) * 5 : 1.3 + Math.sin(this.elapsed * 3) * 1.3)
    art.tint = this.invincible > 0.65 ? 0xff786a : 0xffffff
    art.alpha = this.invincible > 0 && Math.floor(this.invincible * 12) % 2 ? 0.48 : 1
  }

  private spawn(angle: number, fraction = 1) {
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const edge = Math.min(
      this.halfW / Math.abs(dx),
      (dy < 0 ? this.halfH * 0.59 : this.halfH) / Math.abs(dy),
    )
    const art = drawEnemy()
    art.root.position.set(dx * edge * fraction, dy * edge * fraction)
    this.actors.addChildAt(art.root, 0)
    const tough = this.elapsed > 17 && Math.random() < Math.min(0.55, this.elapsed / 130)
    const hp = tough ? 2 + Math.min(2, Math.floor(this.elapsed / 95)) : 1
    if (tough) art.root.scale.set(1.18)
    this.enemies.push({
      ...art,
      hp,
      speed: 43 + Math.random() * 15 + this.elapsed * 0.52,
      phase: Math.random() * 6,
      vx: 0,
      vy: 0,
      stun: 0,
      flash: 0,
    })
  }

  // 同一次狗叫可以产生多圈。每圈保存发出位置，独立记录已命中的怪。
  private howl() {
    const a = this.stats
    this.sinceSpecial++
    const gold =
      this.untilSpeech <= 0 && (this.sinceSpecial >= 8 || (this.elapsed > 2 && Math.random() < a.chance))
    if (gold) {
      // 首次用招牌台词，此后随机跳到另一句。
      this.lastLine =
        this.lastLine < 0
          ? 0
          : (this.lastLine + 1 + Math.floor(Math.random() * (lines.length - 1))) % lines.length
      talk.textContent = lines[this.lastLine]
      talk.hidden = false
      this.measureSpeech()
      this.untilSpeech = 3
      this.sinceSpecial = 0
    }
    this.attack = barkDuration
    woof(gold)
    for (let i = 0; i <= a.echo; i++) {
      const ring = new Sprite(waveTexture(gold))
      ring.position.copyFrom(this.player.position)
      ring.anchor.set(0.5)
      ring.visible = false
      this.floor.addChild(ring)
      this.pulses.push({
        ring,
        age: -0.18 * i,
        radius: a.radius * (gold ? 1.5 : 1),
        damage: gold ? 2 : 1,
        hit: new Set(),
      })
    }
    this.untilFire += a.cooldown
  }

  private shoot() {
    if (this.enemies.length) {
      const target = this.enemies.reduce((a, b) =>
        distance(a.root, this.player) < distance(b.root, this.player) ? a : b,
      )
      const b = this.effects.addChild(drawBullet())
      b.position.copyFrom(this.player.position)
      b.rotation = Math.atan2(target.root.y - b.y, target.root.x - b.x)
      this.facing = target.root.x >= b.x ? 1 : -1
      this.attack = 0.14
      this.bullets.push({ sprite: b, hits: 1 + this.stats.pierce, hit: new Set() })
    }
    this.untilFire += 1 / this.stats.shotsPerSecond
  }

  private sparks(x: number, y: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) * Math.PI * 2) / count
      const speed = 40 + Math.random() * 90
      const dot = this.effects.addChild(new Graphics().rect(-2, -2, 4, 4).fill(i % 2 ? color : 0xfff6d1))
      dot.position.set(x, y)
      this.particles.push({
        dot,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.18 + Math.random() * 0.13,
      })
    }
  }

  private hit(enemy: Enemy, damage: number, origin: Container) {
    const { x, y } = enemy.root
    enemy.hp -= damage
    enemy.flash = 0.13
    const angle = Math.atan2(y - origin.y, x - origin.x)
    const force = this.role === 'scholar' ? 230 : 100
    enemy.vx = Math.cos(angle) * force
    enemy.vy = Math.sin(angle) * force
    enemy.stun = this.stats.stun * 0.5
    const el = document.createElement('span')
    el.className = damage > 1 ? 'damage gold' : 'damage'
    el.textContent = String(damage)
    arena.append(el)
    this.numbers.push({ el, x, y: y - 18, age: 0 })
    this.sparks(x, y, damage > 1 ? 0xffb226 : 0xff6954, 7)
    if (enemy.hp > 0) return
    const gem = this.floor.addChild(drawGem())
    gem.position.set(
      clamp(x, -this.halfW + 8, this.halfW - 8),
      clamp(y, -this.halfH * 0.58, this.halfH - 25),
    )
    this.gems.push(gem)
    this.kills++
  }

  private attacks(dt: number) {
    if (this.untilFire <= 0) {
      if (this.role === 'scholar') this.howl()
      else this.shoot()
    }
    this.pulses = this.pulses.filter((w) => {
      w.age += dt
      if (w.age < 0) return true
      const t = Math.min(1, w.age / 0.5)
      const radius = w.radius * (1 - (1 - t) ** 2)
      w.ring.visible = true
      w.ring.scale.set(radius / 111)
      w.ring.alpha = clamp((0.6 - w.age) / 0.24, 0, 1)
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || w.hit.has(enemy) || distance(w.ring, enemy.root) > radius + 14) continue
        w.hit.add(enemy)
        this.hit(enemy, w.damage, w.ring)
      }
      if (w.age < 0.6) return true
      remove(w.ring)
      return false
    })
    this.bullets = this.bullets.filter((b) => {
      const shot = b.sprite
      shot.x += Math.cos(shot.rotation) * 480 * dt
      shot.y += Math.sin(shot.rotation) * 480 * dt
      for (const e of this.enemies) {
        if (e.hp <= 0 || b.hit.has(e) || distance(shot, e.root) > 21) continue
        this.hit(e, 1, this.player)
        b.hit.add(e)
        if (--b.hits === 0) break
      }
      if (b.hits > 0 && Math.abs(shot.x) < this.halfW && Math.abs(shot.y) < this.halfH) return true
      remove(shot)
      return false
    })
  }

  private chase(dt: number) {
    this.enemies = this.enemies.filter((e) => {
      if (e.hp <= 0) {
        remove(e.root)
        return false
      }
      e.stun = Math.max(0, e.stun - dt)
      e.flash = Math.max(0, e.flash - dt)
      e.art.tint = e.flash ? 0xffbe88 : e.stun ? 0x89dfff : 0xffffff
      e.art.y = -Math.round(Math.max(0, Math.sin(this.elapsed * 7 + e.phase)) * 4)
      const dir = Math.atan2(this.player.y - e.root.y, this.player.x - e.root.x)
      const speed = e.stun || e.flash ? 0 : e.speed
      e.root.x += (Math.cos(dir) * speed + e.vx) * dt
      e.root.y += (Math.sin(dir) * speed + e.vy) * dt
      e.vx *= Math.exp(-8 * dt)
      e.vy *= Math.exp(-8 * dt)
      if (this.invincible > 0 || e.flash || e.stun || distance(e.root, this.player) > 29) return true
      this.invincible = 0.95
      this.stats.hp--
      this.sparks(e.root.x, e.root.y, 0xff3453, 9)
      remove(e.root)
      return false
    })
  }

  private upgrade() {
    const dialog = byId('upgrade') as HTMLDialogElement
    const list = byId('options')
    list.replaceChildren()
    byId('upgrade-level').textContent = 'LV.' + this.level + '  ↑'
    this.stats.choices(this.role).forEach((option, i) => {
      const btn = document.createElement('button')
      btn.innerHTML =
        '<kbd>' + (i + 1) + '</kbd><span>' + option.name + '<small>' + option.detail + '</small></span>'
      btn.onclick = () => {
        if (!dialog.open) return
        option.apply()
        this.hud()
        dialog.close()
      }
      list.append(btn)
    })
    dialog.showModal()
  }

  private collect(dt: number) {
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const gem = this.gems[i]
      const d = distance(gem, this.player)
      if (d > 90) continue
      if (d > 25) {
        const move = Math.min(1, (dt * 460) / d)
        gem.x += (this.player.x - gem.x) * move
        gem.y += (this.player.y - gem.y) * move
        continue
      }
      remove(gem)
      this.gems.splice(i, 1)
      if (++this.xp === this.needed) {
        this.level++
        this.xp = 0
        this.needed += 2
        this.upgrade()
        break
      }
    }
  }

  private measureSpeech() {
    this.labelWidth = talk.offsetWidth
    this.labelHeight = talk.offsetHeight
  }

  private animate(dt: number) {
    const scale = this.stage.scale.x
    const x = this.stage.x + this.player.x * scale
    const y = this.stage.y + this.player.y * scale
    if (this.untilSpeech > 0) {
      const left = clamp(x - this.labelWidth / 2, 6, 2 * this.stage.x - this.labelWidth - 6)
      const above = y - 60 * scale - this.labelHeight - 12
      talk.style.left = left + 'px'
      talk.style.top = (above < 4 ? y + 38 * scale + 10 : above) + 'px'
      talk.classList.toggle('below', above < 4)
      talk.style.setProperty('--tail', clamp(x - left - 7, 5, this.labelWidth - 25) + 'px')
    } else if (!talk.hidden) talk.hidden = true

    const show = this.role === 'scholar' && this.attack > 0
    if (show) {
      const offset = Math.max(39, 48 * scale)
      bark.style.left = clamp(x + (x > this.stage.x ? -offset : offset), 28, this.stage.x * 2 - 28) + 'px'
      bark.style.top = y - (28 + (1 - this.attack / barkDuration) * 17) * scale + 'px'
    }
    bark.hidden = !show
    this.particles = this.particles.filter((p) => {
      p.life -= dt
      if (p.life <= 0) {
        remove(p.dot)
        return false
      }
      p.dot.x += p.vx * dt
      p.dot.y += p.vy * dt
      p.dot.alpha = Math.min(1, p.life * 7)
      return true
    })
    this.numbers = this.numbers.filter((n) => {
      n.age += dt
      if (n.age > 0.48) {
        n.el.remove()
        return false
      }
      n.el.style.left = this.stage.x + n.x * scale + 'px'
      n.el.style.top = this.stage.y + (n.y - 55 * n.age) * scale + 'px'
      n.el.style.opacity = String(Math.min(1, (0.48 - n.age) * 6))
      return true
    })
  }

  tick(input: Input, dt: number) {
    const second = Math.floor(this.elapsed)
    const { xp, kills, level } = this
    const hp = this.stats.hp
    this.elapsed += dt
    this.untilSpeech = Math.max(0, this.untilSpeech - dt)
    this.untilFire -= dt
    this.untilSpawn -= dt
    this.move(input, dt)
    if (this.untilSpawn <= 0) {
      if (this.enemies.length < 160) this.spawn(Math.random() * Math.PI * 2)
      this.untilSpawn += Math.max(0.11, (this.role === 'scholar' ? 0.38 : 0.49) - this.elapsed * 0.004)
    }
    this.attacks(dt)
    this.chase(dt)
    this.animate(dt)
    if (this.stats.hp > 0) this.collect(dt)
    if (
      second !== Math.floor(this.elapsed) ||
      xp !== this.xp ||
      level !== this.level ||
      kills !== this.kills ||
      hp !== this.stats.hp
    )
      this.hud()
    if (this.stats.hp === 0) {
      byId('result').textContent =
        '生存 ' + byId('time').textContent + '　击败 ' + this.kills + '　LV.' + this.level
      ;(byId('over') as HTMLDialogElement).showModal()
    }
  }
}
