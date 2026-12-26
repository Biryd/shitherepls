import { Game, type Move } from './game'
import { campuses, clock, dist, heroById, heroes, type Point } from './content'
import { fresh, save, settle } from './progress'
import { unlockAudio, playSound } from './audio'
import { portraits } from './sprites'
import { el } from './scene'
import { Menus, action, button, node, set, close, panel } from './ui'
import { bonds, colors, emotes, type Frame, type Incoming, type Result, type RoomInfo } from './protocol'

const body = el('content')
const version = new URL((document.currentScript as HTMLScriptElement).src).searchParams.get('v') || 'dev'
type Ticket = { token: string; code: string; version: string }
function store(key: string, data?: string) {
  try {
    const storage = key === 'nickname' ? localStorage : sessionStorage
    if (data !== undefined) storage.setItem('campus.' + key, data)
    return storage.getItem('campus.' + key) || ''
  } catch {
    return ''
  }
}
const stopped = { x: 0, y: 0 }

export class Multiplayer {
  game?: Game
  private ws?: WebSocket
  private ticket?: Ticket
  private id = 0
  private retry = 0
  private timer = 0
  private ping = 0
  private lastHeard = 0
  private frame?: Frame
  private seq = 0
  private sent = 0
  private last = stopped
  private pending: { seq: number; at: number; dir: Move }[] = []
  private modal = ''
  private ended = false
  private positions = new Map<number, Point>()
  private panelText = ''
  private code = ''
  private nick = store('nickname') || '同学' + Math.floor(1000 + Math.random() * 9000)
  constructor(
    private menus: Menus,
    private begin: (g: Game) => void,
    private home: () => void,
  ) {
    for (const id of ['create', 'join']) {
      const btn = el(id) as HTMLButtonElement
      btn.disabled = false
      btn.onclick = () => this.form(id === 'create')
    }
    el('chat').onclick = () => {
      el('quick').hidden = !el('quick').hidden
    }
    emotes.forEach((txt, n) =>
      button(el('quick'), txt, () => {
        this.send({ type: 'chat', n })
        el('quick').hidden = true
      }),
    )
    const invited = new URLSearchParams(location.search).get('room')
    const saved = store('seat')
    if (saved) {
      try {
        this.ticket = JSON.parse(saved)
      } catch {
        store('seat', '')
      }
    }
    if (this.ticket && (!invited || invited === this.ticket.code) && /^https?:$/.test(location.protocol))
      this.reconnect()
    else if (invited) {
      this.code = invited
      this.ticket = undefined
      this.form(false)
    }
  }
  private form(create: boolean, error = '') {
    this.menus.open(create ? '创建房间' : '加入房间', '2～4 人 · 好友合作', () => this.leave())
    const form = node(body, 'form', '', 'room-form')
    const name = node(node(form, 'label', '你的昵称'), 'input')
    name.id = 'nickname'
    name.maxLength = 10
    name.value = this.nick
    name.required = true
    let number: HTMLInputElement | undefined
    if (!create) {
      number = node(node(form, 'label', '六位房号'), 'input')
      number.id = 'roomcode'
      number.placeholder = '输入朋友的房号'
      number.inputMode = 'numeric'
      number.maxLength = 6
      number.value = this.code
      number.required = true
      number.pattern = '[0-9]{6}'
    }
    const note = node(
      form,
      'div',
      error || '联机开放全部角色，大家从基础属性起步。',
      error ? 'error' : 'room-note',
    )
    const submit = button(form, create ? '创建并邀请' : '进入房间', () => {}, 'primary')
    submit.type = 'submit'
    form.onsubmit = (e) => {
      e.preventDefault()
      if (submit.disabled) return
      if (!/^https?:$/.test(location.protocol)) {
        note.textContent = '请从游戏网站进入联机模式'
        return
      }
      this.nick = name.value.trim()
      this.code = number?.value || ''
      store('nickname', this.nick)
      unlockAudio()
      submit.disabled = true
      note.textContent = '正在连接校园…'
      this.connect({
        type: create ? 'create' : 'join',
        hero: this.menus.hero.id,
        name: this.nick,
        code: this.code,
      })
    }
    action('返回选角', () => this.leave())
    name.focus()
    name.select()
  }
  private send(m: object) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m))
  }
  private connect(hello: { type: string; [key: string]: unknown }) {
    const url =
      (location.protocol === 'https:' ? 'wss://' : 'ws://') +
      location.host +
      '/ws?v=' +
      encodeURIComponent(this.ticket?.version || version)
    const ws = new WebSocket(url)
    this.ws = ws
    const timeout = window.setTimeout(() => ws.close(), 7500)
    ws.onopen = () => this.send(hello)
    ws.onmessage = (e) => {
      if (this.ws !== ws) return
      clearTimeout(timeout)
      this.lastHeard = performance.now()
      const msg: Incoming = JSON.parse(e.data)
      if (msg.type === 'welcome') {
        this.id = msg.id
        this.ticket = { code: msg.code, token: msg.token, version: this.ticket?.version || version }
        store('seat', JSON.stringify(this.ticket))
        this.retry = 0
        this.seq = 0
        this.pending = []
        this.sent = 0
        this.modal = ''
        clearInterval(this.ping)
        this.ping = window.setInterval(() => {
          if (performance.now() - this.lastHeard > 12500) ws.close()
          else this.send({ type: 'ping', sent: Date.now() })
        }, 4000)
      } else if (msg.type === 'error') {
        if (msg.terminal) {
          const resume = !!this.ticket
          this.leave()
          if (resume) this.showError(msg.note)
          else this.form(hello.type === 'create', msg.note)
        } else if (panel.open) set('caption', msg.note)
      } else if (msg.type === 'room') this.room(msg)
      else if (msg.type === 'state') this.update(msg)
      else if (msg.type === 'end') this.result(msg)
    }
    ws.onclose = () => {
      clearTimeout(timeout)
      if (this.ws !== ws) return
      this.ws = undefined
      clearInterval(this.ping)
      if (this.ticket) this.reconnect()
      else this.form(hello.type === 'create', '无法连接，请检查网络后重试')
    }
  }
  private reconnect() {
    if (!this.retry) this.retry = Date.now()
    if (Date.now() - this.retry > 60000) {
      this.leave()
      this.showError('已超过 60 秒，请重新组队')
      return
    }
    this.menus.open('正在重连', '房号 ' + this.ticket!.code, () => {})
    node(body, 'p', '连接中断，正在尝试恢复原来的席位。席位保留 60 秒。')
    action('放弃重连', () => this.leave())
    this.timer = window.setTimeout(() => this.connect({ type: 'resume', ...this.ticket }), 900)
  }
  private showError(note: string) {
    this.menus.open('连接提示', '好友合作')
    node(body, 'p', note)
    action('返回选角', close)
  }
  private reset() {
    this.ended = false
    this.game = undefined
    this.frame = undefined
    this.modal = ''
    this.positions.clear()
    for (const id of ['team', 'chat', 'quick', 'connection']) el(id).hidden = true
    set('pause', 'Ⅱ')
    el('pause').setAttribute('aria-label', '暂停')
    el('pause').title = '暂停 · P'
    this.home()
  }
  private leave() {
    this.send({ type: 'leave' })
    this.ws?.close()
    this.ws = undefined
    this.retry = 0
    this.ticket = undefined
    store('seat', '')
    clearTimeout(this.timer)
    clearInterval(this.ping)
    if (location.search.includes('room=')) history.replaceState({}, '', location.pathname)
    this.reset()
  }
  private room(info: RoomInfo) {
    if (this.game || this.ended) this.reset()
    const me = info.seats.find((p) => p.id === this.id)!
    const host = info.owner === me.id
    const ok =
      info.seats.length >= 2 && info.seats.every((p) => p.online && (p.id === info.owner || p.ready))
    this.menus.open(
      '房间 ' + info.code,
      '好友合作 · ' + info.seats.length + ' / 4',
      () => this.leave(),
      true,
    )
    const squad = node(body, 'div', '', 'crew')
    for (let i = 1; i <= 4; i++) {
      const p = info.seats.find((p) => p.id === i)
      const col = node(squad, 'article')
      if (!p) {
        node(col, 'span', '＋')
        node(col, 'small', '等待加入')
        continue
      }
      col.className = 'filled'
      col.style.color = colors[p.id - 1]
      const img = node(col, 'img')
      img.src = portraits[p.hero]
      img.alt = heroById(p.hero).name
      node(col, 'strong', (p.id === me.id ? '你 · ' : '') + p.name)
      node(
        col,
        'small',
        !p.online ? '断线中' : p.id === info.owner ? '房主' : p.ready ? '已准备' : '准备中',
      )
    }
    const picker = node(body, 'div', '', 'tabs')
    heroes.forEach((h) =>
      button(
        picker,
        h.name,
        () => this.send({ type: 'hero', hero: h.id }),
        me.hero === h.id ? 'picked' : '',
      ),
    )
    const combo = bonds(info.seats.map((p) => p.hero))
    for (const line of combo) node(body, 'div', line, 'bond')
    const config = node(body, 'div', '', 'tabs')
    const opts = (campus: number, hard: boolean) => this.send({ type: 'config', campus, hard })
    button(
      config,
      '地图 · ' + campuses[info.campus].name,
      () => opts(1 - info.campus, info.hard),
      '',
      !host,
    )
    button(config, info.hard ? '困难模式' : '普通模式', () => opts(info.campus, !info.hard), '', !host)
    node(body, 'div', '共享经验，独立选强化。倒地后 30 秒内靠近队友 3 秒即可救起。', 'room-note')
    const invite = action('复制邀请链接', async () => {
      const url = new URL(location.pathname, location.href)
      url.searchParams.set('room', info.code)
      const input = node(body, 'input', '', 'invite')
      input.readOnly = true
      input.value = url.href
      input.select()
      let copied = false
      try {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(input.value)
          copied = true
        } else copied = document.execCommand('copy')
      } catch {}
      if (copied) {
        input.remove()
        invite.textContent = '已复制链接'
      } else {
        invite.textContent = '请复制上方链接'
        invite.disabled = true
        input.focus()
        input.select()
      }
    })
    action('退出房间', () => this.leave())
    if (host)
      action(
        ok ? '全员出发' : info.seats.length < 2 ? '等待队友加入' : '等待队友准备',
        () => {
          unlockAudio()
          this.send({ type: 'start' })
        },
        true,
        !ok,
      )
    else
      action(
        me.ready ? '取消准备' : '准备好了',
        () => {
          unlockAudio()
          this.send({ type: 'ready', ready: !me.ready })
        },
        true,
      )
  }
  pause() {
    if (this.ended || !this.frame || this.frame.wait) return
    this.menus.open('联机进行中', '房号 ' + this.ticket!.code + ' · 战斗继续')
    node(body, 'p', '队友靠近倒地角色 3 秒即可救起。离开后本局无法再加入。')
    action('退出房间', () => this.leave())
    action('继续战斗', close, true)
  }
  private update(f: Frame) {
    const first = !this.game || this.frame?.run !== f.run
    if (first) {
      this.game = new Game(fresh(), f.hero, f.campus, f.hard, [])
      this.game.self = this.id
      Object.assign(this.game.player, f.player)
      this.modal = ''
      this.ended = false
      this.seq = 0
      this.pending = []
      this.sent = 0
      this.last = stopped
      close()
      this.begin(this.game)
      el('team').hidden = el('chat').hidden = false
      set('pause', '☰')
      el('pause').setAttribute('aria-label', '联机菜单')
      el('pause').title = '联机菜单 · P'
    } else if (this.retry === 0 && panel.open && el('title').textContent === '正在重连') close()
    this.frame = f
    const g = this.game!
    Object.assign(g.build, f.build)
    Object.assign(g, f.state, {
      waves: f.waves,
      areas: f.areas,
      books: f.books,
      shots: f.shots,
      effects: f.effects,
    })
    if (f.drops)
      g.drops.splice(0, g.drops.length, ...f.drops.map(([x, y, xp, coins]) => ({ x, y, xp, coins })))
    const before = new Map(g.enemies.map((e) => [e.id, e]))
    this.positions.clear()
    const enemies = f.enemies.map(([id, kind, x, y, r, hp, max, bits, dir]) => {
      const prev = before.get(id)
      this.positions.set(id, { x, y })
      return {
        id,
        kind,
        x: prev?.x ?? x,
        y: prev?.y ?? y,
        r,
        hp,
        max,
        dir,
        phase: id * 1.618,
        elite: !!(bits & 1),
        boss: !!(bits & 2),
        hurt: bits & 4,
        stun: bits & 8,
        marked: bits & 16,
        second: !!(bits & 32),
      }
    })
    Object.assign(g, { enemies })
    g.peers = f.peers.map((p) => {
      const old = g.peers.find((other) => other.id === p.id)
      return { ...p, x: old?.x ?? p.x, y: old?.y ?? p.y }
    })
    this.pending = this.pending.filter((p) => p.seq > f.ack)
    if (f.wait || g.down) {
      this.pending = []
      this.last = stopped
    }
    for (const name of f.sounds) playSound(name)
    const text = f.peers
      .map((p) =>
        [
          p.name + (p.id === this.id ? ' · 你' : ''),
          !p.online
            ? '掉线'
            : p.down < 0
              ? '观战'
              : p.down > 0
                ? '倒地 ' + Math.ceil(p.down) + 's'
                : p.hp + '/' + p.max,
          p.message,
        ].join('  '),
      )
      .join('\n')
    if (text !== this.panelText || !el('team').childElementCount) {
      this.panelText = text
      el('team').replaceChildren()
      text.split('\n').forEach((line, i) => {
        node(el('team'), 'span', line).style.color = colors[f.peers[i].id - 1]
      })
    }
    const observer = g.down < 0
    const buddy = f.peers.find((p) => p.down > 0 && p.id !== this.id && dist(p, f.player) < 84)
    const rescue =
      g.down > 0
        ? '等待救援 · ' + Math.ceil(g.down) + ' 秒'
        : observer
          ? '正在观战 · 等待本局结束'
          : buddy
            ? '正在救援 ' + buddy.name + ' · ' + Math.ceil(3 - buddy.rescue) + ' 秒'
            : ''
    el('connection').hidden = !rescue
    set('connection', rescue)
    const m = f.menu
    if (!f.wait) {
      if (this.modal) {
        close()
        this.modal = ''
      }
      return
    }
    const key = m ? String(m.version) : 'waiting'
    const caption = '全队暂停 · ' + f.wait + ' 秒后自动选择'
    if (this.modal === key) {
      set('caption', caption)
      return
    }
    this.modal = key
    el('quick').hidden = true
    this.menus.open(m?.title || '等待队友选择', caption, () => {})
    if (!m) {
      node(body, 'p', '全员选好后继续战斗。')
      return
    }
    node(body, 'div', m.sub, 'room-note')
    const submit = (type: string, n?: number) => this.send({ type, n, version: m.version, run: f.run })
    m.list.forEach((o, i) => {
      const b = button(
        el('options'),
        '',
        () => submit('choose', i),
        ['融合', '进化', '熟练', '遗物'].includes(o.tag) ? 'rare' : '',
        o.disabled,
      )
      node(b, 'kbd', i + 1 + ' ' + o.tag)
      node(node(b, 'span', o.name), 'small', o.note)
    })
    if (m.reroll) action('刷新 8 金 · 余 ' + g.money, () => submit('reroll'), false, g.money < 8)
  }
  private result(m: Result) {
    this.ended = true
    const mine = m.scores.find((s) => s.id === this.id)!
    this.menus.open(
      m.win ? '全员下课！' : '全队倒下',
      '生存 ' + clock(m.duration) + ' · 击败 ' + m.total,
      () => {},
      true,
    )
    for (const s of m.scores) {
      const r = node(body, 'div', '', 'row')
      const name = node(r, 'span', s.name + (s.id === this.id ? ' · 你' : ''))
      name.style.color = colors[s.id - 1]
      node(r, 'small', s.kills + ' 击败 · ' + Math.round(s.damage) + ' 伤害 · ' + s.saved + ' 救援')
    }
    if (store('settled') !== m.run) {
      store('settled', m.run)
      const { earned, newAwards } = settle(this.menus.p, {
        ...m,
        kills: mine.kills,
        hero: heroById(mine.hero),
        elapsed: m.duration,
      })
      save(this.menus.p)
      node(body, 'p', '本局获得 ' + earned + ' 金　' + newAwards.join('　'))
    }
    action('返回选角', () => this.leave())
    action('返回房间', () => this.send({ type: 'again' }), true)
  }
  private move(input: Move, now: number, force = false) {
    const d = Math.hypot(input.x, input.y)
    const dir = d ? { x: input.x / d, y: input.y / d } : stopped
    const elapsed = now - this.sent
    if (!force && elapsed < 125 && (elapsed < 33 || dist(dir, this.last) < 0.01)) return
    this.last = dir
    this.sent = now
    this.pending.push({ seq: ++this.seq, at: now, dir })
    if (this.pending.length > 12) this.pending.shift()
    this.send({ type: 'move', run: this.frame!.run, seq: this.seq, ...dir })
  }
  act(type: 'skill' | 'dash' | 'use', input: Move) {
    if (!this.frame || this.frame.wait || this.game?.down || this.ended) return
    if (type === 'dash') this.move(input, performance.now(), true)
    this.send({ type, run: this.frame.run })
  }
  render(input: Move, dt: number) {
    const g = this.game,
      f = this.frame
    if (!g || !f || this.ended) return
    const now = performance.now()
    if (!f.wait && !g.down && !this.retry) this.move(panel.open ? stopped : input, now)
    // Predict only movement that the server has not acknowledged. Combat stays authoritative.
    const aim = { ...f.player }
    this.pending.forEach((p, i) => {
      const seconds = Math.max(0, (this.pending[i + 1]?.at ?? now) - Math.max(p.at, now - 130)) / 1000
      aim.x += seconds * p.dir.x * g.build.speed
      aim.y += seconds * p.dir.y * g.build.speed
    })
    const blend = (p: Point, target: Point, speed = 17) => {
      const t = dist(p, target) > 260 ? 1 : 1 - Math.exp(-dt * speed)
      p.x += (target.x - p.x) * t
      p.y += (target.y - p.y) * t
    }
    blend(g.player, aim, 32)
    if (g.target >= 0 && dist(g.player, g.locations[g.target]) < 70) g.target = -1
    for (const e of g.enemies) blend(e, this.positions.get(e.id)!)
    g.peers.forEach((p, i) => blend(p, f.peers[i]))
  }
}
