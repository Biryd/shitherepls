import { Encounters, incoming, laneDistance, laneLength, modifiers } from './encounters'
import { Build } from './abilities'
import {
  angle,
  campuses,
  clamp,
  dist,
  duration,
  heroById,
  pick,
  TAU,
  waveLabel,
  type Point,
  type Weapon,
  type Block,
} from './content'
import { settle, type Profile } from './progress'
export type Move = { x: number; y: number }
export type Enemy = Point & {
  id: number
  kind: number
  hp: number
  max: number
  speed: number
  r: number
  phase: number
  cd: number
  stun: number
  hurt: number
  vx: number
  vy: number
  dir: number
  charge: number
  elite: boolean
  boss: boolean
  slow: number
  marked: number
  second: boolean
}
export type Shot = Point & {
  ally?: boolean
  type: string
  dir: number
  speed: number
  power: number
  life: number
  hits: number
  hit: Set<number>
  enemy: boolean
  age: number
  stun: number
}
export type Wave = Point & {
  ally?: boolean
  radius: number
  age: number
  power: number
  gold: boolean
  secondary?: boolean
  hit: Set<number>
}
export type Area = Point & {
  ally?: boolean
  type:
    'venom' | 'blast' | 'rush' | 'fire' | 'lock' | 'serve' | 'volley' | 'chalk' | 'lunch' | 'pipe' | 'scan'
  r: number
  life: number
  full: number
  dir: number
  owner?: Enemy
  length?: number
  power: number
  cd: number
}
export type FX = Point & {
  ally?: boolean
  damage?: 'hurt' | 'crit' | 'normal'
  target?: number
  danger?: boolean
  type: 'text' | 'line' | 'ring' | 'score' | 'sparks' | 'smash'
  age: number
  life: number
  color: string
  size: number
  label: string
  to?: Point
}
export type Drop = Point & { xp: number; coins: number }
export type Sound =
  | 'bark'
  | 'gold'
  | 'level'
  | 'cast'
  | 'dash'
  | 'alarm'
  | 'bell'
  | 'coin'
  | 'throw'
  | 'hit'
  | 'counter'
  | 'pickup'
  | 'strike'

const at = (p: Point, dir: number, d: number) => ({
  x: p.x + Math.cos(dir) * d,
  y: p.y + Math.sin(dir) * d,
})
const pos = ({ x, y }: Point) => ({ x, y })
const inside = (p: Point, b: Block, r: number) =>
  Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.y - b.y) < b.h / 2 + r
export function stepPosition(p: Point, campus: number, dir: number, distance: number, r = 15) {
  const map = campuses[campus]
  const q = at(p, dir, distance)
  q.x = clamp(q.x, -map.x + r, map.x - r)
  q.y = clamp(q.y, -map.y + r, map.y - r)
  for (const b of map.blocks) {
    if (!inside(q, b, r)) continue
    if (Math.abs(p.x - b.x) >= b.w / 2 + r) q.x = p.x
    else if (Math.abs(p.y - b.y) >= b.h / 2 + r) q.y = p.y
    else if (b.w > b.h) q.y = b.y + Math.sign(p.y - b.y || 1) * (b.h / 2 + r)
    else q.x = b.x + Math.sign(p.x - b.x || 1) * (b.w / 2 + r)
  }
  return q
}
export class Game {
  peers: import('./protocol').Peer[] = []
  self = 0
  readonly party: Game[]
  readonly coop: boolean
  departed = false
  down = 0
  rescue = 0
  saved = 0
  personalKills = 0
  damageDone = 0
  get alive() {
    return !this.departed && this.down === 0 && this.build.hp > 0
  }
  get partySize() {
    return Math.max(1, this.party.filter((g) => !g.departed).length)
  }
  get center() {
    return this.party[0]
  }
  get map() {
    return campuses[this.campus]
  }
  get hero() {
    return this.build.hero
  }
  get boss() {
    return this.enemies.find((e) => e.boss && e.hp > 0)
  }
  readonly build: Build
  readonly player = { x: 0, y: 0 }
  readonly quotes = new Set<string>()
  readonly sound: Sound[] = []
  readonly effects: FX[] = []
  readonly areas: Area[] = []
  readonly shots: Shot[] = []
  readonly waves: Wave[] = []
  readonly enemies: Enemy[] = []
  readonly drops: Drop[] = []
  readonly books: (Point & { ally?: boolean })[] = []
  private encounters = new Encounters(this)
  special = 0
  meter = 0
  relay = 0
  counters = 0
  assists = 0
  impact = 0
  exposed = 0
  startXp = 0
  startMoney = 0
  waveXp = 0
  waveMoney = 0
  private hitSound = 0
  private pickupSound = 0
  private echo?: { at: Point; dir: number; power: number; left: number }
  wave = 1
  waveTime = 0
  elapsed = 0
  kills = 0
  money = 0
  xp = 0
  bosses = 0
  shop = false
  win = false
  result?: ReturnType<typeof settle>
  flash = 0
  speech = 0
  phrase = ''
  banner = ''
  notice = 0
  invincible = 0
  bark = 0
  walk = 0
  moving = false
  facing = 1
  aim = 0
  dashing = 0
  private dashDir = 0
  private sequence = 0
  private fired = 0
  private nextFire = 0
  private recoil = 0
  private returnPose = 0
  shotAngle = 0
  get pose() {
    if (!this.alive) return 0
    if (this.dashing > 0) return 4
    if (this.returnPose > 0) return 5
    if (this.recoil > 0.105) return 2
    if (this.nextFire < 0.115 && this.enemies.length) return 1
    return this.recoil > 0 ? 3 : 0
  }
  private cds: number[] = []
  private nextSpawn = 0
  private regen = 0
  private leech = 0
  private drainBudget = 0
  private bonusXp = 0
  private eventTime = 0
  private lastQuote = -1
  constructor(
    readonly profile: Profile,
    id: string,
    readonly campus = 0,
    readonly hard = false,
    party?: Game[],
  ) {
    this.coop = !!party
    this.party = party ?? [this]
    this.build = new Build(heroById(id))
    if (party) {
      if (party.length) {
        this.enemies = party[0].enemies
        this.drops = party[0].drops
      }
      party.push(this)
    } else this.populate()
  }
  say(message: string, duration = 2.7) {
    this.banner = message
    this.notice = duration
  }
  speak(message: string) {
    this.speech = 3
    this.phrase = message
    this.quotes.add(message)
  }
  fx(
    type: FX['type'],
    p: Point,
    color: string,
    size = 20,
    label = '',
    life = 0.36,
    to?: Point,
    meta?: Pick<FX, 'damage' | 'target' | 'danger'>,
  ) {
    if (this.effects.length > 140) this.effects.shift()
    this.effects.push({ ...pos(p), type, color, size, label, age: 0, life, to: to && pos(to), ...meta })
  }
  ring(p: Point, r: number, color = '#ffd34d') {
    this.fx('ring', p, color, r)
  }

  get remaining() {
    return Math.max(0, duration(this.wave) - this.waveTime)
  }
  get cleared() {
    return this.win ? 20 : this.shop ? this.wave : this.wave - 1
  }
  populate() {
    this.encounters.reset()
    for (const [i, g] of this.party.entries()) {
      g.special = this.special
      g.startXp = g.xp
      g.startMoney = g.money
      g.waveXp = g.waveMoney = g.relay = g.meter = g.exposed = g.impact = 0
      g.echo = undefined
      g.shop = false
      g.waveTime = 0
      g.nextSpawn = 0.55
      g.eventTime = 4
      g.player.x = (i - (this.party.length - 1) / 2) * 70
      g.player.y = 0
      g.down = g.rescue = g.dashing = g.flash = g.speech = g.bark = 0
      g.build.hp = g.build.max
      g.build.dashCD = 0
      g.build.frenzy = 0
      g.recoil = 0
      g.returnPose = 0
      g.nextFire = 0.18
      g.cds = []
      g.regen = g.leech = 0
      g.drainBudget = 4
      g.invincible = 1.15
      g.moving = false
      if (g.wave === 1 && g.campus !== 0) g.say(g.map.desc, 2.6)
      else g.say('第 ' + g.wave + ' 波 · ' + waveLabel(g.wave, g.campus), 1.6)
    }
    if (this.wave === 5 || this.wave === 15) this.spawn(this.campus === 0 ? 1 : 2, undefined, true)
    if (this.wave === 15) this.spawn(3, undefined, true)
    if (this.wave === 10 || this.wave === 20) this.spawn(this.wave === 10 ? 8 : 10)
    for (let i = 0; i < 6 + this.partySize * 2; i++) this.spawn(0)
  }
  private collectDrop(d: Drop) {
    for (const g of this.party)
      if (!g.departed) {
        g.xp += d.xp
        g.money += d.coins
        if (g.build.count('学习') >= 2) {
          g.bonusXp += d.xp
          if (g.bonusXp >= 10) {
            g.xp += Math.floor(g.bonusXp / 10)
            g.bonusXp %= 10
          }
        }
      }
  }
  private clearWave() {
    for (const d of this.drops) this.collectDrop(d)
    this.enemies.length = this.drops.length = 0
    for (const g of this.party) {
      g.shots.length = g.effects.length = g.waves.length = g.books.length = g.areas.length = 0
      g.down = g.rescue = 0
      g.build.hp = g.build.max
      g.build.frenzy = 0
      g.money += 16 + g.wave
      g.xp += 5 + Math.floor(g.wave / 2)
      g.waveXp = g.xp - g.startXp
      g.waveMoney = g.money - g.startMoney
      g.relay = g.impact = 0
      g.sound.push('bell')
      if (g.wave === 20) {
        g.win = true
        if (!g.coop) g.finish(true)
      } else {
        g.shop = true
        g.build.stock(g.wave)
      }
    }
  }
  trade(op: string, i = 0) {
    if (!this.shop || this.departed || !this.build.trade(this, this.wave, op, i)) return false
    this.sound.push(['stat', 'main', 'path', 'merge', 'upgrade'].includes(op) ? 'level' : 'coin')
    return true
  }
  advance() {
    if (this !== this.center || !this.shop || this.wave >= 20) return
    for (const g of this.party) g.wave++
    this.populate()
  }
  private finish(win: boolean) {
    if (this.result || this.coop) return
    this.result = settle(this.profile, {
      win,
      hero: this.hero,
      kills: this.kills,
      elapsed: this.elapsed,
      bosses: this.bosses,
      hard: this.hard,
      cleared: this.cleared,
      main: this.build.main,
      legendary: this.build.legendary,
      quotes: [...this.quotes],
    })
    this.sound.push(win ? 'bell' : 'alarm')
  }
  retire() {
    this.finish(false)
  }
  private schedule(dt: number) {
    this.encounters.tick(dt)
    this.nextSpawn -= dt
    const w = this.wave
    if (this.nextSpawn <= 0) {
      const rate = (1.52 + w * 0.23) * (1 + (this.partySize - 1) * 0.48) * (this.hard ? 1.2 : 1)
      this.nextSpawn += 1 / rate
      if (this.enemies.length < 90 + 20 * this.partySize) {
        const pool = [0, 0, 0, 0, 1, 1, 2, 3, 4, 5, 7, 6]
        const kind =
          Math.random() < 0.24 && w > 2
            ? this.map.fav
            : pick(pool.slice(0, Math.min(pool.length, 5 + Math.floor(w * 0.88))))
        this.spawn(
          kind,
          undefined,
          w >= 4 && Math.random() < (this.campus === 5 ? 0.036 : 0) + 0.012 + Math.max(0, w - 6) * 0.0035,
        )
      }
    }
    if (w > 4 && w < 20 && this.waveTime >= this.eventTime) {
      this.eventTime += w < 10 ? 7.2 : w < 16 ? 5.3 : 4.3
      for (const g of this.party)
        if (g.alive) {
          const dir = Math.floor(this.eventTime / (w < 16 ? 6 : 4.5)) % 2 ? 0 : Math.PI / 2
          this.zone('fire', g.player, w <= 10 ? 80 : 105, w <= 10 ? 1.42 : 1.15, w <= 10 ? 46 : 79)
          if (w >= 16)
            for (const side of [-1, 1]) this.zone('fire', at(g.player, dir, side * 156), 78, 1.45, 58)
        }
    }
    if (w === 20 && this.waveTime >= this.eventTime) {
      this.eventTime += this.boss?.second ? 2.8 : 4.2
      const boss = this.boss
      if (!boss) return
      for (const g of this.party)
        if (g.alive) {
          const p = g.player
          switch (this.campus) {
            case 0:
              for (let i = 0; i < 3; i++) this.zone('fire', at(p, (i * TAU) / 3, 80), 70, 1, 24, boss)
              break
            case 1:
              for (let i = -3; i <= 3; i++) this.zone('fire', { x: p.x + i * 96, y: p.y }, 58, 1, 31, boss)
              break
            case 2:
              this.zone('fire', p, 152, 1.35, 40, boss)
              break
            case 3:
              for (let j = 0; j < 3; j++) this.spawn(1)
              break
            case 4:
              for (let j = 0; j < 2; j++) this.spawn(4)
              break
            case 5:
              this.spawn(7, undefined, true)
              break
          }
        }
    }
  }
  spawn(kind: number, where?: Point, elite = false) {
    const boss = kind >= 8,
      t = (this.wave - 1) * 35
    const base = [13, 12, 39, 19, 16, 26, 29, 31, 13500, 27000, 104000][kind]
    const max = Math.round(
      base *
        (boss ? 1 : (1 + t * 0.004 + t * t * 0.000022) * (1 + Math.max(0, this.wave - 9) * 0.16)) *
        (elite ? 10 : 1) *
        (this.hard ? 1.55 : 1) *
        (1 + this.campus * 0.045) *
        (1 + (this.partySize - 1) * (boss ? 0.95 : 0.29)),
    )
    const r = boss ? 38 : elite ? 28 : kind === 2 ? 22 : 15
    let p = where ? pos(where) : this.spawnPoint()
    const e: Enemy = {
      ...stepPosition(p, this.campus, 0, 0, r),
      id: ++this.center.sequence,
      kind,
      max,
      hp: max,
      r,
      boss,
      elite,
      speed:
        ([61, 118, 42, 65, 88, 64, 56, 64, 82, 77, 91][kind] +
          (boss ? 0 : t * 0.106 + Math.random() * 12)) *
        (this.hard ? 1.18 : 1),
      phase: Math.random() * TAU,
      cd: 0.65 + Math.random() * 1.4,
      stun: 0,
      slow: 0,
      hurt: 0,
      charge: 0,
      vx: 0,
      vy: 0,
      dir: 0,
      marked: 0,
      second: false,
    }
    this.enemies.push(e)
    return e
  }

  private spawnPoint() {
    const { x, y } = this.map
    for (let i = 0; i < 16; i++) {
      const p =
        Math.random() < 0.5
          ? { x: (x - 16) * pick([-1, 1]), y: (Math.random() * 2 - 1) * y }
          : { x: (Math.random() * 2 - 1) * x, y: (y - 16) * pick([-1, 1]) }
      if (this.party.every((g) => !g.alive || dist(p, g.player) > 205)) return p
    }
    return { x: -x + 24, y: -y + 24 }
  }
  zone(type: Area['type'], p: Point, r: number, life: number, power: number, owner?: Enemy, dir = 0) {
    const length =
      type === 'pipe' || (type === 'chalk' && !owner)
        ? laneLength(p, dir, this.map.blocks, type === 'chalk' ? 4 : 0)
        : undefined
    this.areas.push({ ...pos(p), type, r, life, full: life, power, cd: 0, owner, dir, length })
  }

  private hitPlayer(power: number) {
    if (!this.alive || this.invincible > 0) return
    const b = this.build
    if (Math.random() * 100 < b.value(8)) {
      this.invincible = 0.36
      this.fx('text', this.player, '#87fff1', 18, '闪避')
      return
    }
    const dmg = Math.max(2, Math.round((power * (this.hard ? 1.25 : 1) * 30) / (30 + b.armor)))
    b.hp = Math.max(0, b.hp - dmg)
    this.invincible = 0.75
    this.flash = 0.2
    this.sound.push('hit')
    this.fx('text', this.player, '#ff5059', 24, '−' + dmg, 0.55, undefined, { damage: 'hurt' })
    if (b.count('近战') >= 6) {
      this.ring(this.player, 165)
      this.splash(this.player, 165, b.power * 4, 0.35)
    }
    if (!b.hp) {
      if (this.coop) {
        this.down = 30
        this.moving = false
        this.dashing = 0
        this.books.length = 0
      } else this.finish(false)
    }
  }
  private damage(e: Enemy, power: number, stun = 0, knock = 0, secondary = false, wave = false, bonus = 0) {
    if (e.hp <= 0 || this.result) return
    const b = this.build,
      crit = Math.random() < b.crit + (wave && b.path === 1 ? 0.2 : 0)
    const shield =
      e.kind === 7 && Math.cos(e.dir - angle(e, this.player)) > 0.3 && !(b.style === 'burst' && b.main >= 6)
    if (e.boss && this.guarded) power *= 0.1
    const value = bonus + Math.max(1, Math.round(power * (crit ? b.critical : 1) * (shield ? 0.45 : 1)))
    const actual = Math.min(value, e.hp)
    this.damageDone += actual
    e.hp -= value
    e.hurt = 0.085
    if (this.hitSound <= 0) {
      this.sound.push('strike')
      this.hitSound = crit ? 0.14 : 0.21
      if (crit || e.elite || e.boss) this.impact = Math.max(this.impact, 0.085)
      this.fx('smash', e, crit ? '#ffdc4b' : '#a1ecff', crit ? 43 : 28, '', 0.18)
    }
    if (!e.boss) {
      if (crit && wave && b.path === 1) stun += 0.4
      e.stun = Math.max(e.stun, stun * (e.elite ? 0.18 : 1))
      const force = (knock + (b.count('体育') >= 6 ? 200 : 0)) * (e.elite ? 0.2 : 1)
      if (force) {
        const d = angle(this.player, e)
        e.vx = Math.cos(d) * force
        e.vy = Math.sin(d) * force
      }
    }
    if (this.alive && b.drain) {
      const amount = Math.min(this.drainBudget, actual * b.drain)
      this.drainBudget -= amount
      this.leech += amount
      if (this.leech >= 1) {
        b.heal(Math.floor(this.leech))
        this.leech %= 1
      }
    }
    const damage = crit || bonus ? 'crit' : 'normal'
    const recent = this.effects.find((f) => f.target === e.id && f.damage === damage && f.age < 0.18)
    if (recent) recent.label = String(Number(recent.label) + value)
    else if (this.effects.length < 42 || e.boss || damage === 'crit')
      this.fx(
        'text',
        { x: e.x, y: e.y - e.r },
        bonus ? '#82fff6' : crit ? '#ffd444' : '#fff5db',
        bonus ? 31 : crit ? 24 : 16,
        String(value),
        0.39,
        undefined,
        { damage, target: e.id },
      )
    if (e.hp <= 0) {
      this.personalKills++
      for (const g of this.party) g.kills++
      this.fx('sparks', e, crit ? '#ffde4d' : '#ff7388', e.r * 2.1)
      if (e.boss || e.elite) {
        this.impact = 0.24
        this.fx('smash', e, '#ffe061', 126, '', 0.47)
        this.sound.push('counter')
      }
      const chance = 1 / (1 + (this.partySize - 1) * 0.42 + Math.max(0, this.wave - 3) * 0.051)
      if (e.boss || e.elite || Math.random() < chance) {
        const coins = e.boss ? 40 : e.elite ? 3 : Math.random() < 0.29 + b.luck * 0.002 ? 1 : 0
        this.drop(e, e.boss ? 15 : e.elite ? 5 : 1, coins)
      }
      if (e.kind === 5 && !e.elite && this.enemies.length < 125)
        for (const side of [-1, 1]) {
          const child = this.spawn(0, { x: e.x + side * 20, y: e.y })
          child.r = 10
          child.hp = child.max = Math.ceil(child.max * 0.5)
        }
      if (e.boss) {
        for (const g of this.party) g.bosses++
        this.sound.push('bell')
      }
      if (this.personalKills % 30 === 0) {
        this.lastQuote = (this.lastQuote + 1) % this.hero.quotes.length
        this.speak(this.hero.quotes[this.lastQuote])
        if (b.style === 'bark') {
          b.frenzy = 5
          this.say('凡尔赛 · 攻速 +50%', 1.6)
        }
      }
    }
    if (crit && !secondary && b.count('学习') >= 6) {
      this.ring(e, 92, '#ffd471')
      for (const other of this.enemies)
        if (other !== e && dist(e, other) < 92) this.damage(other, power * 0.7, 0, 0, true)
    }
  }
  private splash(p: Point, r: number, power: number, stun = 0, force = 0) {
    for (const e of this.enemies) if (dist(e, p) < r + e.r) this.damage(e, power, stun, force)
  }
  private closest(p: Point, skip?: Set<number>, range = 630) {
    let best: Enemy | undefined
    for (const e of this.enemies) {
      if (e.hp <= 0 || skip?.has(e.id)) continue
      const d = dist(e, p)
      if (d <= range) {
        range = d
        best = e
      }
    }
    return best
  }
  private shot(
    type: string,
    p: Point,
    dir: number,
    power: number,
    speed: number,
    hits = 1,
    life = 1.2,
    stun = 0,
    enemy = false,
  ) {
    if (this.shots.length > (enemy ? 390 : 330)) return
    if (!enemy) {
      if (this.build.count('投掷') >= 2) speed *= 1.2
      if (this.build.count('投掷') >= 4) hits++
      if (this.build.count('投掷') >= 6) hits += 2
    }
    this.shots.push({ ...pos(p), type, dir, speed, power, hits, life, enemy, age: 0, stun, hit: new Set() })
  }

  get counterTarget() {
    // Incoming shots may belong to a different party member's simulation.
    let closest: Shot | undefined
    for (const g of this.party)
      for (const s of g.shots) {
        if (s.life <= 0 || !incoming(this.player, s)) continue
        if (s.type === 'redball') return s
        if (!closest || dist(this.player, s) < dist(this.player, closest)) closest = s
      }
    return closest
  }
  get guarded() {
    return this.campus === 0 && this.center.exposed <= 0
  }
  private volley(p: Point, dir: number, power: number) {
    const [split] = modifiers(this.build.gear)
    this.shot('counter', p, dir, power, 830, 9, 1.7, 0.43)
    if (split)
      for (const side of [-1, 1])
        this.shot('counter', p, dir + side * 0.31, power * 0.62, 800, 6, 1.5, 0.26)
  }
  private parry(s?: Shot) {
    const buddy = !s
    if (s) s.life = 0
    this.relay = 0
    this.recoil = 0.22
    this.invincible = Math.max(this.invincible, 0.48)
    this.build.dashCD = 0.65
    this.dashing = 0
    this.impact = 0.24
    const target = this.boss ?? this.closest(this.player, undefined, 1500)
    this.shotAngle = target ? angle(this.player, target) : s ? s.dir + Math.PI : this.aim
    this.returnPose = 0.2
    this.facing = Math.cos(this.shotAngle) < 0 ? -1 : 1
    const power = this.build.power * (5 + this.build.main * 1.35) * (buddy ? 1.3 : 1)
    this.volley(this.player, this.shotAngle, power)
    if (modifiers(this.build.gear)[1])
      this.echo = { at: pos(this.player), dir: this.shotAngle, power, left: 0.48 }
    this.ring(this.player, 162, '#78ffdb')
    this.fx('smash', this.player, '#86ffdd', 102, '', 0.32)
    this.fx(
      'text',
      { x: this.player.x, y: this.player.y - 48 },
      buddy ? '#ffda50' : '#7affcf',
      27,
      buddy ? '接力扣杀！' : '完美反击！',
      0.7,
    )
    this.sound.push('counter')
    this.splash(this.player, 115, power * 0.52, 0.45, 600)
    if (buddy) this.assists++
    else {
      this.counters++
      for (const g of this.party)
        if (g !== this && g.alive) {
          g.relay = 3
          g.say('队友反击 · 闪避键接力', 1.2)
        }
    }
  }
  private counterHit(s: Shot, e: Enemy) {
    const [, , blast, chain] = modifiers(this.build.gear)
    let extra = 0
    if (e.boss && this.guarded) {
      this.center.exposed = 3.4
      extra = Math.floor(e.max * 0.09)
      for (const p of this.party)
        if (p.alive) {
          p.say('破盾！躲开点名红圈', 1.32)
          this.center.zone('fire', p.player, 109, 1.34, 66, e)
        }
    }
    this.damage(e, s.power, s.stun, 670, false, false, extra)
    this.fx('smash', e, blast ? '#ff9942' : '#ffe766', blast ? 120 : 57, '', 0.36)
    if (blast) this.splash(e, 119, s.power * 0.7, 0.18, 280)
    if (chain) {
      const next = this.closest(s, s.hit, 630)
      if (next) s.dir = angle(s, next)
    }
  }
  private drop(e: Enemy, xp: number, coins: number) {
    const add = (p: Point, xp: number, coins: number) => {
      // Stack nearby rewards of the same kind, keeping experience and gold separate.
      const d = this.drops.find(
        (d) => !!d.coins === !!coins && (this.drops.length >= 210 || dist(p, d) < 23),
      )
      if (d) {
        d.xp += xp
        d.coins += coins
        return
      }
      this.drops.push({ ...p, xp, coins })
    }
    add(stepPosition(e, this.campus, Math.PI, coins ? 13 : 0, 7), xp, 0)
    if (coins) add(stepPosition(e, this.campus, 0, 14, 7), 0, coins)
  }

  private mainAttack() {
    const b = this.build,
      l = b.main,
      p = this.player,
      path = b.path
    this.fired++
    const power = b.power * (1 + (l - 1) * 0.19)
    if (b.style === 'bark') {
      const gold = l >= 5 && Math.random() < (path === 1 ? 0.4 : 0.2)
      this.recoil = 0.23
      this.bark = 0.4
      this.sound.push(gold ? 'gold' : 'bark')
      const radius = (158 + (l >= 2 ? 42 : 0)) * b.reach * (path === 2 ? 1.4 : 1)
      const count = 1 + Number(l >= 3) + Number(l >= 7) + Number(b.count('声波') >= 6)
      for (let i = 0; i < count; i++)
        this.waves.push({
          ...p,
          radius,
          age: -0.145 * i,
          power: power * (gold ? 2 : 1),
          gold,
          hit: new Set(),
        })
      if (l >= 10 && this.fired % 3 === 0) {
        this.ring(p, 800)
        this.splash(p, 1500, power * 3, 0.5)
        this.say('全校通报批评！', 1)
      }
      return 0.95 / ((l >= 9 ? 1.45 : 1) * (path === 0 ? 1.35 : 1))
    }
    const burst = b.style === 'burst'
    const target = this.closest(p, undefined, burst && l < 4 ? 610 * b.reach : 1500)
    if (!target) {
      this.fired--
      return 0.1
    }
    const dir = angle(p, target)
    if (this.returnPose <= 0) this.shotAngle = dir
    this.sound.push('throw')
    this.recoil = 0.2
    this.facing = target.x < p.x ? -1 : 1
    const count = 1 + Number(l >= 3) + Number(l >= 7) + (burst && path === 2 ? 2 : 0)
    for (let i = 0; i < count; i++) {
      const a = dir + (i - (count - 1) / 2) * (burst ? 0.105 : 0.24)
      if (burst)
        this.shot(
          'orb',
          p,
          a,
          power * (path === 1 ? 1.5 : 1) * (l >= 5 && this.fired % 5 === 0 ? 2 : 1),
          570,
          l >= 2 ? 3 : 2,
          (l >= 4 ? 2 : 1.1) * b.reach,
        )
      else
        this.shot(
          'ball',
          p,
          a,
          power * 1.22,
          425,
          3 + Number(l >= 2) + (path === 0 ? 4 : 0),
          2.2 * b.reach,
          l >= 8 ? 0.45 : 0,
        )
    }
    if (l >= 10 && this.fired % (burst ? 5 : 3) === 0) {
      if (burst) for (let i = 0; i < 24; i++) this.shot('orb', p, (i * TAU) / 24, power * 1.6, 500, 5, 1.6)
      else {
        this.ring(target, 780)
        this.splash(target, 1500, power * 3, 0.7)
      }
    }
    return burst
      ? 0.37 / ((path === 0 ? 1.35 : 1) * (l >= 9 ? 1.45 : 1))
      : 0.68 / ((path === 2 ? 1.4 : 1) * (l >= 9 ? 1.4 : 1))
  }
  private side(k: Weapon, tier: number, index: number) {
    const b = this.build,
      p = this.player,
      e = this.closest(p, undefined, 1100)
    if (!e) return 0.14
    const power = b.power * [1, 1.8, 3.2, 5.5][tier],
      r = b.reach * (1 + 0.08 * tier),
      dir = angle(p, e)
    const blast = (q: Point, size: number, m: number, col: string, stun = 0, knock = 0) => {
      this.ring(q, size * r, col)
      this.splash(q, size * r, power * m, stun, knock)
    }
    switch (k) {
      case 'horn':
      case 'bat':
      case 'broom': {
        const size = (k === 'horn' ? 295 : k === 'bat' ? 132 : 164) * r
        if (dist(e, p) > size + 15) return 0.12
        const arc = k === 'horn' ? 0.74 : k === 'bat' ? 1.1 : 1.8
        for (let i = -4; i <= 4; i++)
          this.fx(
            'line',
            p,
            k === 'horn' ? '#61f6ff' : '#ffd878',
            5,
            '',
            0.18,
            at(p, dir + (arc * i) / 4, size),
          )
        for (const other of this.enemies)
          if (dist(other, p) <= size + other.r && Math.cos(angle(p, other) - dir) > Math.cos(arc))
            this.damage(other, power * (k === 'bat' ? 3 : 1.5), 0.25, k === 'bat' ? 660 : 310)
        return k === 'bat' ? 1.28 : 1
      }
      case 'bell':
        this.ring(p, 720, '#ffe685')
        this.splash(p, 1500, power * 1.6, 0.55)
        return 4
      case 'paper':
      case 'chalk': {
        const n = k === 'paper' ? 3 : 1 + tier
        for (let i = 0; i < n; i++)
          this.shot(
            k,
            p,
            dir + (i - (n - 1) / 2) * 0.14,
            power * (k === 'chalk' ? 0.75 : 1.2),
            425,
            k === 'paper' ? 5 : 1,
            1.6 * r,
          )
        return k === 'paper' ? 1.15 : 0.56
      }
      case 'gaze':
      case 'drone': {
        const score = (v: Enemy) => (k === 'gaze' ? v.hp : dist(v, p))
        const target = this.enemies.reduce((a, v) => (v.hp > 0 && score(v) > score(a) ? v : a), e)
        if (k === 'gaze') this.zone('lock', target, 35, 1.7, power * 0.92, target)
        else
          for (let i = -1; i <= 1; i++)
            this.shot('homing', p, angle(p, target) + i * 0.52, power * 1.25, 380, 1, 2.8)
        return k === 'gaze' ? 2.15 : 1.35
      }
      case 'mic':
        blast(e, 120, 1.55, '#83d6ff', 0.12)
        return 1.24
      case 'phone': {
        const hit = new Set<number>()
        let from: Point = p
        for (let j = 0; j < 4 + tier; j++) {
          const next = this.closest(from, hit, 480 * r)
          if (!next) break
          this.fx('line', from, '#adfaff', 4, '', 0.18, next)
          this.damage(next, power, 0.42)
          hit.add(next.id)
          from = next
        }
        return 1.24
      }
      case 'pen':
        this.shot('pen', p, dir, power * 1.95, 635, 15, 1.65)
        this.fx('line', p, '#6ca2ff', 3, '', 0.15, at(p, dir, 575 * r))
        return 1.02
      case 'compass':
        blast(p, 128, 1.75, '#8cbaff', 0.13, 210)
        return 0.88
      case 'book': {
        for (let i = 0; i < 2 + tier; i++)
          this.splash(
            at(p, this.elapsed * 3 * b.rate + (i * TAU) / (2 + tier) + index, 103 * r),
            24,
            power * 0.88,
            0,
            70,
          )
        return 0.2
      }
      case 'hoop':
        blast(e, 108, 2.15, '#ff925a', 0.65)
        return 1.5
      case 'rope':
        blast(p, 111, 0.78, '#7bffbe', 0, 60)
        return 0.44
      case 'medal':
        this.shot('medal', p, dir, power * 1.25, 535, 4 + tier, 1.85)
        return 1
      case 'bottle':
        this.zone('venom', e, 89 * r, 3, power * 0.68)
        return 2.15
      case 'shoe':
        this.shot('shoe', p, dir, power * 1.72, 530, 20, 1.6)
        return 1.17
    }
  }
  private attack(dt: number) {
    const b = this.build,
      p = this.player
    this.books.length = 0
    if (this.alive) {
      if (this.echo && (this.echo.left -= dt) <= 0) {
        const e = this.echo,
          aim = this.boss ?? this.closest(e.at, undefined, 1500)
        this.volley(e.at, aim ? angle(e.at, aim) : e.dir, e.power)
        this.fx('smash', e.at, '#7bdbff', 67)
        this.echo = undefined
      }
      const copy = b.count('科技') >= 6
      this.recoil = Math.max(0, this.recoil - dt)
      this.nextFire -= dt
      if (this.nextFire <= 0) {
        this.nextFire += this.mainAttack() / b.rate
        if (copy) this.mainAttack()
      }
      b.gear.forEach(({ id, tier }, i) => {
        if (id === 'book')
          for (let j = 0; j < 2 + tier; j++)
            this.books.push(
              at(
                p,
                this.elapsed * 3 * b.rate + (j * TAU) / (2 + tier) + i,
                103 * b.reach * (1 + 0.08 * tier),
              ),
            )
        let cd = (this.cds[i] ?? 0) - dt
        if (cd <= 0) {
          cd += this.side(id, tier, i) / b.rate
          if (copy) this.side(id, tier, i)
        }
        this.cds[i] = cd
      })
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]
      w.age += dt
      if (w.age < 0) continue
      const size = w.radius * (1 - (1 - Math.min(1, w.age / 0.48)) ** 2)
      for (const e of this.enemies) {
        if (e.hp <= 0 || w.hit.has(e.id) || dist(e, w) > size + e.r) continue
        w.hit.add(e.id)
        this.damage(e, w.power, b.main >= 8 ? 0.4 : 0, b.main >= 4 ? 215 : 0, false, true)
        if (b.main >= 6 && !w.secondary && this.waves.length < 36)
          this.waves.push({
            ...pos(e),
            age: 0,
            radius: 75,
            power: w.power * 0.32,
            gold: w.gold,
            hit: new Set([e.id]),
            secondary: true,
          })
      }
      if (w.age > 0.59) this.waves.splice(i, 1)
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]
      s.age += dt
      s.life -= dt
      if (s.type === 'shoe' && s.age >= 0.55) {
        if (s.age - dt < 0.55) s.hit.clear()
        s.dir = angle(s, p)
        s.speed = 650
        if (dist(s, p) < 22) s.life = 0
      }
      if (s.type === 'homing') {
        const target = this.closest(s, undefined, 1500)
        if (target) {
          const a = angle(s, target) - s.dir
          s.dir += clamp(Math.atan2(Math.sin(a), Math.cos(a)), -5 * dt, 5 * dt)
        }
      }
      if (s.type === 'counter' && this.boss && s.age < 0.65 && !s.hit.has(this.boss.id)) {
        const delta = angle(s, this.boss) - s.dir
        s.dir += clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -dt * 2.4, dt * 2.4)
      }
      const steps = Math.ceil((dt * s.speed) / 14)
      for (let j = 0; j < steps && s.life > 0; j++) {
        Object.assign(s, at(s, s.dir, (dt * s.speed) / steps))
        const side = Math.abs(s.x) > this.map.x,
          vertical = Math.abs(s.y) > this.map.y
        if (side || vertical) {
          if (s.type !== 'ball') {
            s.life = 0
            break
          }
          if (side) {
            s.dir = Math.PI - s.dir
            s.x = clamp(s.x, -this.map.x, this.map.x)
          }
          if (vertical) {
            s.dir = -s.dir
            s.y = clamp(s.y, -this.map.y, this.map.y)
          }
          if (b.main >= 5) s.power *= 1.25
          s.hit.clear()
        }
        if (s.enemy) {
          if (s.type === 'chalkShot' && this.map.blocks.some((b) => inside(s, b, 4))) {
            this.fx('sparks', s, '#e4efff', 20)
            s.life = 0
            break
          }
          for (const g of this.party)
            if (g.alive && dist(s, g.player) < (s.type === 'redball' ? 30 : 22)) {
              if (g.dashing > 0) {
                g.parry(s)
                break
              }
              g.hitPlayer(s.power)
              s.life = 0
              break
            }
          continue
        }
        for (const e of this.enemies) {
          if (e.hp <= 0 || s.hit.has(e.id) || dist(e, s) > e.r + 10) continue
          s.hit.add(e.id)
          if (s.type === 'counter') {
            this.counterHit(s, e)
            if (--s.hits <= 0) s.life = 0
            break
          }
          const ball = s.type === 'ball'
          this.damage(e, s.power, s.stun, ball && b.main >= 4 ? 290 : 60)
          if (s.type === 'orb' && b.main >= 8) e.slow = 1
          if (ball && (b.path === 1 || b.main >= 6)) {
            this.ring(e, 80, '#ffa553')
            this.splash(e, 80, s.power * (b.path === 1 ? 0.85 : 0.38))
          }
          if (--s.hits <= 0) {
            s.life = 0
            break
          }
          if (ball || s.type === 'medal' || b.count('投掷') >= 6) {
            const target = this.closest(s, s.hit, 480)
            if (target) s.dir = angle(s, target)
            break
          }
        }
      }
      if (s.life <= 0) this.shots.splice(i, 1)
    }
  }
  dash(move: Move) {
    const b = this.build
    if (this.shop || !this.alive || this.result || this.win) return
    if (b.dashCD <= 0) {
      const target = this.counterTarget
      if (target) {
        this.parry(target)
        return
      }
    }
    if (this.relay > 0) {
      this.parry()
      return
    }
    if (b.dashCD > 0) return
    b.dashCD = b.dashTime
    this.dashing = 0.18
    this.dashDir = move.x || move.y ? Math.atan2(move.y, move.x) : this.aim
    this.invincible = Math.max(this.invincible, 0.36)
    this.sound.push('dash')
  }
  private move(move: Move, dt: number) {
    const b = this.build,
      p = this.player
    const speed = b.speed,
      wasDashing = this.dashing > 0
    this.moving = !!(move.x || move.y) || wasDashing
    if (this.moving) {
      this.walk += dt * 13
      this.aim = wasDashing ? this.dashDir : Math.atan2(move.y, move.x)
      if (Math.abs(Math.cos(this.aim)) > 0.08) this.facing = Math.sign(Math.cos(this.aim))
      const next = stepPosition(
        p,
        this.campus,
        this.aim,
        wasDashing ? Math.min(dt, this.dashing) * 865 : speed * dt,
      )
      if (wasDashing) this.fx('line', p, '#7fffd78a', 7, '', 0.22, next)
      Object.assign(p, next)
    }
    this.dashing = Math.max(0, this.dashing - dt)
  }
  private brain(e: Enemy, d: number) {
    const k = e.kind,
      p = this.player
    if (e.boss && e.hp <= e.max / 2 && !e.second) {
      e.second = true
      e.cd = 0.25
      this.say((k === 10 ? this.map.boss : '体育老师') + '进入第二阶段！')
      for (let j = 0; j < 6; j++) this.spawn(j % 2 ? 1 : 7, at(e, (j * TAU) / 6, 105))
    }
    if (e.cd > 0 || d > 565) return
    const dir = angle(e, p)
    if (k === 1 || k === 8) {
      if (e.elite && this.campus === 0) this.zone('serve', e, 18, 0.7, 35, e, dir)
      this.zone('rush', e, e.boss ? 49 : 23, 0.75, e.boss ? 34 : 19, e, dir)
      e.stun = 0.75
      e.cd = e.boss ? 3.9 : 4.7
      if (k === 8 && e.second) this.zone('fire', p, 105, 1, 37, e)
    } else if (k === 3) {
      const n = e.elite ? 2 : this.wave >= 7 ? 1 : 0
      for (let i = -n; i <= n; i++)
        this.zone(
          this.campus === 1 ? 'chalk' : 'volley',
          e,
          10,
          0.52,
          22 + this.wave * 0.9,
          e,
          dir + i * 0.26,
        )
      e.cd = 2.5
    } else if (k === 4 && d < 86) {
      this.zone('blast', e, 98, 0.86, 39, e)
      e.stun = 1
      e.cd = 5
    } else if (k === 6) {
      if (this.enemies.length < 148) for (let i = 0; i < 3; i++) this.spawn(0, at(e, i * 2, 46))
      this.ring(e, 68, '#d19aff')
      e.cd = 6
    } else if (k === 9 || k === 10) {
      const rays = k === 9 ? 10 : 14
      for (let i = 0; i < rays; i++)
        this.shot('enemy', e, dir + (i * TAU) / rays, 23, e.second ? 176 : 136, 1, 4, 0, true)
      if (k === 10 || e.second) {
        this.zone('fire', p, 90, 1, 34, e)
        for (let i = 0; i < (e.second ? 6 : 3); i++)
          this.zone('fire', at(p, dir + (i * TAU) / 6, 155), 67, 1.3, 32, e)
      }
      if (k === 10 && e.second) {
        this.zone('rush', e, 51, 0.88, 42, e, dir)
        e.stun = 0.88
      }
      e.cd = e.second ? 2.25 : 3.4
    }
  }
  private hazards(dt: number) {
    for (let i = this.areas.length - 1; i >= 0; i--) {
      const a = this.areas[i],
        owner = a.owner
      a.life -= dt
      a.cd -= dt
      if (owner && owner.hp <= 0) {
        this.areas.splice(i, 1)
        continue
      }
      if (a.type === 'lock' && owner) {
        Object.assign(a, pos(owner))
        owner.slow = 0.5
        owner.marked = 0.4
        if (a.cd <= 0) {
          this.damage(owner, a.power)
          a.cd = 0.29
        }
      }
      if (a.type === 'venom' && a.cd <= 0) {
        for (const e of this.enemies)
          if (dist(a, e) <= a.r + e.r) {
            this.damage(e, a.power)
            e.slow = 0.7
          }
        a.cd = 0.45
      }

      if (a.type === 'lunch') {
        const diner = this.party.find((g) => g.alive && dist(g.player, a) <= a.r + 10)
        if (diner) {
          for (const g of this.party)
            if (g.alive) {
              g.build.heal(24)
              g.meter = 0
            }
          this.collectDrop({ ...pos(a), coins: 4, xp: 4 })
          diner.fx('text', diner.player, '#70ffc9', 23, '全队加餐', 0.72)
          diner.sound.push('pickup')
          this.areas.splice(i, 1)
          continue
        }
        if (a.life <= 0 && this.campus === 2)
          for (const g of this.party) if (g.alive) g.meter = Math.min(2, g.meter + 1)
      }
      if (a.life <= 0) {
        if (a.type === 'serve' || a.type === 'chalk' || a.type === 'volley') {
          const red = a.type === 'serve'
          const speed = red ? 335 : 203 + this.wave * 3.7
          this.shot(
            red ? 'redball' : a.type === 'chalk' ? 'chalkShot' : 'enemy',
            a,
            a.dir,
            a.power,
            speed,
            1,
            6,
            0,
            true,
          )
          if (red && this.wave >= 6)
            for (const side of [-1, 1])
              this.shot('enemy', a, a.dir + side * 0.36, a.power * 0.67, 240, 1, 5, 0, true)
        }
        if (a.type === 'scan' || a.type === 'pipe') {
          this.fx(
            'line',
            a.type === 'pipe' ? a : at(a, a.dir, -1200),
            a.type === 'pipe' ? '#54eaff' : '#ff376b',
            a.r * 1.3,
            '',
            0.22,
            at(a, a.dir, a.length ?? 1200),
            { danger: true },
          )
          let caught = false
          for (const g of this.party) {
            if (!g.alive || g.invincible > 0 || laneDistance(a, g.player) > a.r + 11) continue
            const covered =
              a.length !== undefined &&
              (g.player.x - a.x) * Math.cos(a.dir) + (g.player.y - a.y) * Math.sin(a.dir) > a.length
            if (!covered) {
              g.hitPlayer(a.power)
              caught = true
            }
          }
          if (caught && a.type === 'scan' && this.enemies.length < 130)
            this.spawn(7, undefined, this.wave > 2)
        }
      }

      if (a.life > 0) continue
      if (a.type === 'rush' && owner) {
        owner.charge = 0.39
        owner.dir = a.dir
      }
      if (a.type === 'fire' || a.type === 'blast') {
        this.fx('ring', a, '#ff4f67', a.r, '', 0.36, undefined, { danger: true })
        for (const g of this.party) if (g.alive && dist(a, g.player) < a.r + 10) g.hitPlayer(a.power)
        if (a.type === 'blast' && owner) owner.hp = 0
      }
      this.areas.splice(i, 1)
    }
  }
  private chase(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]
      if (e.hp <= 0) {
        this.enemies.splice(i, 1)
        continue
      }
      let target: Game = this
      let d = this.alive ? dist(e, this.player) : Infinity
      if (this.coop) {
        for (const g of this.party)
          if (g.alive) {
            const range = dist(e, g.player)
            if (range < d) {
              target = g
              d = range
            }
          }
        if (!Number.isFinite(d)) break
        if (e.elite)
          for (const g of this.party)
            if (g.alive && g.damageDone > target.damageDone && dist(e, g.player) < 560) {
              target = g
              d = dist(e, g.player)
            }
      }
      e.cd -= dt
      e.hurt -= dt
      e.stun -= dt
      e.slow -= dt
      e.marked -= dt
      const before = pos(e)
      if (e.charge > 0) {
        e.charge -= dt
        Object.assign(e, at(e, e.dir, dt * 720))
      } else if (e.stun <= 0) {
        const desired = angle(e, target.player)
        if (e.kind === 7) {
          const diff = desired - e.dir
          e.dir += clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), -dt * 1.1, dt * 1.1)
        } else e.dir = desired
        target.brain(e, d)
        const standOff = e.kind === 3 || e.kind === 6 || e.kind === 9
        const speed =
          e.speed *
          (e.slow > 0 ? 0.42 : 1) *
          (e.second ? 1.25 : 1) *
          (standOff && d < 230 ? (d < 165 ? -0.58 : 0) : 1)
        if (e.stun <= 0) Object.assign(e, at(e, desired, speed * dt))
      }
      e.x += e.vx * dt
      e.y += e.vy * dt
      e.vx *= Math.exp(-9 * dt)
      e.vy *= Math.exp(-9 * dt)
      // Keep nearby mobs from stacking without comparing every pair each frame.
      for (let j = i + 1; j < Math.min(i + 9, this.enemies.length); j++) {
        const other = this.enemies[j],
          dx = e.x - other.x,
          dy = e.y - other.y
        if (Math.abs(dx) > 58 || Math.abs(dy) > 58) continue
        const n = Math.hypot(dx, dy) || 1
        const push = (((e.r + other.r) * 0.79 - n) * 0.32) / n
        if (push > 0) {
          e.x += dx * push
          e.y += dy * push
          other.x -= dx * push
          other.y -= dy * push
        }
      }
      const q = stepPosition(before, this.campus, angle(before, e), dist(before, e), e.r)
      if (e.stun <= 0 && (Math.abs(q.x - e.x) > 1 || Math.abs(q.y - e.y) > 1)) {
        const blockedX = Math.abs(q.x - e.x) > 1
        const way = blockedX
          ? (Math.sign(target.player.y - e.y || 1) * Math.PI) / 2
          : target.player.x > e.x
            ? 0
            : Math.PI
        Object.assign(q, stepPosition(q, this.campus, way, e.speed * dt, e.r))
      }
      Object.assign(e, q)
      if (e.stun <= 0 && (e.hurt <= 0 || e.elite || e.boss))
        for (const g of this.party)
          if (g.alive && dist(e, g.player) < e.r + 13) {
            g.hitPlayer((e.boss ? 37 : e.elite ? 30 : e.kind === 2 ? 24 : 14) + this.wave * 0.65)
            if (!e.boss) {
              e.vx = -Math.cos(e.dir) * 480
              e.vy = -Math.sin(e.dir) * 480
            }
          }
    }
  }

  private collect(dt: number) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i],
        distance = dist(d, this.player)
      if (distance > this.build.pickup) continue
      if (distance > 23) {
        Object.assign(d, at(d, angle(d, this.player), Math.min(distance, dt * 550)))
        continue
      }
      this.collectDrop(d)
      if (this.pickupSound <= 0) {
        this.sound.push('pickup')
        this.pickupSound = 0.18
      }
      this.drops.splice(i, 1)
    }
  }
  private timers(dt: number) {
    this.returnPose = Math.max(0, this.returnPose - dt)
    this.hitSound -= dt
    this.pickupSound -= dt
    this.relay = Math.max(0, this.relay - dt)
    this.impact = Math.max(0, this.impact - dt)
    this.exposed = Math.max(0, this.exposed - dt)
    this.elapsed += dt
    this.waveTime += dt
    this.drainBudget = Math.min(4, this.drainBudget + dt * 4)
    const b = this.build
    b.frenzy = Math.max(0, b.frenzy - dt)
    b.dashCD = Math.max(0, b.dashCD - dt)
    for (const key of ['bark', 'flash', 'speech', 'notice', 'invincible'] as const)
      this[key] = Math.max(0, this[key] - dt)
    if (this.alive && (this.regen += dt) >= 1) {
      b.heal(b.value(1))
      this.regen--
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i]
      fx.age += dt
      if (fx.age >= fx.life) this.effects.splice(i, 1)
    }
  }
  tickParty(inputs: Move[], dt: number) {
    if (this !== this.center || this.result || this.win || this.shop) return
    this.party.forEach((g, i) => {
      g.timers(dt)
      if (g.alive) g.move(inputs[i], dt)
    })
    this.schedule(dt)
    for (const g of this.party) {
      g.attack(dt)
      g.hazards(dt)
    }
    this.chase(dt)
    if (!this.party.some((g) => g.alive)) return
    for (const g of this.party) if (g.alive) g.collect(dt)
    for (const g of this.party) {
      if (g.down > 0 && !g.departed) {
        const helper = this.party.find((other) => other.alive && dist(other.player, g.player) <= 84)
        g.rescue = helper ? g.rescue + dt : 0
        g.down -= dt
        if (helper && g.rescue >= 3 - 1e-6) {
          g.down = g.rescue = 0
          g.invincible = 3
          g.build.hp = Math.ceil(g.build.max * 0.3)
          helper.saved++
          helper.say('救援成功！')
          g.say('已复活 · 3 秒无敌')
          g.ring(g.player, 110, '#55ffb5')
        } else if (g.down <= 1e-6) {
          g.down = -1
          g.rescue = 0
          g.say('救援超时 · 正在观战')
        }
      }
    }
    if (this.remaining <= 0.000001 && !this.boss) this.clearWave()
  }
  tick(move: Move, dt: number) {
    this.tickParty([move], dt)
  }
}
