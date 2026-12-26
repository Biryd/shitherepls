import { blocks, districts, roof } from './plan'
import { canvas, caption, height, oval, rect, width, X, Y } from './pixel'

// On paper, pin the visible roof or courtyard instead of the outdoor arrival point.
export function guidePin([name, x, z, center]: (typeof districts)[string][number]) {
  const b = blocks.find((block) => block.name === name)
  const [east, south] = center ?? [x, z]
  return b ? ([X(b.x), Y(roof(b))] as const) : ([X(east), Y(south)] as const)
}

// Keep the key on the lake side, clear of the campus. Number the same places as the interactive map.
export function campusGuide(overview: HTMLCanvasElement) {
  const c = canvas(width, height)
  c.drawImage(overview, 0, 0)
  c.save()
  c.translate(365, -10)
  c.scale(0.8, 0.8)
  const left = 1416,
    top = 52,
    w = 760
  const ink = '#18283d',
    ivory = '#fff5d8',
    gold = '#ffdb84'
  const palette = ['#ffb675', '#8de9ef', '#d6ef85', '#e4bffa']
  rect(c, '#12254560', left + 12, top + 15, w, 1416)
  rect(c, ink, left, top, w, 1416)
  rect(c, gold, left + 6, top + 6, w - 12, 1404)
  rect(c, ink, left + 10, top + 10, w - 20, 1396)
  const number = (x: number, y: number, id: number, color: string) => {
    oval(c, ink, x, y, 21, 21)
    oval(c, color, x, y, 18, 18)
    caption(c, String(id).padStart(2, '0'), x, y + 1, 22, ink)
  }
  const text = (s: string, x: number, y: number, sz: number, color = ivory) => {
    c.font = 'bold ' + sz + 'px "Microsoft YaHei",sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(s, left + x, top + y)
  }
  text('珠海一中', 38, 81, 72, gold)
  text('校园漫游图', 39, 153, 36)
  text('北', 657, 128, 26)
  for (let i = 0; i < 49; i++)
    rect(c, gold, left + 670 - Math.floor(i * 0.41), top + 42 + i, 2 * Math.floor(i * 0.41) + 1, 1)
  rect(c, gold, left + 667, top + 85, 7, 22)
  let y = 214,
    id = 1
  Object.entries(districts).forEach(([group, places], i) => {
    const color = palette[i]
    text(group, 37, y, 31, color)
    rect(c, '#53667a', left + 295, top + y, w - 332, 3)
    y += 49
    places.forEach((place, j) => {
      const u = 49 + 228 * (j % 3),
        v = y + Math.floor(j / 3) * 48
      c.save()
      c.resetTransform()
      number(...guidePin(place), id, color)
      c.restore()
      number(left + u, top + v, id, color)
      text(place[0], u + 27, v, 25)
      id++
    })
    y += Math.ceil(places.length / 3) * 48 + 11
  })
  text('一中漫游  ·  2D 像素校园  /  布局与尺度为游戏化推绘', 36, 1314, 22, gold)
  text('zh1z-campus   ·   © OpenStreetMap contributors   ·   ODbL 1.0', 36, 1350, 19, '#bdd4db')
  text('github.com/revalue-o/zh1z-campus    ·    openstreetmap.org/copyright', 36, 1380, 18, '#bdd4db')
  c.restore()
  return c.canvas
}
