import type { Point } from './plan'

// The right vector of each orthographic camera in world coordinates (east, south).
// The bake, foreground sprites, minimap and input all use the same basis.
export const views = [
  { label: '北', prefix: '', c: 1, s: 0, cols: 6, rows: 6 },
  { label: '东', prefix: 'e', c: 0, s: 1, cols: 10, rows: 5 },
  { label: '南', prefix: 's', c: -1, s: 0, cols: 6, rows: 6 },
  { label: '西', prefix: 'w', c: 0, s: -1, cols: 10, rows: 5 },
] as const
export type View = (typeof views)[number]
export const tileSize = 1080
export const north = views[0]
export function turn(view: View, by: number): View {
  return views[(((views.indexOf(view) + by) % 4) + 4) % 4]
}
export function project({ c, s, cols, rows }: View, x: number, y: number, z = 0): Point {
  return [
    Math.round((cols * tileSize) / 2 + 15 * (c * x + s * (y + 40))),
    Math.round((rows * tileSize) / 2 + 9 * (c * (y + 40) - s * x) - 12 * z),
  ]
}
export function worldDirection({ c, s }: View, dx: number, dy: number): Point {
  return [c * dx - s * dy, s * dx + c * dy]
}
export function facing({ c, s }: View, [x, y]: Point) {
  const u = c * x + s * y,
    v = c * y - s * x
  return Math.abs(u) > Math.abs(v) ? (u < 0 ? 'left' : 'right') : v < 0 ? 'up' : 'down'
}
export function camera(view: View, x: number, y: number, w: number, h: number) {
  const left = Math.max(0, Math.min(view.cols * tileSize - w, Math.round(x - w / 2)))
  const top = Math.max(0, Math.min(view.rows * tileSize - h, Math.round(y - h * 0.66)))
  return { left, top }
}
export function tileKeys(view: View, left: number, top: number, w: number, h: number, margin = 50) {
  const keys: string[] = []
  const minX = Math.max(0, Math.floor((left - margin) / tileSize))
  const minY = Math.max(0, Math.floor((top - margin) / tileSize))
  const maxX = Math.min(view.cols - 1, Math.floor((left + w + margin) / tileSize))
  const maxY = Math.min(view.rows - 1, Math.floor((top + h + margin) / tileSize))
  for (let row = minY; row <= maxY; row++)
    for (let col = minX; col <= maxX; col++) keys.push(view.prefix + row + col)
  return keys
}
