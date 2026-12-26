import { Texture } from 'pixi.js'
import type { Hero } from './content'
import { textures, heroHeight } from './sprites'

// Draw each distinct pose once at pixel resolution. The feet share a ground line
// and the extra transparent margin leaves space for a raised arm or a projectile.
type Pose = { texture: Texture; height: number; ax: number; ay: number }
const frames = new Map<string, Pose>()
const edges = new WeakMap<Texture, Texture>()
export function outline(texture: Texture) {
  const cached = edges.get(texture)
  if (cached) return cached
  const image = texture.source.resource as HTMLCanvasElement | HTMLImageElement
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const c = canvas.getContext('2d')!
  c.drawImage(image, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, image.width, image.height)
  const mask = Texture.from(canvas)
  mask.source.scaleMode = 'nearest'
  edges.set(texture, mask)
  return mask
}
export function pose(h: Hero, step: number, action: number): Pose {
  const name = h.id + '-' + step + '-' + action
  const cached = frames.get(name)
  if (cached) return cached
  const texture = textures.get(h.id)!
  const source = texture.source.resource as HTMLImageElement | HTMLCanvasElement
  const scholar = h.id === 'scholar',
    hood = h.id === 'ranger',
    ace = h.id === 'hooper'
  if (!scholar && !hood && !ace) {
    return {
      texture,
      height: heroHeight(h),
      ax: h.art === 'scholar' ? 0.483 : h.art === 'hood' ? 0.65 : 0.5,
      ay: 0.97,
    }
  }
  const height = scholar ? 96 : source.height,
    width = scholar ? 82 : source.width
  const pad = scholar ? 20 : 10
  const canvas = document.createElement('canvas')
  canvas.width = width + pad * 2
  canvas.height = height + pad + 2
  const c = canvas.getContext('2d')!
  c.imageSmoothingEnabled = false
  c.translate(pad, pad)
  const rect = (x: number, y: number, w: number, d: number, col: string) => {
    c.fillStyle = col
    c.fillRect(x, y, w, d)
  }
  const piece = (x: number, y: number, w: number, d: number, dx = 0, dy = 0) => {
    c.drawImage(
      source,
      (x * source.width) / width,
      (y * source.height) / height,
      (w * source.width) / width,
      (d * source.height) / height,
      x + dx,
      y + dy,
      w,
      d,
    )
  }
  const unit = scholar ? 3 : 1,
    ink = '#100f23',
    skin = '#ffbc86'
  const split = scholar ? 38 : hood ? 20 : 10,
    knee = scholar ? 77 : hood ? 25 : 22
  const stride = [0, 1, 2, 1, 0, -1, -2, -1][step]
  // A planted foot stays at ground level while the other clears the floor.
  for (const side of [-1, 1]) {
    const x = side === -1 ? 0 : split,
      w = side === -1 ? split : width - split
    const lift = side * stride > 0 ? unit * (Math.abs(stride) === 2 ? 1 : 2) : 0
    const shift = side * unit * (Math.abs(stride) === 2 ? 1 : 0)
    piece(x, knee, w, height - knee, shift, -lift)
  }
  // action 1 prepares a shot, 2 releases, 3 follows through, 4 is a dash.
  const crouch = action === 1 || action === 4
  const lean = action === 4 ? 2 : action === 2 ? 1 : 0
  const dy = crouch ? unit : 0
  const dx = (scholar ? -1 : 1) * unit * lean
  if (scholar) {
    piece(0, 55, width, knee - 55, 0, dy)
    piece(0, 0, width, 55, dx, dy)
    if (action === 2 || action === 3) {
      const mouth = action === 2 ? 6 : 3
      rect(29 + dx, 37, 8, mouth, '#43182a')
      rect(30 + dx, 37, 6, 1, '#fff4d2')
      rect(31 + dx, 36 + mouth, 5, 1, '#ef6356')
      // Cup the near hand beside the mouth as the shout rings out.
      const x = action === 2 ? 17 : 19,
        y = action === 2 ? 36 : 44
      c.clearRect(0, 55, 21, 21)
      rect(x - 2, y + 3, 6, 20, ink)
      rect(x, y + 2, 5, 19, skin)
      rect(x - 1, y - 1, 7, 12, ink)
      rect(x, y, 5, 10, skin)
      rect(x + 4, y + 1, 2, 8, '#ffd3a2')
      rect(x - 1, y + 15, 6, 6, '#eb865a')
      rect(x, y + 14, 6, 5, skin)
      if (action === 2) for (let i = -1; i <= 1; i++) rect(8 - Math.abs(i) * 2, 39 + i * 7, 5, 2, '#8afffb')
    } else if (stride !== 0) {
      c.clearRect(55, 55, 12, 21)
      piece(55, 55, 12, 21, 0, dy - Math.max(0, stride * 2))
    }
  } else if (hood) {
    // Keep the hood over the shoulders as the scarf tip trails a stride behind.
    piece(0, 0, 11, knee, dx, dy + Math.sign(stride))
    piece(11, 0, width - 11, knee, dx, dy)
    const extend = action === 2 ? 4 : action === 3 ? 2 : 0
    const x = 25 + extend + dx,
      y = action === 1 ? 18 : action === 2 ? 15 : 17
    rect(23 + dx, y, 4 + extend, 5, ink)
    rect(24 + dx, y + 1, 3 + extend, 3, '#377df1')
    rect(x + 1, y - 1, 9, 3, ink)
    rect(x + 2, y, 7, 1, '#ffc249')
    rect(x, y, 4, 4, ink)
    rect(x + 1, y + 1, 2, 2, '#79cfff')
    if (action === 2) {
      rect(x + 9, y - 1, 3, 3, '#fff4a2')
      rect(x + 10, y - 3, 1, 7, '#ffffea')
    }
  } else {
    piece(0, 0, width, knee, dx, dy)
    if (action === 1 || action === 2 || action === 3) {
      c.clearRect(16 + dx, 14 + dy, 5, 6)
      const x = 16 + dx,
        y = action === 1 ? 9 : action === 2 ? 4 : 7
      rect(x, 12, 4, 4, ink)
      rect(x + 1, 12, 2, 3, skin)
      rect(x + 1, y, 4, 5 + 12 - y, ink)
      rect(x + 2, y + 1, 2, 15 - y, skin)
      rect(x + 2, y - 1, 4, 3, ink)
      rect(x + 3, y, 3, 1, skin)
      if (action === 1) {
        rect(16, 1, 7, 9, ink)
        rect(15, 2, 9, 7, ink)
        rect(16, 2, 7, 7, '#ff933d')
        rect(19, 2, 1, 7, '#713128')
        rect(16, 5, 7, 1, '#713128')
        rect(17, 3, 2, 1, '#ffe085')
      } else if (action === 2) {
        rect(x + 5, 0, 1, 2, '#fff7c4')
        rect(x + 7, 2, 2, 1, '#fff7c4')
      }
    }
  }
  const baked = Texture.from(canvas)
  baked.source.scaleMode = 'nearest'
  const frame = {
    texture: baked,
    height: (heroHeight(h) * canvas.height) / height,
    ax: (pad + width * (scholar ? 0.483 : hood ? 0.65 : 0.5)) / canvas.width,
    ay: (pad + height * 0.97) / canvas.height,
  }
  frames.set(name, frame)
  return frame
}
