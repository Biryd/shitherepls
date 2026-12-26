// Offline pixel pass for render_campus.py. Requires @napi-rs/canvas, never loaded by the game.
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const fs = require('node:fs')
const path = require('node:path')
const src = process.argv[2] || 'node_modules/.cache'
const { views, project } = require('../walk/projection.ts')
const dest = 'assets/meihua'
const size = 1080
const margin = 15
const full = size + 2 * margin
const raw = (name) => path.join(src, name)
fs.mkdirSync(dest, { recursive: true })
const colors = (str) => str.split(' ').map((s) => parseInt(s, 16))
const leaf = colors('162d3a 183e45 1b514a 21664e 287a50 389054 55a84f 78bd50 9bcf55 c5e166 e4f489')
const grass = colors('224958 2a5b55 387757 488c58 61a457 76b54f 90c853 aad759 c7e867 e5f182')
const terra = colors('672e3a 84343a a54436 bd4f34 d85a33 ed7039 fa873f ffa354 ffc679 ffd898')
const glass = colors('212538 2a344d 334961 3a5e75 407191 568ca4 75a7ba 8fc6cb bde2dd e2f9e4')
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
function noise(x, y) {
  let k = Math.imul(x, 131411) + Math.imul(y, 1672943)
  k = Math.imul(k ^ (k >>> 15), 0x85ebca6b)
  return ((k ^ (k >>> 16)) & 65535) / 65536
}
function pick(p, t) {
  return p[clamp(Math.round(t), 0, p.length - 1)]
}
function surface(c, x, y, z, r, g, b, edge, view) {
  // Locate the material in the north-up plan, including after a quarter turn.
  const u0 = (x - (view.cols * size) / 2) / 15,
    v0 = (y - (view.rows * size) / 2) / 9
  const east = u0 * view.c - v0 * view.s
  const south = u0 * view.s + v0 * view.c - 40
  const px = 3240 + east * 15,
    py = 3600 + south * 9
  const l = (r * 2 + g * 3 + b) / 6
  let color,
    delta = 0
  const n = noise(x >> 1, y >> 1)
  // White stone in sun, lavender in shade. Leave small details in the original material.
  if (z > 125 && px < 1810 && py < 900 && r > 242 && g > 240 && b > 216) {
    // Galvanised ribs on the barrel vault above the gym.
    const rib = ((Math.floor(0.92 * px - 0.654 * py) % 34) + 34) % 34
    color = rib === 0 ? 0x8899ae : rib === 1 ? 0xb1bdc5 : rib < 5 ? 0xfffee8 : 0xf1f1e1
    delta = Math.round(8 * Math.sin((px * 0.235 + 0.92 * py) * 0.009))
  } else if (g > r * 1.08 && g > b * 1.1 && g - r > 6) {
    const lawn = z < 4
    const patch = noise(x >> 2, y >> 2)
    let gain = (patch - 0.5) * 0.55 + (n - 0.5) * 0.29
    if (lawn) {
      if (noise(x >> 2, y) > 0.973) gain += 0.78
      if (noise(x >> 1, y >> 2) < 0.054) gain -= 0.6
      if (px > 3370 && px < 4510 && py > 4680 && py < 6120) {
        // The football turf is cut in alternating strips.
        const band = Math.floor((py - 600) / 81) % 2
        color = pick(grass, (g - 86) / 20 + gain * 0.74 + band * 0.65)
        delta = band ? 3 : -3
      } else color = pick(grass, (g - 64) / 20 + gain)
    } else {
      color = pick(leaf, (g - 19) / 18 + gain + (noise(x >> 2, y) > 0.83 ? 0.48 : 0))
    }
  } else if (z > 22 && r > 135 && r > g * 1.65 && g > b * 1.2) {
    // Alternating rows of barrel tiles. Rotate the ridge on the northern buildings.
    const u = py < 2440 ? Math.floor(0.92 * x - 0.654 * y) : x
    const v = py < 2440 ? Math.floor(0.92 * y + 0.235 * x) : y
    const stripe = ((u % 4) + 4) % 4
    const course = v % 5
    color = pick(terra, (r - 100) / 27 + 0.4)
    delta =
      [-17, 12, 5, 0][stripe] +
      (course === 0 ? -9 : course === 1 ? 7 : 0) +
      Math.round((noise(u >> 2, v >> 2) - 0.5) * 14)
  } else if (b > r + 12 && b > g + 3 && g > r + 6 && z > 4) {
    color = pick(glass, (b - 44) / 21)
    if (b > 104 && (x + y) % 44 < 3) delta += 16
    if (x % 14 === 0 && z < 104) delta -= 12
  } else {
    const quant = 9
    const light = clamp(l / 255, 0, 1)
    const warm = light * light,
      shade = (1 - light) ** 1.5
    r = Math.round((r * 1.03 + 18 * shade + 7 * warm) / quant) * quant
    g = Math.round((g * 1.02 + 17 * shade + 2 * warm) / quant) * quant
    b = Math.round((b * 1.01 + 43 * shade + 3 * warm) / quant) * quant
    if (z < 3 && l > 105 && r - b > 6 && r - g < 62) {
      const block = (x + 10 * (((y / 11) | 0) % 2)) % 20
      if (block === 0 || y % 11 === 0) delta -= 16
      if (y % 11 === 1) delta += 8
      delta += Math.round((noise((x / 20) | 0, (y / 11) | 0) - 0.5) * 7)
    }
  }
  if (color !== undefined) {
    r = color >> 16
    g = (color >> 8) & 255
    b = color & 255
  }
  if (edge > 0.01) {
    r = r * (1 - edge) + 36 * edge
    g = g * (1 - edge) + 31 * edge
    b = b * (1 - edge) + 53 * edge
  }
  c[0] = r + delta
  c[1] = g + delta
  c[2] = b + delta
}
// Painted details in ground coordinates. All art is cut into the same world grid as the bake.
function details(c, row, col, view, heights) {
  const x0 = col * size,
    y0 = row * size
  const box = (x, y, w, h, t) => {
    c.fillStyle = t
    c.fillRect(x, y, w, h)
  }
  function blossom(x, y, i) {
    const sun = i % 3 !== 1
    box(x - 3, y + 1, 7, 4, '#294a42')
    box(x - 3, y - 1, 5, 4, '#468744')
    box(x - 1, y - 2, 5, 4, '#94bc39')
    box(x, y - 2, 2, 2, '#d6e96a')
    if (i % 5) {
      box(x - 3, y - 4, 4, 3, sun ? '#f05143' : '#ff99a0')
      box(x - 2, y - 5, 2, 2, sun ? '#ffba54' : '#fff5cc')
    }
  }
  function flowers(x, y, i, dx, dy) {
    const [px, py] = project(view, x, y)
    const u = px - x0 + dx,
      v = py - y0 + dy
    if (u < -5 || u >= size + 5 || v < -5 || v >= size + 5) return
    // Leave nearby roofs and foreground trees intact.
    if (heights[((v + margin) * full + u + margin) * 4] < 10) blossom(u, v, i)
  }
  for (const x of [-108.45, -77.9]) {
    for (let i = 0; i < 63; i++) flowers(x, 244 + i * 0.55, i, Math.floor(noise(i, 38) * 8) - 4, 0)
  }
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 43; i++) flowers(-99 + i * 0.29, 245 + k * 31, i, 0, Math.floor(noise(i, k) * 4))
  for (let i = 0; i < 67; i++) flowers(-100.9 + i * 0.24, 298.7, i, 0, Math.floor(noise(i, 61) * 4))
  // Every face of the observatory shows the same time.
  const [clockX, clockY] = project(view, -106, 180, 19)
  const cx = clockX - x0,
    cy = clockY + 2 - y0
  if (cx >= -20 && cx < size + 20 && cy >= -20 && cy < size + 20) {
    // Circular dial above the observatory stairs, set to the same mid-morning light as the bake.
    for (let i = -16; i <= 16; i++) {
      const r = Math.round(Math.sqrt(1 - (i / 16) ** 2) * 19)
      box(cx - r, cy + i, 2 * r + 1, 1, '#514759')
      if (Math.abs(i) < 15)
        box(
          cx + 2 - r,
          cy + i,
          2 * r - 3,
          1,
          i < -11 ? '#d6bd9c' : view.c < 0 || view.s < 0 ? '#d8dce2' : '#fff0ce',
        )
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      box(cx + Math.round(Math.sin(a) * 15), cy - 1 + Math.round(Math.cos(a) * 13), 2, 3, '#352b40')
    }
    for (let i = 0; i < 11; i++) {
      box(cx + i, cy - 1 - Math.round(i * 0.55), 2, 2, '#343654')
      if (i < 8) box(cx - 1 - i, cy - 1 - Math.round(i * 0.59), 2, 2, '#343654')
    }
    box(cx - 1, cy - 1, 3, 3, '#bb493d')
  }
  if (view.prefix) {
    // Flat tiled roof between the twin pavilions. Keep the perimeter railings and sun shadows.
    const [u, v] = project(view, -92, 225, 18)
    const x = u - x0 - (view.s ? 75 + view.s * 18 : 96),
      y = v - y0 - (view.s ? 63 : 32)
    const w = view.s ? 150 : 192,
      h = view.s ? 101 : 88
    box(x, y, w, h, '#efd9ad40')
    for (let j = 0; j < h; j += 11) {
      box(x, y + j, w, 1, '#836b5330')
      for (let i = 8 + (j % 2) * 16; i < w; i += 32) box(x + i, y + j, 1, Math.min(h - j, 11), '#8f6d552a')
    }
    box(x, y + h, w, 1, '#ba996d')
  }
  // Preserve the south-facing calligraphy only on the side where it is visible.
  if (view.prefix) return
  // Project the pale stone joints across the seam between the two tower tiles.
  if (col === 1 && row >= 4) {
    const start = 5357 - y0
    for (let i = 0; i < 8; i++) {
      box(684, start + i * 11, 192, 1, '#836b5330')
      for (let x = 692 + (i % 2) * 16; x < 875; x += 32) {
        box(x, start + i * 11, 1, 11, '#8f6d552a')
      }
    }
    box(684, start, 192, 88, '#efd9ad40')
    box(684, start, 19, 88, '#71758b37')
    box(684, start + 88, 192, 2, '#ba996d')
    box(684, start + 90, 192, 3, '#fff6d6')
    box(684, start + 93, 192, 1, '#957163')
  }
  // Refine the four brass glyphs on each tower panel. Preserve the calligraphy from the model.
  if (row === 5 && col === 1) {
    const a = c.getImageData(583, 78, 386, 126)
    for (let y = 0; y < 126; y++)
      for (let x = 0; x < 386; x++) {
        if (x > 61 && x < 330) continue
        const i = (y * 386 + x) * 4,
          p = a.data
        if (p[i + 1] - p[i + 2] > 48 && p[i] > 135) {
          p[i] = 135
          p[i + 1] = 65
          p[i + 2] = 34
        }
      }
    c.putImageData(a, 583, 78)
    // Restore the fine lines in the central medallion and the shadow under the arch.
    for (let i = -11; i <= 11; i++) {
      const dy = Math.round(9 * Math.sqrt(1 - (i / 11) ** 2))
      box(779 + i, 102 - dy, 1, 2, '#84404a')
      box(779 + i, 102 + dy, 1, 2, '#7a4650')
    }
    for (let i = 0; i <= 8; i++) {
      box(776 + i, 106 - i, 2, 1, '#a33e35')
      box(776 + i, 106 - Math.floor(i / 2), 1, 1, '#92333a')
    }
    for (let x = -82; x <= 82; x++) {
      const y = Math.round(130 + 15 * (x / 82) ** 2)
      box(780 + x, y - 1, 1, 2, '#fff2ca')
      box(780 + x, y + 1, 1, 2, '#5c465571')
    }
    // Inlaid paving, drain covers, and stair nosings on the forecourt.
    for (const x of [595, 960]) {
      for (let j = 0; j < 4; j++) {
        const u = x,
          v = 338 + j * 91
        box(u, v, 12, 6, '#ac9488')
        for (let q = 0; q < 6; q++) box(u + q * 2, v, 1, 5, '#665d62')
      }
    }
    for (let j = 0; j < 5; j++) {
      box(618, 270 + j * 6, 324, 1, '#e0a980')
      box(618, 271 + j * 6, 324, 1, '#fff6d4')
    }
  }
  if (row === 4 && col === 1) {
    // The red banner follows the inner edge of the elevated gallery.
    const arc = (x) => Math.round(524 - Math.sqrt(1 - ((x - 752) / 312) ** 2) * 61)
    for (let x = 611; x < 895; x++) {
      const y = arc(x)
      box(x, y, 1, 11, '#8f3542')
      box(x, y + 1, 1, 8, '#d63736')
      if (x % 6 === 0) box(x, y + 1, 1, 8, '#ec5445')
    }
    c.font = 'bold 9px "Microsoft YaHei",sans-serif'
    c.fillStyle = '#fff7cb'
    ;[...'乐学求真  从善创美'].forEach((s, i) => {
      const x = 653 + 21 * i
      c.fillText(s, x, arc(x) + 9)
    })
  }
}
async function bake(row, col, view) {
  const key = view.prefix + row + col
  const tag = 'zone' + key
  const s = raw(tag + '.png')
  if (!fs.existsSync(s)) return
  const context = createCanvas(full, full).getContext('2d')
  async function read(file) {
    context.clearRect(0, 0, full, full)
    context.drawImage(await loadImage(file), 0, 0)
    return context.getImageData(0, 0, full, full).data
  }
  const a = await read(s),
    z = await read(raw(tag + '-z0001.png'))
  const tile = createCanvas(size, size),
    c = tile.getContext('2d')
  const pixels = c.createImageData(size, size)
  const p = pixels.data
  const rgb = [0, 0, 0]
  let covered = 0
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = ((y + margin) * full + x + margin) * 4,
        k = (y * size + x) * 4
      if (a[i + 3] === 0) continue
      covered++
      const e = Math.max(z[i] - z[i + 4], z[i] - z[i - 4], z[i] - z[i - 4 * full], z[i] - z[i + 4 * full])
      const contour = e > 10 ? Math.min(0.52, (e - 10) * 0.014) : 0
      surface(rgb, x + size * col, y + size * row, z[i], a[i], a[i + 1], a[i + 2], contour, view)
      p[k] = rgb[0]
      p[k + 1] = rgb[1]
      p[k + 2] = rgb[2]
      p[k + 3] = a[i + 3]
    }
  if (!covered) return
  c.putImageData(pixels, 0, 0)
  details(c, row, col, view, z)
  fs.writeFileSync(path.join(dest, key + '.webp'), tile.toBuffer('image/webp', 90))
  if (key === '51' || key === '41') fs.writeFileSync(raw('detail' + key + '.png'), tile.toBuffer('image/png'))
}
async function run() {
  const tiles = process.argv.slice(3)
  for (const view of views)
    for (let row = 0; row < view.rows; row++)
      for (let col = 0; col < view.cols; col++)
        if (!tiles.length || tiles.includes(view.prefix || 'n') || tiles.includes(view.prefix + row + col))
          await bake(row, col, view)
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
