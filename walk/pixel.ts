export type Pen = CanvasRenderingContext2D
export const X = (m: number) => Math.round((m + 216) * 5)
export const Y = (m: number) => Math.round((m + 400) * 3)
export const width = X(216),
  height = Y(320)
export function canvas(w: number, h: number, willReadFrequently = false) {
  const img = document.createElement('canvas')
  img.width = w
  img.height = h
  const c = img.getContext('2d', { willReadFrequently })!
  c.imageSmoothingEnabled = false
  return c
}
export function rect(c: Pen, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
// Horizontal runs keep sprite edges crisp at integer zoom.
export function oval(c: Pen, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  for (let row = -h; row <= h; row++) {
    const a = Math.round(w * Math.sqrt(1 - (row / (h + 0.25)) ** 2))
    c.fillRect(Math.round(x) - a, Math.round(y + row), 2 * a + 1, 1)
  }
}
export function caption(c: Pen, label: string, x: number, y: number, size = 12, color = '#683d37') {
  c.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(label, Math.round(x), Math.round(y))
}
