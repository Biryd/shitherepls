import { clamp, dist, type Point } from './content'
import { stepPosition, type Game, type Move } from './game'
import type { Frame } from './protocol'

const idle = { x: 0, y: 0 }
const delay = 0.05
const maxPrediction = 0.13
type Input = { seq: number; at: number; dir: Move }
type Path = { point: Point; x: number; y: number; dx: number; dy: number }

// Only the renderer sees these temporary positions. Never mutate a received snapshot.
export class Playback {
  private frames: Frame[] = []
  private source?: Frame
  private destination?: Frame
  private received = 0
  private clock = 0
  private paths: Path[] = []
  private pickups = new Map<number, Point>()
  private dropTargets: number[][] = []
  private inputs: Input[] = []
  private confirmed = idle
  private correction = { x: 0, y: 0 }

  input(seq: number, at: number, dir: Move) {
    this.inputs.push({ seq, at, dir })
    if (this.inputs.length > 16) this.inputs.shift()
  }

  receive(g: Game, f: Frame, now: number, rtt: number) {
    const t = f.state.elapsed
    const last = this.frames[this.frames.length - 1]
    const reset =
      !last ||
      last.run !== f.run ||
      last.state.wave !== f.state.wave ||
      !!f.wait ||
      !!last.wait ||
      now - this.received > 300 ||
      t < last.state.elapsed ||
      t - last.state.elapsed > 0.3 ||
      (last.state.down !== 0 && f.state.down === 0)
    this.received = now
    const walk = g.walk
    Object.assign(g.build, f.build)
    Object.assign(g, f.state)
    if (reset) {
      this.dropTargets = []
      this.frames.length = 0
      this.clock = t
      this.inputs.length = 0
      this.confirmed = idle
    } else g.walk = walk
    g.elapsed = this.clock
    if (this.frames[this.frames.length - 1]?.state.elapsed === t) this.frames.pop()
    this.frames.push(f)
    if (this.frames.length > 8) this.frames.shift()
    if (reset || g.down) {
      this.inputs.length = 0
      this.confirmed = idle
      this.correction = { ...idle }
      Object.assign(g.player, f.player)
    } else this.reconcile(g, f, now, rtt)
    if (f.drops) {
      this.dropTargets = f.drops
      const prior = reset ? undefined : this.pickups
      this.pickups = new Map()
      g.drops.length = 0
      for (const [x, y, xp, coins, id] of f.drops) {
        const old = id === undefined ? undefined : prior?.get(id)
        const p = { x: old?.x ?? x, y: old?.y ?? y, xp, coins }
        g.drops.push(p)
        if (id !== undefined) this.pickups.set(id, p)
      }
    }
    if (reset) this.prepare(g, f, f)
  }

  private reconcile(g: Game, f: Frame, now: number, rtt: number) {
    // A held direction still moves between two acknowledgements. Replay changes over
    // one round trip, then distribute the correction over subsequent render frames.
    while (this.inputs.length && this.inputs[0].seq <= f.ack) this.confirmed = this.inputs.shift()!.dir
    let expected = f.player
    let start = now - Math.min(rtt, maxPrediction * 1000)
    let dir = this.confirmed
    const replay = (end: number) => {
      if (end <= start) return
      if (dir.x || dir.y)
        expected = stepPosition(
          expected,
          g.campus,
          Math.atan2(dir.y, dir.x),
          (g.build.speed * (end - start)) / 1000,
        )
      start = end
    }
    if (f.dash) {
      expected = stepPosition(
        expected,
        g.campus,
        f.dash.dir,
        865 * Math.min(f.dash.left, (now - start) / 2000),
      )
    } else {
      for (const input of this.inputs) {
        replay(input.at)
        dir = input.dir
      }
      replay(now)
    }
    if (dist(g.player, expected) > 220) Object.assign(g.player, expected)
    this.correction = { x: expected.x - g.player.x, y: expected.y - g.player.y }
  }

  private track(point: Point, to?: Point) {
    if (!to || dist(point, to) > 200) return
    this.paths.push({ point, x: point.x, y: point.y, dx: to.x - point.x, dy: to.y - point.y })
  }

  private prepare(g: Game, a: Frame, b: Frame) {
    this.source = a
    this.destination = b
    this.paths.length = 0
    const next = new Map(b.enemies.map((e) => [e[0], e]))
    const enemies = a.enemies.map(([id, kind, x, y, r, hp, max, bits, dir]) => {
      const enemy = {
        id,
        kind,
        x,
        y,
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
      const target = next.get(id)
      if (target) this.track(enemy, { x: target[2], y: target[3] })
      return enemy
    })
    const pair = <T extends Point & { id: number }>(from: T[], to: T[]) => {
      const targets = new Map(to.map((p) => [p.id, p]))
      return from.map((p) => {
        const item = { ...p }
        if (p.id !== undefined) this.track(item, targets.get(p.id))
        return item
      })
    }
    g.peers = pair(a.peers, b.peers)
    Object.assign(g, {
      enemies,
      shots: pair(a.shots, b.shots),
      books: pair(a.books, b.books),
      waves: a.waves.map((w) => ({ ...w })),
      effects: a.effects.map((e) => ({ ...e })),
      areas: a.areas.map((area) => ({ ...area })),
    })
  }

  render(g: Game, dir: Move, dt: number, now: number) {
    const latest = this.frames[this.frames.length - 1]
    if (!latest || latest.wait) return
    const since = Math.max(0, (now - this.received) / 1000)
    if (since > maxPrediction) return
    dt = Math.min(0.06, dt)
    const desired = latest.state.elapsed + since - delay
    const advance = dt * clamp(1 + (desired - this.clock - dt) * 6, 0.8, 1.2)
    this.clock = Math.min(latest.state.elapsed + maxPrediction, this.clock + advance)
    g.elapsed = this.clock

    // Keep a short buffer so a packet arriving a few milliseconds late does not
    // stop moving objects. Never interpolate across a shop visit or reconnect.
    while (this.frames.length > 1 && this.frames[1].state.elapsed <= this.clock) this.frames.shift()
    const a = this.frames[0],
      b = this.frames[1] ?? a
    if (this.source !== a || this.destination !== b) this.prepare(g, a, b)
    const offset = Math.max(0, this.clock - a.state.elapsed)
    const t = a === b ? 0 : clamp(offset / (b.state.elapsed - a.state.elapsed), 0, 1)
    for (const path of this.paths) {
      path.point.x = path.x + path.dx * t
      path.point.y = path.y + path.dy * t
    }
    g.peers.forEach((p, i) => {
      const base = a.peers[i]
      if (p.moving) p.walk = base.walk + offset * 13
      p.bark = Math.max(0, base.bark - offset)
    })
    g.waves.forEach((w, i) => (w.age = a.waves[i].age + offset))
    g.shots.forEach((s, i) => (s.age = a.shots[i].age + offset))
    g.effects.forEach((fx, i) => (fx.age = Math.min(fx.life, a.effects[i].age + offset)))
    g.areas.forEach((area, i) => (area.life = Math.max(0, a.areas[i].life - offset)))
    const fade = 1 - Math.exp(-dt * 20)
    for (const row of this.dropTargets) {
      const p = this.pickups.get(row[4])
      if (p) {
        p.x += (row[0] - p.x) * fade
        p.y += (row[1] - p.y) * fade
      }
    }

    g.bark = Math.max(0, a.state.bark - offset)
    g.flash = Math.max(0, a.state.flash - offset)
    if (g.down) return
    const dash = latest.dash && since < latest.dash.left ? latest.dash : undefined
    g.moving = !!(dir.x || dir.y || dash)
    const correction = this.correction
    const move = { x: g.player.x + correction.x * fade, y: g.player.y + correction.y * fade }
    correction.x *= 1 - fade
    correction.y *= 1 - fade
    if (g.moving) {
      const angle = dash?.dir ?? Math.atan2(dir.y, dir.x)
      g.aim = angle
      g.walk += dt * 13
      if (Math.abs(Math.cos(angle)) > 0.08) g.facing = Math.sign(Math.cos(angle))
      Object.assign(g.player, stepPosition(move, g.campus, angle, (dash ? 865 : g.build.speed) * dt))
    } else Object.assign(g.player, move)
  }
}
