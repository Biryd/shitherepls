import { Application } from 'pixi.js'
import { Game, type Input } from './game'
import { loadArt, type Hero } from './sprites'
import { unlockAudio } from './audio'
import court from './assets/court.webp'
import fontUrl from './assets/court-pixel.woff2'
import fontLicense from './assets/font-license.txt'

const byId = (id: string) => document.getElementById(id)!
const arena = byId('arena')
const lobby = byId('lobby')
const start = byId('start') as HTMLButtonElement
const cards = [...lobby.querySelectorAll<HTMLButtonElement>('.hero')]
const pause = byId('paused') as HTMLDialogElement
const over = byId('over') as HTMLDialogElement
const upgrade = byId('upgrade') as HTMLDialogElement
const input: Input = { keys: new Set(), pointer: null }
const app = new Application()
let selected: Hero = 'scholar'
let game: Game | undefined

function select(role: Hero) {
  selected = role
  cards.forEach((card) => card.setAttribute('aria-pressed', String(card.dataset.id === role)))
}

function releaseInput() {
  input.pointer = null
  input.keys.clear()
}

function reset() {
  releaseInput()
  for (const dialog of [pause, upgrade, over]) if (dialog.open) dialog.close()
  game?.destroy()
  game = undefined
}

function showLobby() {
  reset()
  document.body.classList.add('in-lobby')
  lobby.hidden = false
  app.resize()
}

function play() {
  if (start.disabled) return
  unlockAudio()
  reset()
  lobby.hidden = true
  document.body.classList.remove('in-lobby')
  app.resize()
  game = new Game(selected, app.stage)
}

function togglePause() {
  if (!game || upgrade.open || over.open) return
  releaseInput()
  if (pause.open) pause.close()
  else pause.showModal()
}

function handleKey(e: KeyboardEvent) {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  if (e.key.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault()
    togglePause()
    return
  }
  if (!game) {
    if (e.key === '1' || e.code === 'ArrowLeft' || e.code === 'KeyA') select('scholar')
    if (e.key === '2' || e.code === 'ArrowRight' || e.code === 'KeyD') select('ranger')
    if (e.code === 'Enter' && document.activeElement !== byId('audio')) {
      e.preventDefault()
      play()
    }
    return
  }
  if (upgrade.open) {
    if (['1', '2', '3'].includes(e.key))
      byId('options').querySelectorAll('button')[Number(e.key) - 1]?.click()
    return
  }
  if (over.open || pause.open) return
  input.keys.add(e.code)
}

async function main() {
  const sheet = new FontFace('GamePixel', 'url("' + fontUrl + '")')
  document.fonts.add(sheet)
  const notice = document.createElement('script')
  notice.type = 'text/plain'
  notice.id = 'font-license'
  notice.textContent = fontLicense
  document.head.append(notice)
  arena.style.setProperty('--court', 'url("' + court + '")')
  await Promise.all([
    sheet.load().catch(() => {}),
    loadArt(),
    app.init({ resizeTo: arena, backgroundAlpha: 0, antialias: false, roundPixels: true }),
  ])
  arena.append(app.canvas)
  app.renderer.on('resize', () => game?.resize())
  start.disabled = false
  cards.forEach((card) => {
    card.onclick = () => select(card.dataset.id as Hero)
    card.onfocus = () => select(card.dataset.id as Hero)
  })
  start.onclick = byId('retry').onclick = play
  byId('change').onclick = byId('restart-menu').onclick = showLobby
  byId('pause').onclick = byId('resume').onclick = togglePause
  for (const dialog of [pause, over, upgrade]) dialog.oncancel = (e) => e.preventDefault()
  window.addEventListener('keydown', handleKey)
  window.addEventListener('keyup', (e) => input.keys.delete(e.code))
  window.addEventListener('blur', releaseInput)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game && !pause.open) togglePause()
  })

  let pointerId: number | undefined
  function track(e: PointerEvent) {
    const box = app.canvas.getBoundingClientRect()
    input.pointer = { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  app.canvas.onpointerdown = (e) => {
    if (!game || !e.isPrimary) return
    app.canvas.setPointerCapture(e.pointerId)
    pointerId = e.pointerId
    track(e)
  }
  app.canvas.onpointermove = (e) => {
    if (input.pointer && e.pointerId === pointerId) track(e)
  }
  app.canvas.onlostpointercapture = () => {
    input.pointer = null
  }
  app.ticker.add((ticker) => {
    if (!game || over.open || pause.open || upgrade.open) return
    game.tick(input, Math.min(0.05, ticker.deltaMS / 1000))
    if (upgrade.open || over.open) releaseInput()
  })
}

main().catch((error) => {
  console.error(error)
  start.textContent = '加载失败，请刷新'
})
