import campus from './assets/campus.webp'
import zh1z from './assets/zh1z.webp'
import { drawSkyline } from './skyline'

const games = [
  { id: 'campus', name: '活到下课', genre: '校园生存', players: '1–4 人', art: campus },
  { id: 'zh1z', name: '一中漫游', genre: '像素开放世界', players: '单人', art: zh1z },
]
export function isCampus() {
  const params = new URLSearchParams(location.search)
  return params.get('game') === 'campus' || !!params.get('room')
}

const glyphs: Record<string, string[]> = {
  S: ['0111110', '1100011', '1100000', '0111100', '0000111', '1100011', '0111110'],
  o: ['000000', '000000', '011110', '110011', '110011', '110011', '011110'],
  M: ['1100011', '1110111', '1111111', '1101011', '1100011', '1100011', '1100011'],
  a: ['000000', '000000', '011110', '000011', '011111', '110011', '011111'],
  n: ['000000', '000000', '111110', '110011', '110011', '110011', '110011'],
  y: ['000000', '000000', '110011', '110011', '110011', '110011', '011111', '000011', '011110'],
  h: ['110000', '110000', '111110', '110011', '110011', '110011', '110011'],
  i: ['11', '00', '11', '11', '11', '11', '11'],
  t: ['001100', '001100', '111111', '001100', '001100', '001100', '000111'],
}
function drawTitle(canvas: HTMLCanvasElement) {
  const dots: { x: number; y: number; warm: boolean }[] = []
  let x = 3
  for (const [index, char] of [...'So Many Shit'].entries()) {
    if (char === ' ') {
      x += 9
      continue
    }
    const g = glyphs[char]
    g.forEach((line, row) =>
      [...line].forEach((d, col) => {
        if (d === '1') dots.push({ x: x + col * 3, y: 3 + row * 3, warm: index >= 8 })
      }),
    )
    x += g[0].length * 3 + 3
  }
  canvas.width = x
  canvas.height = 36
  const c = canvas.getContext('2d')!
  for (const [offset, pad, color] of [
    [4, 3, '#140f35'],
    [2, 2, '#301843'],
    [0, 2, '#28163c'],
  ] as const) {
    c.fillStyle = color
    for (const d of dots) c.fillRect(d.x - pad, d.y + offset - pad, 3 + pad * 2, 3 + pad * 2)
  }
  for (const d of dots) {
    c.fillStyle = d.warm ? '#ce4a27' : '#8759bf'
    c.fillRect(d.x, d.y + 4, 3, 3)
    c.fillStyle = d.warm ? '#ff8a2c' : '#c79ce4'
    c.fillRect(d.x, d.y + 2, 3, 3)
  }
  for (const d of dots) {
    c.fillStyle = d.warm ? (d.y < 12 ? '#ffed83' : '#ffc440') : d.y < 15 ? '#fffced' : '#ffeacc'
    c.fillRect(d.x, d.y, 3, 3)
    if (!dots.some((q) => q.x === d.x && q.y === d.y - 3)) {
      c.fillStyle = d.warm ? '#fffad4' : '#ffffff'
      c.fillRect(d.x, d.y, 3, 1)
    }
  }
}
function drawMascot(canvas: HTMLCanvasElement) {
  canvas.width = 46
  canvas.height = 30
  const c = canvas.getContext('2d')!
  const palette: Record<string, string> = {
    k: '#291533',
    s: '#9e432b',
    b: '#e27632',
    g: '#ffa842',
    y: '#ffd657',
    l: '#fff5af',
    w: '#fffdee',
    r: '#ff6b7b',
  }
  const rows = [
    '.............kk.............',
    '........k...kyyk...k........',
    '.......kyk.kyllyk.kyk.......',
    '.......klykylgglykyyk.......',
    '........kyyyyryyyyyk........',
    '........kggggggggggk........',
    '.........kkkkkkkkkk.........',
    '.........kllyyyyyggk........',
    '........klyyyyyygggbk.......',
    '........kyygggggbbbbk.......',
    '.........kbbssssssskk.......',
    '.......kklyyyyyyyyyggkk.....',
    '.....kklyyyyyyyyyyygggbk....',
    '....klyyygggggggggggbbbk....',
    '....kyggggggggggbbbbbbsk....',
    '.....kbbbbbsssssssssssk.....',
    '....kklyyyyyyyyyyyyyyggkk...',
    '...klyyyyyyyyyyyyyyyyyggbk..',
    '..klyygggkkggggggggkkgggbsk.',
    '.klygggggwkggggggggwkgggbbsk',
    '.kyggggggkkggggggggkkgggbbsk',
    '.kggggrrgggggkggkggggrrgbbsk',
    '.kggggrrggggggkkgggggrrbbssk',
    '..kbbbbbbbbbbbbbbbbbbbbbssk.',
    '...kksssssssssssssssssskk...',
    '.....kkkkkkkkkkkkkkkkkk.....',
  ]
  rows.forEach((line, y) =>
    [...line].forEach((key, x) => {
      if (palette[key]) {
        c.fillStyle = palette[key]
        c.fillRect(x + 8, y + 1, 1, 1)
      }
    }),
  )
  for (const [x, y, size] of [
    [3, 15, 2],
    [8, 6, 1],
    [40, 7, 2],
    [43, 20, 1],
  ]) {
    c.fillStyle = '#ffe67f'
    c.fillRect(x, y - size, 1, size * 2 + 1)
    c.fillRect(x - size, y, size * 2 + 1, 1)
  }
}

export function showArcade() {
  const canvas = (id: string) => document.getElementById(id) as HTMLCanvasElement
  drawTitle(canvas('wordmark'))
  drawMascot(canvas('mascot'))
  const resize = () => {
    if (document.body.classList.contains('in-arcade')) drawSkyline(canvas('skyline'))
  }
  resize()
  window.addEventListener('resize', resize)
  const menu = document.getElementById('games')!
  const links = games.map((game) => {
    const a = document.createElement('a')
    a.href = '?game=' + game.id
    a.innerHTML =
      '<span class="schoolArt"></span><span class="gameName"></span><span class="arcadePlay"><svg aria-hidden="true"><use href="#play"/></svg></span>'
    const art = a.querySelector<HTMLElement>('.schoolArt')!
    art.style.backgroundImage = 'url(' + game.art + ')'
    const name = a.querySelector('.gameName')!
    name.textContent = game.name
    const meta = document.createElement('small')
    meta.textContent = game.genre + '　·　' + game.players
    name.append(meta)
    menu.append(a)
    return a
  })
  window.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('in-arcade') || document.querySelector('dialog[open]')) return
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
    const i = links.findIndex((link) => link === document.activeElement)
    if (e.key === 'Enter' && i < 0) {
      e.preventDefault()
      links[0].click()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      links[(Math.max(0, i) + (e.key === 'ArrowUp' ? -1 : 1) + links.length) % links.length].focus()
    }
  })
}
