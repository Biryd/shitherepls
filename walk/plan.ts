import ground from './ground.json'
// 以校园模型的 X/Z 为地面坐标，东为 +x，南为 +y，单位为米。
export type Point = [number, number]
export const northAngle = -Math.atan2(0.392, 0.92)
export function local(x: number, y: number, angle: number, u: number, v: number): Point {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return [x + c * u - s * v, y + s * u + c * v]
}
export const north = (u: number, v: number) => local(-94, -182, northAngle, u, v)
export type Kind =
  | 'school'
  | 'dorm'
  | 'gym'
  | 'library'
  | 'canteen'
  | 'arts'
  | 'theatre'
  | 'clinic'
  | 'store'
  | 'booth'
  | 'museum'
  | 'hall'
  | 'clock'
  | 'tower'
  | 'lab'
  | 'solar'
export type Block = {
  name: string
  x: number
  y: number
  w: number
  d: number
  floors: number
  kind: Kind
  angle: number
}
export const blocks: Block[] = []
function block(
  name: string,
  x: number,
  y: number,
  w: number,
  d: number,
  floors = 4,
  kind: Kind = 'school',
  angle = 0,
) {
  blocks.push({ name, x, y, w, d, floors, kind, angle })
}
for (let i = 0; i < 3; i++) {
  const n = '①②③'[i]
  block('立德楼' + n, -132, [134, 100, 64][i], 49, 13)
  block('尚德楼' + n, [-51, -53, -48][i], [136, 101, 65][i], i === 2 ? 62 : 45, 14, i === 2 ? 5 : 4, 'lab')
}
block('格致楼①', -120, 224, 27, 13, 4, 'school', -0.1)
block('', -143.5, 229, 23, 13, 4, 'school', -0.29)
block('格致楼②', -53, 222, 48, 14)
block('格致楼③', -54, 185, 45, 14, 4, 'lab')
block('报告厅', -125, 196, 30, 19, 3, 'hall')
block('钟楼', -106, 180, 7, 8, 7, 'clock')
for (const x of [-102, -82]) block('', x, 225, 10, 16, 5, 'tower')
for (const x of [-114, -72]) block('', x, 296, 10, 9, 1, 'booth')
block('', -187, 149, 6, 10, 1, 'booth')
block('', -39, -194, 6, 6, 1, 'booth', northAngle)
block('博物馆', -55, 39, 30, 16, 3, 'museum')
block('', -73, 43, 13, 15, 3, 'museum', -0.32)
block('', -37, 43, 13, 15, 3, 'museum', 0.32)
block('艺体楼', 43, 87, 76, 31, 7, 'arts')
block('梦想剧场', 22, 23, 43, 46, 4, 'theatre')
block('笃行楼', -24, 5, 66, 14, 5, 'clinic')
block('', -52, -14, 10, 31, 5, 'clinic')
block('一饭堂', -20, -54, 62, 30, 3, 'canteen')
block('二饭堂', -39, -139, 36, 28, 3, 'solar', northAngle)
block('雁德楼', -30, -107, 30, 16, 5, 'dorm')
block('教师公寓', ...north(33, 15), 31, 13, 5, 'dorm', northAngle)
// 三栋男生宿舍分别留出内院和朝东的出入口。
for (const [name, x, y] of [
  ['至诚楼', -157, -6],
  ['至明楼', -129, -51],
  ['至贤楼', -86, -98],
] as const) {
  block('', x, y - 11.5, 30, 11, 5, 'dorm')
  block('', x - 13.5, y, 8, 13, 5, 'dorm')
  block(name, x, y + 11.5, 30, 11, 5, 'dorm')
}
block('至善楼', -166, -55, 19, 36, 6, 'dorm')
block('', -151, -43, 11, 13, 6, 'dorm')
block('至美楼⑤', -153, -87, 32, 17, 5, 'dorm')
block('', -166, -106, 14, 24, 5, 'dorm')
block('至美楼⑥', ...north(-64, 32), 45, 16, 5, 'dorm', northAngle)
block('厚德楼①', ...north(-38, -11), 54, 15, 5, 'school', northAngle)
block('', ...north(-70, -17), 12, 23, 5, 'hall', northAngle)
block('厚德楼②', ...north(33, -11), 39, 15, 5, 'school', northAngle)
block('', ...north(45, -34), 15, 32, 5, 'school', northAngle)
block('', ...north(34, -58), 36, 15, 5, 'school', northAngle)
block('图书馆', ...north(-34, -61), 42, 21, 3, 'library', northAngle)
block('体育馆', ...north(18, -140), 62, 53, 4, 'gym', northAngle)
// 店铺在二号楼底层，外移店面留出屋檐。
block('水世界', ...north(28, -1), 15, 6, 1, 'store', northAngle)

// 每个跳转点位于室外。可选的第四项指向建筑中心，供点击屋面时判断。
type Place = [string, number, number, Point?]
export const districts: Record<string, Place[]> = {
  南门与教学区: [
    ['南门', -83, 294],
    ['格致楼双塔', -92, 239, [-92, 225]],
    ['求真园', -145, 265],
    ['乐学园', -45, 264],
    ['胜券广场', -94, 177, [-94, 160]],
    ['钟楼 · 天文台', -100, 185, [-106, 164]],
    ['四水归堂', -36, 160, [-29, 160]],
    ['西门', -180, 160],
    ['报告厅', -125, 210],
    ['格致楼①', -130, 238],
    ['格致楼②', -52, 234],
    ['格致楼③', -54, 196],
    ['立德楼①', -132, 146],
    ['立德楼②', -129, 111],
    ['立德楼③', -132, 75],
    ['尚德楼①', -51, 148],
    ['尚德楼②', -51, 115],
    ['尚德楼③', -48, 77],
    ['博物馆', -55, 53],
  ],
  运动与艺体区: [
    ['田径场', 46, 200],
    ['歼-5 展区', 10, 122],
    ['篮球棚', 139, 273],
    ['排球场', 115, 216],
    ['艺体楼', 42, 108],
    ['孔雀园', -22, 30],
    ['梦想剧场', 22, 54],
    ['笃行楼', -24, 18],
    ['游泳馆', -19, -32, [-38, -27]],
  ],
  耕读园与生活区: [
    ['耕读园', -102, -12],
    ['一饭堂', -28, -35],
    ['宿舍区球场', -84, -53],
    ['至诚楼', -138, -6, [-157, -6]],
    ['至明楼', -110, -51, [-129, -51]],
    ['至贤楼', -67, -98, [-86, -98]],
    ['至善楼', -165, -30],
    ['至美楼⑤', -132, -86],
    ['至美楼⑥', -131, -109],
    ['雁德楼', -28, -94],
    ['二饭堂', -61, -125],
    ['教师公寓', -70, -164],
  ],
  北区与东门: [
    ['北区篮球场', ...north(-24, 25)],
    ['创美泉', -94, -174, [-94, -182]],
    ['三拱内院', ...north(0, -30), [-109, -235]],
    ['厚德楼①', ...north(-38, 1)],
    ['厚德楼②', ...north(25, -26)],
    ['图书馆', -123, -237],
    ['东门', -40, -204],
    ['水世界', ...north(30, 5)],
    ['网球场', -100, -279, [-104, -287]],
    ['体育馆', ...north(12, -104)],
  ],
}
export const places = Object.values(districts).flat()
export function nearest(x: number, y: number) {
  let best = places[0],
    distance = Infinity
  for (const p of places) {
    const d = Math.hypot(p[1] - x, p[2] - y)
    if (d < distance) {
      distance = d
      best = p
    }
  }
  return best
}

export const spawn: Point = [-92, 239]
const cells = new Uint16Array(ground.width * ground.height)
let offset = 0
for (let i = 0; i < ground.runs.length; i += 2) {
  const end = offset + ground.runs[i]
  cells.fill(ground.runs[i + 1], offset, end)
  offset = end
}
function cell(x: number, y: number) {
  const i = Math.round(x) + 216,
    j = Math.round(y) + 400
  return i < 0 || j < 0 || i >= ground.width || j >= ground.height ? 0 : cells[j * ground.width + i]
}
export function free(x: number, y: number) {
  return cell(x, y) !== 0
}
export function elevation(x: number, y: number) {
  // Smooth the stair heights without interpolating across walls or over water.
  const base = cell(x, y)
  if (!base) return 0
  let weight = 0,
    sum = 0
  for (let j = Math.floor(y); j <= Math.floor(y) + 1; j++)
    for (let i = Math.floor(x); i <= Math.floor(x) + 1; i++) {
      const h = cell(i, j)
      if (!h || Math.abs(h - base) > 20) continue
      const w = (1 - Math.abs(x - i)) * (1 - Math.abs(y - j))
      sum += (h - 1) * w
      weight += w
    }
  return weight ? sum / (20 * weight) : 0
}
export function roof(b: Block) {
  return b.y - b.floors * 5.25 - (b.kind === 'gym' ? 13 : b.y < -210 ? 3 : 0)
}
export function inBlock(x: number, y: number, b: Block, pad = 0) {
  const u = x - b.x,
    v = y - b.y,
    c = Math.cos(b.angle),
    s = Math.sin(b.angle)
  return Math.abs(c * u + s * v) < b.w / 2 + pad && Math.abs(c * v - s * u) < b.d / 2 + pad
}

export function destination(x: number, y: number): Point {
  // Account for roofs being drawn above their footprints in the oblique view.
  const block = blocks.find((b) => inBlock(x, y + b.y - roof(b), b))
  const label =
    block?.kind === 'tower' ? '格致楼双塔' : block?.kind === 'clock' ? '钟楼 · 天文台' : block?.name
  const door = label && places.find(([name]) => name === label)
  if (door) return [door[1], door[2]]
  const south = y + (elevation(x, y) * 4) / 3
  if (!block && free(x, south)) return [x, south]
  let best = nearest(x, y),
    distance = Infinity
  for (const place of places) {
    const [, px, py, center] = place
    const [u, v] = center ?? [px, py]
    const d = Math.hypot(u - x, v - y)
    if (d < distance) {
      distance = d
      best = place
    }
  }
  return [best[1], best[2]]
}
export function move(pos: Point, dx: number, dy: number) {
  const steps = Math.ceil(Math.hypot(dx, dy) / 0.4)
  for (let i = 0; i < steps; i++) {
    if (free(pos[0] + dx / steps, pos[1])) pos[0] += dx / steps
    if (free(pos[0], pos[1] + dy / steps)) pos[1] += dy / steps
  }
}
