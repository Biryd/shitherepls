// Keep the game usable when fullscreen or orientation locking is unavailable.
const touch = matchMedia('(pointer: coarse) and (hover: none)')
const portrait = matchMedia('(orientation: portrait)')
const gate = document.getElementById('rotatePhone') as HTMLDialogElement
const help = document.getElementById('rotateHelp')!
const panel = document.getElementById('panel')!
let skip = false
let requested = false
let busy = false
export function phoneLandscape() {
  return touch.matches && !portrait.matches
}
export function rotating() {
  return gate.open
}
export async function enterLandscape() {
  if (!touch.matches || busy) return
  busy = true
  requested = true
  try {
    const root = document.documentElement
    if (!document.fullscreenElement && document.fullscreenEnabled) await root.requestFullscreen()
  } catch {}
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: 'landscape') => Promise<void>
    }
    await orientation?.lock?.('landscape')
  } catch {
  } finally {
    busy = false
    if (gate.open) help.textContent = '请关闭系统的方向锁定，再把手机横过来。'
  }
}
export function setupLandscape(onChange: () => void) {
  function update() {
    const mobile = touch.matches
    document.body.classList.toggle('mobile', mobile)
    if (!portrait.matches) skip = false
    const show = mobile && portrait.matches && !skip
    if (show && !gate.open) {
      onChange()
      gate.showModal()
    } else if (!show && gate.open) gate.close()
  }
  gate.oncancel = (e) => e.preventDefault()
  document.getElementById('tryRotate')!.onclick = () => void enterLandscape()
  document.getElementById('stayPortrait')!.onclick = () => {
    skip = true
    update()
  }
  document.addEventListener(
    'click',
    (e) => {
      if (!skip && !requested && (e.target as Element).closest('#start,#join,#create,.room-form button'))
        void enterLandscape()
    },
    true,
  )
  portrait.addEventListener('change', () => {
    onChange()
    update()
  })
  touch.addEventListener('change', update)
  // A room invitation or an incoming shop may open another modal during rotation.
  new MutationObserver(() => {
    if (panel.hasAttribute('open') && gate.open) {
      gate.close()
      gate.showModal()
    }
  }).observe(panel, { attributes: true, attributeFilter: ['open'] })
  update()
}
