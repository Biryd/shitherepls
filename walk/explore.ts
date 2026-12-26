import { destination, districts, elevation, move, nearest, spawn, type Point } from './plan'
import { X, Y, oval, width, height } from './pixel'
import { createView } from './view'
import { north, turn, worldDirection, type View } from './projection'
import type { Application } from 'pixi.js'
import licenseText from '../assets/zh1z-license.txt'
import { campusGuide } from './guide'

const byId = (id: string) => document.getElementById(id)!
const getCanvas = (id: string) => byId(id) as HTMLCanvasElement
const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n))

function download(image: HTMLCanvasElement, filename: string) {
  image.toBlob((blob) => {
    if (!blob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename + '.png'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  })
}

function setupAtlas(overview: HTMLCanvasElement, position: Point, release: () => void) {
  const atlas = byId('atlas') as HTMLDialogElement
  const sheet = byId('mapSheet'),
    marker = byId('you')
  sheet.prepend(overview)
  overview.setAttribute('aria-label', '全校鸟瞰图')
  function locate(el: HTMLElement, x: number, y: number) {
    el.style.left = (X(x) / width) * 100 + '%'
    el.style.top = ((Y(y) - 4 * elevation(x, y)) / height) * 100 + '%'
  }
  const show = () => {
    release()
    if (atlas.open) {
      atlas.close()
      return
    }
    locate(marker, ...position)
    atlas.showModal()
  }
  const go = (x: number, y: number) => {
    release()
    position[0] = x
    position[1] = y
    atlas.close()
  }
  byId('openMap').onclick = show
  byId('closeMap').onclick = show
  byId('saveGuide').onclick = () => download(campusGuide(overview), '珠海一中校园漫游图')
  overview.onclick = (e) => {
    const box = overview.getBoundingClientRect()
    const x = ((e.clientX - box.left) * width) / box.width / 5 - 216
    const y = ((e.clientY - box.top) * height) / box.height / 3 - 400
    go(...destination(x, y))
  }
  const list = byId('destinations')
  const preview = document.createElement('i')
  preview.hidden = true
  sheet.append(preview)
  for (const [name, places] of Object.entries(districts)) {
    const title = document.createElement('h3')
    title.textContent = name
    list.append(title)
    for (const [label, x, y] of places) {
      const b = document.createElement('button')
      b.textContent = label
      b.onclick = () => go(x, y)
      list.append(b)
      b.onfocus = b.onmouseenter = () => {
        locate(preview, x, y)
        preview.hidden = false
      }
      b.onblur = b.onmouseleave = () => {
        preview.hidden = true
      }
    }
  }
  atlas.onclose = () => {
    preview.hidden = true
    release()
  }
  return { show, atlas }
}
export async function startWalk(app: Application) {
  const license = document.createElement('script')
  license.type = 'text/plain'
  license.id = 'zh1z-license'
  license.textContent = licenseText
  document.head.append(license)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  document.title = '一中漫游 · So Many Shit'
  byId('arcade').hidden = true
  byId('walk').hidden = false
  const view = getCanvas('campusView')
  const status = byId('viewStatus')
  function say(text: string) {
    status.textContent = text
    status.hidden = !text
  }
  say('正在加载校园…')
  const scene = await createView(app, view).catch((error) => {
    say('校园地图加载失败，请刷新')
    throw error
  })
  say('')
  const overview = scene.overview
  const radar = getCanvas('radar').getContext('2d')!
  const name = byId('placeName'),
    stick = byId('walkStick')
  const pos: Point = [...spawn],
    keys = new Set<string>()
  let pointer: { id: number; x: number; y: number; dx: number; dy: number } | undefined
  let running = false,
    dir: Point = [0, 1],
    step = 0
  const run = byId('run')
  run.onclick = () => {
    running = !running
    run.setAttribute('aria-pressed', String(running))
  }
  function release() {
    keys.clear()
    pointer = undefined
    stick.classList.remove('held')
  }
  const { atlas, show } = setupAtlas(overview, pos, release)
  // Queue relative turns against the latest intent, even while the next image is in flight.
  let desired: View = north,
    version = 0,
    angle = 0
  let timer: number | undefined
  async function rotate(by: number) {
    const id = ++version
    const target = (desired = by === 0 ? north : turn(desired, by))
    window.clearTimeout(timer)
    say('')
    timer = window.setTimeout(() => say('正在切换到' + target.label + '向…'), 200)
    try {
      if (!(await scene.switchTo(target)) || id !== version) return
      window.clearTimeout(timer)
      say('')
      const deg = (Math.atan2(-target.s, target.c) * 180) / Math.PI
      angle += ((((deg - angle) % 360) + 540) % 360) - 180
      byId('northNeedle').style.transform = 'rotate(' + angle + 'deg)'
      byId('heading').textContent = target.label
      byId('openMap').dataset.up = target.prefix
      byId('campusView').setAttribute('aria-label', '校园步行视角，朝' + target.label)
      if (!reduced.matches) view.animate([{ opacity: 0.8 }, { opacity: 1 }], { duration: 150 })
    } catch (error) {
      if (id !== version) return
      desired = scene.heading
      window.clearTimeout(timer)
      say('视角加载失败，请再试一次')
      timer = window.setTimeout(() => say(''), 2500)
      console.warn('切换视角失败', error)
    }
  }
  byId('turnLeft').onclick = () => void rotate(-1)
  byId('turnRight').onclick = () => void rotate(1)
  byId('resetView').onclick = () => void rotate(0)
  const capture = () => {
    // Read WebGL's default framebuffer in the same task as the draw.
    app.render()
    download(view, '一中漫游 · ' + name.textContent + ' · 朝' + scene.heading.label)
  }
  byId('saveView').onclick = capture
  const zooms = [0.42, 0.59, 0.78, 1, 1.3, 1.65, 2, 2.6]
  let index = 3
  const [minus, plus] = Array.from(document.querySelectorAll<HTMLButtonElement>('#walkZoom button'))
  function zoom(change: number) {
    index = clamp(index + change, zooms.length - 1)
    const scale = Math.min(view.clientHeight / 710, view.clientWidth / 710, 1.8)
    scene.resize(Math.max(0.46, scale) * zooms[index])
    minus.disabled = index === 0
    plus.disabled = index === zooms.length - 1
  }
  minus.onclick = () => zoom(-1)
  plus.onclick = () => zoom(1)
  view.onwheel = (e) => {
    if (e.ctrlKey || e.metaKey || !e.deltaY) return
    e.preventDefault()
    zoom(-Math.sign(e.deltaY))
  }
  zoom(0)
  window.addEventListener('resize', () => {
    release()
    zoom(0)
  })
  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', release)
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'KeyM' && !e.repeat) {
      show()
      return
    }
    if (atlas.open) return
    if (e.code === 'KeyP' && !e.repeat) capture()
    if (e.code === 'KeyH' && !e.repeat) byId('walk').classList.toggle('photo')
    if (e.code.startsWith('Arrow')) e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyQ') return void rotate(-1)
    if (e.code === 'KeyE') return void rotate(1)
    if (e.code === 'KeyN') return void rotate(0)
    if (['Equal', 'NumpadAdd'].includes(e.code)) zoom(1)
    if (['Minus', 'NumpadSubtract'].includes(e.code)) zoom(-1)
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  view.onpointerdown = (e) => {
    if (pointer || e.button !== 0) return
    view.setPointerCapture(e.pointerId)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
    stick.style.left = e.clientX + 'px'
    stick.style.top = e.clientY + 'px'
    stick.classList.add('held')
    stick.firstElementChild!.setAttribute('style', '')
  }
  view.onpointermove = (e) => {
    if (pointer?.id !== e.pointerId) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    const f = 32 / Math.max(32, Math.hypot(dx, dy))
    pointer.dx = dx * f
    pointer.dy = dy * f
    stick.firstElementChild!.setAttribute(
      'style',
      'transform:translate(' + pointer.dx + 'px,' + pointer.dy + 'px)',
    )
  }
  view.onlostpointercapture = (e) => {
    if (e.pointerId === pointer?.id) release()
  }
  function update(dt: number) {
    const k = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    let dx = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'),
      dy = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW')
    if (!dx && !dy && pointer && Math.hypot(pointer.dx, pointer.dy) > 5) {
      dx = pointer.dx
      dy = pointer.dy
    }
    if (!dx && !dy) {
      step = 0
      return
    }
    const speed = running || keys.has('ShiftLeft') || keys.has('ShiftRight') ? 19 : 8.5
    const dist = speed * dt,
      ratio = dist / Math.hypot(dx, dy)
    dir = worldDirection(scene.heading, dx, dy)
    move(pos, dir[0] * ratio, dir[1] * ratio)
    step += dist * 1.7
  }
  function draw(time: number) {
    const { px, py, nearBottom, overview } = scene.draw(pos, dir, step, time)
    byId('walk').classList.toggle('nearBottom', nearBottom)
    const [place] = nearest(...pos)
    if (name.textContent !== place) name.textContent = place
    const u = clamp(px - 300, overview.width - 600),
      v = clamp(py - 215, overview.height - 430)
    radar.drawImage(overview, u, v, 600, 430, 0, 0, 148, 106)
    const x = Math.round(((px - u) * 148) / 600),
      y = Math.round(((py - v) * 106) / 430)
    oval(radar, '#242340', x, y, 7, 7)
    oval(radar, '#fff7df', x, y, 6, 6)
    oval(radar, '#ff5139', x, y, 4, 4)
  }
  let last = 0,
    prevX = -1,
    prevY = -1,
    prevTime = -1,
    oldWidth = 0,
    oldHeight = 0
  function tick(now: number) {
    const dt = Math.min((now - last) / 1000, 0.08)
    last = now
    if (!atlas.open && !document.hidden) {
      const oldStep = step
      update(dt)
      const time = reduced.matches ? 0 : Math.floor(now / 100) / 10
      if (
        scene.dirty ||
        pos[0] !== prevX ||
        pos[1] !== prevY ||
        time !== prevTime ||
        view.width !== oldWidth ||
        view.height !== oldHeight ||
        step !== oldStep
      ) {
        draw(time)
        prevX = pos[0]
        prevY = pos[1]
        prevTime = time
        oldWidth = view.width
        oldHeight = view.height
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
