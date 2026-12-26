// Prepare the far view, height buffer, and collection cover after painting the individual tiles.
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const fs = require('node:fs')
const input = process.argv[2] || 'node_modules/.cache'
const output = 'assets/meihua'
const { views } = require('../walk/projection.ts')
const X = (x) => Math.round(1080 + x * 5),
  Y = (y) => Math.round(1200 + y * 3)
let seed = 938
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
// Reproject the exterior ground before compositing the new 3D camera pass.
function setting(c, view) {
  c.save()
  c.translate(view.cols * 180, view.rows * 180)
  c.transform(view.c, -view.s * 0.6, (view.s * 5) / 3, view.c, 0, 0)
  c.translate(-1080, -1080)
  function line(p, w, t, dash = []) {
    c.beginPath()
    for (const [x, y] of p) c.lineTo(X(x), Y(y))
    c.setLineDash(dash)
    c.lineWidth = w
    c.strokeStyle = t
    c.stroke()
  }
  function oval(x, y, w, h, t) {
    c.fillStyle = t
    c.beginPath()
    c.ellipse(Math.round(x), Math.round(y), w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  // Outside the model's perimeter, use a stylised tree belt and a distant shoreline.

  c.fillStyle = '#30705a'
  c.fillRect(-460, -8, 3080, 2176)
  const tones = ['#183e48', '#1e514e', '#286451', '#2c7751', '#478955', '#64a250', '#91b759', '#b4d265']
  for (let i = 0; i < (view.s ? 11700 : 8500); i++) {
    const x = random() * (view.s ? 3080 : 2200) - (view.s ? 460 : 20),
      y = random() * 2200 - 20
    if (x > 150 && x < 1080 + (y - 1200) * 0.78 && y > 470 && y < 2050) continue
    const r = 13 + random() * 21,
      tone = 1 + Math.floor(random() * 3)
    oval(x + 7, y + 6, r + 5, r * 0.77, tones[0])
    oval(x, y, r, r * 0.8, tones[tone])
    for (let j = 0; j < 19; j++) {
      const a = random() * Math.PI * 2,
        u = Math.cos(a) * random() * r,
        v = Math.sin(a) * random() * r * 0.7
      const s = r * (0.16 + random() * 0.22),
        k = tone + (u + v < 0 ? 2 : 0)
      oval(x + u, y + v, s, s * 0.85, tones[k])
      oval(x + u - s * 0.32, y + v - s * 0.32, s * 0.63, s * 0.54, tones[k + 1])
      if (k >= 3) oval(x + u - s * 0.38, y + v - s * 0.75, 2.5, 1.7, tones[k + 2])
    }
  }
  const coast = [
    [-41, -420],
    [-39, -384],
    [-24, -348],
    [-29, -306],
    [-19, -285],
    [2, -250],
    [20, -241],
    [28, -202],
    [48, -154],
    [73, -100],
    [101, -68],
    [132, -71],
    [152, -26],
    [177, 89],
    [223, 160],
    [310, 183],
    [310, -420],
  ]
  c.lineJoin = 'round'
  line(coast, 25, '#297059')
  line(coast, 18, '#ded29a')
  line(coast, 9, '#80bc89')
  const water = c.createLinearGradient(0, 0, 1720, 1100)
  water.addColorStop(0, '#75d8bf')
  water.addColorStop(0.53, '#4ab1b1')
  water.addColorStop(1, '#2f859d')
  c.fillStyle = water
  c.fill()
  c.save()
  c.clip()
  line(coast, 24, '#93d7b0')
  line(coast, 12, '#b3e5bf')
  line(coast, 5, '#dff6c6')
  for (let i = 0; i < (view.s ? 13800 : 10500); i++) {
    const x = 810 + random() * (view.s ? 1840 : 1400),
      y = random() * 1680
    c.fillStyle = random() < 0.54 ? '#187a9229' : '#affac738'
    c.fillRect(x | 0, y | 0, (3 + random() * 23) | 0, (1 + random() * 2) | 0)
    if (i % 27 === 0) {
      c.fillStyle = '#dcf7c9b2'
      c.fillRect(x | 0, y | 0, 7, 2)
      c.fillRect((x | 0) + 3, (y | 0) - 2, 1, 6)
    }
  }
  c.restore()
  function avenue(p, w) {
    line(p, w + 16, '#cec2a5')
    line(p, w + 4, '#eee6c6')
    line(p, w, '#74778c')
    line(p, 3, '#f5ce86')
    line(p, 1, '#79798f')
    const [a, b] = p[0],
      [u, v] = p[1],
      r = Math.atan2(3 * (v - b), 5 * (u - a))
    for (const s of [-1, 1])
      line(
        p.map(([x, y]) => [x + (Math.sin(r) * s * w) / 20, y - (Math.cos(r) * s * w) / 12]),
        1.5,
        '#e1deb9',
        [15, 18],
      )
  }
  avenue(
    [
      [-208, 333],
      [-210, -221],
      [-205, -257],
      [-185, -277],
      [-180, -299],
      [-201, -405],
    ],
    45,
  )
  avenue(
    [
      [-312, 320],
      [102, 315],
      [169, 322],
      [312, 316],
    ],
    68,
  )
  avenue(
    [
      [-118, -422],
      [252, 355],
    ],
    82,
  )
  for (const x of [-121, -65])
    for (let i = 0; i < 10; i++) {
      c.fillStyle = '#eae5c9'
      c.fillRect(X(x), Y(318) - 32 + i * 6, 22, 3)
    }
  c.restore()
}
async function bake(view) {
  const { prefix, rows, cols } = view
  const map = createCanvas(cols * 360, rows * 360),
    c = map.getContext('2d')
  const depth = createCanvas(cols * 270, rows * 270),
    d = depth.getContext('2d')
  seed = 938
  setting(c, view)
  d.fillStyle = '#000'
  d.fillRect(0, 0, depth.width, depth.height)
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const id = prefix + row + col
      const file = output + '/' + id + '.webp'
      if (!fs.existsSync(file)) continue
      const im = await loadImage(file)
      c.drawImage(im, col * 360, row * 360, 360, 360)
      const z = await loadImage(input + '/zone' + id + '-z0001.png')
      d.drawImage(z, 15, 15, 1080, 1080, col * 270, row * 270, 270, 270)
    }
  fs.writeFileSync(output + '/' + prefix + 'overview.webp', map.toBuffer('image/webp', 90))
  fs.writeFileSync(output + '/' + prefix + 'heights.webp', depth.toBuffer('image/webp', 80))
  if (!prefix) {
    const thumb = createCanvas(136, 117)
    thumb.getContext('2d').drawImage(map, 510, 1750, 220, 189, 0, 0, 136, 117)
    fs.writeFileSync('assets/zh1z.webp', thumb.toBuffer('image/webp', 95))
  }
}
async function run() {
  const only = process.argv.slice(3)
  for (const view of views) if (!only.length || only.includes(view.prefix || 'n')) await bake(view)
  const ids = fs
    .readdirSync(output)
    .filter((name) => /^[esw]?\d\d\.webp$/.test(name))
    .sort()
    .map((name) => name.slice(0, -5))
  fs.writeFileSync(output + '/tiles.json', JSON.stringify(ids) + '\n')
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
