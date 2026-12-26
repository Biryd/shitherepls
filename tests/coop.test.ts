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
test('服务端控制速度和技能，单一怪物池，共享拾取与暂停，队员独立选择和超时', () => {
  const { room, players, hall, begin } = party()
  begin()
  const [a, b] = room.games
  const run = room.run
  assert.equal(a.enemies, b.enemies)
  const x = a.player.x
  players[0].emit('move', { run, x: 100, y: 0, seq: 2 })
  hall.tick(start + 34)
  assert.equal(a.player.x, x)
  players[0].emit('move', { run, x: 1, y: 0, seq: 3 })
  hall.tick(start + 67)
  assert.ok(a.player.x > x && a.player.x - x < 10)
  assert.equal(a.build.squadRate, 1.2)
  assert.equal(b.build.squadRate, 1.2)
  players[0].emit('skill', { run })
  assert.ok(a.build.skillCD > 0)
  a.drops.push({ ...a.player, xp: 4, coins: 2 })
  for (let i = 3; i <= 10; i++) hall.tick(start + i * 34)
  assert.equal(a.money, 2)
  assert.equal(b.money, 2)
  assert.equal(b.level, 2)
  assert.equal(a.level, 2)
  const last = players[0].messages.at(-1) as Frame
  assert.equal(last.wait, 15)
  assert.ok(!JSON.stringify(last).includes(room.clients[1].token))
  const before = a.elapsed
  players[0].emit('choose', { run, version: 999, n: 0 })
  assert.ok(a.menu)
  players[0].emit('choose', { run, version: last.menu!.version, n: 0 }, start + 350)
  assert.equal(a.menu, undefined)
  assert.ok(b.menu)
  hall.tick(start + 16000)
  assert.equal(b.menu, undefined)
  assert.equal(a.elapsed, before)
  hall.tick(start + 16033)
  assert.ok(a.elapsed > before)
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
test('声波共振、四人合击、全队共享首领和胜利结算', () => {
  const { room, players, hall, begin } = party(4, 'scholar')
  begin()
  const g = room.games[0]
  for (const p of room.games) {
    p.waves.push({ ...p.player, age: 0.2, radius: 160, gold: false, power: 25, hit: new Set() })
    p.elapsed = 29.99
  }
  hall.tick(start + 34)
  assert.ok(g.waves.some((w) => w.resonated))
  assert.ok(room.games.every((p) => p.banner.includes('交响曲')))
  const boss = g.spawn(10, { x: 0, y: 0 })
  assert.ok(room.games.every((p) => p.boss === boss))
  boss.hp = 1
  for (let i = 2; i <= 50 && room.playing; i++) hall.tick(start + i * 34)
  assert.equal(room.stage, 'end')
  for (const p of players) {
    const final = p.messages.at(-1)!
    assert.ok(final.type === 'end' && final.win && final.bosses === 1 && final.scores.length === 4)
  }
})
test('声波触发队友的篮球，神秘小卖部超时不扣血，队友能在房主离场后继续战斗', () => {
  const { room, players, hall, begin } = party(2, 'hooper')
  begin()
  const [a, b] = room.games
  b.activate()
  a.waves.push({ ...b.player, age: 0, radius: 160, gold: false, power: 25, hit: new Set() })
  hall.tick(start + 34)
  assert.ok(b.shots.some((shot) => shot.resonated))
  a.triggerEvent(3)
  hall.tick(start + 68)
  assert.ok(a.menu && b.menu)
  hall.tick(start + 15200)
  assert.equal(b.build.hp, b.build.max)
  assert.equal(a.menu, undefined)
  players[0].emit('leave', {}, start + 15205)
  assert.equal(room.owner, 2)
  const x = b.player.x
  players[1].emit('move', { x: 1, y: 0, run: room.run, seq: 1 }, start + 15210)
  hall.tick(start + 15234)
  assert.ok(b.player.x > x)
  assert.equal(room.stage, 'battle')
})
test('战斗每个服务器步都同步，升级立刻通知并降低暂停时的发送频率', () => {
  const { room, players, hall, begin } = party()
  begin()
  const states = () => players[0].messages.filter((m) => m.type === 'state')
  const baseline = states().length
  for (let i = 1; i <= 30; i++) hall.tick(start + (i * 1000) / 30)
  assert.equal(states().length - baseline, 30)
  room.games[0].xp = 4
  hall.tick(start + 1033)
  assert.equal(states().at(-1)!.wait, 15)
  const paused = states().length
  for (let i = 32; i <= 39; i++) hall.tick(start + (i * 1000) / 30)
  assert.equal(states().length, paused)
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
