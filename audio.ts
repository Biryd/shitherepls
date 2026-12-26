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
// 短促的合成音效和狗叫共用静音开关。
export function playSound(name: import('./game').Sound) {
  if (name === 'gold' || name === 'bark') {
    woof(name === 'gold')
    return
  }
  if (!context || muted) return
  const ctx = context,
    now = ctx.currentTime
  const [from, to, length] = {
    dash: [720, 90, 0.1],
    counter: [175, 42, 0.29],
    strike: [190, 44, 0.058],
    pickup: [980, 1650, 0.073],
    cast: [210, 1110, 0.32],
    level: [540, 1250, 0.24],
    throw: [330, 108, 0.055],
    coin: [900, 1520, 0.09],
    bell: [1180, 1175, 0.85],
    alarm: [310, 120, 0.36],
    hit: [118, 35, 0.16],
  }[name]
  if (name === 'counter') {
    const spark = ctx.createOscillator(),
      envelope = ctx.createGain()
    spark.type = 'triangle'
    spark.frequency.setValueAtTime(360, now)
    spark.frequency.exponentialRampToValueAtTime(980, now + 0.102)
    spark.connect(envelope).connect(ctx.destination)
    envelope.gain.setValueAtTime(0.115, now)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.19)
    spark.start()
    spark.stop(now + 0.2)
  }
  const source = ctx.createOscillator(),
    gain = ctx.createGain()
  source.type = name === 'bell' || name === 'coin' ? 'sine' : 'triangle'
  source.frequency.setValueAtTime(from, now)
  source.frequency.exponentialRampToValueAtTime(to, now + length)
  gain.gain.setValueAtTime(
    name === 'counter'
      ? 0.27
      : name === 'strike'
        ? 0.07
        : name === 'pickup'
          ? 0.042
          : name === 'throw'
            ? 0.035
            : 0.12,
    now,
  )
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length)
  source.connect(gain).connect(ctx.destination)
  source.start()
  source.stop(now + length)
}
