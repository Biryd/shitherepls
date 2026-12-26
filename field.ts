import { Texture } from 'pixi.js'
import court from './assets/court.webp'
import buildings from './assets/campus.webp'
import { campuses, bounds } from './content'
import { imageFile } from './sprites'

const maps = new Map<number, Texture>()
let tiles: HTMLImageElement, play: HTMLImageElement
export async function loadMap() {
  ;[tiles, play] = await Promise.all([imageFile(buildings), imageFile(court)])
}

// 地面只在进入新校区时绘制一次。一个地面像素对应两个世界单位。
export function terrain(index: number) {
  if (maps.has(index)) return maps.get(index)!
  const canvas = document.createElement('canvas')
  const W = bounds.x / 2,
    H = bounds.y / 2
  canvas.width = 2 * W + 600
  canvas.height = 2 * H + 440
  const c = canvas.getContext('2d')!
  c.translate(canvas.width / 2, canvas.height / 2)
  c.imageSmoothingEnabled = false
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  let seed = 418
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function tree(x: number, y: number, s = 1) {
    c.save()
    c.translate(Math.floor(x), Math.floor(y))
    c.scale(s, s)
    rect(-20, -3, 41, 7, '#060d23a8')
    rect(-4, -22, 8, 23, '#111327')
    rect(-2, -20, 4, 19, '#48324a')
    for (let i = 0; i < 4; i++) {
      const ox = [-11, 12, 0, -2][i],
        oy = [-28, -28, -35, -42][i]
      rect(ox - 14, oy - 6, 28, 17, '#091433')
      rect(ox - 9, oy - 11, 19, 25, '#091433')
      rect(ox - 12, oy - 6, 24, 12, '#0d3149')
      rect(ox - 7, oy - 10, 16, 18, '#103952')
      for (let j = 0; j < 28; j++)
        rect(
          ox - 10 + rand() * 18,
          oy - 9 + rand() * 10,
          4,
          3,
          palette[Math.floor(rand() * palette.length)],
        )
    }
    c.restore()
  }
  const palette = index
    ? ['#10506b', '#1a3864', '#21587a', '#226888']
    : ['#134e56', '#155461', '#187064', '#285560']
  const lamp = (x: number, y: number) => {
    rect(x - 4, y - 3, 9, 6, '#09152a')
    rect(x - 2, y - 35, 5, 33, '#0d1935')
    rect(x - 1, y - 33, 2, 27, '#876650')
    rect(x - 7, y - 43, 15, 14, '#10243c')
    rect(x - 5, y - 41, 11, 10, '#f29141')
    rect(x - 3, y - 40, 7, 7, '#fffabe')
    rect(x - 8, y - 44, 17, 3, '#2e435c')
    rect(x - 4, y - 47, 9, 3, '#263556')
    c.globalCompositeOperation = 'lighter'
    glow(x, y - 36, 30, '#fa932c94')
    glow(x, y + 4, 65, '#ffac343f')
    c.globalCompositeOperation = 'source-over'
  }
  rect(-W - 300, -H - 220, canvas.width, canvas.height, '#0a182f')
  rect(-W, -H, W * 2, H * 2, index ? '#122c42' : '#12384a')
  for (let i = 0; i < 21000; i++) {
    const x = rand() * W * 2 - W,
      y = rand() * H * 2 - H
    rect(x, y, 3 + Math.floor(rand() * 3), 1, rand() < 0.5 ? '#2c7c7645' : '#09183351')
    if (i % 7 === 0) {
      rect(x + 2, y - 2, 2, 3, '#28736c')
      rect(x + 5, y - 1, 1, 2, '#2d696e')
    }
  }
  for (const x of [-465, 0, 465]) {
    rect(x - 65, -H, 130, H * 2, '#697390')
    rect(x - 62, -H, 124, H * 2, '#2b4160')
    for (let y = -H; y < H; y += 19) rect(x, y, 1, 9, '#eacf7654')
  }
  for (const y of [-307, 22, 367]) {
    rect(-W, y - 50, W * 2, 102, '#6e7991')
    rect(-W, y - 47, W * 2, 96, '#2d4362')
    for (let x = -W; x < W; x += 21) rect(x, y, 10, 1, '#eacf7654')
    for (const x of [-465, 0, 465]) {
      for (let i = -4; i <= 4; i++) {
        rect(x + i * 9, y - 46, 5, 12, '#91a5b6')
        rect(x + i * 9, y + 33, 5, 12, '#91a5b6')
      }
    }
  }
  for (let i = 0; i < 12000; i++)
    rect(rand() * W * 2 - W, rand() * H * 2 - H, 2, 1, i % 2 ? '#7883ad26' : '#000e262d')
  const courtAt = (x: number, y: number, w: number, h: number) => {
    rect(x - w / 2 - 12, y - h / 2 - 11, w + 24, h + 22, '#192940')
    rect(x - w / 2 - 10, y - h / 2 - 9, w + 20, h + 18, '#803b50')
    rect(x - w / 2 - 7, y - h / 2 - 6, w + 14, h + 12, '#b26a68')
    rect(x - w / 2 - 6, y - h / 2 - 5, w + 12, h + 10, '#813c51')
    c.drawImage(play, 0, play.height * 0.249, play.width, play.height * 0.685, x - w / 2, y - h / 2, w, h)
    for (const side of [-1, 1]) {
      const dx = x + side * (w / 2 - 14)
      rect(dx - 2, y - 15, 6, 24, '#18203d')
      rect(dx - 6, y - 17, 14, 16, '#c6d5eb')
      rect(dx - 4, y - 14, 10, 11, '#6186a1')
      rect(dx - side * 5 - 4, y - 8, 9, 4, '#ff6c47')
      lamp(x + side * (w / 2 + 7), y - h / 2)
      lamp(x + side * (w / 2 + 7), y + h / 2 + 6)
    }
  }
  for (let j = -1; j <= 1; j++)
    for (const x of [-350, -313, 294, 341]) {
      for (const y of [-415, -236, 213, 303, 447])
        if (rand() > 0.48) tree(x + j * 26, y + rand() * 25, 0.82 + rand() * 0.34)
    }
  for (let k = -2; k <= 2; k++)
    for (const x of [-1, 1]) {
      tree(x * (145 + k * 33), -193 + rand() * 10)
      tree(x * (165 + k * 36), 196 + rand() * 10)
    }
  courtAt(0, 0, 450, 258)
  const points = campuses[index].points
  courtAt(points[6][0] / 2, points[6][1] / 2, 244, 128)
  points.forEach(([xx, yy], i) => {
    const x = Math.round(xx / 2),
      y = Math.round(yy / 2)
    if (i < 6) {
      rect(x - 99, y - 104, 198, 96, '#1c2a45')
      rect(x - 95, y - 100, 190, 91, '#405071')
      c.drawImage(tiles, (i % 3) * 320, Math.floor(i / 3) * 320, 320, 320, x - 89, y - 188, 178, 178)
      lamp(x - 87, y - 4)
      lamp(x + 87, y - 4)
      for (let j = 0; j < 4; j++) rect(x - 32, y - 17 + j * 4, 64, 2, '#8491a9')
    }
    if (i === 7) {
      for (const side of [-1, 1]) {
        rect(x + side * 64 - 8, y + 13, 16, 56, '#a69187')
        rect(x + side * 64 - 5, y + 14, 7, 55, '#554263')
        lamp(x + side * 87, y + 40)
      }
      rect(x - 80, y + 8, 160, 19, '#131c35')
      rect(x - 79, y + 9, 158, 4, '#8595ab')
      rect(x - 51, y + 13, 102, 11, '#b73d4c')
      for (let j = -3; j <= 3; j++) rect(x + j * 14, y + 15, 6, 7, '#ffcb62')
    }
  })
  for (let x = -W - 48; x < W + 100; x += 28) {
    tree(x, -H + 4, 1.3)
    tree(x, H + 46, 1.4)
  }
  for (let y = -H; y < H + 60; y += 25) {
    tree(-W - 17, y, 1.4)
    tree(W + 18, y, 1.4)
  }
  for (const y of [H, -H]) {
    rect(-W, y, W * 2, 3, '#61728c')
    for (let x = -W; x < W; x += 20) rect(x, y - 5, 3, 11, '#b3bac7')
  }
  for (const x of [-W, W]) rect(x, -H, 3, H * 2, '#8995a5')
  if (index) rect(-W, -H, W * 2, H * 2, '#3b62ae35')
  const tex = Texture.from(canvas)
  tex.source.scaleMode = 'nearest'
  maps.set(index, tex)
  return tex
}
