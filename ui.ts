import {
  heroes,
  campuses,
  perks,
  medals,
  weapons,
  passives,
  places,
  recipes,
  relics,
  keys,
  clock,
  enemyNames,
} from './content'
import { save, buy, mastered, persistent, type Profile } from './progress'
import { Game, flags, timeline } from './game'
import { Build, masteryNames } from './abilities'
import { portraits } from './sprites'
import { el, mapView, color } from './scene'
export const panel = el('panel') as HTMLDialogElement
const content = el('content'),
  foot = el('footer'),
  list = el('options')
export const set = (id: string, txt: string) => {
  const e = el(id)
  if (e.textContent !== txt) e.textContent = txt
}
export function node<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  txt = '',
  cls = '',
) {
  const e = document.createElement(tag)
  if (txt) e.textContent = txt
  if (cls) e.className = cls
  parent.append(e)
  return e
}
export function button(parent: HTMLElement, txt: string, action: () => void, cls = '', disabled = false) {
  const e = node(parent, 'button', txt, cls)
  e.disabled = disabled
  e.onclick = action
  return e
}
const para = (txt: string) => node(content, 'p', txt)
function row(name: string, desc = '', value = '') {
  const r = node(content, 'div', '', 'row')
  const a = node(r, 'span')
  node(a, 'b', name)
  if (desc) {
    node(a, 'br')
    node(a, 'small', desc)
  }
  if (value) node(r, 'span', value)
  return r
}
export const action = (name: string, click: () => void, primary = false, disabled = false) =>
  button(foot, name, click, primary ? 'primary' : '', disabled)
export const close = () => panel.close()
function tiles(values: string[]) {
  const grid = node(content, 'div', '', 'stats')
  for (const v of values) node(grid, 'div', v)
}
function stats(b: Build) {
  tiles([
    '生命 ' + b.hp + '/' + b.max,
    '攻击 ' + Math.round(b.power),
    '防御 ' + b.armor,
    '移速 ' + Math.round(b.speed / 2.25),
    '暴击 ' + Math.round(b.crit * 100) + '%',
    '暴伤 ' + Math.round(b.critical * 100) + '%',
    '范围 ' + Math.round(b.reach * 100) + '%',
    '幸运 ' + b.luck,
    '拾取 ' + b.pickup,
  ])
}
function bag(g: Game) {
  const b = g.build
  row('主武器', b.title + ' Lv.' + b.main + ' · 间隔 ' + b.interval.toFixed(2) + ' 秒')
  row(
    '公共武器',
    keys(b.weapons)
      .map((k) => (b.forms[k] ?? weapons[k][0]) + ' Lv.' + b.weapons[k])
      .join(' / ') || '尚未装备',
    keys(b.weapons).length + '/4',
  )
  row(
    '道具',
    keys(b.items)
      .map((k) => passives[k][0] + ' Lv.' + b.items[k])
      .join(' / ') || '尚未装备',
    keys(b.items).length + '/5',
  )
  row(
    '专属',
    b
      .traits()
      .map(([t], i) => (b.talents[i] ? t + ' ×' + b.talents[i] : ''))
      .filter(Boolean)
      .join(' / ') || '尚未强化',
  )
  row('遗物', b.relics.map((k) => relics[k].join(' · ')).join(' / ') || '尚未获得', b.relics.length + '/3')
}
export class Menus {
  index = 0
  campus = 0
  hard = false
  onBack: () => void = close
  private current = ''
  private cards: HTMLButtonElement[] = []

  constructor(
    readonly p: Profile,
    readonly play: () => void,
    readonly home: () => void,
    readonly showResult: (g: Game) => void,
  ) {
    this.index = Math.max(
      0,
      heroes.findIndex((h) => h.id === p.favorite),
    )
    panel.oncancel = (e) => e.preventDefault()
    el('growth').onclick = () => this.growth()
    el('journal').onclick = () => this.journal()
    el('details').onclick = () => this.details()
    el('setup').onclick = () => this.setup()
    el('help').onclick = () => this.help()
    el('start').onclick = () => this.launch()
    this.roster()
  }
  get hero() {
    return heroes[this.index]
  }
  get locked() {
    return this.hero.price > 0 && !this.p.owned.includes(this.hero.id)
  }
  open(title: string, caption: string, back: () => void = close, wide = false) {
    this.onBack = back
    this.current = title
    set('caption', caption)
    set('title', title)
    content.replaceChildren()
    list.replaceChildren()
    foot.replaceChildren()
    panel.classList.toggle('wide', wide)
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
  }
  roster() {
    const wrap = el('roster')
    wrap.replaceChildren()
    this.cards = heroes.map((h, i) => {
      const locked = h.price > 0 && !this.p.owned.includes(h.id)
      const card = button(wrap, '', () => this.select(i), 'hero' + (locked ? ' locked' : ''))
      card.dataset.id = h.id
      node(card, 'span', String(i + 1).padStart(2, '0'), 'number')
      const art = node(card, 'span', '', 'portrait')
      const img = node(art, 'img')
      img.src = portraits[h.id]
      img.id = h.id
      img.alt = ''
      img.draggable = false
      if (this.p.skin.includes(h.id)) img.style.filter = 'url(#ice)'
      if (locked) node(art, 'span', h.price + ' 金', 'price')
      node(card, 'strong', h.name)
      const tag = node(card, 'span', '', 'weapon')
      node(tag, 'span', h.weapon)
      node(
        tag,
        'span',
        ' · ' + { bark: '范围声波', burst: '自动瞄准', rebound: '连续弹射' }[h.style],
        'note',
      )
      return card
    })
    wrap.classList.toggle('extended', this.cards.length > 3)
    this.select(this.index)
  }
  select(i: number) {
    this.index = (i + heroes.length) % heroes.length
    this.cards.forEach((c, n) => c.setAttribute('aria-pressed', String(n === this.index)))
    if (this.cards.length > 3) this.cards[this.index].scrollIntoView({ block: 'nearest', inline: 'center' })
    set('bank', String(this.p.coins))
    set('setup', campuses[this.campus].name + ' · ' + (this.hard ? '重点班' : '普通班') + ' ▾')
    el('start').querySelector('span')!.textContent = this.locked
      ? '解锁角色 · ' + this.hero.price + ' 金'
      : '单人开始'
  }
  launch() {
    if (this.locked) this.growth()
    else this.play()
  }
  details() {
    const h = this.hero,
      p = this.p,
      b = new Build(h, p),
      level = p.kills[h.id] ?? 0
    this.open(h.name + ' · 角色档案', '熟练度 ' + level + ' 击败', close, true)
    para(h.bio)
    stats(b)
    row(h.weapon, h.talent)
    row(b.skill, b.skillText)
    row('熟练成长', '150 击败可切换主动技能，500 击败可选「' + masteryNames[h.style] + '」进化')
    const toggle = (arr: string[]) => {
      if (arr.includes(h.id)) arr.splice(arr.indexOf(h.id), 1)
      else arr.push(h.id)
      save(p)
      this.roster()
      this.details()
    }
    if (mastered(p, h)) action('换用' + (b.alt ? h.skill : h.alternate), () => toggle(p.alt))
    if (p.owned.includes('skin-' + h.id))
      action(p.skin.includes(h.id) ? '原版外观' : '冰蓝外观', () => toggle(p.skin))
    action('返回', close)
  }
  setup() {
    this.open('选择校区', '15 分钟后迎战班主任')
    campuses.forEach((map, i) => {
      const owned = !map.cost || this.p.owned.includes('map' + i)
      const r = row(map.name, i ? '建筑换位，怪物生命 +12%' : '从操场出发，探索校园')
      button(r, !owned ? '去解锁' : this.campus === i ? '已选' : '选择', () => {
        if (!owned) return this.growth()
        this.campus = i
        this.select(this.index)
        this.setup()
      })
    })
    button(row('普通班', '常规难度'), '普通班' + (!this.hard ? ' ✓' : ''), () => {
      this.hard = false
      this.select(this.index)
      this.setup()
    })
    button(
      row('重点班', '通关解锁 · 怪物更强，结算基础收益 +50%'),
      this.hard ? '已选' : this.p.wins ? '选择' : '未解锁',
      () => {
        this.hard = true
        this.select(this.index)
        this.setup()
      },
      '',
      !this.p.wins,
    )
    action('确定', close, true)
  }
  growth() {
    const p = this.p
    this.open('成长中心', '持有 ' + p.coins + ' 金 · 结算后获得', close, true)
    if (!persistent) para('此浏览器限制本地存储。关闭页面后进度会丢失。')
    const item = (key: string, name: string, desc: string, cost: number, onBuy?: () => void) => {
      const owned = p.owned.includes(key)
      button(
        row(name, desc),
        owned ? '已解锁' : cost + ' 金',
        () => {
          if (!buy(p, key, cost)) return
          onBuy?.()
          save(p)
          this.roster()
          this.growth()
        },
        '',
        owned || p.coins < cost,
      )
    }
    for (const h of heroes)
      if (h.price)
        item(h.id, h.name, h.weapon + ' · ' + h.skill, h.price, () => (this.index = heroes.indexOf(h)))
    for (const k of ['phone', 'radio'] as const)
      item(k, weapons[k][0], '加入公共武器池 · ' + weapons[k][1], k === 'phone' ? 60 : 100)
    item('map1', '雨夜分校', '解锁第二张地图', campuses[1].cost)
    if (!this.locked)
      item(
        'skin-' + this.hero.id,
        this.hero.name + ' · 冰蓝',
        '购买后自动装备，可在角色档案切换',
        120,
        () => p.skin.push(this.hero.id),
      )
    perks.forEach(([name, desc], i) => {
      const n = p.perks[i]
      if (n === 5) {
        row(name, desc, '已满级')
        return
      }
      item('perk' + i + '-' + n, name + ' Lv.' + n, desc, 25 + n * 28, () => p.perks[i]++)
    })
    action('返回', close, true)
  }
  help() {
    this.open('如何下课', '单人 · 15 分钟生存战', close, true)
    para('自动攻击，靠近绿色晶石升级。熬过两场首领战，第 15 分钟击败从校门赶来的班主任。')
    row('移动与闪避', 'WASD / 方向键，或在战场按住拖动。空格或 Shift 向移动方向无敌冲刺。')
    row('主动技能', '按 Q 或点击右下技能键。红色范围是预警，及时离开。')
    row('地图与探索', 'M 打开地图，点选地点导航。到达光圈后按 E 或点提示互动。')
    row('构筑', '用 1、2、3 选择升级。主武器 5 级、公共武器 4 级搭配指定道具，可在升级中进化。')
    row('暂停与成长', 'Esc / P 暂停。结算后成长金币和记录保存在当前浏览器。清除站点数据会丢失记录。')
    action('返回', close, true)
  }
  journal(page = 0, run?: Game) {
    const p = this.p
    const back = run ? () => this.pause(run) : close
    this.open('校园图鉴', p.runs + ' 局 · ' + p.wins + ' 次通关 · 最长 ' + clock(p.best), back, true)
    const tabs = node(content, 'div', '', 'tabs')
    ;['进化', '成就', '语录', '敌人', '遗物'].forEach((name, i) =>
      button(tabs, name, () => this.journal(i, run), page === i ? 'picked' : ''),
    )
    if (page === 0) {
      para('主武器 5 级或公共武器 4 级 + 指定道具。同一武器只进化一次，融合可继续进行。')
      for (const [w, k, name, desc] of recipes) {
        const weapon = heroes.find((h) => h.style === w)?.weapon ?? weapons[w as keyof typeof weapons][0]
        row(name + '　' + weapon + ' + ' + passives[k][0], desc, p.seen.includes(name) ? '已获得' : '')
      }
      row(
        '全校通报批评',
        '全校广播 + 班主任的凝视。融合后腾出一个武器位，点名造成三倍伤害。',
        p.seen.includes('全校通报批评') ? '已获得' : '',
      )
      row(
        '熟练进化',
        '角色累计击败 500 只怪，主武器满级后可选。峰峰解锁狗王降临，蓝帽侠解锁千机连弩，阿篮解锁篮下霸主。',
      )
    }
    if (page === 1)
      medals.forEach(([name, desc, n], i) =>
        row(
          name,
          desc + (i === 7 ? ' · 下一局携带同桌助威' : ''),
          p.awards.includes(i) ? '完成' : '+' + n + ' 金',
        ),
      )
    if (page === 2)
      for (const h of heroes) {
        row(
          h.name,
          '累计击败 ' + (p.kills[h.id] ?? 0),
          h.quotes.filter((s) => p.quotes.includes(s)).length + '/' + h.quotes.length,
        )
        for (const s of h.quotes) para(p.quotes.includes(s) ? '「' + s + '」' : '······')
      }
    if (page === 3) {
      enemyNames.forEach((name, i) =>
        row(
          name,
          [
            '成群接近',
            '直线冲刺',
            '生命高，抗击退',
            '远程投弹',
            '靠近后爆炸',
            '死亡分成两只',
            '召唤小怪',
            '绕到背后攻击',
            '冲锋和地面重击',
            '环形弹幕',
            '弹幕、点名与冲锋',
          ][i],
        ),
      )
      row('时间表', timeline.map((n, i) => clock(n) + ' ' + flags[i]).join('　'))
    }
    if (page === 4) for (const k of keys(relics)) row(...(relics[k] as [string, string]))
    action('返回', back)
  }

  upgrade(g: Game) {
    const m = g.menu!
    this.open(m.title, m.sub, () => {})
    m.list.forEach((o, i) => {
      const btn = button(
        list,
        '',
        () => {
          g.choose(i)
          this.follow(g)
        },
        ['融合', '进化', '熟练', '遗物'].includes(o.tag) ? 'rare' : '',
        o.disabled,
      )
      node(btn, 'kbd', i + 1 + ' ' + o.tag)
      const span = node(btn, 'span', o.name)
      node(span, 'small', o.note)
    })
    if (m.reroll) {
      action('装备与配方', () => this.bag(g, () => this.upgrade(g)))
      action(
        '刷新 8 金 · 余 ' + g.money,
        () => {
          g.reroll()
          this.upgrade(g)
        },
        false,
        g.money < 8,
      )
    }
  }
  follow(g: Game) {
    if (g.result) this.showResult(g)
    else if (g.menu) this.upgrade(g)
    else close()
  }
  bag(g: Game, back: () => void = close) {
    this.open('本局装备', g.hero.name + ' · Lv.' + g.level, back, true)
    bag(g)
    stats(g.build)
    const b = g.build
    for (const [w, k, name] of recipes) {
      if (b.forms[w] || (w !== b.style && !b.weapons[w as keyof typeof weapons])) continue
      const title = w === b.style ? g.hero.weapon : weapons[w as keyof typeof weapons][0]
      row(
        name,
        title + (w === b.style ? ' Lv.5' : ' Lv.4') + ' + ' + passives[k][0],
        b.item(k) ? '道具已备' : '缺道具',
      )
    }
    if (b.form === '全校广播') row('全校通报批评', '再获得班主任的凝视即可融合。')
    action('返回', back)
  }
  map(g: Game, back: () => void = close) {
    this.open('校园地图', campuses[g.campus].name + ' · 点击地点导航', back, true)
    const canvas = node(content, 'canvas')
    canvas.width = 510
    canvas.height = 332
    mapView(g, canvas, true)
    const grid = node(content, 'div', '', 'places')
    places.forEach(([name, desc], i) => {
      const left = g.sites[i] - g.elapsed
      const btn = button(grid, name, () => {
        g.target = i
        close()
      })
      btn.style.color = color[i]
      node(btn, 'small', left > 0 ? Math.ceil(left) + ' 秒后开放' : desc)
    })
    if (g.target >= 0)
      action('取消导航', () => {
        g.target = -1
        close()
      })
    action('返回', back)
  }
  pause(g: Game) {
    this.open('课间暂停', clock(g.elapsed) + ' · ' + g.hero.name + ' · ' + g.kills + ' 击败')
    row('下一阶段', g.next)
    row(g.build.skill, g.build.skillText)
    action('继续游戏', close, true)
    action('本局装备', () => this.bag(g, () => this.pause(g)))
    action('校园地图', () => this.map(g, () => this.pause(g)))
    action('校园图鉴', () => this.journal(0, g))
    action('结算并退出', () => {
      this.open('提前结束？', '保留当前收益，本局无法继续', () => this.pause(g))
      action('继续游戏', close, true)
      action('确认结算', () => {
        g.retire()
        this.showResult(g)
      })
    })
  }
  end(g: Game) {
    const result = g.result!
    this.open(
      g.win ? '放学啦！' : '本局结束',
      campuses[g.campus].name + ' · ' + g.hero.name,
      () => this.home(),
      true,
    )
    tiles([clock(g.elapsed), g.kills + ' 击败', 'Lv.' + g.level])
    row('成长金币', '含成就奖励 · 现有 ' + this.p.coins + ' 金', '+' + result.earned)
    if (result.newAwards.length) para(result.newAwards.join('　'))
    row('角色熟练度', '累计击败 ' + this.p.kills[g.hero.id] + ' 只怪', g.bosses + ' 首领')
    if (g.build.history.length) row('武器进化', g.build.history.join(' / '))
    if (!persistent) para('浏览器无法写入本地存档，本次进度仅在当前页面有效。')
    action('再来一局', this.play, true)
    action('本局装备', () => this.bag(g, () => this.end(g)))
    action('返回选角', this.home)
  }
  key(e: KeyboardEvent) {
    if (!panel.open) return false
    if (e.code === 'Escape' || e.code === 'KeyP' || (e.code === 'KeyM' && this.current === '校园地图')) {
      e.preventDefault()
      if (!e.repeat) this.onBack()
    } else if (!e.repeat && /^[1-4]$/.test(e.key)) {
      ;(list.children[Number(e.key) - 1] as HTMLButtonElement | undefined)?.click()
    }
    return true
  }
}

export function display(g: Game) {
  const b = g.build
  set('time', clock(g.elapsed))
  set('hp', b.hp + '/' + b.max)
  set('kills', String(g.kills))
  set('cash', String(g.money))
  set('level', 'Lv.' + g.level)
  const xp = el('xp') as HTMLProgressElement
  if (xp.max !== g.needed) xp.max = g.needed
  if (Math.abs(xp.value - g.xp) > 0.01) xp.value = g.xp
  const boss = g.boss
  el('boss').hidden = !boss
  if (boss) {
    set('bossname', enemyNames[boss.kind] + (boss.second ? ' · 狂暴' : '') + '  ' + Math.ceil(boss.hp))
    ;(el('bossbar') as HTMLProgressElement).value = boss.hp / boss.max
  }
  set('goal', g.next)
  set('event', g.event)
  el('notice').hidden = !g.notice
  set('notice', g.banner)
  el('hint').hidden = g.elapsed > 6 || g.near >= 0
  const n = g.near
  el('use').hidden = n < 0
  if (n >= 0) {
    const left = Math.ceil(g.sites[n] - g.elapsed)
    set('use', places[n][0] + (left > 0 ? ' · ' + left + 's' : ' · 互动 E'))
  }
  set('inventory', b.title + ' ' + b.main + '  ▸  ' + keys(b.weapons).length + '/4')
  for (const [id, cd, total, label] of [
    ['active', b.skillCD, b.cooldown, b.skill],
    ['dash', b.dashCD, b.dashTime, '闪避'],
  ] as const) {
    const btn = el(id),
      span = btn.querySelector('span')!
    const txt = cd > 0 ? (cd < 3 ? cd.toFixed(1) : Math.ceil(cd)) + 's' : label
    if (span.textContent !== txt) span.textContent = txt
    btn.classList.toggle('cool', cd > 0)
    btn.style.setProperty('--cool', Math.round((cd / total) * 100) + '%')
  }
}
