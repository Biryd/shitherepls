import { Texture } from 'pixi.js'
import { heroes, campuses, type Hero } from './content'
import portrait from './assets/scholar.webp'

// 小图案按整数像素绘制，战斗和选角共用同一套素材。
function pixel(rows: string[], colors: Record<string, string>) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(...rows.map((r) => r.length))
  canvas.height = rows.length
  const ctx = canvas.getContext('2d')!
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (colors[c]) {
        ctx.fillStyle = colors[c]
        ctx.fillRect(x, y, 1, 1)
      }
    }),
  )
  return canvas
}

const slime = pixel(
  [
    '........kkkkkkkk........',
    '......kkhrrrrrrrkk......',
    '.....khhhwwhrrrrrrk.....',
    '....khhwwwrrrrrrrrrk....',
    '...khhwhhrrrrrrrrrrrk...',
    '..khrrrrrrrrrrrrrrrrrk..',
    '..khrrrkrrrrrrrrkrrrrk..',
    '.khrrrrkkrrrrrrkkrrrrrk.',
    '.krrrrrrkkrrrrkkrrrrrrk.',
    'krrrhhrrkkrddrkkrrhhrrrk',
    'krrrddrrrrkkkkrrrrddrrrk',
    'krrrrrrrrrrrrrrrrrrrrrdk',
    'kdrrrrrrrrrrrrrrrrrrrddk',
    '.kddrrrrrrrrrrrrrrrdddk.',
    '..kbddddddddddddddddbk..',
    '...kkbbbbbbbbbbbbbbkk...',
    '.....kkkkkkkkkkkkkk.....',
  ],
  { k: '#280f2e', r: '#ff5058', d: '#d22649', h: '#ff9090', w: '#fff7e1', b: '#8d1f46' },
)

const gemPixels = [
  '.....k.....',
  '....kwk....',
  '...kwwck...',
  '..kwcgcck..',
  '.kwcgggbbk.',
  'kwccggggbbk',
  'kgggggggbbk',
  '.kbggggbbk.',
  '..kbbgdbk..',
  '...kbdkk...',
  '....kbk....',
  '.....k.....',
]
const gem = pixel(gemPixels, {
  k: '#0e283e',
  w: '#e2fffb',
  c: '#83fff2',
  g: '#24ecaf',
  b: '#05a289',
  d: '#196f76',
})
const blueGem = pixel(gemPixels, {
  k: '#141c45',
  w: '#ffffff',
  c: '#b6faff',
  g: '#47b8ff',
  b: '#2866ff',
  d: '#22359c',
})
const violetGem = pixel(gemPixels, {
  k: '#211044',
  w: '#ffffff',
  c: '#fddcff',
  g: '#d580ff',
  b: '#8942fa',
  d: '#6826ac',
})

const cash = pixel(
  [
    '....kkkkk....',
    '..kklllllkk..',
    '.klwwyyyyyyk.',
    '.klwyooolyok.',
    'klwyooyoyoook',
    'klyyooyoyoook',
    'klyyooyoyoook',
    'klyyooyoyoook',
    'kooyooyoyoook',
    '.koylooolook.',
    '.koyyyyyyook.',
    '..kkoooookk..',
    '....kkkkk....',
  ],
  { k: '#401834', l: '#ffffb8', o: '#dd650e', y: '#ffca1d', w: '#ffffff' },
)
const orb = pixel(['..oooyyyyyy..', '.ooyywwwwwwy.', 'ooyywwwwwwwwy', '.ooyywwwwwwy.', '..oooyyyyyy..'], {
  o: '#ed6e17',
  y: '#ffc234',
  w: '#fff9bd',
})

const hood = pixel(
  [
    '...............kkkkkkkkk.......',
    '.............kkssssssssskk.....',
    '............kswwwwwwbbbbssk....',
    '...........kswwwbbbbbbbbbbsk...',
    '..........kswbbbbbbbbbbbbbbdk..',
    '..........ksbbbbbbbbbbbbbbbddk.',
    '.........ksbbbbbbssssssssbsbdk.',
    '.........ksbbbbbskkkkkkkkksbdk.',
    '.........ksbbbbkknnnnnnnnnkkdk.',
    '.........ksbbbkknnnnnnnnnnnkkk.',
    '.........kbbdbknnwwnnnnnwwnnkk.',
    '.........kbddkknnyynnnnnyynnkk.',
    '.........kbddkknnyynnnnnyynnkk.',
    '..........kdddkknnnnnnnnnnnkk..',
    '.........krkdddkkknnnnnnnkkk...',
    '........krhrkkkkkkkkkkkkkrk....',
    '..kkkkkkrhrrrhhhhhhhhhrrrak....',
    'kkrhhhrrhrraagrrrrrrrrraagk....',
    '.krrrraarrraakdddkkgygkkddkk...',
    '..kaaakkkkaakbbbdkkkykkbsbbk...',
    '.kaakk...kakbsbbkbbbdgbdkbbk...',
    'kakk......kksbbbkbbbdgbdkaak...',
    'kk........knaaaakbbbdgbdkggk...',
    '..........knggggkkkgggkkkgnk...',
    '...........knngnkddgggddkkk....',
    '............kkkkdbbbkbbbddk....',
    '..............kddbbk.kbbbdk....',
    '.............kannnak.kaannak...',
    '.............knaaaak.knaaaank..',
    '.............kkkkkkk.kkkkkkkk..',
  ],
  {
    k: '#090c27',
    n: '#19213e',
    s: '#6bc6ff',
    w: '#ecfeff',
    b: '#357dfa',
    d: '#2943a0',
    g: '#f1ae4e',
    y: '#ffee7c',
    r: '#f33e48',
    h: '#ff8b5a',
    a: '#9a3934',
  },
)

const ace = pixel(
  [
    '......kkkkkkkkkk.....',
    '.....kbbbwwbbbbkk....',
    '....kbbbwwbbbbbbkk...',
    '...kkbbkkkkkkkkkkk...',
    '..krrrrrrrrrrrrrrrk..',
    '..kwwwwwwwwwwwwwwwk..',
    '..kbbbssppppsssbbbk..',
    '..kbbpppppppppppbbk..',
    '..kbsppkkppppkkpsbk..',
    '.ksbpppkppppppkppbsk.',
    '.kssppppppsspppppssk.',
    '..kksspppkwwkppsskk..',
    '....kksspppppsskk....',
    '....krwwssssswwrk....',
    '...kprrrwwwwwrrrpk...',
    '..ksprrrrrrrrrrrpsk..',
    '..ksprrrwwrrwwrrpsk..',
    '..ksprrrrrrrrrrrpsk..',
    '..ksskrrrrrrrrrkssk..',
    '...kpkwwwwwwwwwkpk...',
    '....krrrrrrrrrrrk....',
    '....krrrkkkrrrrrk....',
    '....kwwwk.kwwwwwk....',
    '....kpssk..ksspk.....',
    '....krrrk..krrrk.....',
    '...kwwwwk..kwwwwk....',
    '..kkkkkkk..kkkkkkk...',
  ],
  { k: '#110e2a', b: '#352239', p: '#ffbf7c', s: '#df7754', r: '#f84738', w: '#fff5cd' },
)
function teacher(n: number) {
  return pixel(
    [
      '.......kkkkkkkkk......',
      '.....kkhhwhhhhhhk.....',
      '....khhwhhhhhhhhhk....',
      '....khhhhhhhhhhhhhk...',
      '....khhppppppppphhk...',
      '....khppppppppppphk...',
      '...kshpkkkpppkkkphsk..',
      '...kspkwwwkkkwwwkpsk..',
      '...kspkwkkkpkwkkkpsk..',
      '....kpppppssspppppk...',
      '....kssppkkkpppssk....',
      '.....kssssssssssk.....',
      '....kkcwwsssswwckk....',
      '...kcccdwwrrwwdccck...',
      '..kcccccdwrrwdccccck..',
      '..kcckccdwrrwdckccck..',
      '..kwskcccdrrdcckswwk..',
      '..kpskcccdrrdcckppsk..',
      '..kpskccccddcccksssk..',
      '...kkkccccddccckkkk...',
      '.....kkkkggkkkkk......',
      '.....kdddddddddk......',
      '.....kdddk.kdddk......',
      '.....kdddk.kdddk......',
      '....khhhhk.khhhhk.....',
      '....kkkkkk.kkkkkk.....',
    ],
    {
      k: '#0b0f25',
      h: ['#754443', '#242742', '#53294c', '#9c5431', '#fff9e7', '#8f6474', '#293f59', '#c0cada'][n],
      s: '#d87a51',
      p: '#ffc488',
      w: '#fffcde',
      d: '#213059',
      g: '#ffe169',
      c: ['#2980ea', '#8050cf', '#d32a41', '#ff6b1e', '#ffedb8', '#7835b7', '#00a897', '#3b4464'][n],
      r: '#ffbc38',
    },
  )
}
function finalBoss(map: number) {
  const base = teacher([3, 2, 4, 5, 6, 7][map])
  const sprite = canvas(32, 32)
  const ctx = sprite.getContext('2d')!
  ctx.drawImage(base, 5, 6)
  const black = '#101328',
    white = '#fff7d5',
    gold = '#ffc645'
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  switch (map) {
    case 0: // 头带和篮球
      box(9, 9, 15, 2, white)
      box(7, 9, 4, 1, white)
      box(23, 18, 7, 9, black)
      box(22, 19, 9, 7, black)
      box(23, 19, 7, 7, '#fc873d')
      box(26, 19, 1, 7, '#783234')
      box(23, 22, 7, 1, '#783234')
      break
    case 1: // 教鞭
      box(23, 15, 2, 11, black)
      box(24, 14, 1, 10, gold)
      break
    case 2: // 厨师帽与锅铲
      box(8, 2, 16, 5, black)
      box(10, 0, 12, 10, black)
      box(9, 3, 14, 3, white)
      box(11, 1, 10, 8, white)
      box(11, 7, 10, 1, '#91a2bc')
      box(24, 17, 2, 9, black)
      box(23, 13, 4, 6, black)
      box(24, 14, 2, 4, '#a4cedf')
      break
    case 3: // 书本
      box(19, 17, 9, 11, black)
      box(20, 18, 7, 9, '#e2485e')
      box(20, 25, 7, 2, white)
      box(21, 19, 5, 2, gold)
      break
    case 4: // 帽檐和扫帚
      box(9, 7, 15, 3, '#61f1c8')
      box(6, 9, 18, 1, black)
      box(24, 10, 2, 17, black)
      box(24, 10, 1, 16, '#b9814e')
      box(21, 24, 8, 6, black)
      box(22, 25, 6, 4, gold)
      box(22, 26, 6, 1, '#d04d49')
      break
    case 5: // 校长金冠
      box(10, 3, 12, 7, black)
      box(11, 5, 10, 4, gold)
      for (const x of [11, 15, 19]) box(x, 2, 2, 4, gold)
      box(15, 6, 2, 2, '#e22661')
  }
  return sprite
}
const sheet: Record<string, HTMLCanvasElement | HTMLImageElement> = {
  slime,
  gem,
  blueGem,
  violetGem,
  cash,
  orb,
  hood,
  ace,
}
export const portraits: Record<string, string> = {}
function canvas(width: number, height = width) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}
export async function imageFile(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}
function mob(i: number) {
  const c = canvas(42, 34),
    ctx = c.getContext('2d')!
  ctx.filter = 'hue-rotate(' + [0, 34, 255, 112, 305, 174, 202, 17][i] + 'deg)'
  ctx.drawImage(slime, 9, 11)
  ctx.filter = 'none'
  const block = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  if (i === 1) {
    for (const x of [1, 30]) {
      block(x, 11, 11, 5, '#fbedd3')
      block(x + 2, 16, 7, 3, '#9edde6')
    }
  } else if (i === 2 || i === 7) {
    block(10, 9, 22, 6, '#25334c')
    block(14, 6, 14, 4, '#8299bc')
    block(11, 10, 20, 3, '#c5ebf9')
    block(20, 7, 3, 8, '#ffcc41')
  } else if (i === 3 || i === 6) {
    block(7, 10, 28, 4, '#221536')
    block(11, 7, 20, 4, '#533088')
    block(14, 2, 11, 6, '#332169')
    block(18, 6, 5, 4, i === 6 ? '#ff72ee' : '#63ff9d')
    if (i === 6) {
      block(33, 12, 2, 16, '#ee9845')
      block(31, 8, 6, 6, '#c388ff')
      block(32, 9, 2, 2, '#fff')
    }
  } else if (i === 4) {
    block(18, 6, 6, 6, '#281736')
    block(20, 3, 5, 4, '#ffa628')
    block(23, 1, 4, 4, '#ffffb8')
  } else if (i === 5) {
    block(17, 10, 9, 3, '#332554')
    block(20, 7, 3, 9, '#332554')
    block(21, 8, 1, 7, '#b5fdfb')
  }
  return c
}
export const textures = new Map<string, Texture>()
export async function loadArt() {
  for (let i = 0; i < 11; i++) sheet['m' + i] = i >= 8 ? teacher(i - 8) : mob(i)
  campuses.forEach((_, i) => {
    sheet['boss' + i] = finalBoss(i)
  })
  for (const h of heroes) {
    const src =
      h.portrait ?? (h.art === 'scholar' ? portrait : (sheet[h.art] as HTMLCanvasElement).toDataURL())
    portraits[h.id] = src
    sheet[h.id] = await imageFile(src)
  }
  for (const [name, source] of Object.entries(sheet)) {
    const t = Texture.from(source)
    t.source.scaleMode = 'nearest'
    textures.set(name, t)
  }
  const field = document.getElementById('decor')!
  const spots = [
    [8, 41],
    [17, 75],
    [81, 65],
    [91, 39],
    [32, 90],
    [66, 86],
    [12, 54],
    [89, 80],
    [6, 71],
    [75, 30],
    [23, 35],
  ]
  spots.forEach(([x, y], i) => {
    const img = new Image()
    img.src = (i < 5 ? slime : gem).toDataURL()
    img.className = i < 5 ? 'mob' : 'gem'
    img.style.cssText = 'left:' + x + '%;top:' + y + '%;animation-delay:-' + i * 0.4 + 's'
    field.append(img)
  })
}
export const heroHeight = (h: Hero) => (h.art === 'scholar' ? 80 : 66)
// 两条阶梯状的像素波前共用纹理，只缩放攻击范围。
export function waveTexture(gold: boolean) {
  const name = gold ? 'gold' : 'blue'
  if (!textures.has(name)) {
    const c = document.createElement('canvas')
    c.width = c.height = 224
    const ctx = c.getContext('2d')!
    for (let i = 0; i < 224; i++)
      for (let j = 0; j < 224; j++) {
        const r = Math.hypot(i - 112, j - 112)
        if (r > 111 || r < 87) continue
        const angle = Math.atan2(j - 112, i - 112)
        // Cache an equalizer band inside the shock front. Drawing it adds no per-frame paths.
        const beat = (1 + Math.cos(angle * 16)) * 0.5
        const bar = Math.abs(Math.sin(angle * 64)) < 0.61 && r > 94 - 18 * beat ** 3 && r < 98
        const ring = r > 108 || (bar && r > 93)
        const edge = r > 105 || bar
        if (!edge && r < 101) continue
        ctx.fillStyle = ring
          ? gold
            ? '#fff5ac'
            : '#bcfaff'
          : edge
            ? gold
              ? '#ffad26'
              : '#39c3ff'
            : gold
              ? '#ff922d65'
              : '#217df868'
        ctx.fillRect(i, j, 1, 1)
      }
    const texture = Texture.from(c)
    texture.source.scaleMode = 'nearest'
    textures.set(name, texture)
  }
  return textures.get(name)!
}
