import test from 'node:test'
import './coop.test'
import assert from 'node:assert/strict'
import { Game, timeline, milestones } from '../game'
import { Build } from '../abilities'
import { fresh, readProfile, save, buy } from '../progress'
import { heroes, recipes, keys, weapons, type Weapon } from '../content'

function game(id = 'scholar') {
  const g = new Game(fresh(), id)
  g.enemies.length = 0
  g.nextSpawn = 9999
  return g
}
const idle = { x: 0, y: 0 }
function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) g.tick(idle, 0.05)
}
test('角色 ID 独立，配置可开局', () => {
  const ids = new Set()
  for (const h of heroes) {
    assert.match(h.id, /^[a-z][a-z0-9-]*$/)
    assert(!ids.has(h.id))
    ids.add(h.id)
    assert(h.quotes.length >= 2 && h.name && h.talent && h.skillText && h.bio)
    const g = game(h.id)
    assert(g.build.hp > 0 && g.build.interval > 0)
    g.activate()
    assert(g.build.skillCD > 0)
    const cd = g.build.skillCD
    g.activate()
    assert.equal(g.build.skillCD, cd)
  }
})
test('声波每圈只击中一次，暴击以外金色波为双倍伤害，主动技能与闪避', () => {
  const g = game()
  assert.equal(g.build.hp, 195)
  assert.equal(g.build.interval, 1.5)
  const e = g.spawn(2, { x: 193, y: 0 })
  e.speed = 0
  e.hp = 100
  g.build.grades = 3
  g.nextFire = 0
  advance(g, 8)
  assert.equal(g.waves[0].radius, 234)
  assert(g.waves[0].gold && g.phrase)
  assert.equal(g.waves[0].power, 30)
  const hp = e.hp
  assert(hp < 100 && e.x > 193)
  advance(g, 6)
  assert.equal(e.hp, hp)
  g.activate()
  assert.equal(g.build.skillCD, 45)
  assert.equal(g.build.interval, 0.5)
  g.dash({ x: 1, y: 0 })
  advance(g, 4)
  assert(g.invincible > 0 && g.player.x > 145)
})
test('进化配方、互斥与融合后释放武器位', () => {
  for (const [w, p, name] of recipes) {
    const h = heroes.find((h) => h.style === w) ?? heroes[0]
    const b = new Build(h, fresh())
    if (b.style === w) b.main = 5
    else b.weapons[w as Weapon] = 4
    assert.equal(b.evolutions().length, 0)
    b.items[p] = 1
    const option = b.evolutions().find((o) => o.name === name)
    assert(option)
    option.apply()
    assert.equal(b.forms[w], name)
    assert.equal(b.evolutions().length, 0)
  }
  const b = new Build(heroes[0], fresh())
  b.main = 5
  b.items = { horn: 1, drink: 1, glasses: 1 }
  assert.equal(b.evolutions().length, 3)
  b.evolutions()[0].apply()
  b.weapons.gaze = 1
  b.evolutions()[0].apply()
  assert.equal(b.title, '全校通报批评')
  assert.equal(keys(b.weapons).length, 0)
})
test('装备槽上限和三选一，暂停时不会移动', () => {
  const g = game()
  g.xp = 4
  advance(g, 1)
  assert.equal(g.menu?.list.length, 3)
  const saved = g.elapsed
  advance(g, 8)
  assert.equal(g.elapsed, saved)
  g.choose(0)
  const b = g.build
  for (let i = 0; i < 100; i++) {
    const opts = b.choices()
    assert.equal(opts.length, 3)
    assert.equal(new Set(opts.map((o) => o.name)).size, 3)
    opts[0].apply()
    assert(keys(b.weapons).length <= 4 && keys(b.items).length <= 5 && b.relics.length <= 3)
  }
})
test('全部公共武器可在战斗生效', () => {
  for (const key of keys(weapons)) {
    const g = game()
    g.nextFire = 999
    g.build.weapons[key] = 4
    const e = g.spawn(2, { x: 70, y: 0 })
    e.hp = 500
    e.speed = 0
    for (let i = 0; i < 6; i++) g.spawn(0, { x: 80 * Math.cos(i), y: 80 * Math.sin(i) })
    advance(g, 16)
    assert(g.kills > 0 || e.hp < 500, key)
  }
})
test('地点交互、商店购买、冷却和挑战奖励', () => {
  for (let i = 0; i < 7; i++) {
    const g = game()
    g.money = 30
    g.build.hp = 45
    g.build.skillCD = 10
    Object.assign(g.player, g.locations[i])
    advance(g, 1)
    g.interact()
    assert(g.visited.has(i) && g.sites[i] > 0)
    if (i === 0) assert(g.enemies[0].elite)
    if (i === 1) assert(g.menu?.reroll)
    if (i === 3) assert(g.build.hp > 45)
    if (i === 4) {
      g.choose(0)
      assert.equal(g.money, 18)
      assert(g.build.hp > 45)
    }
    if (i === 5) assert.equal(g.build.skillCD, 0)
    if (i === 6) {
      g.kills = 55
      advance(g, 1)
      assert.equal(g.menu?.list[0].tag, '遗物')
    }
  }
  const g = game()
  for (let i = 0; i < 5; i++) g.triggerEvent(i)
  assert.equal(g.challenge?.goal, 100)
  assert(g.frenzy && g.build.fast && g.build.grades && g.queue.length)
})
test('精英、首领阶段与三个时间点，预警后造成伤害', () => {
  for (const [phase, kind] of [
    [2, 8],
    [5, 9],
    [7, 10],
  ]) {
    const g = game()
    g.eventAt = milestones.length
    g.phase = phase
    g.elapsed = timeline[phase]
    g.nextFire = 100
    advance(g, 1)
    const boss = g.boss!
    assert.equal(boss.kind, kind)
    boss.hp = boss.max * 0.48
    boss.x = 175
    boss.y = 0
    boss.cd = 0
    advance(g, 9)
    assert(boss.second && (g.areas.length || g.shots.length))
    advance(g, 28)
    assert(g.build.hp < g.build.max)
  }
})
test('存档读写、购买幂等、普通结算解锁与熟练度', () => {
  let data = ''
  Object.assign(globalThis, {
    localStorage: { setItem: (_: string, v: string) => (data = v), getItem: () => data },
  })
  const g = game(),
    p = g.profile
  g.kills = 501
  g.money = 200
  g.elapsed = 300
  g.speak(g.hero.quotes[0])
  g.retire()
  assert(p.coins >= 90 && p.kills.scholar === 501 && p.quotes.length)
  const total = p.coins
  g.retire()
  assert.equal(total, p.coins)
  assert(buy(p, 'hooper', 90))
  assert(!buy(p, 'hooper', 90))
  save(p)
  const q = readProfile()
  assert.deepEqual(q, p)
  q.alt = ['scholar']
  const b = new Build(g.hero, q)
  b.main = 5
  assert(b.alt && b.evolutions().some((o) => o.name === '狗王降临'))
})
test('免死、阵亡和重开不会继承局内道具', () => {
  const g = game()
  g.build.hp = 1
  g.build.relics = ['ticket']
  g.spawn(0, idle)
  advance(g, 1)
  assert(g.build.hp > 1 && !g.result)
  assert.equal(g.build.relics.length, 0)
  g.invincible = 0
  g.build.hp = 1
  g.spawn(0, idle)
  advance(g, 1)
  assert(g.result && !g.win)
  const again = new Game(g.profile, g.hero.id)
  assert.equal(again.level, 1)
  assert.equal(again.money, 0)
})
test('最后一击才通关，解锁重点班', () => {
  const g = game()
  g.phase = 7
  g.eventAt = milestones.length
  g.elapsed = 900
  advance(g, 1)
  assert(!g.win)
  const boss = g.boss!
  Object.assign(boss, { x: 88, y: 0, hp: 1 })
  g.activate()
  assert(g.win && g.profile.wins === 1 && g.result && g.profile.awards.includes(5))
})
test('从零开始通过完整时间轴，覆盖三场首领战和结算', () => {
  const rnd = Math.random
  let seed = 9325
  Math.random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  try {
    const g = new Game(fresh(), 'scholar')
    const order = ['融合', '进化', '主武', '新武器', '搭配', '专属', '武器', '道具']
    const rank = (o: { tag: string }) =>
      o.tag === '补给' && g.build.hp < g.build.max * 0.4 ? -5 : order.indexOf(o.tag)
    for (let i = 0; i < 30000 && !g.result; i++) {
      if (g.menu) {
        const choices = g.menu.list
        const best = [...choices].sort((a, b) => rank(a) - rank(b))[0]
        g.choose(choices.indexOf(best))
        continue
      }
      if (!g.build.skillCD) g.activate()
      const a = g.elapsed * 0.69
      const move = { x: Math.cos(a), y: Math.sin(a) }
      if (
        g.areas.some(
          (z) => z.type === 'fire' && z.life < 0.26 && Math.hypot(g.player.x - z.x, g.player.y - z.y) < 60,
        )
      )
        g.dash(move)
      g.tick(move, 0.05)
      g.sound.length = 0
    }
    assert(g.win && g.elapsed >= 900 && g.result && g.bosses === 3)
    assert.equal(g.phase, timeline.length)
    assert.equal(g.eventAt, milestones.length)
    assert(g.build.history.length > 0)
  } finally {
    Math.random = rnd
  }
})
