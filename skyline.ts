// Fixed seed keeps the city and constellations stable after a resize.
export function drawSkyline(canvas: HTMLCanvasElement) {
  const ratio = innerWidth / innerHeight
  const h = (canvas.height = Math.min(450, Math.max(196, Math.round(360 / ratio))))
  const w = (canvas.width = Math.round(h * ratio))
  const c = canvas.getContext('2d')!
  let seed = 517
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function box(x: number, y: number, width: number, height: number, color: string) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.ceil(width), Math.ceil(height))
  }
  const sky = c.createLinearGradient(0, 0, 0, h)
  for (const [pos, col] of [
    [0, '#0e1035'],
    [0.24, '#26205e'],
    [0.45, '#543787'],
    [0.61, '#a358ac'],
    [0.73, '#f3829e'],
    [0.8, '#ffc18f'],
    [1, '#694392'],
  ] as const)
    sky.addColorStop(pos, col)
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < (w * h) / 300; i++) {
    const x = random() * w,
      y = random() * h * 0.73
    const bright = random()
    box(x, y, 1, 1, bright > 0.88 ? '#fff2c2' : bright > 0.65 ? '#cdb7f8' : '#9985e078')
    if (bright > 0.962) {
      box(x - 1, y, 3, 1, '#fff2db')
      box(x, y - 2, 1, 5, '#ffedba')
      box(x, y, 1, 1, '#fff')
    }
  }
  // Tilted rings wrap around a striped planet.
  const px = Math.round(0.84 * w),
    py = Math.round(0.145 * h),
    r = Math.round(Math.min(w * 0.036, h * 0.057))
  for (let side = 0; side < 2; side++) {
    if (side)
      for (let j = -r; j <= r; j++) {
        const span = Math.floor(Math.sqrt(r * r - j * j))
        const hue =
          j < -r * 0.58
            ? '#fff0b4'
            : j < -r * 0.23
              ? '#ffc497'
              : j < r * 0.1
                ? '#ff977f'
                : j < r * 0.32
                  ? '#f58496'
                  : '#d55a97'
        box(px - span, py + j, 2 * span + 1, 1, hue)
        box(px + span - Math.floor(span * 0.36), py + j, Math.floor(span * 0.36) + 1, 1, '#67297355')
      }
    for (let i = 0; i <= 200; i++) {
      const a = Math.PI * (side + i / 200),
        d = Math.cos(a) * r * 1.8
      box(px + d, py - d * 0.38 - Math.sin(a) * r * 0.35, 2, 1, side ? '#ffd798' : '#c77ab0')
    }
  }
  // Stepped, rim-lit cloud banks with horizontal breaks.
  function cloud(x: number, y: number, width: number, height: number, shadow: string, light: string) {
    const bumps = Array.from({ length: 9 }, () => ({
      x: random() * width,
      r: (0.04 + random() * 0.1) * width,
      h: (0.26 + random() * 0.75) * height,
    }))
    for (let i = 0; i < width; i += 2) {
      const peak = Math.max(...bumps.map((b) => b.h * Math.sqrt(Math.max(0, 1 - ((i - b.x) / b.r) ** 2))))
      const size = Math.round((peak + height * 0.1) * Math.sin((Math.PI * i) / width))
      if (size <= 0) continue
      box(x + i, y - size, 2, size, shadow)
      box(x + i, y - size, 2, Math.max(1, size * 0.13), light)
    }
    for (let i = 0; i < 8; i++)
      box(x + random() * width * 0.85, y + random() * 5, random() * width * 0.19, 1, light)
  }
  for (const sign of [0, 1]) {
    cloud(w * sign - 68, h * (sign ? 0.44 : 0.38), 125, h * 0.083, '#714394', '#b66ab9')
    cloud(w * sign - 94, h * (sign ? 0.6 : 0.56), 187, h * 0.106, '#a657a3', '#ef86ad')
    cloud(w * sign - 105, h * (sign ? 0.7 : 0.71), 235, h * 0.117, '#db6e9d', '#ffab9e')
    cloud(w * sign - 70, h * 0.75, 163, h * 0.072, '#935198', '#ff94a0')
  }
  for (let i = 0; i < 36; i++)
    box(random() * w, h * (0.64 + random() * 0.16), random() * 28, 1, '#ffc29066')
  function tower(x: number, y: number, width: number, layer: number) {
    const base = ['#914a87', '#523679', '#2a245c', '#181740'][layer]
    const edge = ['#bc5f92', '#914988', '#553580', '#352765'][layer]
    const side = x < w / 2
    const window = ['#ffc885', '#fe8899', '#a083e4', '#4faaca']
    box(x, y, width, h, base)
    box(x + (side ? width - 3 : 0), y, 3, h, edge)
    box(x, y, width, 1, layer === 3 ? '#9e549b' : '#f8979e')
    if (random() > 0.33) box(x + 2, y - 3, width * 0.42, 3, base)
    if (random() > 0.72 && layer > 0) {
      box(x + 3, y - 11, 1, 11, base)
      box(x + 3, y - 11, 1, 1, '#ffb680')
      box(x + 2, y - 6, 3, 5, base)
    }
    const lit = window[Math.floor(random() * window.length)]
    const gap = layer < 2 ? 3 : 5
    for (let j = y + 3; j < h; j += gap)
      for (let i = x + (side ? 2 : 4); i < x + width - (side ? 4 : 2); i += gap - 1) {
        if (random() < 0.49) box(i, j, layer > 1 ? 2 : 1, layer > 1 ? 2 : 1, random() < 0.45 ? lit : edge)
      }
  }
  for (let layer = 0; layer < 4; layer++) {
    for (let x = -2; x < w;) {
      const width = Math.floor(6 + layer * 4 + random() * (7 + layer * 3))
      const nearEdge = Math.abs((2 * x) / w - 1) ** 3
      const y = h * (0.8 + layer * 0.054 - random() * (0.07 + layer * 0.023) - nearEdge * layer * 0.06)
      tower(x, Math.round(y), width, layer)
      x += width + Math.floor(random() * 3)
    }
  }
  // Rooftop signs and utility wires frame the playable menu.
  const night = '#100e2b',
    rim = '#342353'
  const postX = Math.floor(w * 0.94),
    postY = Math.round(h * 0.52)
  for (let i = 0; i < 4; i++) {
    for (let x = postX - 113; x < w; x++) {
      const u = (postX - x) / 113
      const y = postY + i * 5 + Math.max(0, u) * h * 0.29 + Math.sin(u * Math.PI) * (9 + i * 2)
      box(x, y, 1, 1, night)
    }
  }
  box(postX, postY - 5, 4, h, night)
  box(postX, postY - 5, 1, h, '#582c59')
  for (let i = 0; i < 2; i++) {
    box(postX - 9, postY + i * 10, 22, 2, night)
    for (const k of [-8, -4, 7, 11]) box(postX + k, postY - 2 + i * 10, 2, 3, night)
  }
  box(postX + 3, postY + 24, 6, 12, night)
  box(postX + 4, postY + 25, 5, 1, rim)
  const roof = Math.round(0.934 * h)
  box(0, roof, w, h, night)
  box(0, roof, w, 2, '#483060')
  for (let x = 0; x < w; x += 29) {
    box(x, roof, 27, 1, '#805083')
    box(x, roof + 4, 26, 1, rim)
  }
  const catX = Math.round(w * 0.136)
  const cat = [
    '  k           k       ',
    '  kk         kk       ',
    '  kkkk     kkkk       ',
    '  kkkkkkkkkkkkk       ',
    ' kkkkkkkkkkkkkkk      ',
    ' kkkkyykkkkyykkk      ',
    ' kkkkyykkkkyykkk      ',
    '  kkkkkkkkkkkkk       ',
    '    kkkkkkkkk         ',
    '    kkkkkkkkk         ',
    '   kkkkkkkkkkk      kk',
    '   kkkkkkkkkkk      kk',
    '  kkkkkkkkkkkkk      k',
    '  kkkkkkkkkkkkk     kk',
    '  kkkkkkkkkkkkkkkkkkk ',
    '  kkkkkkkkkkkkkkkkkk  ',
  ]
  const scale = h > 360 ? 2 : 1
  const ledge = roof - Math.round(h * 0.124)
  box(0, ledge, catX + 16 * scale, roof - ledge, night)
  box(0, ledge, catX + 18 * scale, 4, night)
  box(0, ledge, catX + 18 * scale, 1, '#dc7595')
  box(0, ledge + 1, catX + 18 * scale, 1, '#603974')
  for (let i = 1; i < 4; i++) box(catX - 9 * scale, ledge + 3 + i * 3 * scale, 15 * scale, scale, rim)
  cat.forEach((line, y) =>
    [...line].forEach((k, x) => {
      if (k !== ' ')
        box(
          catX + (x - 8) * scale,
          ledge + (y - cat.length) * scale,
          scale,
          scale,
          k === 'y' ? '#ffda71' : night,
        )
    }),
  )
}
