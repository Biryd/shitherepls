import { type Application, Container, Sprite, Texture, Graphics } from 'pixi.js'
import { canvas } from './pixel'
import { elevation, type Point } from './plan'
import { student } from './student'
import { camera, facing, north, project, tileSize, type View } from './projection'
import { decode, loadMap, nearbyTiles } from './maps'

function sprite(source: HTMLImageElement | HTMLCanvasElement) {
  const texture = Texture.from(source, true)
  texture.source.scaleMode = 'nearest'
  return new Sprite(texture)
}

function streaming(layer: Container, dirty: () => void) {
  type Entry = { tile?: Sprite }
  const cache = new Map<string, Entry>()
  let visible = new Set<string>()
  let last = ''
  return (view: View, x: number, y: number, w: number, h: number) => {
    const keys = nearbyTiles(view, x, y, w, h)
    const next = keys.join(',')
    if (next === last) return
    last = next
    visible = new Set(keys)
    for (const [id, entry] of cache) if (entry.tile) entry.tile.visible = visible.has(id)
    for (const id of keys) {
      const hit = cache.get(id)
      if (hit) {
        cache.delete(id)
        cache.set(id, hit)
        continue
      }
      const entry: Entry = {}
      cache.set(id, entry)
      decode(id)
        .then((image) => {
          // Fetches from an earlier camera may complete after another turn.
          if (cache.get(id) !== entry) return
          const tile = (entry.tile = layer.addChild(sprite(image)))
          tile.position.set(Number(id.slice(-1)) * tileSize, Number(id.slice(-2, -1)) * tileSize)
          tile.visible = visible.has(id)
          if (tile.visible) dirty()
        })
        .catch((error) => {
          if (cache.get(id) === entry) cache.delete(id)
          console.warn('地图分块加载失败', id, error)
        })
    }
    while (cache.size > Math.max(12, keys.length)) {
      const [key, entry] = cache.entries().next().value!
      cache.delete(key)
      entry.tile?.destroy({ texture: true, textureSource: true })
    }
  }
}
export async function createView(app: Application, view: HTMLCanvasElement) {
  const [initial] = await Promise.all([
    loadMap(north),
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

  let current = initial
  const world = app.stage.addChild(new Container())
  const base = world.addChild(sprite(initial.overview))
  base.scale.set(initial.scale)
  // Keep the north-up atlas for map clicks and guide exports. The GPU only needs the active view.
  let request = 0
  async function switchTo(target: View) {
    const ticket = ++request
    if (current.view === target) return true
    const map = target === north ? initial : await loadMap(target)
    if (ticket !== request) return false
    const previous = base.texture
    current = map
    base.texture = Texture.from(map.overview, true)
    base.texture.source.scaleMode = 'nearest'
    base.scale.set(map.scale)
    previous.destroy(true)
    dirty = true
    return true
  }
  let dirty = true
  const tiles = streaming(world.addChild(new Container()), () => (dirty = true))
  const shine = world.addChild(new Graphics())
  const player = canvas(32, 44, true)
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

      const [u, v] = project(current.view, x, y)
      if (length > 2) shine.rect(u + Math.round(Math.sin(a) * 5), v, length, 2)
    }
    shine.fill({ color: 0xe5ffed, alpha: 0.74 })
  }
  function draw([x, y]: Point, direction: Point, step: number, time: number) {
    dirty = false
    const { view: heading, heights, stride } = current
    const floor = elevation(x, y)
    const [px, py] = project(heading, x, y, floor)
    const w = app.screen.width,
      h = app.screen.height
    const { left, top } = camera(heading, px, py, w, h)
    world.position.set(-left, -top)
    tiles(heading, left, top, w, h)
    const [pondX, pondY] = project(heading, -102, -12)
    shine.visible =
      Math.abs(pondX - left - w / 2) < w / 2 + 380 && Math.abs(pondY - top - h / 2) < h / 2 + 230
    if (shine.visible) water(time)
    const zTop = (heights[Math.floor((py - 19) / 4) * stride + Math.floor(px / 4)] * 40) / 255
    player.clearRect(0, 0, 32, 44)
    student(player, 16, 40, facing(heading, direction), step, time, zTop > floor + 2.5)
    avatar.texture.source.update()
    avatar.position.set(px, py)
    app.render()
    return {
      px: px / current.scale,
      py: py / current.scale,
      overview: current.overview,
      nearBottom: py - top > h * 0.82,
    }
  }
  return {
    overview: initial.overview,
    get heading() {
      return current.view
    },
    draw,
    resize,
    switchTo,
    get dirty() {
      return dirty
    },
  }
}
