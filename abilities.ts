import { cores, keys, pick, stats, weapons, type Hero, type Tag, type Weapon } from './content'
export type Item = { id: Weapon; tier: number; locked?: boolean }
export const pool = (h: Hero) =>
  keys(weapons).filter((k) => weapons[k][1] === 'all' || weapons[k][1] === h.style)
export const price = (item: Item) => Math.round(weapons[item.id][3] * [1, 1.85, 3.45, 6.6][item.tier])
export const worth = (item: Item) => Math.floor(price(item) * 0.5)
export type Funds = { money: number; xp: number }
export class Build {
  main = 1
  path = -1
  gear: Item[] = []
  offers: (Item | null)[] = []
  ranks: number[] = stats.map(() => 0)
  revision = 0
  refreshes = 0
  hp = 150
  frenzy = 0
  dashCD = 0
  legendary = false
  constructor(readonly hero: Hero) {}
  get style() {
    return this.hero.style
  }
  get core() {
    return cores[this.style]
  }
  get title() {
    return this.main === 10 ? this.core.levels[9].split(' · ')[0] : this.hero.weapon
  }
  get mainCost() {
    return 12 + this.main * 6
  }
  get refreshCost() {
    return 5 + this.refreshes * 3
  }
  count(tag: Tag) {
    return this.gear.reduce(
      (n, w) => n + (weapons[w.id][2] === tag ? (w.tier === 3 ? 2 : 1) : 0),
      Number(this.core.tag === tag),
    )
  }
  value(i: number) {
    return this.ranks[i] * stats[i][1]
  }
  cost(i: number) {
    return stats[i][2] + Math.ceil(this.ranks[i] * stats[i][2] * 0.76)
  }
  get max() {
    return 150 + this.value(0) + (this.count('体育') >= 2 ? 20 : 0)
  }
  get moveBoost() {
    return this.value(6) + (this.count('体育') >= 4 ? 15 : 0)
  }
  get speed() {
    return 207 * (1 + this.moveBoost / 100)
  }
  get damage() {
    return (
      this.value(2) +
      (this.count('声波') >= 4 ? 25 : 0) +
      (this.count('科技') >= 4 ? 25 : 0) +
      (this.style === 'burst'
        ? this.moveBoost
        : this.style === 'rebound'
          ? Math.floor(this.max / 10) * 2
          : 0)
    )
  }
  get power() {
    return 18 * (1 + this.damage / 100)
  }
  get rate() {
    return 1 + (this.value(3) + (this.count('科技') >= 2 ? 10 : 0) + (this.frenzy > 0 ? 50 : 0)) / 100
  }
  get crit() {
    return (5 + this.value(4) + (this.count('学习') >= 4 ? 15 : 0)) / 100
  }
  get critical() {
    return 1.5 + this.value(5) / 100
  }
  get armor() {
    return 4 + this.value(7) + (this.count('近战') >= 2 ? 3 : 0)
  }
  get reach() {
    return 1 + (this.value(9) + (this.count('声波') >= 2 ? 10 : 0)) / 100
  }
  get pickup() {
    return 100 + this.value(10)
  }
  get luck() {
    return this.value(11)
  }
  get drain() {
    return (this.value(12) + (this.count('近战') >= 4 ? 5 : 0)) / 100
  }
  get dashTime() {
    return 2.15
  }
  heal(n: number) {
    this.hp = Math.min(this.max, this.hp + n)
  }
  summary() {
    return [
      this.max,
      this.value(1),
      this.damage,
      Math.round(this.rate * 100 - 100),
      Math.round(this.crit * 100),
      Math.round(this.critical * 100),
      this.moveBoost,
      this.armor,
      this.value(8),
      Math.round(this.reach * 100 - 100),
      this.pickup,
      this.luck,
      Math.round(this.drain * 100),
    ]
  }
  private roll(wave: number) {
    const allowed = pool(this.hero)
    const exclusive = allowed.filter((k) => weapons[k][1] !== 'all')
    this.offers = Array.from({ length: 6 }, (_, i) => {
      if (this.offers[i]?.locked) return this.offers[i]
      const r = Math.random() * 100 - this.luck * 0.1
      const tier =
        i === 0 ? 0 : wave >= 12 && r < 2 ? 3 : wave >= 6 && r < 8 ? 2 : wave >= 2 && r < 13 + wave ? 1 : 0
      return { id: pick(i < 4 ? exclusive : allowed), tier }
    })
    this.revision++
  }
  stock(wave: number) {
    this.refreshes = 0
    this.roll(wave)
  }
  match(item: Item, except = -1) {
    return item.tier === 3
      ? -1
      : this.gear.findIndex((v, i) => i !== except && v.id === item.id && v.tier === item.tier)
  }
  // Never take a price, quality or weapon ID from the browser.
  trade(wallet: Funds, wave: number, op: string, i: number) {
    if (!Number.isSafeInteger(i) || i < 0 || i >= stats.length) return false
    const oldMax = this.max
    const spend = (n: number) => {
      if (wallet.money < n) return false
      wallet.money -= n
      return true
    }
    const item = this.offers[i],
      slot = this.gear[i]
    switch (op) {
      case 'stat':
        if (this.ranks[i] >= stats[i][3] || wallet.xp < this.cost(i)) return false
        wallet.xp -= this.cost(i)
        this.ranks[i]++
        break
      case 'main':
        if (this.main >= 10 || !spend(this.mainCost)) return false
        this.main++
        break
      case 'path':
        if (this.main < 4 || this.path >= 0 || i >= this.core.paths.length) return false
        this.path = i
        break
      case 'refresh':
        if (this.offers.every((w) => w?.locked) || !spend(this.refreshCost)) return false
        this.refreshes++
        this.roll(wave)
        return true
      case 'lock':
        if (!item) return false
        item.locked = !item.locked
        break
      case 'buy': {
        if (!item) return false
        const match = this.match(item)
        if ((this.gear.length >= 5 && match < 0) || !spend(price(item))) return false
        if (this.gear.length < 5) this.gear.push({ id: item.id, tier: item.tier })
        else this.gear[match].tier++
        this.offers[i] = null
        break
      }
      case 'upgrade':
        if (!slot || slot.tier >= 3 || !spend(price(slot))) return false
        slot.tier++
        break
      case 'merge': {
        if (!slot) return false
        const other = this.match(slot, i)
        if (other < 0) return false
        slot.tier++
        this.gear.splice(other, 1)
        break
      }
      case 'sell':
        if (!slot) return false
        wallet.money += worth(slot)
        this.gear.splice(i, 1)
        break
      default:
        return false
    }
    if (this.gear.some((w) => w.tier === 3)) this.legendary = true
    this.hp = Math.min(this.max, this.hp + Math.max(0, this.max - oldMax))
    this.revision++
    return true
  }
}
