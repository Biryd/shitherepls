import {
  courses,
  keys,
  passives,
  recipes,
  relics,
  weapons,
  type Weapon,
  type Passive,
  type Relic,
  type Hero,
} from './content'
import { alternate, type Profile } from './progress'
export type Option = { name: string; note: string; tag: string; apply: () => void; disabled?: boolean }
export const opt = (
  name: string,
  note: string,
  tag: string,
  apply: () => void,
  disabled = false,
): Option => ({ name, note, tag, apply, disabled })
export const masteryNames = { bark: '狗王降临', burst: '千机连弩', rebound: '篮下霸主' }
export class Build {
  squadRate = 1
  weapons: Partial<Record<Weapon, number>> = {}
  items: Partial<Record<Passive, number>> = {}
  relics: Relic[] = []
  talents = [0, 0, 0, 0, 0, 0, 0]
  forms: Record<string, string> = {}
  history: string[] = []
  main = 1
  bonusPower = 0
  bonusLife = 0
  hp: number
  frenzy = 0
  fast = 0
  grades = 0
  skillCD = 0
  dashCD = 0
  readonly style
  readonly alt
  readonly bond
  constructor(
    readonly hero: Hero,
    readonly p: Profile,
  ) {
    this.style = hero.style
    this.alt = alternate(p, hero)
    this.bond = p.awards.includes(7)
    this.hp = this.max
  }
  item(k: Passive) {
    return this.items[k] ?? 0
  }
  get max() {
    return (
      Math.round(this.hero.hp * (this.style === 'bark' ? 1.3 : 1)) +
      this.p.perks[0] * 8 +
      this.talents[5] * 25 +
      this.bonusLife
    )
  }
  get power() {
    return (this.hero.power + this.p.perks[1] + this.bonusPower) * (1 + 0.18 * this.item('pepper'))
  }
  get armor() {
    return this.hero.defense + this.item('uniform') * 4 + this.talents[6] * 3
  }
  get speed() {
    return (
      this.hero.speed *
      2.25 *
      (this.style === 'bark' ? 0.9 : 1) *
      (1 + 0.15 * this.item('shoes') + 0.03 * this.p.perks[2] + (this.fast > 0 ? 0.5 : 0))
    )
  }
  get luck() {
    return this.hero.luck + this.p.perks[3] * 4 + this.item('cheat') * 15
  }
  get crit() {
    return (this.hero.crit + 8 * this.item('glasses') + (this.form === '精神攻击' ? 25 : 0)) / 100
  }
  get critical() {
    return this.relics.includes('star') ? 2.4 : 1.5
  }
  get reach() {
    return 1 + 0.18 * this.item('horn')
  }
  get pickup() {
    return 98 + this.item('magnet') * 50
  }
  get rate() {
    return (
      this.squadRate * (1 + 0.15 * this.item('drink')) * (this.frenzy > 0 && this.style === 'bark' ? 3 : 1)
    )
  }
  get form() {
    return this.forms[this.style]
  }
  get title() {
    return this.form ?? this.hero.weapon
  }
  get radius() {
    return (
      156 *
      this.reach *
      (1 + this.talents[0] * 0.2) *
      (this.form === '全校广播' || this.form === '全校通报批评' ? 2 : 1)
    )
  }
  get interval() {
    const base = this.style === 'bark' ? 1.5 : this.style === 'burst' ? 0.37 : 0.83
    const boost = ['狂犬模式', '无限笔芯', '狗王降临', '千机连弩', '篮下霸主'].includes(this.form) ? 2 : 1
    return Math.max(0.105, (base * 0.85 ** this.talents[1]) / (boost * this.rate))
  }
  get skill() {
    return this.alt ? this.hero.alternate : this.hero.skill
  }
  get skillText() {
    return this.alt ? '恢复 30% 生命，清除飞弹，获得 3 秒无敌。冷却 40 秒。' : this.hero.skillText
  }
  get cooldown() {
    return (
      (this.alt ? 40 : this.style === 'bark' ? 45 : this.style === 'burst' ? 30 : 28) *
      (this.relics.includes('clock') ? 0.7 : 1)
    )
  }
  get dashTime() {
    return this.style === 'burst' ? 2.1 : 2.8
  }
  heal(n: number) {
    this.hp = Math.min(this.max, this.hp + Math.round(n))
  }
  evolve(key: string, name: string) {
    this.forms[key] = name
    this.history.push(name)
  }
  evolutions() {
    const result: Option[] = []
    for (const [key, item, name, note] of recipes) {
      if (this.forms[key] || !this.item(item)) continue
      if (key === this.style ? this.main < 5 : (this.weapons[key as Weapon] ?? 0) < 4) continue
      result.push(opt(name, note + ' · ' + passives[item][0], '进化', () => this.evolve(key, name)))
    }
    if (this.form === '全校广播' && this.weapons.gaze) {
      result.unshift(
        opt('全校通报批评', '保留广播，融合凝视。全屏冲击对被点名者造成三倍伤害。', '融合', () => {
          this.evolve(this.style, '全校通报批评')
          delete this.weapons.gaze
          delete this.forms.gaze
        }),
      )
    }
    if (!this.form && this.main === 5 && (this.p.kills[this.hero.id] ?? 0) >= 500) {
      result.push(
        opt(
          masteryNames[this.style],
          this.style === 'bark' ? '连续三重巨型声波，连发凡尔赛语录' : '主武器射速翻倍，额外投射物 +3',
          '熟练',
          () => this.evolve(this.style, masteryNames[this.style]),
        ),
      )
    }
    return result
  }
  traits() {
    if (this.style === 'bark') return courses
    return [
      ['远投训练', '射程 +20%'],
      ['快速出手', '主武器间隔缩短 15%'],
      ['多重发射', '主武器 +1 发'],
      ['强力穿透', '额外穿透或弹射 1 次'],
      ['震荡', '附加 0.4 秒眩晕'],
      ['强健', '生命上限 +25'],
      courses[6],
    ]
  }
  pool() {
    const result: Option[] = []
    if (this.main < 5)
      result.push(
        opt(
          this.hero.weapon + ' Lv.' + (this.main + 1),
          '主武器伤害提高 35% 初始值，5 级可进化',
          '主武',
          () => this.main++,
        ),
      )
    this.traits().forEach(([name, note], i) => {
      if (this.talents[i] >= [3, 4, 2, 3, 3, 3, 3][i]) return
      result.push(
        opt(name, note, '专属', () => {
          this.talents[i]++
          if (i === 5) this.heal(25)
          if (i === 6) this.heal(20)
        }),
      )
    })
    for (const k of keys(weapons)) {
      const n = this.weapons[k] ?? 0
      if (
        n >= 4 ||
        (!n && keys(this.weapons).length >= 4) ||
        (k === 'gaze' && this.form === '全校通报批评')
      )
        continue
      if (['radio', 'phone'].includes(k) && !this.p.owned.includes(k)) continue
      const [name, note] = weapons[k]
      result.push(
        opt(
          name + (n ? ' Lv.' + (n + 1) : ''),
          note + (n ? '，伤害提升' : ''),
          n ? '武器' : '新武器',
          () => (this.weapons[k] = n + 1),
        ),
      )
    }
    for (const k of keys(passives)) {
      const n = this.item(k)
      if (n >= 3 || (!n && keys(this.items).length >= 5)) continue
      const [name, note] = passives[k]
      const targets = recipes
        .filter(([w, p]) => p === k && !this.forms[w] && (w === this.style || this.weapons[w as Weapon]))
        .map((row) => row[2])
      result.push(
        opt(
          name + (n ? ' Lv.' + (n + 1) : ''),
          note + (targets.length ? ' · 可合成' + targets.join(' / ') : ''),
          targets.length ? '搭配' : '道具',
          () => (this.items[k] = n + 1),
        ),
      )
    }
    return result
  }
  supplies() {
    return [
      opt('急救包', '恢复 35% 生命', '补给', () => this.heal(this.max * 0.35)),
      opt('力量训练', '攻击力 +3', '训练', () => (this.bonusPower += 3)),
      opt('体能训练', '生命上限 +20，恢复 20 点', '训练', () => {
        this.bonusLife += 20
        this.heal(20)
      }),
    ]
  }
  relicChoices() {
    if (this.relics.length >= 3) return []
    return keys(relics)
      .filter((k) => !this.relics.includes(k))
      .map((k) => opt(relics[k][0], relics[k][1], '遗物', () => this.relics.push(k)))
  }
  choices() {
    const evo = this.evolutions()
    const pool = this.pool()
    const out: Option[] = []
    function take(options: Option[]) {
      if (!options.length || out.length >= 3) return
      const o = options[Math.floor(Math.random() * options.length)]
      out.push(o)
      const i = pool.indexOf(o)
      if (i !== -1) pool.splice(i, 1)
    }
    // 同一主武器有互斥路线，候选同时出现时让玩家自行决定。
    // 同时满足四条以上配方时，刷新也能抽到靠后的熟练进化。
    if (evo.length > 3) evo.push(...evo.splice(0, Math.floor(Math.random() * evo.length)))
    out.push(...evo.slice(0, 3))
    if (this.main === 1 && keys(this.weapons).length === 0) take(pool.filter((o) => o.tag === '新武器'))
    if (Math.random() < 0.015 + this.luck * 0.0015) take(this.relicChoices())
    if (Math.random() < 0.55) take(pool.filter((o) => o.tag === '主武' || o.tag === '搭配'))
    if (Math.random() < 0.6) take(pool.filter((o) => o.tag === '武器' || o.tag === '新武器'))
    if (this.hp < this.max * 0.5 && Math.random() < 0.6) take([this.supplies()[0]])
    while (out.length < 3 && pool.length) take(pool)
    for (const o of this.supplies())
      if (out.length < 3 && !out.some((row) => row.name === o.name)) out.push(o)
    return out
  }
}
