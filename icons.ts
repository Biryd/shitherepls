import type { Weapon } from './content'
// Each icon is drawn on an 18-pixel grid so it stays sharp on the shop shelf.
export function icon(id: Weapon) {
  const c = document.createElement('canvas')
  c.width = c.height = 18
  const ctx = c.getContext('2d')!,
    ivory = '#fff4cc',
    gold = '#ffc148',
    ink = '#192039',
    red = '#ff674c',
    blue = '#52cdff'
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  const line = (x: number, y: number, len: number, col: string) => {
    for (let i = 0; i < len; i++) box(x + i, y - i, 2, 2, col)
  }
  switch (id) {
    case 'horn':
      box(5, 10, 3, 6, red)
      box(2, 6, 5, 5, gold)
      for (let i = 0; i < 5; i++) box(7 + i, 6 - i, 1, 5 + 2 * i, ivory)
      box(12, 2, 2, 13, red)
      box(15, 7, 2, 2, gold)
      break
    case 'bell':
      box(8, 1, 2, 3, gold)
      box(6, 3, 6, 8, gold)
      box(4, 5, 10, 7, gold)
      box(2, 11, 14, 3, '#ee8332')
      box(7, 14, 4, 2, ivory)
      box(5, 6, 2, 4, ivory)
      break
    case 'mic':
      box(2, 5, 14, 10, red)
      box(5, 2, 8, 3, ivory)
      box(3, 7, 12, 6, ink)
      box(5, 8, 3, 3, blue)
      box(11, 8, 3, 3, blue)
      break
    case 'paper':
    case 'gaze':
      box(3, 2, 12, 14, ivory)
      box(5, 4, 8, 1, ink)
      box(5, 7, 5, 1, ink)
      box(5, 10, 7, 1, ink)
      if (id === 'gaze') {
        line(9, 12, 6, red)
        box(7, 10, 2, 2, red)
      } else box(11, 12, 3, 3, blue)
      break
    case 'phone':
      box(4, 1, 10, 16, ivory)
      box(5, 3, 8, 10, '#285795')
      line(7, 8, 4, gold)
      line(6, 11, 4, gold)
      box(8, 14, 2, 2, ink)
      break
    case 'pen':
    case 'chalk':
      line(2, 14, 12, id === 'chalk' ? ivory : blue)
      line(3, 14, 11, id === 'chalk' ? '#afbddd' : '#486fc3')
      if (id === 'pen') line(11, 5, 4, gold)
      break
    case 'compass':
      for (let i = 0; i < 6; i++) {
        box(8 - i, 3 + i * 2, 2, 3, ivory)
        box(8 + i, 3 + i * 2, 2, 3, blue)
      }
      box(7, 2, 4, 4, gold)
      box(4, 10, 10, 1, red)
      break
    case 'drone':
      box(2, 6, 14, 2, blue)
      box(1, 3, 6, 2, ivory)
      box(11, 3, 6, 2, ivory)
      box(5, 7, 8, 6, gold)
      box(7, 8, 4, 4, ink)
      box(8, 9, 2, 2, red)
      break
    case 'book':
      box(2, 2, 14, 14, red)
      box(4, 2, 1, 14, '#bc4354')
      box(5, 4, 9, 4, ivory)
      box(5, 12, 11, 2, ivory)
      break
    case 'hoop':
      box(2, 2, 14, 7, ivory)
      box(4, 4, 10, 4, '#366bbd')
      for (let i = 0; i < 4; i++) box(5 + i * 2, 8, 1, 8, ivory)
      box(3, 7, 12, 2, red)
      box(5, 12, 8, 1, ivory)
      break
    case 'rope':
      for (let i = 0; i < 7; i++) {
        box(2 + i, 9 + Math.round(Math.sin(i * 0.48) * 5), 2, 2, blue)
        box(14 - i, 9 + Math.round(Math.sin(i * 0.48) * 5), 2, 2, blue)
      }
      box(2, 3, 3, 7, red)
      box(13, 3, 3, 7, red)
      break
    case 'medal':
      box(4, 1, 4, 7, red)
      box(10, 1, 4, 7, blue)
      box(5, 7, 8, 9, gold)
      box(4, 9, 10, 5, gold)
      box(8, 9, 2, 5, ivory)
      break
    case 'bottle':
      box(6, 1, 6, 3, red)
      box(7, 4, 4, 3, ivory)
      box(5, 6, 8, 11, blue)
      box(5, 9, 8, 4, ivory)
      box(8, 9, 2, 4, red)
      break
    case 'bat':
      line(2, 14, 13, '#e99349')
      line(6, 12, 8, ivory)
      line(1, 15, 5, red)
      break
    case 'shoe':
      box(5, 2, 8, 13, '#38cdb7')
      box(6, 14, 6, 3, '#15739a')
      box(4, 5, 10, 5, ivory)
      box(6, 7, 6, 2, red)
      break
    case 'broom':
      line(4, 12, 11, gold)
      box(2, 10, 7, 6, ivory)
      box(2, 10, 7, 2, red)
      box(3, 14, 1, 2, gold)
      box(6, 14, 1, 2, gold)
  }
  return c
}
