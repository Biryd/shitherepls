import type { Game, Sound } from './game'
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
    pose: Game['pose']
    aim: number
    shotAngle: number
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
  cleared: number
  main: number
  legendary: boolean
  quotes: string[]
  scores: Summary[]
  hard: boolean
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
    pose: g.pose,
    aim: ms(g.aim),
    shotAngle: ms(g.shotAngle),
    bark: ms(g.bark),
    invincible: ms(g.invincible),
  }
}
export function snapshot(
  g: Game,
  peers: Peer[],
  wait: number,
  run: string,
  ack: number,
  includeDrops: boolean,
) {
  const b = g.build,
    team = g.party,
    world = team[0]
  const sounds: Sound[] = g.shop ? g.sound : team.flatMap((m) => m.sound)
  const notice = world.notice > 0 && world !== g && (!g.notice || world.notice > g.notice) ? world : g
  return {
    type: 'state' as const,
    run,
    ack,
    hero: g.hero.id,
    campus: g.campus,
    hard: g.hard,
    peers,
    wait,
    sounds: [...new Set(sounds)],
    player: { x: ms(g.player.x), y: ms(g.player.y) },
    dash: g.dashing > 0 ? { left: g.dashing, dir: g.aim } : undefined,
    state: {
      elapsed: round(g.elapsed * 1000) / 1000,
      wave: g.wave,
      waveTime: g.waveTime,
      special: world.special,
      meter: ms(g.meter),
      relay: ms(g.relay),
      exposed: ms(world.exposed),
      impact: ms(g.impact),
      counters: g.counters,
      assists: g.assists,
      waveXp: g.waveXp,
      waveMoney: g.waveMoney,
      shop: g.shop,
      xp: ms(g.xp),
      kills: g.kills,
      money: g.money,
      bosses: g.bosses,
      flash: ms(g.flash),
      speech: ms(g.speech),
      phrase: g.phrase,
      bark: ms(g.bark),
      banner: notice.banner,
      notice: ms(notice.notice),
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
      frenzy: ms(b.frenzy),
      dashCD: ms(b.dashCD),
      revision: b.revision,
      ranks: b.ranks,
      path: b.path,
      gear: b.gear,
      offers: g.shop ? b.offers : [],
      refreshes: b.refreshes,
      legendary: b.legendary,
    },
    enemies: g.enemies
      .filter((e) => e.hp > 0)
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
      ? g.drops.map((d) => [round(d.x), round(d.y), d.xp, d.coins, visualId(d)])
      : undefined,
    waves: team.flatMap((m) =>
      m.waves.map((w) => ({
        ...xy(w),
        ally: m !== g || undefined,
        age: ms(w.age),
        gold: w.gold,
        radius: round(w.radius),
      })),
    ),
    books: team.flatMap((m, owner) =>
      m.books.map((p, i) => ({ ...xy(p), ally: m !== g || undefined, id: owner * 64 + i })),
    ),
    shots: team.flatMap((m) =>
      m.shots.map((s) => ({
        ...xy(s),
        id: visualId(s),
        ally: (!s.enemy && m !== g) || undefined,
        type: s.type,
        dir: ms(s.dir),
        enemy: s.enemy,
        age: ms(s.age),
      })),
    ),
    areas: team.flatMap((m) =>
      m.areas.map((a) => ({
        ...xy(a),
        type: a.type,
        ally: ((a.type === 'lock' || a.type === 'venom') && m !== g) || undefined,
        life: ms(a.life),
        full: a.full,
        length: a.length,
        r: round(a.r),
        dir: ms(a.dir),
      })),
    ),
    effects: team
      .flatMap((m) =>
        m.effects
          .filter((f) => !f.damage || m === g)
          .map((f) => ({ ...f, ally: (m !== g && !f.danger) || undefined })),
      )
      .sort(
        (a, b) =>
          Number(!a.ally) - Number(!b.ally) ||
          Number(!!a.danger || a.damage === 'hurt') - Number(!!b.danger || b.damage === 'hurt'),
      )
      .slice(-50)
      .map((f) => ({ ...f, ...xy(f), age: ms(f.age), to: f.to && xy(f.to) })),
  }
}
