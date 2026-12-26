import { Application } from 'pixi.js'
import { loadArt } from './sprites'
import { loadMap } from './field'
import { Game } from './game'
import { Multiplayer } from './multiplayer'
import { readProfile, save } from './progress'
import { playSound, unlockAudio } from './audio'
import { Scene, el } from './scene'
import { Menus, panel, close, display } from './ui'
import court from './assets/court.webp'
import fontUrl from './assets/court-pixel.woff2'
import fontLicense from './assets/font-license.txt'

const arena = el('arena')
const lobby = el('lobby')
const start = el('start') as HTMLButtonElement
const keys = new Set<string>()
let pointer: { id: number; x: number; y: number } | undefined
const app = new Application()
const profile = readProfile()
let game: Game | undefined
let scene: Scene
let menus: Menus
let online: Multiplayer
function release() {
  keys.clear()
  pointer = undefined
}
function move() {
  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  const x = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
    y = key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp')
  if (x || y || !pointer) return { x, y }
  const target = scene.offset(pointer.x, pointer.y)
  return Math.hypot(target.x, target.y) < 12 ? { x: 0, y: 0 } : target
}
function home() {
  release()
  close()
  game = undefined
  scene.reset()
  document.body.classList.add('in-lobby')
  lobby.hidden = false
  menus.roster()
  app.resize()
}
function play() {
  if (start.disabled || menus.locked) return
  unlockAudio()
  release()
  close()
  profile.favorite = menus.hero.id
  save(profile)
  begin(new Game(profile, menus.hero.id, menus.campus, menus.hard))
  scene.draw(game!)
  display(game!)
}
function begin(g: Game) {
  release()
  game = g
  lobby.hidden = true
  document.body.classList.remove('in-lobby')
  app.resize()
  scene.resize(arena.clientWidth, arena.clientHeight)
}
function end(g: Game) {
  save(profile)
  release()
  menus.end(g)
}
function pause() {
  if (game && !panel.open && !game.result) {
    release()
    if (online.game) online.pause()
    else menus.pause(game)
  }
}
function onKey(e: KeyboardEvent) {
  if (e.altKey || e.metaKey || e.ctrlKey) return
  if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return
  if (menus.key(e)) return
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
  if (e.repeat) return
  if (!game) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') menus.select(menus.index - 1)
    if (e.code === 'ArrowRight' || e.code === 'KeyD') menus.select(menus.index + 1)
    if (/^[1-9]$/.test(e.key) && Number(e.key) <= el('roster').children.length)
      menus.select(Number(e.key) - 1)
    if (
      e.code === 'Enter' &&
      (!document.activeElement?.matches('button') || document.activeElement?.matches('.hero,#start'))
    ) {
      e.preventDefault()
      menus.launch()
    }
    return
  }
  switch (e.code) {
    case 'Escape':
    case 'KeyP':
      pause()
      return
    case 'KeyM':
      menus.map(game)
      return
    case 'KeyI':
      menus.bag(game)
      return
    case 'Space':
    case 'ShiftLeft':
    case 'ShiftRight':
      if (online.game) online.act('dash', move())
      else game.dash(move())
      return
    case 'KeyQ':
      if (online.game) online.act('skill', move())
      else game.activate()
      return
    case 'KeyE':
      if (online.game) online.act('use', move())
      else game.interact()
      if (game.menu) menus.follow(game)
      return
    default:
      keys.add(e.code)
  }
}

async function main() {
  const font = new FontFace('GamePixel', 'url("' + fontUrl + '")')
  document.fonts.add(font)
  const license = document.createElement('script')
  license.type = 'text/plain'
  license.id = 'font-license'
  license.textContent = fontLicense
  document.head.append(license)
  arena.style.setProperty('--court', 'url("' + court + '")')
  await Promise.all([
    font.load().catch(() => {}),
    loadArt(),
    loadMap(),
    app.init({ resizeTo: arena, backgroundAlpha: 0, antialias: false, roundPixels: true }),
  ])
  arena.append(app.canvas)
  scene = new Scene(app.stage)
  scene.reset()
  menus = new Menus(profile, play, home, end)
  online = new Multiplayer(menus, begin, home)
  start.disabled = false
  app.renderer.on('resize', () => scene.resize(arena.clientWidth, arena.clientHeight))
  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) online.game ? release() : pause()
  })
  const click = (id: string, act: (g: Game) => void) => {
    const run = () => {
      if (!game || panel.open) return
      if (online.game && (id === 'use' || id === 'dash' || id === 'active'))
        online.act(id === 'active' ? 'skill' : id, move())
      else act(game)
      if (game.menu || game.result) menus.follow(game)
      el(id).blur()
    }
    el(id).onclick = run
    // 第二根手指通常没有 click。技能直接响应按下，冷却会挡住合成的重复点击。
    if (id === 'dash' || id === 'active')
      el(id).onpointerdown = (e) => {
        if (e.pointerType === 'touch') {
          e.preventDefault()
          run()
        }
      }
  }
  click('pause', () => pause())
  click('minimap', (g) => menus.map(g))
  click('inventory', (g) => menus.bag(g))
  click('use', (g) => g.interact())
  click('dash', (g) => g.dash(move()))
  click('active', (g) => g.activate())
  function track(e: PointerEvent) {
    const box = app.canvas.getBoundingClientRect()
    pointer = { id: e.pointerId, x: e.clientX - box.left, y: e.clientY - box.top }
  }
  app.canvas.onpointerdown = (e) => {
    if (!game || panel.open || pointer || e.button !== 0) return
    app.canvas.setPointerCapture(e.pointerId)
    track(e)
  }
  app.canvas.onpointermove = (e) => {
    if (pointer?.id === e.pointerId) track(e)
  }
  app.canvas.onlostpointercapture = (e) => {
    if (pointer?.id === e.pointerId) pointer = undefined
  }
  app.ticker.add((ticker) => {
    if (!game) return
    if (online.game) {
      if (panel.open) release()
      online.render(move(), ticker.deltaMS / 1000)
      scene.draw(game)
      display(game)
      return
    }
    if (panel.open) {
      release()
      return
    }
    const g = game
    let left = Math.min(0.12, ticker.deltaMS / 1000)
    const input = move()
    while (left > 0.00001 && !g.result && !g.menu) {
      const dt = Math.min(0.03334, left)
      g.tick(input, dt)
      left -= dt
    }
    for (const name of new Set(g.sound)) playSound(name)
    g.sound.length = 0
    scene.draw(g)
    display(g)
    if (g.result || g.menu) {
      release()
      menus.follow(g)
    }
  })
}
main().catch((e) => {
  console.error(e)
  start.textContent = '加载失败，请刷新'
})
