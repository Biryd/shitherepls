import { heroes, medals, type Hero } from './content'

export type Profile = {
  coins: number
  owned: string[]
  kills: Record<string, number>
  quotes: string[]
  awards: number[]
  best: number
  wins: number
  runs: number
  seen: string[]
  favorite: string
  skin: string[]
}
const saveKey = 'campus.v1'
export const fresh = (): Profile => ({
  coins: 0,
  owned: [],
  kills: {},
  quotes: [],
  awards: [],
  best: 0,
  wins: 0,
  runs: 0,
  seen: [],
  favorite: heroes[0].id,
  skin: [],
})
export let persistent = true
export function readProfile(): Profile {
  try {
    const profile: Profile = { ...fresh(), ...JSON.parse(localStorage.getItem(saveKey) ?? '{}') }
    for (const list of [profile.owned, profile.quotes, profile.awards, profile.seen, profile.skin])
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

export type RecordRun = {
  hero: Hero
  kills: number
  elapsed: number
  win: boolean
  bosses: number
  hard: boolean
  cleared: number
  main: number
  legendary: boolean
  quotes: string[]
}
export function settle(p: Profile, r: RecordRun) {
  p.kills[r.hero.id] = (p.kills[r.hero.id] ?? 0) + r.kills
  p.best = Math.max(p.best, r.elapsed)
  p.runs++
  if (r.win) p.wins++
  p.quotes = [...new Set([...p.quotes, ...r.quotes])]
  const goals = [
    r.kills >= 50,
    r.cleared >= 5,
    r.legendary,
    r.main >= 10,
    r.bosses > 0,
    r.win,
    r.win && r.hard,
    Object.values(p.kills).filter((n) => n >= 100).length >= 2,
  ]
  let earned = Math.floor(
    (r.kills / 10 + r.cleared * 4 + r.bosses * 15 + (r.win ? 90 : 0)) * (r.hard ? 1.5 : 1),
  )
  const newAwards: string[] = []
  goals.forEach((done, i) => {
    if (done && !p.awards.includes(i)) {
      p.awards.push(i)
      earned += medals[i][2]
      newAwards.push(medals[i][0])
    }
  })
  p.coins += earned
  return { earned, newAwards }
}
