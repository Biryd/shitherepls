import { randomBytes, randomInt } from 'node:crypto'
import { Game, type Move, type Menu } from './game'
import { heroes } from './content'
import { fresh } from './progress'
import {
  actor,
  emotes,
  snapshot,
  tickRate,
  type Incoming,
  type Result,
  type Seat,
  type WireMenu,
} from './protocol'

export type Link = { send: (m: Incoming) => void; close: () => void }
type Client = Seat & {
  token: string
  link?: Link
  gone: number
  input: Move
  lastMove: number
  seq: number
  emoteTime: number
  game?: Game
  lastMenu?: Menu
  version: number
  done?: Result
  departed: boolean
}
const idle = { x: 0, y: 0 }
const token = () => randomBytes(24).toString('hex')
const seat = (s: Client): Seat => ({
  id: s.id,
  name: s.name,
  hero: s.hero,
  ready: s.ready,
  online: !!s.link,
  message: s.message,
})
const validHero = (v: unknown): v is string => heroes.some((h) => h.id === v)
type Message = Record<string, unknown>
const validNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
export class Room {
  clients: Client[] = []
  games: Game[] = []
  owner = 0
  stage: 'room' | 'battle' | 'end' = 'room'
  run = ''
  time = 0
  lastChange = Date.now()
  campus = 0
  hard = false
  frame = 0
  until = 0
  private menuChanged = false
  constructor(readonly code: string) {}
  get members() {
    return this.clients.filter((c) => !c.departed)
  }
  get playing() {
    return this.stage === 'battle'
  }
  private broadcast() {
    const seats = this.members.map(seat)
    for (const c of this.members)
      c.link?.send({
        type: 'room',
        code: this.code,
        owner: this.owner,
        seats,
        campus: this.campus,
        hard: this.hard,
      })
  }
  enter(link: Link, m: Message, now: number) {
    let c: Client | undefined
    if (m.type === 'resume') {
      c = this.members.find((p) => p.token === m.token)
      if (!c || (!c.link && now - c.gone > 60_000)) return '重连已过期，请重新加入'
      const old = c.link
      c.link = link
      c.input = idle
      c.seq = 0
      if (old) {
        old.send({ type: 'error', note: '当前席位已在另一页面恢复', terminal: true })
        old.close()
      }
    } else {
      if (this.stage !== 'room') return '本局已经开始，请等下一局'
      if (this.members.length >= 4) return '房间已满，最多 4 人'
      if (!validHero(m.hero)) return '请选择有效角色'
      const name = typeof m.name === 'string' ? m.name.normalize('NFKC').trim() : ''
      if (!/^[\p{L}\p{N} _·-]{1,10}$/u.test(name)) return '昵称限 1～10 个汉字、字母或数字'
      if (this.members.some((p) => p.name === name)) return '房内已有同名玩家，请换一个昵称'
      const id = [1, 2, 3, 4].find((i) => this.members.every((p) => p.id !== i))!
      c = {
        id,
        name,
        hero: m.hero,
        link,
        online: true,
        ready: false,
        message: '',
        emoteTime: 0,
        token: token(),
        gone: 0,
        input: idle,
        lastMove: 0,
        seq: 0,
        version: 0,
        departed: false,
      }
      this.clients.push(c)
    }
    this.lastChange = now
    if (!this.members.some((p) => p.id === this.owner && p.link)) this.owner = c.id
    link.send({ type: 'welcome', code: this.code, token: c.token, id: c.id })
    if (this.stage === 'room') this.broadcast()
    else if (c.done) link.send(c.done)
    else this.push(true)
    return c
  }
  disconnect(c: Client, link: Link, now: number, leave = false) {
    if (c.link !== link || c.departed) return
    c.link = undefined
    c.gone = now
    c.input = idle
    c.ready = false
    if (leave) this.remove(c)
    if (this.owner === c.id) this.owner = this.members.find((s) => s.link)?.id ?? 0
    if (this.stage === 'room') this.broadcast()
  }
  private remove(c: Client) {
    c.departed = true
    if (c.game) {
      c.game.departed = true
      c.game.menu = undefined
    }
    if (!this.playing) this.clients = this.members
  }
  private start(now: number) {
    this.games = []
    this.stage = 'battle'
    this.run = token()
    this.frame = 0
    this.until = 0
    this.time = now
    for (const [i, c] of this.clients.entries()) {
      const profile = fresh()
      profile.owned.push('phone', 'radio')
      c.game = new Game(profile, c.hero, this.campus, this.hard, this.games)
      c.game.player.x = (i - (this.clients.length - 1) / 2) * 78
      c.input = idle
      c.seq = 0
      c.lastMenu = undefined
      c.done = undefined
      c.ready = false
      c.message = ''
    }
    this.games[0].populate()
    this.push(true)
  }
  private end(win: boolean) {
    this.stage = 'end'
    this.lastChange = Date.now()
    const scores = this.clients.map((s) => ({
      id: s.id,
      name: s.name,
      hero: s.hero,
      damage: s.game!.damageDone,
      kills: s.game!.personalKills,
      saved: s.game!.saved,
    }))
    for (const c of this.members) {
      const g = c.game!
      c.done = {
        type: 'end',
        run: this.run,
        win,
        duration: g.elapsed,
        total: g.kills,
        bosses: g.bosses,
        visited: g.visited.size,
        money: g.money,
        forms: g.build.history,
        quotes: [...g.quotes],
        scores,
        hard: this.hard,
      }
      c.link?.send(c.done)
    }
  }
  handle(c: Client, m: Message, now: number) {
    if (!c.link || c.departed) return
    const error = (note: string) => c.link?.send({ type: 'error', note })
    if (m.type === 'ping' && validNum(m.sent)) {
      c.link.send({ type: 'ping', sent: m.sent })
      return
    }
    this.lastChange = now
    if (
      this.playing &&
      m.type === 'chat' &&
      validNum(m.n) &&
      Number.isInteger(m.n) &&
      emotes[m.n] &&
      now - c.emoteTime > 1300
    ) {
      c.emoteTime = now
      c.message = emotes[m.n]
      return
    }
    if (this.stage === 'end') {
      if (m.type === 'again') {
        this.stage = 'room'
        this.clients = this.members
        for (const s of this.clients) {
          s.game = undefined
          s.done = undefined
          s.ready = false
          s.message = ''
        }
        this.games = []
        this.broadcast()
      }
      return
    }
    if (this.stage === 'room') {
      if (m.type === 'hero' && validHero(m.hero)) {
        c.hero = m.hero
        c.ready = false
      } else if (m.type === 'ready') c.ready = m.ready === true
      else if (m.type === 'config' && c.id === this.owner) {
        this.campus = m.campus === 1 ? 1 : 0
        this.hard = m.hard === true
        for (const s of this.clients) s.ready = false
      } else if (m.type === 'start' && c.id === this.owner) {
        if (
          this.clients.length < 2 ||
          !this.clients.every((s) => s.link && (s.id === this.owner || s.ready))
        )
          return error('需要 2～4 名在线玩家，队友全部准备后可开局')
        this.start(now)
        return
      } else return
      this.broadcast()
      return
    }
    const g = c.game!
    if (m.run !== this.run || !g.alive) return
    if (m.type === 'choose' || m.type === 'reroll') {
      if (!g.menu || m.version !== c.version) return
      if (
        m.type === 'choose' &&
        validNum(m.n) &&
        Number.isInteger(m.n) &&
        m.n >= 0 &&
        m.n < g.menu.list.length
      )
        g.choose(m.n)
      if (m.type === 'reroll' && g.menu?.reroll && g.money >= 8) {
        g.reroll()
        c.version++
        this.menuChanged = true
      }
      this.checkMenus(now)
      return
    }
    if (this.until || this.games.some((g) => g.menu)) return
    if (
      m.type === 'move' &&
      validNum(m.x) &&
      validNum(m.y) &&
      Math.abs(m.x) <= 1 &&
      Math.abs(m.y) <= 1 &&
      validNum(m.seq) &&
      Number.isSafeInteger(m.seq) &&
      m.seq > c.seq
    ) {
      c.input = { x: m.x, y: m.y }
      c.lastMove = now
      c.seq = m.seq
    }
    if (m.type === 'dash') g.dash(c.input)
    if (m.type === 'skill') g.activate()
    if (m.type === 'use') g.interact()
    if (this.games[0].win) this.end(true)
    else this.checkMenus(now)
  }
  private checkMenus(now: number) {
    let pending = false,
      changed = false
    for (const c of this.members) {
      const g = c.game!
      if (!g.alive) g.menu = undefined
      if (c.lastMenu !== g.menu) {
        this.menuChanged = true
        c.version++
        c.lastMenu = g.menu
        changed = !!g.menu || changed
      }
      if (g.menu) pending = true
    }
    if (!pending) this.until = 0
    else if (changed || !this.until) {
      this.until = now + 15000
      for (const c of this.clients) c.input = idle
    }
  }
  private push(full = false) {
    this.menuChanged = false
    const peers = this.members.map((s) => actor(s.game!, seat(s)))
    for (const c of this.members) {
      if (!c.link) continue
      const g = c.game!
      const menu: WireMenu | undefined = g.menu && {
        ...g.menu,
        version: c.version,
        list: g.menu.list.map(({ name, note, tag, disabled }) => ({ name, note, tag, disabled })),
      }
      c.link.send(
        snapshot(
          g,
          peers,
          menu,
          Math.max(0, Math.ceil((this.until - this.time) / 1000)),
          this.run,
          c.seq,
          full || this.frame % 6 === 0,
        ),
      )
    }
    for (const g of this.games) g.sound.length = 0
  }
  tick(now: number) {
    this.time = now
    let dirty = false
    for (const c of this.members) {
      if (c.message && now - c.emoteTime >= 2400) {
        c.message = ''
        dirty = true
      }
      if (!c.link && now - c.gone > 60_000) {
        this.remove(c)
        dirty = true
      }
    }
    if (!this.members.length) return false
    if (!this.playing) {
      if (dirty && this.stage === 'room') this.broadcast()
      if (now - this.lastChange > 1800000) {
        for (const c of this.members) {
          c.link?.send({ type: 'error', note: '房间已超时', terminal: true })
          c.link?.close()
        }
        return false
      }
      return true
    }
    if (!this.members.some((c) => c.link)) return true
    if (dirty && this.until) this.checkMenus(now)
    this.frame++
    if (this.until) {
      if (now >= this.until) {
        for (const c of this.members) {
          const g = c.game!
          if (!g.menu) continue
          let n = g.menu.list.findIndex((o) => o.tag === '跳过' || o.tag === '返回')
          if (n < 0) n = g.menu.list.findIndex((o) => !o.disabled)
          g.choose(n)
        }
        this.until = 0
        this.checkMenus(now)
      }
    } else {
      const main = this.games[0]
      main.tickParty(
        this.clients.map((s) => (s.link && now - s.lastMove < 480 ? s.input : idle)),
        1 / tickRate,
      )
      if (main.win || !this.games.some((g) => g.alive)) {
        this.end(main.win)
        return true
      }
      this.checkMenus(now)
    }
    if (!this.until || this.menuChanged || this.frame % 10 === 0) this.push()
    return true
  }
}
export class Hall {
  rooms = new Map<string, Room>()
  connections = new Map<Link, { c: Client; room: Room }>()
  draining = false
  receive(link: Link, m: Message, now = Date.now()) {
    const existing = this.connections.get(link)
    if (existing) {
      const { room, c } = existing
      if (c.link !== link) return
      if (m.type === 'leave') {
        room.disconnect(c, link, now, true)
        this.connections.delete(link)
        link.close()
      } else room.handle(c, m, now)
      return
    }
    const reject = (note: string) => {
      link.send({ type: 'error', note, terminal: true })
      link.close()
    }
    let code = String(m.code)
    if (m.type === 'create') {
      if (this.draining) return reject('新版本已发布，请刷新后创建')
      if (this.rooms.size >= 50) return reject('当前房间较多，请稍后再试')
      do {
        code = String(randomInt(100000, 1000000))
      } while (this.rooms.has(code))
      this.rooms.set(code, new Room(code))
    } else if (m.type !== 'join' && m.type !== 'resume') return reject('请先加入房间')
    const room = this.rooms.get(code)
    if (!room) return reject('房间不存在或已关闭')
    const c = room.enter(link, m, now)
    if (typeof c === 'string') {
      if (!room.members.length) this.rooms.delete(code)
      return reject(c)
    }
    this.connections.set(link, { c, room })
  }
  close(link: Link, now = Date.now()) {
    const pair = this.connections.get(link)
    if (pair) pair.room.disconnect(pair.c, link, now)
    this.connections.delete(link)
  }
  tick(now = Date.now()) {
    for (const [id, r] of this.rooms) if (!r.tick(now)) this.rooms.delete(id)
  }
}
