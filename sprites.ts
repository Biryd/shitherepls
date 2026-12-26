import { Texture, Sprite, Container, Graphics } from 'pixi.js'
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

const sheet = { slime, gem, orb, hood }
const textures = new Map<string, Texture>()
export type Hero = 'scholar' | 'ranger'

export async function loadArt() {
  const scholar = document.querySelector<HTMLImageElement>('#scholar')!
  scholar.src = portrait
  document.querySelector<HTMLImageElement>('#ranger')!.src = hood.toDataURL()
  await scholar.decode()
  for (const [name, source] of Object.entries({ ...sheet, scholar })) {
    const texture = Texture.from(source)
    texture.source.scaleMode = 'nearest'
    textures.set(name, texture)
  }
  const field = document.getElementById('decor')!
  const spots = [
    [8, 41],
    [19, 75],
    [81, 65],
    [91, 39],
    [32, 90],
    [66, 86],
    [15, 54],
    [89, 80],
    [6, 71],
    [75, 30],
    [23, 35],
  ]
  spots.forEach(([x, y], i) => {
    const img = document.createElement('img')
    img.src = (i < 5 ? slime : gem).toDataURL()
    img.className = i < 5 ? 'mob' : 'gem'
    img.style.cssText = 'left:' + x + '%;top:' + y + '%;animation-delay:-' + i * 0.4 + 's'
    field.append(img)
  })
}

function sprite(key: string, height: number) {
  const s = new Sprite(textures.get(key)!)
  s.anchor.set(0.5)
  s.scale.set(height / s.texture.height)
  return s
}

function shadow(w: number) {
  return new Graphics()
    .rect(-w + 4, -5, 2 * w - 8, 10)
    .rect(-w, -3, 2 * w, 6)
    .fill({ color: 0x061126, alpha: 0.63 })
}

export function drawPlayer(hero: Hero) {
  const root = new Container()
  const shade = root.addChild(shadow(22))
  shade.y = 28
  const art = root.addChild(sprite(hero === 'scholar' ? 'scholar' : 'hood', hero === 'scholar' ? 80 : 65))
  art.anchor.set(hero === 'scholar' ? 0.483 : 0.65, 0.97)
  art.y = 30
  return { root, art }
}

export function drawEnemy() {
  const root = new Container()
  root.addChild(shadow(17)).y = 12
  const art = root.addChild(sprite('slime', 26))
  return { root, art }
}

export function drawGem() {
  return sprite('gem', 18)
}

export function drawBullet() {
  const b = new Container()
  b.addChild(new Graphics().rect(-28, -1, 22, 2).rect(-19, -4, 16, 1).rect(-19, 3, 16, 1).fill(0xffaa27))
  b.addChild(sprite('orb', 8))
  return b
}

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
