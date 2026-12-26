import bark from './assets/bark.wav'

let context: AudioContext | undefined
let buffer: AudioBuffer | undefined
let muted = false
const button = document.getElementById('audio')!

// 在点击开始时解锁移动浏览器音频。静音或无声设备不影响战斗。
export function unlockAudio() {
  if (muted || !window.AudioContext) return
  try {
    if (!context) {
      context = new AudioContext()
      const ctx = context
      fetch(bark)
        .then((r) => r.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((decoded) => {
          buffer = decoded
        })
        .catch(() => {})
    }
    if (context.state === 'suspended') void context.resume().catch(() => {})
  } catch {
    /* 无音频设备 */
  }
}

button.onclick = () => {
  muted = !muted
  button.setAttribute('aria-pressed', String(!muted))
  button.setAttribute('aria-label', muted ? '打开音效' : '关闭音效')
  if (!muted) unlockAudio()
  button.blur()
}

export function woof(gold: boolean) {
  if (!context || !buffer || muted) return
  const source = context.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = gold ? 0.82 : 1 + Math.random() * 0.09
  const gain = context.createGain()
  gain.gain.value = 0.52
  source.connect(gain).connect(context.destination)
  source.start()
}
