import { Texture } from 'pixi.js'
import { heroes, type Hero } from './content'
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

const gem = pixel(
  [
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
  ],
  { k: '#0e283e', w: '#e2fffb', c: '#83fff2', g: '#24ecaf', b: '#05a289', d: '#196f76' },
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
      h: ['#754443', '#242742', '#53294c'][n],
      s: '#d87a51',
      p: '#ffc488',
      w: '#fffcde',
      d: '#213059',
      g: '#ffe169',
      c: ['#2980ea', '#8050cf', '#d32a41'][n],
      r: '#ffbc38',
    },
  )
}
const sheet: Record<string, HTMLCanvasElement | HTMLImageElement> = { slime, gem, orb, hood, ace }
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
        if (r > 111) continue
        const angle = Math.atan2(j - 112, i - 112)
        const ring = r > 108 || (r > 96 && r < 98 && Math.cos(angle * 12) > 0.05)
        const edge = r > 104 || (r > 80 && r < 83 && Math.cos(angle * 10) > 0.55)
        ctx.fillStyle = ring
          ? gold
            ? '#fff5ac'
            : '#bcfaff'
          : edge
            ? gold
              ? '#ffad26'
              : '#39c3ff'
            : gold
              ? '#ffd53222'
              : '#46cfff18'
        ctx.fillRect(i, j, 1, 1)
      }
    const texture = Texture.from(c)
    texture.source.scaleMode = 'nearest'
    textures.set(name, texture)
  }
  return textures.get(name)!
}
