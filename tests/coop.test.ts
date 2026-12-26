import assert from 'node:assert/strict'
import test from 'node:test'
import { Hall, type Link } from '../rooms'
import { type Incoming, type Frame } from '../protocol'
import { Playback } from '../playback'
import { Game } from '../game'
import { fresh } from '../progress'
const start = Date.now()
function party(count = 2, hero = 'ranger') {
  const hall = new Hall()
  const client = () => {
    const messages: Incoming[] = []
    const link: Link = {
      send(m) {
        messages.push(JSON.parse(JSON.stringify(m)))
      },
      close() {
        hall.close(link)
      },
    }
    return {
      link,
      messages,
      emit: (type: string, data = {}, now = start) => hall.receive(link, { type, ...data }, now),
    }
  }
  const players = Array.from({ length: count }, client)
  players[0].emit('create', { name: '一', hero: 'scholar' })
  const room = [...hall.rooms.values()][0]
  const code = room.code
  for (let i = 1; i < count; i++) players[i].emit('join', { name: '同学' + i, hero, code })
  function begin() {
    for (const p of players.slice(1)) p.emit('ready', { ready: true })
    players[0].emit('start')
    assert.equal(room.stage, 'battle')
    room.games[0].enemies.length = 0
    room.games[0].nextSpawn = 9999
  }
  return { hall, players, room, code, client, begin }
}
test('跨队员反击同一颗球仅生效一次，接力同步到队友且不能无限触发', () => {
  const { players, hall, room, begin } = party()
  begin()
  const [host, friend] = room.games
  friend['shot']('redball', { x: -100, y: 0 }, 0, 30, 335, 1, 5, 0, true)
  players[0].emit('dash', { run: room.run })
  assert.equal(host.counters, 1)
  assert.equal(friend.counterTarget, undefined)
  hall.tick(start + 34)
  const msg = players[1].messages.at(-1)!
  assert.ok(msg.type === 'state' && msg.state.relay > 2.9)
  assert.ok(msg.shots.some((s) => s.type === 'counter'))
  assert.ok(!msg.shots.some((s) => s.type === 'redball'))
  players[1].emit('dash', { run: room.run })
  players[1].emit('dash', { run: room.run })
  assert.deepEqual([friend.assists, friend.counters, host.relay, friend.relay], [1, 0, 0, 0])
})
test('联机逐人区分技能来源，不隐藏敌弹，不传队友伤害数字', () => {
  const { players, hall, room, begin } = party()
  begin()
  const g = room.games[0]
  g['shot']('orb', g.player, 0, 10, 120)
  g['shot']('enemy', { x: 300, y: 0 }, 0, 20, 100, 1, 3, 0, true)
  g.fx('text', g.player, '#fff', 16, '15', 0.5, undefined, { damage: 'normal' })
  hall.tick(start + 34)
  for (const [i, p] of players.entries()) {
    const msg = p.messages.at(-1)!
    assert.ok(msg.type === 'state')
    assert.equal(!!msg.shots.find((s) => s.type === 'orb')?.ally, i === 1)
    assert.ok(msg.shots.some((s) => s.enemy && !s.ally))
    assert.equal(
      msg.effects.some((f) => f.damage),
      i === 0,
    )
  }
})
test('六位房号，拒绝冒名、第五人、未准备或非房主开局，房主离开后移交', () => {
  const { room, players, client, code } = party(4)
  assert.match(code, /^[0-9]{6}$/)
  const extra = client()
  extra.emit('join', { code, name: '五', hero: 'scholar' })
  assert.equal(extra.messages[0].type, 'error')
  players[0].emit('start')
  assert.equal(room.stage, 'room')
  players[1].emit('config', { campus: 1, hard: true })
  assert.equal(room.campus, 0)
  players[0].emit('leave')
  assert.equal(room.owner, 2)
  const same = client()
  same.emit('join', { code, name: '同学1', hero: 'scholar' })
  assert.equal(same.messages[0].type, 'error')
  const guest = client()
  guest.emit('join', { code, name: '新人', hero: 'scholar' })
  assert.equal(room.clients.length, 4)
  assert.equal(new Set(room.clients.map((s) => s.id)).size, 4)
  players[2].emit('start')
  assert.equal(room.stage, 'room')
})
test('同一席位断线后凭个人票据恢复，过期释放，战斗中禁止新加入', () => {
  const { room, players, client, hall, code, begin } = party()
  begin()
  const token = room.clients[0].token
  hall.close(players[0].link, start)
  assert.equal(room.owner, 2)
  const bad = client()
  bad.emit('join', { code, name: '某人', hero: 'scholar' })
  assert.equal(bad.messages[0].type, 'error')
  const restore = client()
  restore.emit('resume', { code, token }, start + 9000)
  assert.equal(restore.messages[0].type, 'welcome')
  assert.equal(restore.messages[1].type, 'state')
  hall.close(restore.link, start + 10000)
  hall.tick(start + 71000)
  assert.equal(room.members.length, 1)
  const late = client()
  late.emit('resume', { code, token }, start + 72000)
  assert.equal(late.messages[0].type, 'error')
})
test('倒地救援需连续靠近 3 秒，超时进入观战，全倒地触发团队结算并可再开', () => {
  const { room, players, hall, begin } = party()
  begin()
  const [a, b] = room.games
  const down = () => {
    a.build.hp = 0
    a.down = 30
  }
  down()
  for (let i = 0; i < 89; i++) hall.tick(start + i * 34)
  assert.ok(a.down > 0)
  b.player.x = 200
  hall.tick(start + 3100)
  assert.equal(a.rescue, 0)
  b.player.x = 0
  for (let i = 0; i < 90; i++) hall.tick(start + 3200 + i * 34)
  assert.equal(a.build.hp, Math.ceil(a.build.max * 0.3))
  assert.equal(b.saved, 1)
  down()
  a.down = 0.01
  b.player.x = 200
  hall.tick(start + 6400)
  assert.equal(a.down, -1)
  b.build.hp = 0
  b.down = 30
  hall.tick(start + 6500)
  assert.equal(room.stage, 'end')
  assert.equal(players[0].messages.at(-1)?.type, 'end')
  players[0].emit('again')
  assert.equal(room.stage, 'room')
  begin()
  assert.equal(room.games[0].down, 0)
})
test('快照之间连续走路、播放声波与伤害动画，暂停、断流、重连不漂移', () => {
  const { room, players, hall, begin } = party()
  begin()
  const source = room.games[0]
  source.waves.push({ ...source.player, age: 0.05, radius: 120, gold: false, power: 1, hit: new Set() })
  source.fx('text', source.player, '#fff', 15, '30')
  hall.tick(start + 34)
  const frame = players[0].messages.at(-1) as Frame
  const original = JSON.stringify(frame)
  const view = new Game(fresh(), 'scholar', 0, false, [])
  const playback = new Playback()
  const right = { x: 1, y: 0 }
  playback.receive(view, frame, 0, 42)
  playback.input(1, 0, right)
  playback.render(view, right, 1 / 60, 16)
  const { x } = view.player,
    wave = view.waves[0].age,
    fx = view.effects[0].age,
    walk = view.walk
  playback.render(view, right, 1 / 60, 32)
  assert.ok(view.walk > walk && view.player.x > x)
  assert.ok(view.waves[0].age > wave && view.effects[0].age > fx)
  assert.equal(JSON.stringify(frame), original)
  const still = view.player.x
  playback.render(view, right, 1 / 60, 300)
  assert.equal(view.player.x, still)
  playback.receive(view, { ...frame, player: { x: 600, y: -30 } }, 350, 42)
  assert.equal(view.player.x, 600)
  playback.receive(view, { ...frame, wait: 15 }, 380, 42)
  const paused = view.waves[0].age
  playback.render(view, right, 1 / 60, 400)
  assert.equal(view.waves[0].age, paused)
  assert.deepEqual(view.player, frame.player)
})
test('弹道和拾取物按标识平滑移动，数组重排不串位', () => {
  const { players, begin } = party()
  begin()
  const view = new Game(fresh(), 'scholar', 0, false, [])
  const playback = new Playback()
  const f = players[0].messages.at(-1) as Frame
  const shot = (x: number, id: number) => ({ x, y: 0, id, type: 'orb', age: 0, dir: 0, enemy: false })
  playback.receive(view, { ...f, shots: [shot(-90, 1), shot(0, 2)], drops: [[0, 0, 1, 0, 3]] }, 0, 0)
  playback.receive(
    view,
    { ...f, state: { ...f.state, elapsed: 0.067 }, shots: [shot(30, 2)], drops: [[30, 0, 1, 0, 3]] },
    67,
    0,
  )
  playback.render(view, { x: 0, y: 0 }, 1 / 60, 70)
  assert.equal(view.shots[0].x, -90)
  assert.ok(view.shots[1].x > 0 && view.shots[1].x < 30)
  assert.ok(view.drops[0].x > 0 && view.drops[0].x < 30)
  for (let i = 1; i <= 5; i++) playback.render(view, { x: 0, y: 0 }, 1 / 60, 70 + 16 * i)
  assert.equal(view.shots.length, 1)
  assert.equal(view.shots[0].x, 30)
})

test('共享战场、结算拾取和复活，独立消费且拒绝旧的或越权的商店操作', () => {
  const { room, players, hall, begin } = party()
  players[0].emit('config', { campus: 5, hard: false })
  begin()
  const [a, b] = room.games,
    [host, friend] = players
  const run = room.run
  assert.equal(b.campus, 5)
  assert.equal(a.enemies, b.enemies)
  a.drops.push({ x: 300, y: 200, xp: 35, coins: 66 })
  b.down = -1
  b.build.hp = 0
  const move = { run, seq: 1, x: 1, y: 1 }
  const before = { ...a.player }
  host.emit('move', move)
  hall.tick(start + 34)
  assert.ok(Math.hypot(before.x - a.player.x, before.y - a.player.y) <= a.build.speed / 30 + 1e-5)
  assert.equal(a.trade('stat', 0), false)
  a.waveTime = b.waveTime = 19.99
  hall.tick(start + 68)
  assert.ok(a.shop && b.shop && b.alive)
  assert.equal(b.build.hp, b.build.max)
  assert.equal(b.xp, 40)
  assert.equal(a.money, b.money)
  const data = { run, wave: 1, revision: a.build.revision, op: 'stat', i: 0 }
  host.emit('trade', { ...data, revision: 0 })
  host.emit('trade', { ...data, wave: 2 })
  host.emit('trade', { ...data, i: -1 })
  host.emit('trade', { ...data, run: 'old' })
  assert.equal(a.xp, 40)
  host.emit('trade', data)
  host.emit('trade', data)
  assert.equal(a.xp, 35)
  assert.equal(b.xp, 40)
  const id = b.build.offers[0]!.id
  friend.emit('trade', { ...data, op: 'buy', id: 'spoof', price: 0 })
  assert.equal(b.build.gear[0].id, id)
  assert.ok(b.money < a.money)
  assert.equal(a.build.gear.length, 0)
  const next = { run, wave: 1, revision: 2, ready: true }
  host.emit('next', next)
  host.emit('trade', { ...data, revision: 2 })
  hall.tick(start + 102)
  assert.equal(a.xp, 35)
  assert.ok(a.shop)
  friend.emit('next', next)
  hall.tick(start + 136)
  assert.ok(!a.shop && !b.shop)
  assert.equal(a.wave, 2)
  assert.equal(b.wave, 2)
  assert.equal(b.build.gear[0].id, id)
  assert.equal(a.build.hp, 160)
})
test('战斗按每秒 30 帧同步，整备降频、断线重连保留商品，60 秒超时自动出发', () => {
  const { room, players, hall, begin, client, code } = party()
  begin()
  const [a, b] = room.games
  const n = players[1].messages.length
  for (let i = 1; i <= 30; i++) hall.tick(start + i * 33)
  assert.equal(players[1].messages.length, n + 30)
  a.waveTime = b.waveTime = 19.99
  hall.tick(start + 1000)
  assert.equal(players[1].messages.at(-1)?.wait, 60)
  const count = players[1].messages.length
  for (let i = 1; i <= 30; i++) hall.tick(start + 1000 + i * 33)
  assert.equal(players[1].messages.length - count, 2)
  hall.close(players[0].link, start + 2000)
  const restored = client()
  restored.emit('resume', { code, token: room.clients[0].token }, start + 3000)
  const f = restored.messages.at(-1) as Frame
  assert.deepEqual(f.build.offers, a.build.offers)
  hall.tick(start + 60999)
  assert.equal(a.wave, 1)
  hall.tick(start + 61000)
  assert.equal(a.wave, 2)
  assert.equal(b.wave, 2)
  assert.equal(a.build.gear.length, 0)
})
test('房主主动离场后其余人仍能进入下一波，胜利按整个队伍结算', () => {
  const { room, players, hall, begin } = party(4)
  begin()
  players[0].emit('leave')
  for (const g of room.games) g.waveTime = 19.99
  hall.tick(start + 34)
  for (const p of players.slice(1)) p.emit('next', { run: room.run, wave: 1, revision: 1, ready: true })
  hall.tick(start + 68)
  assert.equal(room.games[1].wave, 2)
  for (const g of room.games) g.wave = 20
  const g = room.games[0]
  g.enemies.length = 0
  g.populate()
  assert.ok(g.boss)
  hall.tick(start + 102)
  assert.equal(room.stage, 'battle')
  g.boss!.hp = 0
  hall.tick(start + 136)
  assert.equal(room.stage, 'end')
  for (const p of players.slice(1)) {
    const msg = p.messages.at(-1)
    assert.ok(msg?.type === 'end' && msg.win && msg.cleared === 20)
  }
})
test('队友看到与本机一致的攻击和闪避动作，过波后收起动作', () => {
  const { room, players, hall, begin } = party()
  begin()
  const [g, mate] = room.games
  g.spawn(0, { x: 100, y: 0 })
  for (let i = 1; i <= 6; i++) hall.tick(start + 34 * i)
  const f = players[1].messages.at(-1) as Frame
  assert.equal(f.peers[0].pose, 2)
  assert.equal(f.peers[1].pose, 2)
  assert.equal(f.peers[1].shotAngle, 0)
  players[0].emit('dash', { run: room.run })
  hall.tick(start + 238)
  assert.equal((players[1].messages.at(-1) as Frame).peers[0].pose, 4)
  g.waveTime = mate.waveTime = 19.99
  hall.tick(start + 272)
  for (const p of players) p.emit('next', { run: room.run, revision: 1, wave: 1, ready: true })
  hall.tick(start + 306)
  assert.ok((players[1].messages.at(-1) as Frame).peers.every((p) => !p.pose))
})
