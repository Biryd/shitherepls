export type Hero = {
  id: string
  name: string
  art: 'scholar' | 'hood' | 'ace'
  portrait?: string
  price: number
  bio: string
  weapon: string
  style: 'bark' | 'burst' | 'rebound'
  hp: number
  power: number
  defense: number
  speed: number
  crit: number
  luck: number
  talent: string
  skill: string
  skillText: string
  alternate: string
  quotes: string[]
}
export const heroes: Hero[] = [
  {
    id: 'scholar',
    name: '峰峰',
    art: 'scholar',
    price: 0,
    style: 'bark',
    weapon: '狗叫',
    bio: '总说没考好的年级第一。全校还没下课，他的成绩单已经传开了。',
    hp: 150,
    power: 15,
    defense: 8,
    speed: 85,
    crit: 5,
    luck: 10,
    talent:
      '凡尔赛 · 15% 概率发出双倍伤害的金色声波。大腹便便 · 生命 +30%，移速 −10%，挨打有机会反弹敌人。',
    skill: '高考出分',
    skillText: '全屏伤害并沉默，5 秒内攻速 +200%。冷却 45 秒。',
    alternate: '保送通知',
    quotes: [
      '哎呀，这次又没考好。',
      '完了，数学只有148。',
      '我高三真的没怎么学。',
      '这次排名掉得好严重，从第一掉到第二了。',
      '其实我也不太想去清华。',
      '这道题不是送分的吗？',
      '我英语一直很差，才142。',
      '我都不知道自己怎么考的700分。',
      '唉，才考了700分。',
    ],
  },
  {
    id: 'ranger',
    name: '蓝帽侠',
    art: 'hood',
    price: 0,
    style: 'burst',
    weapon: '连射',
    bio: '晚自习最后一排的神秘人，用一支自动铅笔守住整条走廊。',
    hp: 132,
    power: 18,
    defense: 4,
    speed: 102,
    crit: 12,
    luck: 8,
    talent: '神射手 · 每第 5 枪打出双倍穿透弹。闪避冷却缩短 25%。',
    skill: '弹幕时间',
    skillText: '向四周发射穿透弹幕，6 秒内三向射击。冷却 30 秒。',
    alternate: '紧急转学',
    quotes: ['最后一排，看得最清楚。', '先把选择题做完。', '我铅笔呢？'],
  },
  {
    id: 'hooper',
    name: '阿篮',
    art: 'ace',
    price: 90,
    style: 'rebound',
    weapon: '投篮',
    bio: '篮球队的迟到大王。为了躲过值日，练成了一手隔墙投篮。',
    hp: 168,
    power: 20,
    defense: 6,
    speed: 95,
    crit: 8,
    luck: 12,
    talent: '抢断 · 投篮会在怪物间弹射。闪避结束时落地震击。',
    skill: '压哨扣篮',
    skillText: '震晕周围敌人并投出 6 颗弹射球。冷却 28 秒。',
    alternate: '中场休息',
    quotes: ['最后一球就走。', '这球算三分！', '老师我真没迟到。'],
  },
]
export const heroById = (id: string) => heroes.find((h) => h.id === id) ?? heroes[0]

export const weapons = {
  chalk: ['粉笔头', '自动射击最近的敌人，每级增加弹数'],
  book: ['五三模拟', '练习册环绕自身，每级多一本'],
  gaze: ['班主任的凝视', '锁定强敌，持续灼烧并减速'],
  ball: ['篮球', '瞄准后在怪物间多次弹射'],
  lunch: ['食堂剩饭', '留下一片持续伤害的汤汁'],
  shoe: ['拖鞋', '飞出再折返，沿路穿透敌人'],
  phone: ['手机', '电流在敌人间传导并短暂麻痹'],
  radio: ['广播体操', '定期发动全屏冲击并击退'],
}
export type Weapon = keyof typeof weapons
export const passives = {
  drink: ['红牛', '攻速 +15%'],
  horn: ['大喇叭', '范围 +18%'],
  notebook: ['错题本', '经验 +20%'],
  glasses: ['眼镜', '暴击率 +8%'],
  uniform: ['校服', '防御 +4'],
  pepper: ['辣条', '攻击 +18%'],
  magnet: ['磁铁', '拾取范围 +50'],
  cheat: ['小抄', '幸运 +15，增加稀有选项概率'],
  shoes: ['运动鞋', '移速 +15%'],
}
export type Passive = keyof typeof passives
export const relics = {
  ring: ['金色校徽', '对精英和首领的伤害 +45%'],
  clock: ['坏掉的闹钟', '主动技能冷却缩短 30%'],
  ticket: ['免死假条', '濒死时消耗，恢复一半生命'],
  wallet: ['饭卡', '拾取的金币翻倍'],
  star: ['三好学生', '暴击伤害 +90%'],
  bottle: ['保温杯', '每 5 秒恢复 3% 生命'],
}
export type Relic = keyof typeof relics
export const recipes = [
  ['bark', 'horn', '全校广播', '声波半径翻倍，向全场传播'],
  ['bark', 'drink', '狂犬模式', '声波攻速翻倍且额外回响'],
  ['bark', 'glasses', '精神攻击', '暴击率 +25%，声波暴击引发爆炸'],
  ['burst', 'glasses', '满分答卷', '多射两发，子弹穿透 +3'],
  ['burst', 'drink', '无限笔芯', '连射攻速翻倍，每枪都是强化弹'],
  ['rebound', 'shoes', '空中接力', '投篮多投一颗，额外弹射 4 次'],
  ['rebound', 'horn', '震场灌篮', '每次弹射都会引爆范围冲击'],
  ['chalk', 'pepper', '加特林粉笔', '粉笔弹速和射速大幅提高'],
  ['book', 'notebook', '题海战术', '双层书阵，旋转速度提升'],
  ['ball', 'shoes', '全场紧逼', '高速追踪，多弹射 8 次'],
  ['shoe', 'uniform', '拖鞋风暴', '同时抛出 5 只拖鞋'],
  ['lunch', 'magnet', '黑暗料理', '汤汁范围扩大并减速'],
  ['gaze', 'cheat', '死亡凝视', '同时盯住 3 个敌人'],
  ['phone', 'drink', '超频放电', '连锁次数翻倍，麻痹延长'],
  ['radio', 'horn', '课间狂欢', '冲击频率和伤害翻倍'],
] as const
export const courses = [
  ['中气十足', '主武器范围 +20%'],
  ['高频狗叫', '主武器间隔缩短 15%'],
  ['犬吠连天', '额外释放一道声波'],
  ['无形装逼', '凡尔赛触发率 +10 个百分点'],
  ['精神污染', '声波附加 0.4 秒眩晕'],
  ['大腹便便', '最大生命 +25，体型微增'],
  ['厚脸皮', '防御 +3，恢复 20 生命'],
]
export const places = [
  ['教学楼', '挑战精英，赢取遗物'],
  ['图书馆', '免费学习一次强化'],
  ['厕所', '触发一次随机事件'],
  ['食堂', '恢复一半生命'],
  ['小卖部', '用本局金币购买补给'],
  ['宿舍楼', '休整并重置技能冷却'],
  ['篮球场', '30 秒限时挑战'],
  ['校门', '15 分钟时班主任从这里出现'],
  ['操场', '出发点'],
]
export const campuses = [
  {
    name: '晚自习',
    cost: 0,
    points: [
      [-895, -580],
      [0, -650],
      [910, -580],
      [-970, 60],
      [980, 60],
      [-890, 775],
      [0, 720],
      [915, 780],
      [0, 0],
    ],
  },
  {
    name: '雨夜分校',
    cost: 160,
    points: [
      [950, 665],
      [-930, 665],
      [-930, 65],
      [0, -640],
      [-920, -620],
      [920, -620],
      [925, 65],
      [0, 785],
      [0, 0],
    ],
  },
]
export type Point = { x: number; y: number }
export const bounds = { x: 1370, y: 990 }
export const enemyNames = [
  '史莱姆',
  '飞毛腿',
  '重装怪',
  '投掷怪',
  '自爆怪',
  '分裂怪',
  '召唤怪',
  '盾牌怪',
  '体育老师',
  '年级主任',
  '班主任',
]
export const medals = [
  ['初来乍到', '单局击败 50 只怪', 20],
  ['巡校生', '一局走访 5 处地点', 35],
  ['优等生', '完成一次进化', 50],
  ['全校焦点', '融合出全校通报批评', 80],
  ['班长', '击败任意首领', 60],
  ['放学啦', '通关并解锁重点班', 120],
  ['全能选手', '在重点班难度通关', 180],
  ['老同桌', '使用不同角色各击败 100 只怪', 45],
] as const
export const perks = [
  ['体能', '每级增加 8 生命'],
  ['力量', '每级增加 1 攻击'],
  ['敏捷', '每级增加 3% 移速'],
  ['运气', '每级增加 4 幸运'],
]
export const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]
export const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
export const clock = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export const TAU = Math.PI * 2
