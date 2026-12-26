export type Hero = {
  id: string
  name: string
  art: 'scholar' | 'hood' | 'ace'
  portrait?: string
  price: number
  bio: string
  weapon: string
  style: 'bark' | 'burst' | 'rebound'
  talent: string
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
    talent: '凡尔赛 · 每亲手击败 30 只怪，发表语录，全武器攻速 +50% 持续 5 秒',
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
    weapon: '无限笔芯',
    bio: '晚自习最后一排的神秘人，用一支自动铅笔守住整条走廊。',
    talent: '风一样的男人 · 每 1% 移速加成同时增加 1% 伤害',
    quotes: ['最后一排，看得最清楚。', '先把选择题做完。', '我铅笔呢？'],
  },
  {
    id: 'hooper',
    name: '阿篮',
    art: 'ace',
    price: 90,
    style: 'rebound',
    weapon: '篮球',
    bio: '篮球队的迟到大王。为了躲过值日，练成了一手隔墙投篮。',
    talent: '身体对抗 · 每 10 点最大生命增加 2% 伤害',
    quotes: ['最后一球就走。', '这球算三分！', '老师我真没迟到。'],
  },
]
export const heroById = (id: string) => heroes.find((h) => h.id === id) ?? heroes[0]

export type Style = Hero['style']
export const cores = {
  bark: {
    tag: '声波',
    levels: [
      '环形声波',
      '半径扩大',
      '双重声波',
      '强力击退',
      '金色暴击波',
      '命中产生次级震波',
      '三重声波',
      '眩晕敌人',
      '攻速大幅提升',
      '全校通报批评 · 每三轮全场冲击',
    ],
    paths: [
      ['狂犬模式', '攻速 +35%'],
      ['精神攻击', '暴击率 +20%，暴击眩晕'],
      ['全校广播', '声波半径 +40%'],
    ],
  },
  burst: {
    tag: '学习',
    levels: [
      '瞄准连射',
      '穿透 +1',
      '双向连射',
      '射程提升',
      '每五轮双倍伤害',
      '子弹击穿护甲',
      '三向连射',
      '命中减速',
      '射速大幅提升',
      '万箭齐发 · 每五轮发射环形弹幕',
    ],
    paths: [
      ['速记', '射速 +35%'],
      ['精准', '笔芯伤害 +50%'],
      ['散射', '多发射两支笔芯'],
    ],
  },
  rebound: {
    tag: '体育',
    levels: [
      '篮球碰墙反弹',
      '弹射 +1',
      '双球齐发',
      '强力击退',
      '碰墙后增伤',
      '弹射小范围爆炸',
      '三球齐发',
      '命中眩晕',
      '投篮提速',
      '压哨绝杀 · 每三轮爆发全场灌篮',
    ],
    paths: [
      ['街球', '弹射 +4'],
      ['灌篮', '命中落地震击'],
      ['快攻', '投篮速度 +40%'],
    ],
  },
} as const
export const tags = {
  声波: ['范围 +10%', '伤害 +25%', '声波多发一圈'],
  体育: ['生命 +20', '移速 +15%', '命中击退'],
  学习: ['经验 +10%', '暴击率 +15%', '暴击引发爆炸'],
  科技: ['攻速 +10%', '伤害 +25%', '额外复制攻击'],
  近战: ['护甲 +3', '吸血 +5%', '受击反震'],
  投掷: ['弹速 +20%', '穿透 +1', '额外弹射两次'],
} as const
export type Tag = keyof typeof tags
// 名称、归属、羁绊、基础售价、攻击说明
export const weapons = {
  horn: ['大喇叭', 'bark', '声波', 20, '向最近敌人发出扇形冲击'],
  bell: ['下课铃', 'bark', '声波', 26, '响铃震击全场，短暂眩晕'],
  paper: ['满分试卷', 'bark', '学习', 17, '三张试卷扇形穿透'],
  gaze: ['成绩单', 'bark', '学习', 24, '点名最强敌人，持续灼烧减速'],
  mic: ['复读机', 'bark', '科技', 22, '在远处敌群中心制造回声'],
  phone: ['旧手机', 'burst', '科技', 22, '在多个敌人间传导闪电'],
  pen: ['钢笔', 'burst', '学习', 17, '发射重型贯穿墨线'],
  compass: ['圆规', 'burst', '近战', 20, '近身环切，击退周围敌人'],
  drone: ['巡考机', 'burst', '科技', 24, '瞄准最远目标发射追击弹'],
  book: ['五三模拟', 'burst', '学习', 23, '练习册环绕自身，持续碰撞'],
  hoop: ['篮筐', 'rebound', '体育', 22, '在敌群中落下篮筐震晕敌人'],
  rope: ['跳绳', 'rebound', '体育', 19, '高速甩绳环扫近处敌人'],
  medal: ['金牌', 'rebound', '投掷', 18, '投出能在怪物间反弹的奖牌'],
  bottle: ['运动饮料', 'rebound', '体育', 23, '洒下持续伤害和减速的水洼'],
  bat: ['棒球棍', 'rebound', '近战', 20, '朝前方重击，强力击退'],
  chalk: ['粉笔', 'all', '投掷', 14, '快速投掷，品质越高弹数越多'],
  shoe: ['拖鞋', 'all', '投掷', 19, '飞出去再折返，沿途穿透'],
  broom: ['扫把', 'all', '近战', 16, '大范围横扫，击退怪物'],
} as const satisfies Record<string, readonly [string, Style | 'all', Tag, number, string]>
export type Weapon = keyof typeof weapons
export const quality = ['普通', '精良', '史诗', '传说']
export const roman = ['I', 'II', 'III', 'IV']
export const stats = [
  ['最大生命', 10, 5, 25, ''],
  ['生命恢复', 1, 10, 6, '/秒'],
  ['伤害', 5, 8, 40, '%'],
  ['攻击速度', 5, 8, 26, '%'],
  ['暴击率', 3, 8, 20, '%'],
  ['暴击伤害', 10, 6, 20, '%'],
  ['移动速度', 5, 5, 12, '%'],
  ['护甲', 2, 8, 15, ''],
  ['闪避率', 3, 10, 15, '%'],
  ['攻击范围', 5, 6, 16, '%'],
  ['拾取范围', 10, 4, 16, '%'],
  ['幸运', 5, 8, 15, ''],
  ['吸血', 1, 12, 8, '%'],
] as const
export type Point = { x: number; y: number }
export type Block = Point & { w: number; h: number }
const grid = (xs: number[], ys: number[], w: number, h: number) =>
  ys.flatMap((y) => xs.map((x) => ({ x, y, w, h })))
export const campuses = [
  {
    name: '篮球场',
    boss: '篮球教练',
    desc: '绿圈闪避回球，破盾接力',
    x: 540,
    y: 320,
    blocks: [] as Block[],
    fav: 1,
  },
  {
    name: '教室',
    boss: '班主任',
    desc: '躲在课桌后，避开粉笔齐射',
    x: 520,
    y: 320,
    blocks: grid([-300, -100, 100, 300], [-138, 138], 96, 54),
    fav: 3,
  },
  {
    name: '食堂',
    boss: '食堂大厨',
    desc: '争抢餐区，别让队友挨饿',
    x: 520,
    y: 325,
    blocks: grid([-265, 265], [-125, 125], 245, 72),
    fav: 2,
  },
  {
    name: '图书馆',
    boss: '图书管理员',
    desc: '跑动产生噪音，惊动管理员',
    x: 510,
    y: 330,
    blocks: grid([-325, -130, 130, 325], [-145, 145], 65, 170),
    fav: 6,
  },
  {
    name: '厕所',
    boss: '值日生队长',
    desc: '躲进隔间，避开爆裂水管',
    x: 370,
    y: 255,
    blocks: grid([-170, 0, 170], [-165, 165], 34, 150),
    fav: 4,
  },
  {
    name: '校长办公室',
    boss: '校长',
    desc: '避开监控，否则精英增援',
    x: 455,
    y: 290,
    blocks: [...grid([-266, 266], [0], 114, 90), ...grid([0], [-161, 161], 218, 65)],
    fav: 7,
  },
]
export const duration = (n: number) =>
  n === 20 ? 0 : n <= 4 ? 20 : n <= 9 ? 30 : n === 10 ? 45 : n <= 14 ? 40 : 50
export const waveLabel = (n: number, map: number) =>
  n === 20
    ? campuses[map].boss
    : n === 10
      ? '体育老师'
      : n === 5
        ? map === 0
          ? '校队先锋'
          : '黄金精英'
        : n === 15
          ? '双精英'
          : map === 0
            ? n < 5
              ? '回球训练'
              : n < 10
                ? '交叉弹幕'
                : n <= 14
                  ? '随机事件'
                  : '极限球场'
            : ['', '突击测验', '开饭时间', '保持安静', '管道突发', '监控巡查'][map]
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
  ['课间操', '完成第 5 波', 35],
  ['收藏家', '获得一把传说副武器', 50],
  ['全校焦点', '主武器强化至 10 级', 80],
  ['班长', '击败任意首领', 60],
  ['放学啦', '通过全部 20 波', 120],
  ['全能选手', '重点班通关', 180],
  ['老同桌', '两名角色各累计击败 100 只怪', 45],
] as const
export const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]
export const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
export const clock = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export const TAU = Math.PI * 2
