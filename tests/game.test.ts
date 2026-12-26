import test from 'node:test'
import './coop.test'
import assert from 'node:assert/strict'
import { Game, stepPosition } from '../game'
import { Build, pool, price, worth } from '../abilities'
import { fresh, readProfile, save, buy } from '../progress'
import { campuses, heroes, keys, weapons, duration, stats } from '../content'

const idle = { x: 0, y: 0 }
function game(id = 'scholar', map = 0) {
  const g = new Game(fresh(), id, map)
  g.enemies.length = 0
  g.nextSpawn = 9999
  return g
}
test('角色有独立的主武器、天赋和专属副武器，商店只出现当前角色的武器和少量通用武器', () => {
  assert.equal(new Set(heroes.map((h) => h.id)).size, heroes.length)
  assert.equal(new Set(heroes.map((h) => h.style)).size, heroes.length)
  assert.equal(new Set(heroes.map((h) => h.talent)).size, heroes.length)
  for (const hero of heroes) {
    const b = new Build(hero)
    assert.equal(b.main, 1)
    assert.equal(b.max, 150)
    assert.equal(b.speed, 207)
    assert.equal(b.core.levels.length, 10)
    assert.equal(b.core.paths.length, 3)
    assert.equal(pool(hero).filter((k) => weapons[k][1] === hero.style).length, 5)
    assert.equal(pool(hero).filter((k) => weapons[k][1] === 'all').length, 3)
    for (let i = 1; i <= 19; i++) {
      b.stock(i)
      assert.equal(b.offers.length, 6)
      assert.ok(b.offers.every((o) => o && pool(hero).includes(o.id)))
      assert.ok(b.offers.slice(0, 4).every((o) => o && weapons[o.id][1] === hero.style))
    }
  }
})
test('每把副武器实际命中敌人，逐项禁用主武器验证', () => {
  for (const id of keys(weapons)) {
    const g = game(heroes.find((h) => h.style === weapons[id][1])?.id)
    g.nextFire = 999
    g.build.gear = [{ id, tier: 0 }]
    const e = g.spawn(0, { x: 103, y: 0 })
    e.speed = 0
    for (let i = 0; i < 60 && !g.damageDone; i++) g.tick(idle, 1 / 30)
    assert.ok(g.damageDone > 0, id)
  }
})
test('主武器 4 级自选一次方向，满级不可扣款，也不能卖出主武器', () => {
  for (const hero of heroes) {
    const b = new Build(hero)
    const purse = { money: 1000, xp: 0 }
    const trade = (op: string, i = 0) => b.trade(purse, 5, op, i)
    assert.equal(trade('sell'), false)
    assert.equal(trade('path'), false)
    while (b.main < 4) assert.ok(trade('main'))
    assert.equal(trade('path', 3), false)
    assert.ok(trade('path', 1))
    assert.equal(trade('path', 2), false)
    assert.equal(b.path, 1)
    while (b.main < 10) assert.ok(trade('main'))
    const money = purse.money
    assert.equal(trade('main'), false)
    assert.equal(purse.money, money)
  }
})
test('锁定跨刷新与过波，限五个副槽，合成、升阶、出售和羁绊', () => {
  const b = new Build(heroes[0])
  const purse = { money: 9999, xp: 0 }
  const trade = (op: string, i = 0) => b.trade(purse, 7, op, i)
  b.stock(6)
  const first = b.offers[0]
  assert.ok(trade('lock'))
  assert.ok(trade('refresh'))
  assert.equal(b.refreshCost, 8)
  b.stock(7)
  assert.equal(b.refreshCost, 5)
  assert.equal(b.offers[0], first)
  b.offers = Array.from({ length: 6 }, () => ({ id: 'horn', tier: 0 }))
  for (let i = 0; i < 5; i++) assert.ok(trade('buy', i))
  assert.equal(b.count('声波'), 6)
  assert.equal(b.reach, 1.1)
  assert.equal(b.damage, 25)
  b.offers[0] = { id: 'shoe', tier: 0 }
  const money = purse.money
  assert.equal(trade('buy'), false)
  assert.equal(purse.money, money)
  assert.ok(trade('buy', 5))
  assert.equal(b.gear.length, 5)
  assert.equal(b.gear[0].tier, 1)
  assert.equal(trade('merge'), false)
  assert.ok(trade('merge', 2))
  assert.ok(trade('merge'))
  assert.equal(b.gear.length, 3)
  assert.equal(b.gear[0].tier, 2)
  const before = purse.money,
    fee = price(b.gear[0])
  assert.ok(trade('upgrade'))
  assert.equal(b.legendary, true)
  assert.equal(b.count('声波'), 5)
  assert.equal(trade('upgrade'), false)
  const back = worth(b.gear[0])
  assert.ok(trade('sell'))
  assert.equal(purse.money, before - fee + back)
  assert.equal(b.gear.length, 2)
})
test('经验独立于金币，13 项属性逐级涨价且有上限', () => {
  const g = game()
  g.shop = true
  g.xp = 1000000
  assert.equal(stats.length, 13)
  assert.equal(g.trade('main'), false)
  stats.forEach(([, increment, , limit], i) => {
    const old = g.build.cost(i)
    for (let j = 0; j < limit; j++) assert.ok(g.trade('stat', i))
    assert.ok(g.build.cost(i) > old)
    assert.equal(g.build.value(i), limit * increment)
    assert.equal(g.trade('stat', i), false)
  })
  assert.equal(g.money, 0)
  assert.equal(g.build.hp, g.build.max)
  g.xp = 0
  g.money = 999
  assert.equal(g.trade('stat', 0), false)
})
test('峰峰声波群攻触发凡尔赛，蓝帽侠和阿篮的伤害随各自天赋提升', () => {
  const g = game()
  g.personalKills = 28
  g.spawn(0, { x: 80, y: 0 })
  g.spawn(0, { x: -80, y: 0 })
  for (let i = 0; i < 18; i++) g.tick(idle, 1 / 30)
  assert.equal(g.kills, 2)
  assert.equal(g.build.rate, 1.5)
  assert.equal(g.phrase, g.hero.quotes[0])
  for (let i = 0; i < 160; i++) g.tick(idle, 1 / 30)
  assert.equal(g.build.rate, 1)
  const ranger = game('ranger').build
  ranger.ranks[6] = 3
  assert.equal(ranger.damage, 15)
  const ace = game('hooper').build
  ace.ranks[0] = 3
  assert.equal(ace.damage, 36)
})
test('六个固定地图全程受边界和障碍物约束，闪避不能穿桌，地图终战各有首领', () => {
  assert.equal(campuses.length, 6)
  assert.equal(new Set(campuses.map((m) => m.boss)).size, 6)
  for (const [i, m] of campuses.entries()) {
    assert.equal(stepPosition(idle, i, 0, 1000).x, m.x - 15)
    for (const b of m.blocks) {
      const direction = b.y < 0 ? -1 : 1
      const p = { x: b.x, y: b.y - direction * (b.h / 2 + 16) }
      assert.equal(stepPosition(p, i, (direction * Math.PI) / 2, 28).y, p.y)
    }
    const g = game('scholar', i)
    g.wave = 20
    g.populate()
    assert.ok(g.boss)
    g.tick(idle, 1 / 30)
    assert.ok(!g.win && !g.shop)
    g.boss!.hp = 0
    g.tick(idle, 1 / 30)
    assert.equal(g.cleared, 20)
    assert.ok(g.win && g.result)
  }
})
test('过波清理、自动回收和暂停，10 波必须同时满足计时与首领条件', () => {
  const g = game()
  g.drops.push({ x: 330, y: 0, xp: 10, coins: 7 })
  g.waveTime = 19.99
  g.tick(idle, 1 / 30)
  assert.equal(g.drops.length, 0)
  assert.equal(g.money, 24)
  assert.equal(g.xp, 15)
  const t = g.elapsed
  g.tick(idle, 1)
  assert.equal(g.elapsed, t)
  g.advance()
  assert.equal(g.wave, 2)
  assert.equal(g.money, 24)
  for (const late of [false, true]) {
    const a = game()
    a.wave = 10
    a.populate()
    if (late) a.waveTime = 45
    else a.boss!.hp = 0
    a.tick(idle, 1 / 30)
    assert.equal(a.shop, false)
    a.waveTime = 45
    if (late) a.boss!.hp = 0
    a.tick(idle, 1 / 30)
    assert.ok(a.shop)
  }
})
test('旧存档保留解锁、校徽和外观，局外属性不进入战斗', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  let saved = JSON.stringify({ ...fresh(), coins: 150, skin: ['scholar'], perks: { hp: 99 } })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => saved, setItem: (_: string, s: string) => (saved = s) },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  const p = readProfile()
  assert.ok(buy(p, 'hooper', 90))
  assert.equal(buy(p, 'hooper', 90), false)
  save(p)
  const g = new Game(readProfile(), 'scholar')
  assert.equal(g.build.max, 150)
  assert.equal(g.profile.coins, 60)
  assert.deepEqual(g.profile.skin, ['scholar'])
  assert.deepEqual(g.profile.owned, ['hooper'])
  assert.equal(g.money, 0)
  g.retire()
  g.retire()
  assert.equal(g.profile.runs, 1)
})
test('从零开始模拟 20 波，使用真实收益加点和买装备，19 次整备后胜利', (t) => {
  let seed = 1874
  t.mock.method(Math, 'random', () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
  const g = new Game(fresh(), 'scholar')
  const shops: number[] = []
  const dt = 1 / 30
  for (let j = 0; j < 33000 && !g.result; j++) {
    if (g.shop) {
      shops.push(g.wave)
      assert.ok(g.waveTime + 1e-5 >= duration(g.wave))
      g.trade('main')
      g.trade('path', 0)
      for (let i = 0; i < 4; i++) for (const k of [2, 3, 0, 1, 7, 4, 12, 8, 9, 6]) g.trade('stat', k)
      if (g.build.gear.length < 5 && g.money > 20) g.trade('buy', 0)
      for (let i = 0; i < 5; i++) if (g.money > 45) g.trade('upgrade', i)
      g.advance()
      if (g.wave === 5 || g.wave === 15)
        assert.equal(g.enemies.filter((e) => e.elite).length, g.wave === 5 ? 1 : 2)
      if (g.wave === 10 || g.wave === 20) assert.ok(g.boss)
    } else {
      g.tick({ x: Math.cos(g.elapsed * 0.93), y: Math.sin(g.elapsed * 0.93) }, dt)
      g.sound.length = 0
    }
  }
  assert.deepEqual(
    shops,
    Array.from({ length: 19 }, (_, i) => i + 1),
  )
  assert.equal(g.win, true)
  assert.equal(g.profile.wins, 1)
  assert.equal(g.bosses, 2)
  assert.equal(g.cleared, 20)
  assert.equal(g.build.main, 10)
})
