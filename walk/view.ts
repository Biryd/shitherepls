import { type Application, Container, Sprite, Texture, Graphics } from 'pixi.js'
import overviewUrl from '../assets/meihua/overview.webp'
import heightsUrl from '../assets/meihua/heights.webp'
import { canvas, width, height } from './pixel'
import { elevation, type Point } from './plan'
import { student } from './student'

const tileSize = 1080
const columns = [3, 4, 4, 5, 6, 6]
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v))
async function decode(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}
function sprite(source: HTMLImageElement | HTMLCanvasElement) {
  const texture = Texture.from(source, true)
  texture.source.scaleMode = 'nearest'
  return new Sprite(texture)
}
// esbuild resolves these imports at bundle time. Decode only the tiles near the camera.
async function loadTile(row: number, col: number) {
  const asset = await import('../assets/meihua/' + String(row) + col + '.webp')
  const tile = sprite(await decode(asset.default))
  tile.position.set(col * tileSize, row * tileSize)
  return tile
}
function streaming(layer: Container, dirty: () => void) {
  const cache = new Map<number, { tile?: Sprite }>()
  let last = ''
  return (x: number, y: number, w: number, h: number) => {
    const x0 = Math.floor((x - 50) / tileSize),
      x1 = Math.floor((x + w + 50) / tileSize)
    const y0 = Math.floor((y - 50) / tileSize),
      y1 = Math.floor((y + h + 50) / tileSize)
    const next = [x0, x1, y0, y1].join(',')
    if (next === last) return
    last = next
    for (const { tile } of cache.values()) if (tile) tile.visible = false
    let count = 0
    for (let row = Math.max(0, y0); row <= Math.min(5, y1); row++)
      for (let col = Math.max(0, x0); col <= Math.min(columns[row] - 1, x1); col++) {
        const id = row * 6 + col
        count++
        const record = cache.get(id)
        if (record) {
          cache.delete(id)
          cache.set(id, record)
          if (record.tile) record.tile.visible = true
          continue
        }
        const entry: { tile?: Sprite } = {}
        cache.set(id, entry)
        loadTile(row, col)
          .then((tile) => {
            if (cache.get(id) !== entry) {
              tile.destroy({ texture: true, textureSource: true })
              return
            }
            entry.tile = layer.addChild(tile)
            dirty()
          })
          .catch((error) => {
            cache.delete(id)
            console.warn('地图分块加载失败', id, error)
          })
      }
    while (cache.size > Math.max(9, count)) {
      const [key, record] = cache.entries().next().value!
      cache.delete(key)
      record.tile?.destroy({ texture: true, textureSource: true })
    }
  }
}
export async function createView(app: Application, view: HTMLCanvasElement) {
  const [map, depth] = await Promise.all([
    decode(overviewUrl),
    decode(heightsUrl),
    app.init({
      canvas: view,
      background: '#356554',
      preference: ['webgl', 'canvas'],
      autoStart: false,
      roundPixels: true,
      antialias: false,
      autoDensity: false,
    }),
  ])
  const overview = canvas(width, height)
  overview.drawImage(map, 0, 0)
  const z = canvas(depth.width, depth.height)
  z.drawImage(depth, 0, 0)
  const heights = z.getImageData(0, 0, depth.width, depth.height).data
  const world = app.stage.addChild(new Container())
  const base = world.addChild(sprite(overview.canvas))
  base.scale.set(3)
  let dirty = true
  const tiles = streaming(world.addChild(new Container()), () => (dirty = true))
  const shine = world.addChild(new Graphics())
  const player = canvas(32, 44)
  const avatar = world.addChild(sprite(player.canvas))
  avatar.anchor.set(0.5, 40 / 44)
  let scale = 1
  function resize(factor: number) {
    scale = Math.max(factor, view.clientWidth / 3780, view.clientHeight / 3240)
    app.renderer.resize(
      Math.max(1, Math.round(view.clientWidth / scale)),
      Math.max(1, Math.round(view.clientHeight / scale)),
    )
    avatar.scale.set(Math.max(2, 1.35 / scale))
    dirty = true
  }
  function water(time: number) {
    shine.clear()
    for (let i = 0; i < 28; i++) {
      const a = i * 3.8 + Math.sin(i) + time * 1.4
      const x = (i % 2 ? -115 : -88) + (((i * 13) % 11) - 5)
      const y = (i % 2 ? -8 : -18) + (((i * 11) % 7) - 3)
      const length = Math.round(5 + 5 * Math.cos(a))
      if (length > 2)
        shine.rect(Math.round((x + 216) * 15 + Math.sin(a) * 5), Math.round((y + 400) * 9), length, 2)
    }
    shine.fill({ color: 0xe5ffed, alpha: 0.74 })
  }
  function draw([x, y]: Point, dir: string, step: number, time: number) {
    dirty = false
    const floor = elevation(x, y)
    const px = Math.round((x + 216) * 15),
      py = Math.round((y + 400) * 9 - 12 * floor)
    const w = app.screen.width,
      h = app.screen.height
    const left = Math.round(clamp(px - w / 2, width * 3 - w)),
      top = Math.round(clamp(py - h * 0.66, height * 3 - h))
    world.position.set(-left, -top)
    tiles(left, top, w, h)
    shine.visible = left < 2160 && left + w > 1310 && top < 3650 && top + h > 3270
    if (shine.visible) water(time)
    // A roof or tree above the walk plane leaves a translucent player silhouette.
    const zTop = (heights[4 * (Math.floor((py - 19) / 4) * depth.width + Math.floor(px / 4))] * 40) / 255
    const hidden = zTop > floor + 2.5
    player.clearRect(0, 0, 32, 44)
    student(player, 16, 40, dir, step, time, hidden)
    avatar.texture.source.update()
    avatar.position.set(px, py)
    app.render()
    return [px / 3, py / 3] as Point
  }
  return {
    overview: overview.canvas,
    draw,
    resize,
    get dirty() {
      return dirty
    },
  }
}
