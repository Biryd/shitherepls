import { Build, opt, type Option } from './abilities'
import {
  angle,
  bounds,
  campuses,
  clamp,
  clock,
  dist,
  enemyNames,
  heroById,
  keys,
  pick,
  places,
  TAU,
  type Point,
  type Weapon,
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
  resonated?: boolean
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
  radius: number
  age: number
  power: number
  gold: boolean
  hit: Set<number>
  resonated?: boolean
}
export type Area = Point & {
  type: 'venom' | 'blast' | 'rush' | 'fire' | 'lock'
  r: number
  life: number
  full: number
  dir: number
  owner?: Enemy
  power: number
  cd: number
}
export type FX = Point & {
  type: 'text' | 'line' | 'ring' | 'score' | 'sparks'
  age: number
  life: number
  color: string
  size: number
  label: string
  to?: Point
}
export type Drop = Point & { xp: number; coins: number }
export type Menu = { title: string; sub: string; list: Option[]; reroll?: boolean }
export type Sound =
  'bark' | 'gold' | 'level' | 'cast' | 'dash' | 'alarm' | 'bell' | 'coin' | 'throw' | 'hit'
type Challenge = { name: string; until: number; goal: number; start: number }
export const timeline = [120, 180, 300, 420, 480, 600, 720, 900]
export const flags = [
  '第一波怪潮',
  '精英出没',
  '体育老师',
  '课间操',
  '大规模怪潮',
  '年级主任',
  '全校警报',
  '班主任',
]
export const milestones = [48, 207, 351, 526, 652, 805]
const origin = { x: 0, y: 0 }
const at = (p: Point, dir: number, d: number) => ({
  x: p.x + Math.cos(dir) * d,
  y: p.y + Math.sin(dir) * d,
})
const pos = ({ x, y }: Point) => ({ x, y })
const inWorld = (p: Point, pad = 22) => {
  p.x = clamp(p.x, -bounds.x + pad, bounds.x - pad)
  p.y = clamp(p.y, -bounds.y + pad, bounds.y - pad)
  return p
}
// The client can replay movement against the same walls without simulating combat.
export function stepPosition(p: Point, sites: Point[], dir: number, distance: number) {
  const next = inWorld(at(p, dir, distance))
  for (let i = 0; i < 6; i++) {
    const site = sites[i]
    if (Math.abs(next.x - site.x) >= 136 || next.y >= site.y - 46 || next.y <= site.y - 197) continue
    if (Math.abs(p.x - site.x) >= 136) next.x = p.x
    else next.y = p.y
  }
  return next
}
export class Game {
  peers: import('./protocol').Peer[] = []
  self = 0
  // A party shares one arena. Weapons, cooldowns and choices belong to each player.
  readonly party: Game[]
  readonly coop: boolean
  damageDone = 0
  personalKills = 0
  down = 0
  rescue = 0
  saved = 0
  departed = false
  private nextChorus = 30
  get alive() {
    return !this.departed && this.down === 0 && this.build.hp > 0
  }
  get partySize() {
    return this.coop ? Math.max(1, this.party.filter((g) => !g.departed).length) : 1
  }
  private get center() {
    return this.party[0]
  }
  private get factor() {
    return 1 + (this.partySize - 1) * 0.5
  }
  readonly build: Build
  readonly locations: Point[]
  readonly player = { x: 0, y: 0 }
  readonly visited = new Set<number>()
  readonly quotes = new Set<string>()
  readonly sites: number[] = places.map(() => 0)
  readonly timers: Partial<Record<Weapon, number>> = {}
  readonly sound: Sound[] = []
  readonly effects: FX[] = []
  readonly areas: Area[] = []
  readonly shots: Shot[] = []
  readonly waves: Wave[] = []
  readonly enemies: Enemy[] = []
  readonly drops: Drop[] = []
  readonly books: Point[] = []
  readonly queue: Menu[] = []
  menu?: Menu
  result?: ReturnType<typeof settle>
  win = false
  elapsed = 0
  level = 1
  xp = 0
  needed = 4
  kills = 0
  money = 0
  bosses = 0
  facing = 1
  walk = 0
  moving = false
  aim = 0
  invincible = 0
  dashing = 0
  flash = 0
  bark = 0
  phrase = ''
  speech = 0
  banner = ''
  notice = 0
  frenzy = 0
  horde = 0
  exercise = 0
  danger = false
  eventAt = 0
  phase = 0
  near = -1
  target = -1
  challenge?: Challenge
  nextFire = 0.82
  nextSpawn = 0.6
  nextHeal = 5
  nextFog = 0
  private sequence = 0
  private fired = 0
  private dry = 0
  private lastQuote = -1
  private dashDir = 0
  private bookCD = 0
  private bookAngle = 0
  private lastBark = 0
  private nextAssist = 45
  private pendingRelics = 0
  private bonusLevels = 0

  private deck: number[]
  constructor(
    readonly profile: Profile,
    id: string,
    readonly campus = 0,
    readonly hard = false,
    party?: Game[],
  ) {
    this.coop = !!party
    this.party = party ?? [this]
    this.build = new Build(heroById(id), profile)
    this.locations = campuses[campus].points.map(([x, y]) => ({ x, y }))
    this.deck = [0, 1, 2, 3]
    if (this.build.style === 'bark') this.deck.push(4)
    if (party) {
      if (party.length) {
        this.enemies = party[0].enemies
        this.drops = party[0].drops
        this.sites = party[0].sites
      }
      party.push(this)
    } else this.populate()
    if (this.build.bond) this.say('同桌助威 · 每 45 秒送来一轮援护')
  }
  populate() {
    if (this.coop && this.party.some((g) => g.build.style === 'bark') && !this.deck.includes(4))
      this.deck.push(4)
    const count = Math.round(12 * this.factor)
    for (let i = 0; i < count; i++) this.spawn(0, at(origin, (i * TAU) / count, 124 + Math.random() * 165))
  }
  get hero() {
    return this.build.hero
  }
  get boss() {
    return this.enemies.find((e) => e.boss && e.hp > 0)
  }
  get next() {
    return this.phase < flags.length ? clock(timeline[this.phase]) + '  ' + flags[this.phase] : '击败班主任'
  }
  get event() {
    const c = this.challenge
    if (c)
      return (
        c.name +
        '  ' +
        (this.kills - c.start) +
        '/' +
        c.goal +
        '  ' +
        Math.ceil(c.until - this.elapsed) +
        's'
      )
    for (const [label, t] of [
      ['成绩公布', this.build.grades],
      ['家长会 · 双倍经验', this.frenzy],
      ['课间操 · 走动躲圈', this.exercise],
      ['提前放学', this.build.fast],
      ['怪潮', this.horde],
    ] as const)
      if (t > 0) return label + '  ' + Math.ceil(t) + 's'
    return this.danger ? '全校警报 · 注意脚下' : ''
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
  fx(type: FX['type'], p: Point, color: string, size = 20, label = '', life = 0.36, to?: Point) {
    if (this.effects.length > 140) this.effects.shift()
    this.effects.push({ ...pos(p), type, color, size, label, age: 0, life, to: to && pos(to) })
  }
  ring(p: Point, r: number, color = '#ffd34d') {
    this.fx('ring', p, color, r)
  }
  choose(index: number) {
    const o = this.menu?.list[index]
    if (!o || o.disabled) return
    this.menu = undefined
    o.apply()
    this.sound.push('coin')
    this.nextMenu()
  }
  reroll() {
    if (!this.menu?.reroll || this.money < 8) return
    this.money -= 8
    this.menu.list = this.build.choices()
  }
  private nextMenu() {
    if (this.menu || this.result) return
    if (this.queue.length) {
      this.menu = this.queue.shift()
      return
    }
    if (this.pendingRelics > 0) {
      this.pendingRelics--
      const options = this.build.relicChoices()
      this.menu = options.length
        ? {
            title: '选择一件遗物',
            sub: '本局生效 · 最多 3 件',
            list: options.sort(() => Math.random() - 0.5).slice(0, 3),
          }
        : { title: '遗物已满', sub: '额外补给', list: this.build.supplies() }
      return
    }
    if (this.bonusLevels > 0 || this.xp >= this.needed) {
      if (this.bonusLevels > 0) this.bonusLevels--
      else this.xp -= this.needed
      this.level++
      this.needed = Math.round(4 + (this.level - 1) * 1.7 + this.level ** 2 * 0.043)
      this.menu = {
        title: '选择一项强化',
        sub: 'LV.' + this.level + '  ↑   ·   ' + this.build.title,
        list: this.build.choices(),
        reroll: true,
      }
      this.sound.push('level')
    }
  }
  private finish(win: boolean) {
    if (this.result) return
    this.win = win
    this.result = settle(this.profile, {
      hero: this.hero,
      kills: this.kills,
      elapsed: this.elapsed,
      money: this.money,
      win,
      bosses: this.bosses,
      hard: this.hard,
      visited: this.visited.size,
      forms: this.build.history,
      quotes: [...this.quotes],
    })
    this.sound.push(win ? 'bell' : 'alarm')
    this.menu = undefined
  }
  retire() {
    this.finish(false)
  }
  private challengeStart(name: string, goal: number): void {
    if (this.coop && this !== this.center) return this.center.challengeStart(name, goal)
    this.challenge = { name, until: this.elapsed + 30, goal, start: this.kills }
    this.horde = Math.max(30, this.horde)
    this.say(name + ' · 30 秒击败 ' + goal + ' 只怪，奖励遗物')
  }
  triggerEvent(n: number) {
    if (n === 0 && !this.challenge) this.challengeStart('突击考试', 100)
    else if (n === 1 || n === 0) {
      this.build.fast = 30
      this.say('提前放学 · 30 秒移速 +50%')
    } else if (n === 2) {
      this.frenzy = 30
      this.say('家长会 · 怪物狂暴，经验翻倍')
    } else if (n === 3) {
      for (const g of this.party) if (g.alive) g.offerTrade()
    } else if (n === 4) {
      this.build.grades = 25
      this.say('成绩公布 · 凡尔赛触发率 100%')
    }
  }
  private offerTrade() {
    const b = this.build
    const o = pick(b.relicChoices().length ? b.relicChoices() : b.supplies())
    this.queue.push({
      title: '神秘小卖部',
      sub: '支付相当于生命上限 20% 的当前生命',
      list: [
        opt(
          o.name,
          o.note,
          '交换',
          () => {
            b.hp -= Math.ceil(b.max * 0.2)
            o.apply()
          },
          b.hp <= Math.ceil(b.max * 0.2),
        ),
        opt('离开', '保留生命', '跳过', () => {}),
      ],
    })
  }
  private shop() {
    const b = this.build
    const rare = pick(b.relicChoices())
    const options = [
      b.supplies()[0],
      pick(b.pool().length ? b.pool() : b.supplies()),
      rare ?? b.supplies()[1],
    ]
    const list = options.map((o, i) => {
      const cost = [12, 22, 42][i]
      return opt(
        o.name,
        o.note,
        cost + ' 金',
        () => {
          this.money -= cost
          o.apply()
        },
        this.money < cost,
      )
    })
    list.push(
      opt('离开', '稍后可以再来', '返回', () => {
        this.sites[4] = this.elapsed + 1
      }),
    )
    this.queue.push({ title: '校园小卖部', sub: '本局金币 ' + this.money + ' · 购买后 15 秒补货', list })
  }
  interact() {
    const n = this.near
    if (this.result || this.menu || n < 0 || n > 6 || this.sites[n] > this.elapsed) return
    if (n === 6 && this.center.challenge) {
      this.say('请先完成当前挑战')
      return
    }
    this.visited.add(n)
    if (this.target === n) this.target = -1
    this.sites[n] = this.elapsed + [120, 120, 95, 70, 15, 95, 100][n]
    switch (n) {
      case 0:
        this.spawn(2, at(this.player, Math.PI / 2, 180), true)
        this.say('教学楼 · 击败黄金精英领取遗物')
        break
      case 1:
        for (const g of this.party) if (g.down >= 0 && !g.departed) g.bonusLevels++
        break
      case 2:
        this.center.triggerEvent(pick(this.center.build.style === 'bark' ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]))
        break
      case 3:
        this.build.heal(this.build.max * 0.5)
        this.say('食堂开饭 · 恢复 50% 生命')
        break
      case 4:
        this.shop()
        break
      case 5:
        this.build.dashCD = this.build.skillCD = 0
        this.build.heal(this.build.max * 0.2)
        this.say('宿舍休整 · 技能就绪，恢复 20% 生命')
        break
      case 6:
        this.challengeStart('球场挑战', 55)
        break
    }
    this.sound.push('coin')
    for (const g of this.party) if (g.alive) g.nextMenu()
  }
  private schedule(dt: number) {
    const time = this.elapsed
    if (this.build.bond && time >= this.nextAssist) {
      this.nextAssist += 45
      const friend = this.hero.id === 'scholar' ? heroById('ranger') : heroById('scholar')
      this.say(friend.name + '来助威！', 1.8)
      if (friend.style === 'burst') {
        for (let i = 0; i < 24; i++)
          this.shot('orb', this.player, (i * TAU) / 24, this.build.power * 2, 480, 4)
      } else
        this.waves.push({
          ...this.player,
          radius: 390,
          age: 0,
          power: this.build.power * 4,
          gold: true,
          hit: new Set(),
        })
    }
    if (time >= timeline[this.phase]) {
      const i = this.phase++
      this.say(flags[i] + '！', 3)
      this.sound.push('alarm')
      if (i === 0 || i === 4) this.horde = 35
      if (i === 1) this.spawn(1, undefined, true)
      if (i === 2 || i === 5 || i === 7) {
        const n = i === 2 ? 8 : i === 5 ? 9 : 10
        this.spawn(n, n === 10 ? this.locations[7] : undefined)
        if (n === 10) {
          this.target = -1
          this.say('班主任从校门赶来 · 击败他就放学！', 4)
        }
      }
      if (i === 3) this.exercise = 30
      if (i === 6) this.danger = true
    }
    if (time >= milestones[this.eventAt]) {
      this.eventAt++
      if (!this.deck.length) this.deck = [0, 1, 2, 3]
      this.triggerEvent(this.deck.splice(Math.floor(Math.random() * this.deck.length), 1)[0])
    }
    if (
      this.challenge &&
      (this.kills - this.challenge.start >= this.challenge.goal || time >= this.challenge.until)
    ) {
      const ok = this.kills - this.challenge.start >= this.challenge.goal
      if (ok) for (const g of this.party) if (g.alive) g.pendingRelics++
      this.say(this.challenge.name + (ok ? '完成 · 获得遗物' : '结束 · 下次再战'))
      this.challenge = undefined
    }
    if ((this.danger || this.exercise > 0) && this.nextFog <= time) {
      this.nextFog = time + (this.exercise > 0 ? 1.8 : 3.6)
      for (const g of this.party) if (g.alive) this.zone('fire', g.player, 66, 1.1, 28)
      if (this.danger)
        for (let i = 0; i < 3; i++) this.zone('fire', at(this.player, i * 2.1 + time, 155), 58, 1.15, 28)
    }
    this.nextSpawn -= dt
    if (this.nextSpawn <= 0) {
      this.nextSpawn += (Math.max(0.14, 0.47 - time * 0.00048) * (this.hard ? 0.84 : 1)) / this.factor
      const count = (this.horde > 0 ? 3 : 1) + (time > 600 ? 1 : 0) + (this.challenge ? 1 : 0)
      for (let i = 0; i < count && this.enemies.length < 155 * this.factor; i++) {
        const types = [0, 0, 0, 0, 0, 1, 1, 2, 3, 4, 5, 7, 6]
        const max =
          time < 24
            ? 5
            : time < 55
              ? 7
              : time < 100
                ? 8
                : time < 160
                  ? 9
                  : time < 210
                    ? 10
                    : time < 245
                      ? 11
                      : time < 285
                        ? 12
                        : 13
        this.spawn(pick(types.slice(0, max)))
      }
    }
  }
  spawn(kind: number, where?: Point, elite = false) {
    const boss = kind >= 8
    const t = this.elapsed
    const hp = [12, 10, 38, 13, 13, 22, 27, 30, 4000, 9200, 18500][kind]
    const max = Math.round(
      hp *
        (boss ? 1 : 1 + t * 0.004 + t * t * 0.000006) *
        (elite ? 12 : 1) *
        (this.hard ? 1.45 : 1) *
        (this.campus ? 1.12 : 1) *
        (1 + (this.partySize - 1) * (boss ? 0.8 : 0.2)),
    )
    const r = boss ? 38 : elite ? 28 : kind === 2 ? 22 : 15
    let p = where ? pos(where) : this.spawnPoint()
    const e: Enemy = {
      ...inWorld(p, r),
      id: ++this.center.sequence,
      kind,
      max,
      hp: max,
      r,
      boss,
      elite,
      speed:
        ([48, 108, 31, 53, 75, 55, 44, 49, 68, 62, 75][kind] +
          (boss ? 0 : t * 0.063 + Math.random() * 12)) *
        (this.hard ? 1.18 : 1),
      phase: Math.random() * TAU,
      cd: 1 + Math.random() * 1.8,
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
    const player = this.coop ? (pick(this.party.filter((g) => g.alive)) ?? this).player : this.player
    for (let i = 0; i < 8; i++) {
      const q = inWorld(at(player, Math.random() * TAU, 370 + Math.random() * 135))
      if (dist(q, player) > 300 && this.party.every((g) => !g.alive || dist(q, g.player) > 160)) return q
    }
    return at(player, angle(player, origin), 340)
  }
  private zone(
    type: Area['type'],
    p: Point,
    r: number,
    life: number,
    power: number,
    owner?: Enemy,
    dir = 0,
  ) {
    this.areas.push({ ...pos(p), type, r, life, full: life, power, cd: 0, owner, dir })
  }
  private hitPlayer(power: number, source?: Enemy) {
    if (this.invincible > 0 || this.result || !this.alive) return
    const b = this.build
    const dmg = Math.max(2, Math.round((power * (this.hard ? 1.25 : 1) * 30) / (30 + b.armor)))
    b.hp -= dmg
    this.flash = 0.22
    this.invincible = 0.82
    this.fx('text', this.player, '#ff7375', 23, '−' + dmg, 0.55)
    this.sound.push('hit')
    if (source && b.style === 'bark' && Math.random() < 0.38 && !source.boss) {
      source.stun = 0.75
      source.vx = Math.cos(source.dir) * -560
      source.vy = Math.sin(source.dir) * -560
      this.ring(this.player, 90)
    }
    if (b.hp <= 0) {
      if (b.relics.includes('ticket')) {
        b.relics.splice(b.relics.indexOf('ticket'), 1)
        b.hp = Math.ceil(b.max * 0.5)
        this.invincible = 3
        this.say('免死假条生效 · 恢复一半生命')
      } else {
        b.hp = 0
        if (this.coop) {
          this.down = 30
          this.dashing = 0
          this.moving = false
          this.books.length = 0
          if (this.build.style === 'bark') this.speak('你们先打，我这次状态不好。')
        } else this.finish(false)
      }
    }
  }
  private damage(e: Enemy, power: number, stun = 0, knock = 0, wave = false) {
    if (e.hp <= 0 || this.result) return
    const b = this.build
    const crit = Math.random() < b.crit
    const shield = e.kind === 7 && e.stun <= 0 && Math.cos(e.dir - angle(e, this.player)) > 0.32
    const value = Math.max(
      1,
      Math.round(
        power *
          (crit ? b.critical : 1) *
          (shield ? 0.38 : 1) *
          ((e.boss || e.elite) && b.relics.includes('ring') ? 1.45 : 1),
      ),
    )
    this.damageDone += Math.min(value, Math.ceil(e.hp))
    e.hp -= value
    e.hurt = 0.105
    if (!e.boss) e.stun = Math.max(e.stun, stun * (e.elite ? 0.45 : 1))
    if (knock && !e.boss) {
      const d = angle(this.player, e)
      const f = knock * (e.kind === 2 || e.elite ? 0.24 : 1)
      e.vx = Math.cos(d) * f
      e.vy = Math.sin(d) * f
    }
    if (crit || this.effects.length < 36 || e.boss)
      this.fx(
        'text',
        { x: e.x, y: e.y - e.r },
        crit ? '#ffd444' : shield ? '#82bcf5' : '#fffcdd',
        crit ? 21 : 15,
        String(value),
        0.4,
      )
    if (e.hp <= 0) {
      this.personalKills++
      for (const g of this.party) g.kills++
      this.fx('sparks', e, e.boss ? '#ffd155' : '#ff737a', e.r * 1.7)
      if (this.drops.length > 440) {
        const oldest = this.drops.shift()!
        this.drops[0].xp += oldest.xp
        this.drops[0].coins += oldest.coins
      }
      this.drops.push({
        ...pos(e),
        xp: (e.boss ? 18 : e.elite ? 7 : 1) * (this.frenzy > 0 ? 2 : 1),
        coins: e.boss ? 24 : e.elite ? 12 : Math.random() < 0.22 + b.luck * 0.001 ? 1 : 0,
      })
      if (e.kind === 5 && this.enemies.length < 155) {
        for (const side of [-1, 1]) {
          const child = this.spawn(0, { x: e.x + side * 24, y: e.y })
          child.r = 10
          child.hp = child.max *= 0.45
          child.stun = 0.3
        }
      }
      if (e.elite || e.boss) {
        for (const g of this.party)
          if (g.alive) {
            g.money += 10
            g.pendingRelics++
            g.build.heal(g.build.max * 0.2)
          }
        this.say('击败' + (e.boss ? enemyNames[e.kind] : '精英') + ' · 奖励遗物')
        if (e.boss) {
          for (const g of this.party) g.bosses++
          this.sound.push('bell')
        }
      }
      if (e.kind === 10) {
        if (this.coop) this.center.win = true
        else this.finish(true)
      }
    }
    if (wave && crit && b.form === '精神攻击') {
      this.ring(e, 90, '#ffc647')
      this.splash(e, 90, power * 0.7, 0, 0)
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
    if (this.shots.length > 330) return
    this.shots.push({ ...pos(p), type, dir, speed, power, hits, life, enemy, age: 0, stun, hit: new Set() })
  }
  private mainAttack() {
    const b = this.build,
      p = this.player
    const power = b.power * (1 + (b.main - 1) * 0.35)
    this.fired++
    if (b.style === 'bark') {
      const king = b.form === '狗王降临'
      const gold = b.grades > 0 || king || ++this.dry >= 8 || Math.random() < 0.15 + b.talents[3] * 0.1
      this.bark = 0.4
      if (gold) {
        this.dry = 0
        const lines = this.hero.quotes
        if (this.speech <= 0 || (king && this.speech < 2)) {
          this.lastQuote =
            this.lastQuote < 0
              ? 0
              : (this.lastQuote + 1 + Math.floor(Math.random() * (lines.length - 1))) % lines.length
          this.speak(lines[this.lastQuote])
        }
      }
      if (this.elapsed - this.lastBark > 0.22) {
        this.sound.push(gold ? 'gold' : 'bark')
        this.lastBark = this.elapsed
      }
      const count = 1 + b.talents[2] + (king ? 2 : b.form === '狂犬模式' ? 1 : 0)
      for (let i = 0; i < count; i++)
        this.waves.push({
          ...pos(p),
          radius: b.radius * (gold ? 1.5 : 1),
          age: -0.17 * i,
          power: power * (gold ? 2 : 1),
          gold,
          hit: new Set(),
        })
      if (b.form === '全校通报批评' && this.fired % 3 === 0) {
        const target = this.closest(p)
        if (target) {
          target.marked = 1
          this.fx('text', target, '#ffd950', 20, '点名！', 0.8)
        }
        this.ring(p, 640)
        for (const e of this.enemies) this.damage(e, power * (e === target ? 3 : 1))
      }
      return
    }
    const e = this.closest(p, undefined, 640 * (1 + 0.2 * b.talents[0]))
    if (!e) return
    this.facing = e.x < p.x ? -1 : 1
    const burst = b.style === 'burst'
    const strong = burst && (this.fired % 5 === 0 || b.form === '无限笔芯')
    const count =
      1 +
      b.talents[2] +
      (b.frenzy > 0 ? 2 : 0) +
      (b.form === '满分答卷'
        ? 2
        : b.form === '空中接力'
          ? 1
          : ['千机连弩', '篮下霸主'].includes(b.form)
            ? 3
            : 0)
    for (let i = 0; i < count; i++) {
      const dir = angle(p, e) + (i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.12)
      this.shot(
        burst ? 'orb' : 'hoop',
        p,
        dir,
        power * (strong ? 2 : 1),
        burst ? 620 : 455,
        (burst
          ? 1 + (strong ? 3 : 0) + (b.form === '满分答卷' ? 3 : 0)
          : 4 + (b.form === '空中接力' ? 4 : 0)) + b.talents[3],
        (burst ? 1.1 : 2.4) * (1 + b.talents[0] * 0.2),
        b.talents[4] * 0.4,
      )
    }
    this.sound.push('throw')
  }
  private fireWeapon(k: Weapon, n: number) {
    const b = this.build,
      p = this.player
    const evolved = !!b.forms[k],
      power = b.power * (1 + (n - 1) * 0.4),
      target = this.closest(p)
    const dir = target ? angle(p, target) : this.aim
    switch (k) {
      case 'chalk':
        if (target)
          for (let i = 0; i < n; i++)
            this.shot(
              k,
              p,
              dir + (i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.115),
              power,
              evolved ? 820 : 510,
              evolved ? 3 : 1,
            )
        return evolved ? 0.18 : 0.64
      case 'ball':
        if (target)
          this.shot(k, p, dir, power, evolved ? 700 : 380, 2 + n + (evolved ? 8 : 0), evolved ? 6 : 3)
        return 1.55
      case 'shoe':
        for (let i = 0; i < (evolved ? 5 : 1); i++)
          this.shot(k, p, dir + (i * TAU) / 5, power, 480, 128, 1.5)
        return 1.85
      case 'lunch':
        this.zone('venom', p, (evolved ? 128 : 76) * b.reach, 4.5, power * 0.62)
        return 2.45
      case 'gaze': {
        const enemies = this.enemies.filter((e) => e.hp > 0 && dist(p, e) < 650).sort((a, b) => b.hp - a.hp)
        for (const v of enemies.slice(0, evolved ? 3 : 1)) this.zone('lock', v, 26, 2.3, power * 0.65, v)
        return 3.2
      }
      case 'phone': {
        const skip = new Set<number>()
        let last: Point = p
        for (let i = 0; i < (n + 3) * (evolved ? 2 : 1); i++) {
          const next = this.closest(last, skip, 390)
          if (!next) break
          this.fx('line', last, '#82faff', 4, '', 0.22, next)
          this.damage(next, power, evolved ? 0.95 : 0.38)
          skip.add(next.id)
          last = next
        }
        return 2.15
      }
      case 'radio':
        this.ring(p, 750, '#8bfff3')
        this.splash(p, 920, power * (evolved ? 3 : 1.5), 0.28, 280)
        return evolved ? 2.7 : 5.4
      default:
        return 1
    }
  }
  private attack(dt: number) {
    const b = this.build
    this.nextFire -= dt
    if (this.alive && this.nextFire <= 0) {
      this.mainAttack()
      this.nextFire += b.interval
    }
    for (const k of this.alive ? keys(b.weapons) : []) {
      const n = b.weapons[k]!
      if (k === 'book') {
        const second = !!b.forms.book
        this.bookAngle += dt * (second ? 4.2 : 2.65) * b.rate
        this.books.length = 0
        this.bookCD -= dt
        for (let i = 0; i < (n + 1) * (second ? 2 : 1); i++) {
          const outer = i > n
          const p = at(
            this.player,
            (i * TAU) / (n + 1) + (outer ? -1 : 1) * this.bookAngle,
            (outer ? 126 : 80) * b.reach,
          )
          this.books.push(p)
          if (this.bookCD <= 0) this.splash(p, 24, b.power * (1 + n * 0.32), 0, 80)
        }
        if (this.bookCD <= 0) this.bookCD = 0.14
      } else {
        let cd = (this.timers[k] ?? 0) - dt
        if (cd <= 0) cd += this.fireWeapon(k, n) / b.rate
        this.timers[k] = cd
      }
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]
      w.age += dt
      if (w.age < 0) continue
      const size = w.radius * (1 - (1 - Math.min(1, w.age / 0.48)) ** 2)
      for (const e of this.enemies) {
        if (e.hp <= 0 || w.hit.has(e.id) || dist(e, w) > size + e.r) continue
        w.hit.add(e.id)
        this.damage(e, w.power, b.talents[4] * 0.4, 230, true)
      }
      if (w.age > 0.59) this.waves.splice(i, 1)
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]
      s.age += dt
      s.life -= dt
      if (s.type === 'shoe' && s.age >= 0.55) {
        if (s.age - dt < 0.55) s.hit.clear()
        s.dir = angle(s, this.player)
        s.speed = 650
        if (dist(s, this.player) < 22) s.life = 0
      }
      const steps = Math.ceil((dt * s.speed) / 14)
      for (let step = 0; step < steps && s.life > 0; step++) {
        Object.assign(s, at(s, s.dir, (s.speed * dt) / steps))
        if (s.enemy) {
          for (const g of this.party)
            if (g.alive && dist(s, g.player) < 21) {
              g.hitPlayer(s.power)
              s.life = 0
              break
            }
          continue
        }
        for (const e of this.enemies) {
          if (e.hp <= 0 || s.hit.has(e.id) || dist(s, e) > e.r + 9) continue
          s.hit.add(e.id)
          this.damage(e, s.power, s.stun, 70)
          if (s.type === 'hoop' && b.form === '震场灌篮') {
            this.ring(e, 100)
            this.splash(e, 100, s.power * 0.72)
          }
          if (--s.hits <= 0) {
            s.life = 0
            break
          }
          if (s.type === 'ball' || s.type === 'hoop') {
            const next = this.closest(s, s.hit, 480)
            if (next) s.dir = angle(s, next)
            else s.life = 0
            break
          }
        }
      }
      if (s.life <= 0) this.shots.splice(i, 1)
    }
  }
  activate() {
    const b = this.build,
      p = this.player
    if (this.result || this.menu || b.skillCD > 0) return
    b.skillCD = b.cooldown
    this.sound.push('cast')
    this.say(b.skill, 1.3)
    if (b.alt) {
      b.heal(b.max * 0.3)
      this.invincible = 3
      for (const s of this.shots) if (s.enemy) s.life = 0
      this.ring(p, 245, '#54ffba')
    } else if (b.style === 'bark') {
      this.speak(this.hero.quotes[this.hero.quotes.length - 1])
      this.fx('score', p, '#ffd85d', 70, '700', 1.3)
      this.ring(p, 780)
      this.splash(p, 920, b.power * 8, 2.8, 310)
      b.frenzy = 5
      for (const e of this.enemies) if (e.boss) e.cd += 2.8
    } else {
      const ranged = b.style === 'burst'
      const count = ranged ? 32 : 6
      this.speak(pick(this.hero.quotes))
      for (let i = 0; i < count; i++)
        this.shot(ranged ? 'orb' : 'hoop', p, (i * TAU) / count, b.power * 3, 490, 10, 2.5)
      if (ranged) b.frenzy = 6
      else {
        this.splash(p, 290, b.power * 6, 2.5, 260)
        this.ring(p, 290)
      }
    }
    this.nextFire = Math.min(this.nextFire, 0.1)
  }
  dash(move: Move) {
    const b = this.build
    if (this.menu || this.result || b.dashCD > 0) return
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
        this.locations,
        this.aim,
        wasDashing ? Math.min(dt, this.dashing) * 865 : speed * dt,
      )
      if (wasDashing) this.fx('line', p, '#7fffd7', 15, '', 0.22, next)
      Object.assign(p, next)
    }
    this.dashing = Math.max(0, this.dashing - dt)
    if (wasDashing && !this.dashing && b.style === 'rebound') {
      this.ring(p, 115)
      this.splash(p, 115, b.power * 2, 0.7)
    }
    this.near = this.locations.findIndex((q, i) => i < 7 && dist(q, p) < 95)
    if (this.target >= 0 && dist(p, this.locations[this.target]) < 70) this.target = -1
  }
  private brain(e: Enemy, d: number) {
    const k = e.kind,
      p = this.player
    if (e.boss && e.hp <= e.max / 2 && !e.second) {
      e.second = true
      e.cd = 0.25
      this.say(enemyNames[k] + '进入第二阶段！')
      for (let j = 0; j < 6; j++) this.spawn(j % 2 ? 1 : 7, at(e, (j * TAU) / 6, 105))
    }
    if (e.cd > 0 || d > 565) return
    const dir = angle(e, p)
    if (k === 1 || k === 8) {
      this.zone('rush', e, e.boss ? 49 : 23, 0.75, e.boss ? 34 : 19, e, dir)
      e.stun = 0.75
      e.cd = e.boss ? 3.9 : 4.7
      if (k === 8 && e.second) this.zone('fire', p, 105, 1, 37, e)
    } else if (k === 3) {
      this.shot('enemy', e, dir, 18, 184, 1, 3.2, 0, true)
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
            if (this.build.forms.lunch) e.slow = 0.7
          }
        a.cd = 0.45
      }
      if (a.life > 0) continue
      if (a.type === 'rush' && owner) {
        owner.charge = 0.39
        owner.dir = a.dir
      }
      if (a.type === 'fire' || a.type === 'blast') {
        this.ring(a, a.r, '#ff4f67')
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
      if (d > 880 && !e.boss && !e.elite) {
        Object.assign(e, this.spawnPoint())
        continue
      }
      e.cd -= dt
      e.hurt -= dt
      e.stun -= dt
      e.slow -= dt
      e.marked -= dt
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
          (this.frenzy > 0 ? 1.5 : 1) *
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
      inWorld(e, e.r)
      if (e.stun <= 0 && e.hurt <= 0)
        for (const g of this.party)
          if (g.alive && dist(e, g.player) < e.r + 13) {
            g.hitPlayer((e.boss ? 37 : e.elite ? 30 : e.kind === 2 ? 24 : 14) + this.elapsed * 0.012, e)
            if (!e.boss) {
              e.vx = -Math.cos(e.dir) * 480
              e.vy = -Math.sin(e.dir) * 480
            }
          }
    }
  }
  private collect(dt: number) {
    const b = this.build
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i],
        d = dist(drop, this.player)
      if (d > b.pickup) continue
      if (d > 22) {
        const t = Math.min(1, (dt * 560) / d)
        drop.x += (this.player.x - drop.x) * t
        drop.y += (this.player.y - drop.y) * t
        continue
      }
      for (const g of this.party)
        if (!g.departed && g.down >= 0) {
          g.xp += drop.xp * (1 + 0.2 * b.item('notebook'))
          g.money += drop.coins * (g.build.relics.includes('wallet') ? 2 : 1)
        }
      if (drop.coins)
        this.fx(
          'text',
          drop,
          '#ffd755',
          16,
          '+' + drop.coins * (b.relics.includes('wallet') ? 2 : 1) + ' 金',
          0.6,
        )
      this.drops.splice(i, 1)
    }
  }
  private timersTick(dt: number) {
    this.elapsed += dt
    const b = this.build
    for (const key of ['dashCD', 'skillCD', 'fast', 'grades', 'frenzy'] as const)
      b[key] = Math.max(0, b[key] - dt)
    for (const key of [
      'bark',
      'flash',
      'speech',
      'notice',
      'invincible',
      'exercise',
      'horde',
      'frenzy',
    ] as const)
      this[key] = Math.max(0, this[key] - dt)
    if (this.elapsed >= this.nextHeal) {
      this.nextHeal += 5
      if (this.alive && b.relics.includes('bottle')) b.heal(b.max * 0.03)
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i]
      fx.age += dt
      if (fx.age >= fx.life) this.effects.splice(i, 1)
    }
  }
  // Only the server calls this. Advance shared systems exactly once per tick.
  tickParty(inputs: Move[], dt: number) {
    if (this.center !== this || !this.coop) throw new Error('Invalid arena')
    const live = this.party.filter((g) => g.alive)
    const hasBark = live.some((g) => g.build.style === 'bark')
    const hasBurst = live.some((g) => g.build.style === 'burst')
    for (const [i, g] of this.party.entries()) {
      g.timersTick(dt)
      g.build.squadRate = hasBark && hasBurst && g.build.style !== 'rebound' ? 1.2 : 1
      if (g.alive) g.move(inputs[i], dt)
    }
    this.schedule(dt)
    for (const g of this.party) {
      if (g !== this) {
        g.phase = this.phase
        g.danger = this.danger
        g.exercise = this.exercise
        g.frenzy = this.frenzy
        g.horde = this.horde
        g.challenge = this.challenge
        g.build.fast = this.build.fast
        if (g.build.style === 'bark') g.build.grades = this.build.grades
      }
      if (!g.alive) g.nextFire = 0.5
      g.attack(dt)
      g.hazards(dt)
    }
    this.combo(live)
    this.chase(dt)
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
      if (g.alive) g.nextMenu()
    }
  }
  private combo(live: Game[]) {
    const barks = live.filter((g) => g.build.style === 'bark')
    if (!barks.length) return
    if (barks.length === 4 && this.elapsed >= this.nextChorus) {
      this.nextChorus = this.elapsed + 30
      for (const g of barks) {
        g.say('犬吠交响曲！')
        g.ring(g.player, 740)
        for (const enemy of this.enemies) g.damage(enemy, g.build.power * 5, 1.8)
      }
    }
    const radius = (w: Wave) => w.radius * (1 - (1 - Math.min(1, w.age / 0.48)) ** 2)
    for (const [i, g] of barks.entries())
      for (const wave of g.waves) {
        if (wave.age < 0) continue
        const r = radius(wave)
        for (const mate of live)
          if (mate !== g)
            for (const shot of mate.shots) {
              if (
                shot.resonated ||
                !['ball', 'hoop'].includes(shot.type) ||
                Math.abs(dist(shot, wave) - r) > 45
              )
                continue
              shot.resonated = true
              mate.ring(shot, 108)
              mate.splash(shot, 108, shot.power * 1.6, 0.3)
            }
        if (wave.resonated) continue
        for (const mate of barks.slice(i + 1)) {
          const other = mate.waves.find((w) => !w.resonated && w.age >= 0 && dist(w, wave) <= radius(w) + r)
          if (!other) continue
          wave.resonated = other.resonated = true
          const p = { x: (wave.x + other.x) / 2, y: (wave.y + other.y) / 2 }
          g.ring(p, 176, '#ec91ff')
          g.splash(p, 176, (wave.power + other.power) * 0.6, 0.35)
          break
        }
      }
  }
  tick(move: Move, dt: number) {
    if (this.result || this.menu) return
    this.timersTick(dt)
    this.move(move, dt)
    this.schedule(dt)
    this.attack(dt)
    this.hazards(dt)
    this.chase(dt)
    if (!this.result) {
      this.collect(dt)
      this.nextMenu()
    }
  }
}
