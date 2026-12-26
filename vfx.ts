import { TAU, type Point } from './content'
import type { Shot, Area, FX } from './game'

type Ctx = CanvasRenderingContext2D
const shadow = '#170c2f',
  hot = '#ff2954',
  ice = '#68ffdc'
function dot(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
function line(c: Ctx, x: number, y: number, u: number, v: number, w: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
function arc(c: Ctx, r: number, w: number, color: string, from = 0, to = TAU) {
  c.beginPath()
  c.strokeStyle = color
  c.lineWidth = w
  c.arc(0, 0, r, from, to)
  c.stroke()
}
// Keep telegraphs below projectiles and align clipped lanes with the world.
export function warning(c: Ctx, a: Area, t: number) {
  const f = Math.min(1, Math.max(0, 1 - a.life / a.full))
  const wide = a.type === 'scan' || a.type === 'pipe'
  const ball = a.type === 'serve'
  const accent = a.type === 'pipe' ? '#73dbff' : ball ? '#ff9a4d' : '#ff3658'
  c.save()
  c.translate(a.x, a.y)
  c.rotate(a.dir)
  if (a.type === 'lunch') {
    dot(c, 0, 0, a.r, '#34ef9a38')
    arc(c, a.r, 3, '#205d5c')
    arc(c, a.r, 6, ice, -Math.PI / 2, TAU * (1 - f) - Math.PI / 2)
    c.rotate(-a.dir)
    const y = 4 * Math.sin(t * 5)
    c.fillStyle = '#1c1530'
    c.fillRect(-22, y - 8, 44, 16)
    c.fillRect(-16, y + 6, 32, 11)
    c.fillStyle = '#fff5d2'
    c.fillRect(-14, y - 13, 28, 6)
    c.fillRect(-18, y - 9, 36, 6)
    c.fillStyle = '#fa7455'
    c.fillRect(-18, y - 2, 36, 8)
    c.fillRect(-12, y + 6, 24, 7)
    c.fillStyle = '#84ffc1'
    c.fillRect(-2, y - 34, 5, 14)
    c.fillRect(-7, y - 29, 15, 5)
  } else if (wide) {
    if (a.length !== undefined) {
      c.beginPath()
      c.rect(0, -a.r - 4, a.length, 2 * a.r + 8)
      c.clip()
    }
    c.fillStyle = a.type === 'pipe' ? '#37bdff32' : '#ff274d3d'
    c.fillRect(-1400, -a.r, 2800, a.r * 2)
    for (const side of [-1, 1]) {
      const y = side * a.r
      line(c, -1400, y, 1400, y, 4, accent)
      c.setLineDash([12, 12])
      c.lineDashOffset = side * t * 60
      line(c, -1400, y, 1400, y, 2, '#fff')
      c.setLineDash([])
      line(c, -1400, y * (1 - f), 1400, y * (1 - f), 3, accent)
    }
  } else {
    const length = a.length ?? (ball ? 1440 : 310)
    line(c, 0, 0, length, 0, ball ? 30 : 10, ball ? '#fd434437' : '#fe457c23')
    c.lineDashOffset = -t * 80
    c.setLineDash(ball ? [22, 11] : [10, 12])
    line(c, 0, 0, length, 0, ball ? 5 : 3, accent)
    c.setLineDash([])
    const n = ball ? 21 : 13
    dot(c, 0, 0, n + 4, shadow)
    arc(c, n, 4, accent)
    dot(c, 0, 0, n * f, '#ff4768')
    c.rotate(-a.dir)
    c.fillStyle = '#fff'
    c.fillRect(-2, -9, 5, 11)
    c.fillRect(-2, 5, 5, 5)
  }
  c.restore()
}
export function projectile(c: Ctx, s: Shot, ready: boolean, z: number) {
  const r =
    (s.type === 'redball' ? 17 : s.type === 'counter' ? 15 : 9) * Math.max(1, Math.min(1.45, 0.83 / z))
  const col = !s.enemy ? '#ffce36' : ready ? ice : hot
  c.save()
  c.translate(Math.round(s.x), Math.round(s.y))
  c.rotate(s.dir)
  const l = r * 3.7
  if (!s.enemy) {
    // A streak and pixel embers distinguish a returned shot from a live serve.
    const trail = l * 1.6
    line(c, -trail, 0, -r, 0, r * 1.37, '#ff81252e')
    line(c, -trail * 0.86, 0, -r, 0, r * 0.67, '#ff8f27b7')
    for (let i = 0; i < 6; i++) {
      const u = (s.age * 4 + i / 6) % 1
      c.fillStyle = i % 2 ? '#ffbc40' : '#fff3a6'
      c.fillRect(-r - u * trail, (i % 2 ? 1 : -1) * (r * 0.8 + u * 9), 5 - u * 3, 5 - u * 3)
    }
  }
  c.fillStyle = col + '65'
  c.beginPath()
  c.moveTo(-l, 0)
  c.lineTo(0, -r * 1.08)
  c.lineTo(0, r * 1.08)
  c.fill()
  line(c, -l * 0.75, 0, 0, 0, r * 0.45, col)
  for (const side of [-1, 1]) line(c, -r * 2, side * r * 0.94, -r * 0.65, side * r * 0.94, 2, col)
  dot(c, 0, 0, r + 3.5, shadow)
  dot(c, 0, 0, r + 1.5, col)
  if (s.type === 'redball' || !s.enemy) {
    c.rotate(s.age * 6)
    arc(c, r - 1, 2.6, '#fff7b1')
    line(c, -r + 1, 0, r - 1, 0, 2, shadow)
    line(c, 0, -r + 1, 0, r - 1, 2, shadow)
    for (const side of [-1, 1]) {
      c.beginPath()
      c.moveTo(side * r * 0.75, -r * 0.65)
      c.quadraticCurveTo(side * r * 0.23, 0, side * r * 0.75, r * 0.65)
      c.lineWidth = 2
      c.strokeStyle = shadow
      c.stroke()
    }
    dot(c, -0.36 * r, -0.55 * r, 2.6, '#fff')
    if (s.enemy) arc(c, r + 7 + Math.sin(s.age * 19) * 2, 2, ready ? ice : '#ffb7ae')
  } else {
    dot(c, 0, 0, r * 0.68, ready ? '#085b60' : '#b40948')
    dot(c, 0, 0, r * 0.49, '#fffbd2')
    if (ready) arc(c, r + 7, 2.5, ice)
  }
  c.restore()
}
export function smash(c: Ctx, f: FX, u: number, count = 10) {
  const d = Math.sqrt(u),
    r = f.size
  c.save()
  c.translate(f.x, f.y)
  c.globalAlpha *= 1 - u
  if (u < 0.25) dot(c, 0, 0, r * (0.35 - u), '#fffaeb')
  arc(c, Math.max(1, r * d), 1 + 4 * (1 - u), f.color)
  for (let j = 0; j < count; j++) {
    const k = j % 2 ? 0.67 : 1
    c.rotate(TAU / count)
    const x = k * r * (0.28 + 1.23 * d)
    c.fillStyle = j % 3 ? f.color : '#fff'
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x * 0.65, 3)
    c.lineTo(x * 0.65, -3)
    c.fill()
    if (j % 2 === 0) c.fillRect(x + 6, -2, 4, 4)
  }
  c.restore()
}
export function counterRing(c: Ctx, p: Point, t: number, r: number) {
  c.save()
  c.translate(p.x, p.y)
  dot(c, 0, 0, r, '#3dffba13')
  arc(c, r, 7, '#05373b')
  arc(c, r, 3, ice)
  for (let i = 0; i < 4; i++) {
    const a = t * 1.8 + (i * TAU) / 4
    arc(c, r - 7, 5, '#dbffaf', a, a + 0.41)
  }
  c.restore()
}
// Group only simultaneous blasts. The unoccluded circular arcs form the exact outer boundary.
export function blastWarnings(c: Ctx, areas: Area[]) {
  const groups = new Map<number, Area[]>()
  for (const a of areas)
    if (a.type === 'fire' || a.type === 'blast') {
      const key = Math.round(a.life * 1000)
      const list = groups.get(key)
      if (list) list.push(a)
      else groups.set(key, [a])
    }
  for (const group of groups.values()) {
    const t = Math.min(1, Math.max(0, 1 - group[0].life / group[0].full))
    c.beginPath()
    for (const a of group) {
      c.moveTo(a.x + a.r, a.y)
      c.arc(a.x, a.y, a.r, 0, TAU)
    }
    c.fillStyle = t > 0.79 ? '#ff183f46' : '#ff2c4930'
    c.fill()
    c.beginPath()
    for (const [i, a] of group.entries()) {
      const hidden: [number, number][] = []
      for (const [j, b] of group.entries()) {
        if (i === j) continue
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy)
        if (d >= a.r + b.r || d + b.r < a.r) continue
        if (d + a.r <= b.r) {
          if (d > 0 || b.r > a.r || j < i) {
            hidden.push([0, TAU])
            break
          }
          continue
        }
        const half = Math.acos(Math.max(-1, Math.min(1, (d * d + a.r * a.r - b.r * b.r) / (2 * d * a.r))))
        const start = (Math.atan2(dy, dx) - half + TAU) % TAU,
          end = start + half * 2
        hidden.push([start, end])
        if (end > TAU) hidden.push([0, end - TAU])
      }
      let from = 0
      function segment(to: number) {
        if (to <= from) return
        c.moveTo(a.x + a.r * Math.cos(from), a.y + a.r * Math.sin(from))
        c.arc(a.x, a.y, a.r, from, to)
      }
      for (const [start, end] of hidden.sort((a, b) => a[0] - b[0])) {
        segment(start)
        from = Math.max(end, from)
      }
      segment(TAU)
    }
    c.strokeStyle = '#ff2446'
    c.lineWidth = 4 + t * 2
    c.stroke()
    c.setLineDash([2 + 30 * t, 30 * (1 - t)])
    c.strokeStyle = '#fff0bf'
    c.lineWidth = 2
    c.stroke()
    c.setLineDash([])
  }
}
