import { Application, Graphics } from 'pixi.js'
import { drawBullet, drawEnemy, drawGem, drawPlayer } from './sprites'

const PLAYER_SPEED = 220     // 像素/秒
const BULLET_SPEED = 480
const PICKUP_RANGE = 90
const SPAWN_INTERVAL = 0.47  // 开局每隔多少秒出现一只怪
const el = (id: string) => document.getElementById(id)!

async function main() {
  const app = new Application()
  const arena = el('arena')
  await app.init({ resizeTo: arena, backgroundAlpha: 0, antialias: true })
  arena.appendChild(app.canvas)

  // 以场地中心为原点，短边固定为 600 个游戏单位。
  const stage = app.stage
  const player = stage.addChild(drawPlayer())
  const enemies: Graphics[] = []
  const bullets: { sprite: Graphics, hits: number }[] = []
  const gems: Graphics[] = []
  let halfW = 0, halfH = 0
  const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n))

  function resize() {
    const scale = Math.min(app.screen.width, app.screen.height) / 600
    stage.position.set(app.screen.width / 2, app.screen.height / 2)
    stage.scale.set(scale)
    halfW = stage.x / scale
    halfH = stage.y / scale
    for (const gem of gems) gem.position.set(clamp(gem.x, halfW - 8), clamp(gem.y, halfH - 8))
  }
  app.renderer.on('resize', resize)
  resize()

  // 一局只需要这几组数值。
  let hp = 5, maxHp = 5, level = 1, xp = 0, needed = 4, kills = 0
  let shotsPerSecond = 2, pierce = 0
  let elapsed = 0, spawnIn = SPAWN_INTERVAL, fireIn = 0.2, invincible = 0
  const upgrade = el('upgrade') as HTMLDialogElement
  const over = el('over') as HTMLDialogElement
  const choices = upgrade.querySelectorAll('button')

  function updateHud() {
    el('hp').textContent = hp + ' / ' + maxHp
    el('kills').textContent = String(kills)
    el('level').textContent = 'Lv.' + level
    el('amount').textContent = xp + ' / ' + needed
    const bar = el('xp') as HTMLProgressElement
    bar.max = needed
    bar.value = xp
  }

  // 1. 按键控制方向，斜着走也保持同样的速度。
  const keys = new Set<string>()
  window.addEventListener('keydown', e => {
    if (upgrade.open && !e.repeat) choices[Number(e.key) - 1]?.click()
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  // 也可以按住鼠标或触屏，让小人朝指针移动。
  let pointer: PointerEvent | null = null
  app.canvas.onpointerdown = e => {
    pointer = e
    app.canvas.setPointerCapture(e.pointerId)
  }
  app.canvas.onpointermove = e => { if (pointer?.pointerId === e.pointerId) pointer = e }
  app.canvas.onlostpointercapture = () => { pointer = null }
  window.addEventListener('blur', () => { keys.clear(); pointer = null })

  function movePlayer(dt: number) {
    let dx = 0, dy = 0
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy--
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy++
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx--
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx++
    if (pointer && !dx && !dy) {
      dx = pointer.offsetX / stage.scale.x - halfW - player.x
      dy = pointer.offsetY / stage.scale.y - halfH - player.y
      if (Math.hypot(dx, dy) < 12) dx = dy = 0
    }
    const step = PLAYER_SPEED * dt / (Math.hypot(dx, dy) || 1)
    player.x = clamp(player.x + dx * step, halfW - 34)
    player.y = clamp(player.y + dy * step, halfH - 34)
    if (dx !== 0) player.scale.x = Math.sign(dx)
    if (dx || dy) el('hint').hidden = true
    invincible = Math.max(0, invincible - dt)
    player.alpha = invincible > 0 ? 0.55 : 1
  }

  // 2. 从边缘刷怪。开局的几只离中心近一些。
  function spawn(angle: number, fraction = 1) {
    const dx = Math.cos(angle), dy = Math.sin(angle)
    const edge = Math.min(halfW / Math.abs(dx), halfH / Math.abs(dy))
    const enemy = stage.addChild(drawEnemy())
    enemy.position.set(dx * edge * fraction, dy * edge * fraction)
    enemies.push(enemy)
  }
  for (let i = 0; i < 8; i++) spawn(i * Math.PI / 4, 0.55 + Math.random() * 0.35)

  const distance = (a: Graphics, b: Graphics) => Math.hypot(a.x - b.x, a.y - b.y)
  function approachPlayer(item: Graphics, step: number) {
    const angle = Math.atan2(player.y - item.y, player.x - item.x)
    item.x += Math.cos(angle) * step
    item.y += Math.sin(angle) * step
  }

  // 3. 自动瞄准最近的一只，子弹沿开火时的方向飞行。
  function shoot() {
    if (!enemies.length) return
    const target = enemies.reduce((a, b) => distance(a, player) < distance(b, player) ? a : b)
    const sprite = stage.addChildAt(drawBullet(), 0)
    sprite.position.copyFrom(player.position)
    sprite.rotation = Math.atan2(target.y - player.y, target.x - player.x)
    bullets.push({ sprite, hits: 1 + pierce })
  }

  // 倒序遍历，删除已命中的对象时不会跳过下一个。
  function moveBullets(dt: number) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const bullet = bullets[i], b = bullet.sprite
      b.x += Math.cos(b.rotation) * BULLET_SPEED * dt
      b.y += Math.sin(b.rotation) * BULLET_SPEED * dt
      for (let j = enemies.length - 1; j >= 0 && bullet.hits > 0; j--) {
        const enemy = enemies[j]
        if (distance(enemy, b) > 22) continue
        const gem = stage.addChildAt(drawGem(), 0)
        gem.position.copyFrom(enemy.position)
        gems.push(gem)
        enemy.destroy()
        enemies.splice(j, 1)
        bullet.hits--
        kills++
        updateHud()
      }
      if (!bullet.hits || Math.abs(b.x) > halfW || Math.abs(b.y) > halfH) {
        b.destroy()
        bullets.splice(i, 1)
      }
    }
  }

  // 4. 追击、受伤和死亡。受伤后有短暂无敌时间。
  function chase(dt: number) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i]
      approachPlayer(enemy, (60 + elapsed * 0.6) * dt)
      if (invincible > 0 || distance(enemy, player) > 30) continue
      enemy.destroy()
      enemies.splice(i, 1)
      invincible = 0.9
      hp--
      updateHud()
      if (hp === 0) {
        el('result').textContent = '生存 ' + el('time').textContent + '　击败 ' + kills + '　Lv.' + level
        over.showModal()
        return
      }
    }
  }
  el('retry').onclick = () => location.reload()

  // 5. 靠近吸取经验，集满后暂停战斗，选择一项强化。
  function collect(dt: number) {
    for (let i = gems.length - 1; i >= 0; i--) {
      const gem = gems[i]
      if (distance(gem, player) > PICKUP_RANGE) continue
      approachPlayer(gem, 450 * dt)
      if (distance(gem, player) > 24) continue
      gem.destroy()
      gems.splice(i, 1)
      xp++
      if (xp === needed) {
        level++
        xp = 0
        needed += 2
        upgrade.showModal()
      }
      updateHud()
      if (upgrade.open) return
    }
  }
  choices.forEach((button, index) => {
    button.onclick = () => {
      if (index === 0) shotsPerSecond += 0.5
      if (index === 1) pierce++
      if (index === 2) {
        maxHp++
        hp = Math.min(maxHp, hp + 2)
      }
      updateHud()
      upgrade.close()
    }
  })
  // 防止 Esc 绕过升级或结算。
  for (const dialog of [upgrade, over]) dialog.oncancel = e => e.preventDefault()

  // 6. 每帧按实际经过的秒数推进，刷怪间隔随时间缩短。
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
  updateHud()
  app.ticker.add(ticker => {
    if (upgrade.open || over.open) return
    const dt = Math.min(ticker.deltaMS / 1000, 0.05)
    const lastSecond = Math.floor(elapsed)
    elapsed += dt
    if (Math.floor(elapsed) !== lastSecond) {
      el('time').textContent = pad(elapsed / 60) + ':' + pad(elapsed % 60)
    }
    movePlayer(dt)
    spawnIn -= dt
    fireIn -= dt
    if (spawnIn <= 0) {
      spawn(Math.random() * Math.PI * 2)
      spawnIn += Math.max(0.14, SPAWN_INTERVAL - elapsed * 0.004)
    }
    if (fireIn <= 0) {
      shoot()
      fireIn += 1 / shotsPerSecond
    }
    moveBullets(dt)
    chase(dt)
    if (hp > 0) collect(dt)
  })
}

main()
