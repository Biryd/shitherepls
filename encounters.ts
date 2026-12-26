import { angle, dist, TAU, type Block, type Point, type Weapon } from './content'
import type { Game, Shot, Area } from './game'
import type { Item } from './abilities'

// Each character has access to a different set of weapons with these counter effects.
const mods: Partial<Record<Weapon, number>> = {
  horn: 0,
  compass: 0,
  rope: 0,
  mic: 1,
  drone: 1,
  medal: 1,
  bell: 2,
  phone: 2,
  hoop: 2,
  paper: 3,
  pen: 3,
  bat: 3,
}
export const modNames = ['三路散射', '延迟复击', '命中爆破', '追踪弹射']
export function counterNote(id: Weapon) {
  const i = mods[id]
  return i === undefined ? '' : '反击 · ' + modNames[i]
}
export function modifiers(gear: Item[]) {
  return modNames.map((_, i) => gear.some((w) => mods[w.id] === i))
}
export const mapRules = [
  '等红球进绿圈，闪避回球。首领护盾会减免 90% 伤害，回球命中可破盾。',
  '课桌能挡粉笔。突击考试时多排粉笔横扫教室。',
  '进入绿色餐区领饭，回血并清空饥饿。错过会增加饥饿，满两层开始扣血。',
  '跑动产生噪音，停下逐渐安静。噪音满时会惊动巡逻队。',
  '水管会沿警戒线爆裂，隔板能挡水。看准方向横移或闪避。',
  '监控区会锁定你的位置，被抓到会受伤并引来增援。第 3 波起，增援会换成精英。',
]
export const events = ['', '突击测验', '加餐时间', '投篮加练']
export const counterRadius = (s: Pick<Shot, 'type'>) => (s.type === 'redball' ? 140 : 84)
export function incoming(p: Point, s: Pick<Shot, 'x' | 'y' | 'dir' | 'type' | 'enemy'>) {
  return s.enemy && dist(p, s) < counterRadius(s) && Math.cos(s.dir - angle(s, p)) > -0.1
}
export function laneDistance(a: Pick<Area, 'x' | 'y' | 'dir'>, p: Point) {
  return Math.abs((p.x - a.x) * Math.sin(a.dir) - (p.y - a.y) * Math.cos(a.dir))
}
// Pipe jets and chalk travel on the map axes. Use the same cutoff for aiming and cover.
export function laneLength(p: Point, dir: number, blocks: Block[], padding = 0) {
  const horizontal = Math.abs(Math.sin(dir)) < 0.01
  const sign = horizontal ? Math.sign(Math.cos(dir)) : Math.sign(Math.sin(dir))
  let length = 1400
  for (const b of blocks) {
    const along = sign * (horizontal ? b.x - p.x : b.y - p.y)
    const across = Math.abs(horizontal ? b.y - p.y : b.x - p.x)
    if (along >= 0 && across < (horizontal ? b.h : b.w) / 2 + padding)
      length = Math.min(length, Math.max(0, along - (horizontal ? b.w : b.h) / 2 - padding))
  }
  return length
}
// Only the simulation owns this clock. Clients receive the resulting warnings and shots.
export class Encounters {
  private next = 2.25
  private round = 0
  private extra = 8
  private exam = 5
  private turn = 0
  constructor(private readonly world: Game) {}
  reset() {
    this.next = this.world.campus === 0 ? 1.5 : 2.8
    this.extra = 8
    this.exam = 5
    this.turn = this.round = 0
    this.world.special =
      this.world.campus === 0 && this.world.wave >= 11 && this.world.wave <= 14
        ? 1 + Math.floor(Math.random() * 3)
        : 0
  }
  private serve(g: Game) {
    const w = this.world,
      m = w.map
    const origin = w.boss ?? {
      x: g.player.x > 0 ? -m.x + 20 : m.x - 20,
      y: Math.sin(this.turn * 2.5) * m.y * 0.69,
    }
    const target = angle(origin, g.player)
    w.zone('serve', origin, 19, 0.86, 30 + w.wave * 1.5, w.boss, target)
    if (w.wave === 1 && this.turn === 1) g.say('沿红线来球 · 绿圈亮起时闪避', 1.85)
  }
  private lunch() {
    const w = this.world
    const booth = { x: (this.round % 2 ? 1 : -1) * w.map.x * 0.58, y: 0 }
    w.zone('lunch', booth, 69, 5, 0)
  }
  private chalk(p: Game, exam: boolean) {
    const g = this.world
    const x = p.player.x > 0 ? -g.map.x + 5 : g.map.x - 5
    const d = x < 0 ? 0 : Math.PI
    const rows = exam ? 5 : 3
    for (let i = 0; i < rows; i++) {
      const y = exam ? (i - 2) * 116 : p.player.y + (i - 1) * 87
      if (Math.abs(y) < g.map.y - 7) g.zone('chalk', { x, y }, 11, 1, 26 + g.wave * 0.8, undefined, d)
    }
  }
  tick(dt: number) {
    const g = this.world,
      w = g.wave
    const online = g.party.filter((p) => p.alive)
    if (!online.length) return
    if (g.campus === 3)
      for (const p of online) {
        p.meter = Math.max(0, p.meter + dt * (p.moving ? 12 + w * 0.26 : -39))
        if (p.meter >= 100) {
          p.meter = 0
          p.say('惊动管理员！')
          if (g.enemies.length < 120) {
            g.spawn(7, undefined, w > 3)
            g.spawn(1)
            g.spawn(1)
          }
          g.zone('fire', p.player, 107, 1, 43)
        }
      }
    if (g.campus === 2)
      for (const p of online)
        if (p.meter >= 2 && Math.floor(g.waveTime / 2) !== Math.floor((g.waveTime - dt) / 2))
          p.build.hp = Math.max(1, p.build.hp - 6)
    if (g.waveTime >= this.next) {
      const p = online[this.turn++ % online.length]
      this.round++
      switch (g.campus) {
        case 0:
          this.serve(p)
          this.next += g.boss ? 3.55 : w < 5 ? 5 : w < 10 ? 4 : 3.8
          break
        case 1:
          this.chalk(p, this.round % 3 === 0)
          this.next += 4.4
          break
        case 2:
          this.lunch()
          this.next += 7
          break
        case 3:
          g.zone('fire', p.player, 85, 1.15, 40)
          this.next += 5
          break
        case 4: {
          const horizontal = this.round % 2 === 1
          g.zone(
            'pipe',
            horizontal ? { x: -g.map.x + 4, y: p.player.y } : { x: p.player.x, y: -g.map.y + 4 },
            32,
            1.2,
            55,
            undefined,
            horizontal ? 0 : Math.PI / 2,
          )
          this.next += 3.4
          break
        }
        case 5:
          g.zone('scan', p.player, 57, 1.1, 60, undefined, this.round % 2 === 0 ? 0 : Math.PI / 2)
          this.next += 4
          break
      }
    }
    if (g.special && g.waveTime >= this.extra) {
      this.extra += 11
      const p = online[this.turn % online.length]
      if (g.special === 1) this.chalk(p, true)
      if (g.special === 2) this.lunch()
      if (g.special === 3) this.serve(p)
    }
    if (g.waveTime < this.exam) return
    this.exam += Math.max(2.5, 5.5 - w * 0.14) - (g.hard ? 0.45 : 0)
    // Attack from a different edge on each volley. Leave lanes between shots.
    const p = online[(this.turn + 1) % online.length],
      a = this.exam * 2.39
    const src = { x: Math.cos(a) * (g.map.x - 20), y: Math.sin(a) * (g.map.y - 20) }
    const aim = angle(src, p.player)
    const count = w < 3 ? 1 : w < 6 ? 3 : w < 12 ? 5 : 7
    for (let i = 0; i < count; i++)
      g.zone('volley', src, 11, 0.8, 21 + w * 1.4, undefined, aim + (i - (count - 1) / 2) * 0.21)
    if (w >= 6) {
      const n = w < 12 ? 6 : 10
      const offset = g.waveTime * 0.17
      for (let i = 0; i < n; i++) {
        const d = offset + (i * TAU) / n
        const q = { x: Math.cos(d) * (g.map.x - 11), y: Math.sin(d) * (g.map.y - 11) }
        g.zone('volley', q, 10, 1, 27 + w * 1.25, undefined, angle(q, { x: 0, y: 0 }) + 0.13)
      }
    }
  }
}
