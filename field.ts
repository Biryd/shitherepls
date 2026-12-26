import { Texture } from 'pixi.js'
import court from './assets/court.webp'
import { campuses } from './content'
import { imageFile } from './sprites'
let photo: HTMLImageElement
const cache = new Map<number, Texture>()
export async function loadMap() {
  photo = await imageFile(court)
}
// One pixel covers two game units. Furniture uses the same rectangles as collision tests.
export function terrain(i: number) {
  if (cache.has(i)) return cache.get(i)!
  const map = campuses[i],
    w = map.x,
    h = map.y
  const canvas = document.createElement('canvas')
  canvas.width = w + 400
  canvas.height = h + 400
  const c = canvas.getContext('2d')!
  c.translate(200, 200)
  c.imageSmoothingEnabled = false
  const rect = (x: number, y: number, width: number, height: number, color: string) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height))
  }
  const ink = '#08142a'
  const frame = (x: number, y: number, a: number, b: number, fill: string, edge = ink) => {
    rect(x - 2, y - 2, a + 4, b + 4, edge)
    rect(x, y, a, b, fill)
  }
  const pal = [
    ['#234668', '#29476b', '#d0ebfd'],
    ['#3c4664', '#38405e', '#70ceb3'],
    ['#52636c', '#3f5766', '#ffb366'],
    ['#574557', '#523f50', '#efbd70'],
    ['#29465a', '#36596b', '#75e6ee'],
    ['#572d42', '#5d3348', '#ffd776'],
  ][i]
  rect(-200, -200, w + 400, h + 400, ink)
  for (let y = -200; y < h + 200; y += 12)
    for (let x = -200; x < w + 200; x += 24) rect(x + (y % 24 ? 12 : 0), y, 23, 11, '#182740')
  if (i === 0) {
    c.drawImage(photo, -5, -120, w + 10, h + 156)
  } else {
    const wood = i === 1 || i === 3 || i === 5
    const unit = wood ? 12 : 24
    rect(0, 0, w, h, ink)
    for (let y = 0; y < h; y += unit)
      for (let x = 0; x < w; x += wood ? 48 : 24) {
        rect(
          x,
          y,
          Math.min(w - x, wood ? 48 : 24),
          Math.min(h - y, unit),
          pal[(x / (wood ? 48 : 24) + y / unit) % 2],
        )
        rect(x, y, wood ? 47 : 23, 1, '#ebffff10')
        rect(x, y + unit - 1, wood ? 48 : 24, 1, '#070e262a')
        rect(x, y, 1, unit, '#070e262b')
        if (wood) rect(x + 10, y + 4, 18, 1, '#ffc69712')
      }
    rect(-4, -6, w + 8, 5, pal[2])
    rect(-4, h + 1, w + 8, 6, pal[2])
    rect(-4, -1, 4, h + 2, pal[2])
    rect(w, -1, 4, h + 2, pal[2])
    if (i === 5) {
      frame(w / 2 - 85, 4, 170, h - 8, '#7c354b', '#cb9253')
      for (const x of [w / 2 - 79, w / 2 + 77]) rect(x, 8, 2, h - 16, '#f4c563')
    }
    for (let x = 12; x < w - 40; x += 60) {
      frame(x, -60, 46, 46, '#446596')
      for (let m = 0; m < 2; m++)
        for (let n = 0; n < 2; n++) rect(x + 4 + m * 21, -56 + n * 21, 17, 17, n ? '#6985a4' : '#486796')
      rect(x - 2, -12, 50, 3, '#71809b')
      frame(x + 12, h + 12, 28, 7, '#fdda93')
    }
    frame(w / 2 - 70, -57, 140, 44, i === 1 ? '#175358' : '#243552', '#ad8864')
    c.font = '16px GamePixel, sans-serif'
    c.textAlign = 'center'
    c.fillStyle = pal[2]
    c.fillText(map.name, w / 2, -30)
  }
  for (const b of map.blocks) {
    const x = (map.x + b.x - b.w / 2) / 2,
      y = (map.y + b.y - b.h / 2) / 2,
      a = b.w / 2,
      d = b.h / 2
    rect(x + 3, y + 6, a + 3, d + 3, '#09122680')
    if (i === 4) {
      frame(x, y, a, d, '#6699ae')
      rect(x + 3, y + 2, 4, d - 4, '#b8ecff')
      rect(x, y + d - 5, a, 5, '#355d77')
    } else if (i === 3) {
      frame(x, y, a, d, '#8a543a')
      for (let j = 4; j < d - 9; j += 15) {
        rect(x + 2, y + j, a - 4, 13, '#372332')
        for (let k = 4; k < a - 5; k += 5) {
          const u = (j + k + Math.floor(x)) % 5
          rect(x + k, y + j + u, 4, 12 - u, ['#80c4bb', '#de7252', '#efd375', '#5984b8', '#a17cae'][u])
          rect(x + k, y + j + 8, 4, 1, '#ffeecc')
        }
      }
      rect(x, y, a, 3, '#ecba76')
    } else {
      frame(x, y, a, d, '#78422d')
      rect(x, y, a, d - 6, i === 2 ? '#97adaf' : '#cb8650')
      rect(x + 1, y + 1, a - 2, 3, i === 2 ? '#d1e2d5' : '#ffcf88')
      rect(x + 4, y + d - 5, a - 8, 2, '#aa6944')
      if (i === 2) {
        for (let j = 10; j < a - 10; j += 35) {
          frame(x + j, y + 8, 22, 15, '#c6d5c8', '#526478')
          rect(x + j + 2, y + 10, 9, 10, '#fff4d1')
          rect(x + j + 13, y + 10, 7, 4, '#c16341')
          rect(x + j + 13, y + 16, 7, 5, '#56a558')
        }
      } else {
        rect(x + 6, y + 5, 15, 13, '#ffedc2')
        rect(x + 8, y + 9, 9, 1, '#687692')
        rect(x + 8, y + 12, 7, 1, '#687692')
        rect(x + a - 15, y + 5, 9, 12, '#35588e')
        rect(x + a - 13, y + 7, 5, 2, '#b9e0ff')
        if (i === 5) {
          frame(x + a / 2 - 11, y + 6, 22, 14, '#426b80')
          rect(x + a / 2 - 7, y + 22, 14, 3, ink)
        }
      }
    }
  }
  const shade = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, w * 0.76)
  shade.addColorStop(0, '#070d2400')
  shade.addColorStop(0.72, '#090f2920')
  shade.addColorStop(1, '#030b2088')
  c.fillStyle = shade
  c.fillRect(-200, -200, w + 400, h + 400)
  // Mute scenery once when baking the map, leaving actors and warnings at full saturation.
  c.globalCompositeOperation = 'saturation'
  c.fillStyle = 'rgba(120,120,120,.32)'
  c.fillRect(-200, -200, w + 400, h + 400)
  c.globalCompositeOperation = 'source-over'
  c.fillStyle = 'rgba(40,53,78,.12)'
  c.fillRect(-200, -200, w + 400, h + 400)
  const t = Texture.from(canvas)
  t.source.scaleMode = 'nearest'
  cache.set(i, t)
  return t
}
