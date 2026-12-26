import { heroes, medals, type Hero } from './content'

export type Profile = {
  coins: number
  owned: string[]
  perks: number[]
  kills: Record<string, number>
  quotes: string[]
  awards: number[]
  best: number
  wins: number
  runs: number
  seen: string[]
  favorite: string
  skin: string[]
  alt: string[]
}
const saveKey = 'campus.v1'
export const fresh = (): Profile => ({
  coins: 0,
  owned: [],
  perks: [0, 0, 0, 0],
  kills: {},
  quotes: [],
  awards: [],
  best: 0,
  wins: 0,
  runs: 0,
  seen: [],
  favorite: heroes[0].id,
  skin: [],
  alt: [],
})
export let persistent = true
export function readProfile(): Profile {
  try {
    const profile: Profile = { ...fresh(), ...JSON.parse(localStorage.getItem(saveKey) ?? '{}') }
    for (const list of [
      profile.owned,
      profile.perks,
      profile.quotes,
      profile.awards,
      profile.seen,
      profile.skin,
      profile.alt,
    ])
      if (!Array.isArray(list)) return fresh()
    if (!profile.kills || typeof profile.kills !== 'object' || !Number.isFinite(profile.coins))
      return fresh()
    return profile
  } catch {
    persistent = false
    return fresh()
  }
}
export function save(profile: Profile) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(profile))
    persistent = true
  } catch {
    persistent = false
  }
}
export function buy(p: Profile, id: string, cost: number) {
  if (p.coins < cost || p.owned.includes(id)) return false
  p.coins -= cost
  p.owned.push(id)
  return true
}
export const mastered = (p: Profile, h: Hero) => (p.kills[h.id] ?? 0) >= 150
export const alternate = (p: Profile, h: Hero) => mastered(p, h) && p.alt.includes(h.id)
export type RecordRun = {
  hero: Hero
  kills: number
  elapsed: number
  money: number
  win: boolean
  bosses: number
  hard: boolean
  visited: number
  forms: string[]
  quotes: string[]
}
export function settle(p: Profile, run: RecordRun) {
  const { hero, kills, elapsed, money, win, bosses, hard, visited, forms, quotes } = run
  const before = p.kills[hero.id] ?? 0
  p.kills[hero.id] = before + kills
  p.best = Math.max(elapsed, p.best)
  p.runs++
  if (win) p.wins++
  p.seen = [...new Set([...p.seen, ...forms])]
  p.quotes = [...new Set([...p.quotes, ...quotes])]
  const goals = [
    kills >= 50,
    visited >= 5,
    forms.length > 0,
    forms.includes('全校通报批评'),
    bosses > 0,
    win,
    win && hard,
    Object.values(p.kills).filter((n) => n >= 100).length >= 2,
  ]
  const newAwards: string[] = []
  let earned = Math.floor(
    (kills / 8 + elapsed / 8 + money * 0.25 + bosses * 25 + (win ? 100 : 0)) * (hard ? 1.5 : 1),
  )
  goals.forEach((done, i) => {
    if (done && !p.awards.includes(i)) {
      p.awards.push(i)
      earned += medals[i][2]
      newAwards.push(medals[i][0] + ' +' + medals[i][2])
    }
  })
  if (before < 150 && before + kills >= 150) newAwards.push('已解锁主动技能「' + hero.alternate + '」')
  if (before < 500 && before + kills >= 500) newAwards.push('已解锁熟练进化')
  p.coins += earned
  return { earned, newAwards }
}
