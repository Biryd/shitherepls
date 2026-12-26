import type { Hero } from './sprites'

export const lines = [
  '哎呀，这次又没考好。',
  '完了，数学只有148。',
  '我高三真的没怎么学。',
  '这次排名掉得好严重，从第一掉到第二了。',
  '其实我也不太想去清华。',
  '这道题不是送分的吗？',
  '我英语一直很差，才142。',
  '我都不知道自己怎么考的700分。',
]

export class Abilities {
  hp = 5
  maxHp = 5
  shotsPerSecond = 2
  pierce = 0
  range = 0
  speed = 0
  echo = 0
  luck = 0
  stun = 0

  get radius() {
    return 156 * (1 + this.range * 0.25)
  }
  get cooldown() {
    return 1.5 * 0.8 ** this.speed
  }
  get chance() {
    return 0.15 + this.luck * 0.1
  }

  choices(hero: Hero) {
    const health = {
      name: '强健',
      detail: '生命上限 +1，回复 2 点',
      apply: () => {
        this.hp = Math.min(++this.maxHp, this.hp + 2)
      },
    }
    if (hero === 'ranger')
      return [
        { name: '连射', detail: '每秒多射 0.5 发', apply: () => (this.shotsPerSecond += 0.5) },
        { name: '穿透', detail: '每发多穿透 1 只怪', apply: () => this.pierce++ },
        health,
      ]
    const pool = [
      {
        name: '中气十足',
        detail: '声波半径 +25% 初始值',
        apply: () => this.range++,
        available: this.range < 5,
      },
      {
        name: '高频狗叫',
        detail: '攻击间隔缩短 20%',
        apply: () => this.speed++,
        available: this.speed < 5,
      },
      {
        name: '犬吠连天',
        detail: '每次额外释放一道声波',
        apply: () => this.echo++,
        available: this.echo < 2,
      },
      {
        name: '无形装逼',
        detail: '凡尔赛触发率 +10 个百分点',
        apply: () => this.luck++,
        available: this.luck < 5,
      },
      {
        name: '精神污染',
        detail: '声波命中附带眩晕 +0.5 秒',
        apply: () => this.stun++,
        available: this.stun < 4,
      },
    ].filter((skill) => skill.available)
    const options: { name: string; detail: string; apply: () => void }[] = []
    while (pool.length && options.length < 3) {
      options.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
    }
    if (options.length < 3) options.push(health)
    return options
  }
}
