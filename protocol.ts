import type { Game, Menu, Sound } from './game'
import type { Point } from './content'

export const emotes = ['集合！', '救救我！', '跟我走', '干得漂亮！']
export const colors = ['#69ffce', '#78c6ff', '#ffcd6a', '#fa91dc']
export const tickRate = 30
export type Seat = {
  id: number
  name: string
  hero: string
  ready: boolean
  online: boolean
  message: string
}
export type RoomInfo = {
  type: 'room'
  code: string
  owner: number
  seats: Seat[]
  campus: number
  hard: boolean
}
export type Peer = Seat &
  Point & {
    max: number
    hp: number
    down: number
    rescue: number
    walk: number
    moving: boolean
    facing: number
    phrase: string
    bark: number
    invincible: number
  }
export type Summary = {
  id: number
  name: string
  hero: string
  damage: number
  kills: number
  saved: number
}
export type Result = {
  type: 'end'
  run: string
  win: boolean
  duration: number
  bosses: number
  total: number
  visited: number
  money: number
  forms: string[]
  quotes: string[]
  scores: Summary[]
  hard: boolean
}
export type WireMenu = {
  version: number
  title: string
  sub: string
  reroll?: boolean
  list: Omit<Menu['list'][number], 'apply'>[]
}
export type Incoming =
  | RoomInfo
  | Result
  | Frame
  | { type: 'welcome'; id: number; token: string; code: string }
  | { type: 'error'; note: string; terminal?: boolean }
  | { type: 'ping'; sent: number }
export type Frame = ReturnType<typeof snapshot>
const round = Math.round
const ms = (n: number) => round(n * 100) / 100
const xy = (p: Point) => ({ x: round(p.x), y: round(p.y) })
// Projectiles and pickups can disappear between packets. Array positions are not identities.
const ids = new WeakMap<Point, number>()
let nextId = 0
function visualId(p: Point) {
  let id = ids.get(p)
  if (id === undefined) ids.set(p, (id = ++nextId))
  return id
}
export function actor(g: Game, s: Seat): Peer {
  return {
    ...s,
    ...xy(g.player),
    hp: g.build.hp,
    max: g.build.max,
    down: ms(g.down),
    rescue: ms(g.rescue),
    walk: ms(g.walk),
    moving: g.moving,
    facing: g.facing,
    phrase: g.speech > 0 ? g.phrase : '',
    bark: ms(g.bark),
    invincible: ms(g.invincible),
  }
}
export function snapshot(
  g: Game,
  peers: Peer[],
  menu: WireMenu | undefined,
  wait: number,
  run: string,
  ack: number,
  includeDrops: boolean,
) {
  const b = g.build,
    team = g.party,
    world = team[0]
  const camera = g.down < 0 ? (team.find((m) => m.alive) ?? g) : g
  const near = (p: Point) => Math.abs(p.x - camera.player.x) < 820 && Math.abs(p.y - camera.player.y) < 700
  const sounds: Sound[] = team.flatMap((m) => (near(m.player) ? m.sound : []))
  const notice = world.notice > 0 && world !== g && (!g.notice || world.notice > g.notice) ? world : g
  return {
    type: 'state' as const,
    run,
    ack,
    hero: g.hero.id,
    campus: g.campus,
    hard: g.hard,
    peers,
    menu,
    wait,
    sounds: [...new Set(sounds)],
    player: { x: ms(g.player.x), y: ms(g.player.y) },
    dash: g.dashing > 0 ? { left: g.dashing, dir: g.aim } : undefined,
    state: {
      elapsed: round(g.elapsed * 1000) / 1000,
      level: g.level,
      xp: ms(g.xp),
      needed: g.needed,
      kills: g.kills,
      money: g.money,
      bosses: g.bosses,
      phase: g.phase,
      flash: ms(g.flash),
      speech: ms(g.speech),
      phrase: g.phrase,
      bark: ms(g.bark),
      banner: notice.banner,
      notice: ms(notice.notice),
      frenzy: ms(g.frenzy),
      horde: ms(g.horde),
      exercise: ms(g.exercise),
      danger: g.danger,
      challenge: g.challenge ?? null,
      sites: g.sites.map(ms),
      near: g.near,
      invincible: ms(g.invincible),
      down: ms(g.down),
      rescue: ms(g.rescue),
      moving: g.moving,
      walk: ms(g.walk),
      facing: g.facing,
    },
    build: {
      hp: b.hp,
      main: b.main,
      squadRate: b.squadRate,
      talents: b.talents,
      weapons: b.weapons,
      items: b.items,
      forms: b.forms,
      relics: b.relics,
      bonusPower: b.bonusPower,
      bonusLife: b.bonusLife,
      frenzy: ms(b.frenzy),
      fast: ms(b.fast),
      grades: ms(b.grades),
      dashCD: ms(b.dashCD),
      skillCD: ms(b.skillCD),
    },
    enemies: g.enemies
      .filter((e) => e.hp > 0 && (e.boss || near(e)))
      .map((e) => [
        e.id,
        e.kind,
        round(e.x),
        round(e.y),
        e.r,
        e.boss || e.elite ? Math.ceil(e.hp) : 1,
        e.boss || e.elite ? round(e.max) : 1,
        (e.elite ? 1 : 0) |
          (e.boss ? 2 : 0) |
          (e.hurt > 0 ? 4 : 0) |
          (e.stun > 0 ? 8 : 0) |
          (e.marked > 0 ? 16 : 0) |
          (e.second ? 32 : 0),
        e.kind === 7 ? ms(e.dir) : 0,
      ]),
    drops: includeDrops
      ? g.drops.filter(near).map((d) => [round(d.x), round(d.y), d.xp, d.coins, visualId(d)])
      : undefined,
    waves: team.flatMap((m) =>
      m.waves.map((w) => ({ ...xy(w), age: ms(w.age), gold: w.gold, radius: round(w.radius) })),
    ),
    books: team.flatMap((m, owner) =>
      m.books.flatMap((p, i) => (near(p) ? [{ ...xy(p), id: owner * 64 + i }] : [])),
    ),
    shots: team.flatMap((m) =>
      m.shots
        .filter(near)
        .map((s) => ({
          ...xy(s),
          id: visualId(s),
          type: s.type,
          dir: ms(s.dir),
          enemy: s.enemy,
          age: ms(s.age),
        })),
    ),
    areas: team.flatMap((m) =>
      m.areas.filter(near).map((a) => ({
        ...xy(a),
        type: a.type,
        life: ms(a.life),
        full: a.full,
        r: round(a.r),
        dir: ms(a.dir),
      })),
    ),
    effects: team
      .flatMap((m) => m.effects.filter(near))
      .slice(-50)
      .map((f) => ({ ...f, ...xy(f), age: ms(f.age), to: f.to && xy(f.to) })),
  }
}
export function bonds(heroes: string[]) {
  const n = heroes.filter((id) => id === 'scholar').length
  return [
    n && heroes.includes('ranger') ? '同桌的你 · 峰峰与蓝帽侠攻速 +20%' : '',
    n && heroes.includes('hooper') ? '文体两开花 · 声波引爆篮球' : '',
    n >= 2 ? '同频共振 · 声波相遇产生冲击' : '',
    n === 4 ? '犬吠交响曲 · 每 30 秒全场合击' : '',
  ].filter(Boolean)
}
