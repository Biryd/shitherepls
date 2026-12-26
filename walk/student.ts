import { type Pen, oval, rect } from './pixel'

const colors: Record<string, string> = {
  k: '#231d3c',
  h: '#303257',
  m: '#51507a',
  s: '#ffcc92',
  f: '#e89569',
  p: '#ef875a',
  w: '#fffde9',
  b: '#468dca',
  n: '#244798',
  t: '#7ce1d3',
  y: '#ffb336',
  r: '#ec5833',
}
const hair = [
  '.....kk.kk.....',
  '...kkhhkhhkk...',
  '..khhhhhhhhmk..',
  '.khhmmhhmmmhhk.',
  '.khhmhhhhhhhhk.',
  'khhhhhhhhhhhhhk',
]
const forward = [
  '.khhhkhhkhhhhk.',
  '.khhsskhsskhhk.',
  '.kkssskssssskk.',
  '.ksfskssskssfk.',
  '.kkppssssssppk.',
  '...kfsssssfk...',
  '....kkfffkk....',
]
const back = [
  '.khhhhhhhhhhhk.',
  '.khhhhhhhhhhhk.',
  '.kkhhhhhhhhhkk.',
  '.kskhhhhhhhksk.',
  '.kkhkkkkkkkhkk.',
  '...kkhkkkhkk...',
  '....kkfffkk....',
]
const side = [
  '.khhhhhhkhhhhk.',
  '.khhhhhhhkshkk.',
  '.khhhhhhksssk..',
  '.khhhkskssksk..',
  '.khhhkffssspk..',
  '..kkhkfssssk...',
  '....kkfffkk....',
]
export function student(
  c: Pen,
  x: number,
  y: number,
  dir: string,
  step: number,
  time: number,
  hidden = false,
) {
  const stride = Math.round(Math.sin(step) * 1.8)
  const bob = Math.abs(stride) === 2 ? 1 : 0
  const sideways = dir === 'left' || dir === 'right'
  c.save()
  c.translate(x, y)
  if (hidden) c.globalAlpha = 0.73
  else oval(c, '#26244269', 1, 0, 8, 3)
  if (dir === 'left') c.scale(-1, 1)
  for (const j of [-1, 1]) {
    const leg = (sideways ? stride : 2) * j - 2
    const h = j * stride > 0 ? 1 : 0
    rect(c, colors.k, leg, -7, 5, 8 - h)
    rect(c, colors.n, leg + 1, -6, 3, 4 - h)
    rect(c, colors.w, leg + 1, -2 - h, 3, 2)
  }
  function sprite(rows: string[], top: number) {
    rows.forEach((row, i) =>
      [...row].forEach((v, j) => {
        if (v !== '.') rect(c, colors[v], j - 7, i + top - bob, 1, 1)
      }),
    )
  }
  sprite(
    sideways
      ? [
          '....kbbbbk.....',
          '...kykwwwbk....',
          '..kyrkbwwwk....',
          '..krrkbwwwk....',
          '..kyrkbwwbk....',
          '...kkkkbbbk....',
          '.....knnnnk....',
        ]
      : dir === 'up'
        ? [
            '....kbbbbbk....',
            '...kwryyyrwk...',
            '..kbkyyyyykbk..',
            '..kwkyrrrykwk..',
            '..kbkryyyrkbk..',
            '...kkrrrrrkk...',
            '...kknnnnnkk...',
          ]
        : [
            '....kbtwtbk....',
            '...kwwbtbwwk...',
            '..kbwwwbwwwbk..',
            '..kbwwwbwywbk..',
            '..kwwwwbwwwwk..',
            '..kkbbbtbbbkk..',
            '....knnnnnk....',
          ],
    -12,
  )
  for (const j of [-1, 1]) {
    if (sideways && j === 1) continue
    const arm = sideways ? stride - 1 : j * 5 - 1,
      top = -9 - bob + (sideways ? 0 : Math.round((j * stride) / 2))
    rect(c, colors.k, arm, top, 3, 5)
    rect(c, colors.w, arm + 1, top, 2, 2)
    rect(c, colors.s, arm + 1, top + 2, 2, 2)
  }
  sprite(hair, -24)
  sprite(dir === 'up' ? back : sideways ? side : forward, -18)
  if (hidden) {
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-atop'
    rect(c, '#ffdc805e', -10, -27, 21, 30)
    c.globalCompositeOperation = 'source-over'
    // One dark pixel around the occluded silhouette keeps it readable on the bright gallery roofs.
    const frame = c.getImageData(x - 12, y - 28, 25, 32)
    const pixels = frame.data
    const stride = frame.width * 4
    for (let a = stride + 3; a < pixels.length - stride; a += 4) {
      if (pixels[a] || Math.max(pixels[a - 4], pixels[a + 4], pixels[a - stride], pixels[a + stride]) < 128)
        continue
      pixels[a - 3] = 21
      pixels[a - 2] = 26
      pixels[a - 1] = 56
      pixels[a] = 126
    }
    c.putImageData(frame, x - 12, y - 28)
  }
  const hy = -35 + Math.round(Math.sin(time * 3) * 1.4)
  for (let j = 0; j < 5; j++) {
    rect(c, colors.k, j - 5, hy + j, 11 - 2 * j, 2)
    rect(c, j < 1 ? '#fffac5' : '#ffb737', j - 4, hy + j, 9 - 2 * j, 1)
  }
  c.restore()
}
