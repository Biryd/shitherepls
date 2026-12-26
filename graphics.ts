import type { Drop, FX } from './game'

export const presets = {
  极简: { own: 30, ally: 5, particles: 0, numbers: 0, shake: 0, brightness: 60, stack: true },
  均衡: { own: 60, ally: 20, particles: 1, numbers: 1, shake: 1, brightness: 75, stack: true },
  华丽: { own: 100, ally: 55, particles: 2, numbers: 2, shake: 2, brightness: 95, stack: true },
}
export type Graphics = typeof presets.均衡
const key = 'campus-graphics-v1'
export const graphics: Graphics = { ...presets.均衡 }
try {
  const saved = JSON.parse(
    typeof window === 'undefined' ? '{}' : (window.localStorage.getItem(key) ?? '{}'),
  )
  for (const k of ['own', 'ally', 'particles', 'numbers', 'shake', 'brightness'] as const) {
    const max = ['own', 'ally', 'brightness'].includes(k) ? 100 : 2
    if (Number.isInteger(saved[k]) && saved[k] >= (k === 'brightness' ? 40 : 0) && saved[k] <= max)
      graphics[k] = saved[k]
  }
  if (typeof saved.stack === 'boolean') graphics.stack = saved.stack
} catch {}
export function saveGraphics() {
  try {
    localStorage.setItem(key, JSON.stringify(graphics))
  } catch {}
}

// Only cluster the sprites. The server still owns every pickup, even with different settings across players.
export function displayDrops(drops: Drop[], stack: boolean) {
  if (!stack) return drops
  const groups: Drop[] = []
  for (const d of drops) {
    const near = groups.find(
      (a) => !!a.coins === !!d.coins && (a.x - d.x) ** 2 + (a.y - d.y) ** 2 < 76 ** 2,
    )
    if (!near) groups.push({ ...d })
    else {
      near.xp += d.xp
      near.coins += d.coins
    }
  }
  return groups
}
export function visibleDamage(effects: FX[], mode: number) {
  const visible = new Set<FX>(effects.filter((f) => f.damage === 'hurt' && !f.ally).slice(-12))
  for (let i = effects.length - 1; i >= 0 && visible.size < 12; i--) {
    const f = effects[i]
    if (f.ally || !f.damage) continue
    if (f.damage === 'hurt' || mode === 2 || (mode === 1 && f.damage === 'crit')) visible.add(f)
  }
  return visible
}
