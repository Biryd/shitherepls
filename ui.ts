import { graphics, presets, saveGraphics } from './graphics'
import { counterNote, events, mapRules, modifiers, modNames } from './encounters'
import {
  heroes,
  campuses,
  cores,
  keys,
  clock,
  stats,
  tags,
  weapons,
  quality,
  roman,
  medals,
  duration,
  waveLabel,
  enemyNames,
} from './content'
import { save, buy, persistent, type Profile } from './progress'
import { Game } from './game'
import { pool, price, worth } from './abilities'
import { portraits } from './sprites'
import { el } from './scene'
import { terrain } from './field'
import { icon } from './icons'
import { playSound } from './audio'
export const panel = el('panel') as HTMLDialogElement
const content = el('content'),
  foot = el('footer')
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
export class Menus {
  index = 0
  campus = 0
  hard = false
  onBack: () => void = close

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
    el('graphics').onclick = () => this.graphics()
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
    panel.classList.remove('market', 'report')
    this.onBack = back

    set('caption', caption)
    set('title', title)
    content.replaceChildren()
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
      if (locked) node(art, 'span', h.price + ' 校徽', 'price')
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
      ? '解锁角色 · ' + this.hero.price + ' 校徽'
      : '单人开始'
  }
  launch() {
    if (this.locked) this.growth()
    else this.play()
  }

  details() {
    const h = this.hero,
      p = this.p
    this.open(h.name + ' · 角色档案', '累计 ' + (p.kills[h.id] ?? 0) + ' 击败', close, true)
    para(h.bio)
    row('独特天赋', h.talent)
    const core = cores[h.style]
    row(h.weapon + ' · 专属主武器', core.levels.map((s, i) => i + 1 + ' ' + s).join('　'))
    for (const [name, note] of core.paths) row(name, note, '强化方向')
    if (p.owned.includes('skin-' + h.id)) {
      const on = p.skin.includes(h.id)
      action(on ? '原版外观' : '冰蓝外观', () => {
        if (on) p.skin = p.skin.filter((id) => id !== h.id)
        else p.skin.push(h.id)
        save(p)
        this.roster()
        this.details()
      })
    }
    action('查看武器库', () => this.journal())
    action('返回', close)
  }
  setup() {
    this.open('选择地图', '固定战场 · 一局 20 波', close, true)
    const grid = node(content, 'div', '', 'maps')
    campuses.forEach((m, i) => {
      const btn = button(
        grid,
        '',
        () => {
          this.campus = i
          this.select(this.index)
          this.setup()
        },
        i === this.campus ? 'picked' : '',
      )
      const cv = node(btn, 'canvas')
      cv.width = 216
      cv.height = 124
      cv.getContext('2d')!.drawImage(
        terrain(i).source.resource as HTMLCanvasElement,
        180,
        164,
        m.x + 40,
        m.y + 56,
        0,
        0,
        216,
        124,
      )
      node(btn, 'b', m.name + (i === this.campus ? ' ✓' : ''))
      node(btn, 'small', m.desc)
      node(btn, 'small', '首领 · ' + m.boss)
    })
    action('普通班' + (!this.hard ? ' ✓' : ''), () => {
      this.hard = false
      this.select(this.index)
      this.setup()
    })
    action('重点班' + (this.hard ? ' ✓' : ''), () => {
      this.hard = true
      this.select(this.index)
      this.setup()
    })
    action('确定', close, true)
  }
  growth() {
    const p = this.p
    this.open('校徽兑换', '持有 ' + p.coins + ' 枚校徽', close, true)
    para('校徽通过结算和成就获得，只用于解锁角色和外观。局内金币每局重新计算。')
    if (!persistent) para('浏览器限制了本地存储，关闭网页后进度会丢失。')
    for (const h of heroes) {
      const key = 'skin-' + h.id
      const locked = h.price && !p.owned.includes(h.id)
      const cost = locked ? h.price : 120
      const owned = p.owned.includes(key)
      button(
        row(h.name, locked ? '解锁角色 · ' + h.weapon : '冰蓝外观 · 角色档案可切换'),
        owned ? '已解锁' : cost + ' 校徽',
        () => {
          if (!buy(p, locked ? h.id : key, cost)) return
          if (!locked) p.skin.push(h.id)
          this.index = heroes.indexOf(h)
          save(p)
          this.roster()
          this.growth()
        },
        '',
        owned || p.coins < cost,
      )
    }
    action('返回', close, true)
  }
  graphics(back: () => void = close, online = false) {
    this.open('画面设置', online ? '联机战斗继续 · 仅影响本机' : '自动保存到本机', back)
    const nav = node(content, 'div', '', 'picturePresets')
    const controls = node(content, 'div', '', 'pictureControls')
    const refresh: (() => void)[] = []
    function update() {
      for (const render of refresh) render()
      saveGraphics()
    }
    for (const [name, preset] of Object.entries(presets)) {
      const btn = button(nav, name, () => {
        Object.assign(graphics, preset)
        update()
      })
      refresh.push(() =>
        btn.setAttribute(
          'aria-pressed',
          String(Object.entries(preset).every(([k, v]) => graphics[k as keyof typeof graphics] === v)),
        ),
      )
    }
    for (const [key, title, min] of [
      ['own', '自己的技能', 0],
      ['ally', '队友的技能', 0],
      ['brightness', '背景亮度', 40],
    ] as const) {
      const label = node(controls, 'label')
      node(label, 'span', title)
      const slider = node(label, 'input')
      slider.type = 'range'
      slider.min = String(min)
      slider.max = '100'
      slider.step = '1'
      slider.id = 'picture-' + key
      const value = node(label, 'output')
      slider.oninput = () => {
        graphics[key] = slider.valueAsNumber
        update()
      }
      refresh.push(() => {
        slider.value = String(graphics[key])
        value.value = graphics[key] + '%'
      })
    }
    for (const [key, title, options] of [
      ['particles', '粒子数量', ['少', '中', '多']],
      ['numbers', '伤害数字', ['关', '仅暴击', '全部']],
      ['shake', '屏幕震动', ['关', '轻微', '强']],
      ['stack', '掉落合并', ['关', '开']],
    ] as const) {
      const line = node(controls, 'div')
      node(line, 'span', title)
      options.forEach((label, i) => {
        const btn = button(line, label, () => {
          if (key === 'stack') graphics.stack = !!i
          else graphics[key] = i
          update()
        })
        refresh.push(() => btn.setAttribute('aria-pressed', String(Number(graphics[key]) === i)))
      })
    }
    for (const render of refresh) render()
    node(content, 'small', '敌弹、危险预警和自身受伤数字始终显示。', 'pictureNote')
    action('返回', back, true)
  }
  help() {
    this.open('活到下课', '20 波生存战', close, true)
    row('反击', '白芯红弹和篮球接近时会亮起绿圈。此时按空格或点闪避可反击。队友有 3 秒能用闪避键接力。')
    row('球场', '反击命中首领才能破盾。抓住 3.4 秒的输出窗口，离开脚下的点名红圈。')
    row('战斗', 'WASD、方向键或拖动屏幕摇杆移动，空格闪避。武器自动攻击。穿过怪群时利用闪避的短暂无敌。')
    row(
      '生存',
      '前四波每波 20 秒，随后逐渐延长。第 5 波有精英，第 15 波有双精英。从第 5 波起会点名轰炸，红圈蓄满前移开。普通波倒计时结束就清场。',
    )
    row('首领', '第 10 波需坚持 45 秒并击败体育老师，第 20 波击败地图首领即通关。')
    row(
      '资源',
      '青色晶石提供经验，金色硬币提供金币。清场会自动回收地上的资源。经验用于加点，金币用于购买和强化，余额可以跨波保留。',
    )
    row(
      '武器',
      '主武器不可替换，4 级可定一次强化方向。另有 5 个副武器槽。两把同名同品质副武器可合成，满槽时买到相同武器自动合成。',
    )
    row(
      '商店',
      '锁定的商品刷新和跨波都会保留。点击已装备武器可以强化、合成或出售。同类羁绊在 2、4、6 件时累加。传说武器算两件，吸血每秒最多恢复 4 点。',
    )
    row(
      '联机',
      '2～4 人共享拾取，独立消费。靠近倒地队友 3 秒救援，30 秒后转观战。过波全员复活回满。商店最多 60 秒，全员准备立即开战。',
    )
    action('返回', close, true)
  }
  journal(tab = 0) {
    this.open('校园图鉴', '共 ' + this.p.runs + ' 局 · 通关 ' + this.p.wins + ' 次', close, true)
    const nav = node(content, 'div', '', 'tabs')
    ;['武器', '羁绊', '成就', '语录'].forEach((name, i) =>
      button(nav, name, () => this.journal(i), i === tab ? 'picked' : ''),
    )
    if (tab === 0) {
      row(this.hero.name + ' · ' + this.hero.weapon, this.hero.talent, '主武器')
      for (const id of pool(this.hero)) {
        const [name, owner, tag, , note] = weapons[id]
        row(
          name + ' · ' + tag,
          [note, counterNote(id)].filter(Boolean).join('　'),
          owner === 'all' ? '通用' : '专属',
        )
      }
      para('在首页换人，查看对应的专属武器库。')
    }
    if (tab === 1) row('羁绊规则', '主武器也参与计算，传说品质的副武器每把计两件。')
    if (tab === 1)
      for (const k of keys(tags)) row(k, tags[k].map((s, i) => 2 * (i + 1) + ' 件 ' + s).join('　'))
    if (tab === 2)
      medals.forEach(([name, desc, prize], i) =>
        row(name, desc, this.p.awards.includes(i) ? '已达成' : prize + ' 校徽'),
      )
    if (tab === 3)
      for (const h of heroes)
        row(h.name, h.quotes.map((q) => (this.p.quotes.includes(q) ? q : '？')).join('　'))
    action('返回', close)
  }
  bag(g: Game, back: () => void = close) {
    const b = g.build
    this.open('本局装备', g.hero.name + ' · 第 ' + g.wave + ' 波', back, true)
    row(
      b.title + ' Lv.' + b.main,
      b.core.levels[b.main - 1],
      b.path >= 0 ? b.core.paths[b.path][0] : '主武器',
    )
    row('天赋', g.hero.talent)
    row(g.map.name, mapRules[g.campus])
    const mods = modifiers(b.gear)
    row(
      '反击 ' + g.counters + ' 次 · 接力 ' + g.assists + ' 次',
      modNames.filter((_, i) => mods[i]).join(' ＋ ') || '绿圈亮时按闪避，可打回敌方弹幕。',
    )
    for (const item of b.gear)
      row(weapons[item.id][0] + ' ' + roman[item.tier], weapons[item.id][4], weapons[item.id][2])
    for (const k of keys(tags))
      if (b.count(k) >= 2)
        row(k + ' ×' + b.count(k), tags[k].slice(0, Math.floor(b.count(k) / 2)).join('　'))
    const amounts = b.summary()
    tiles(stats.map(([name, , , , unit], i) => name + ' ' + amounts[i] + unit))
    action('返回', back)
  }
  pause(g: Game) {
    this.open('课间暂停', g.map.name + ' · 第 ' + g.wave + ' 波')
    row('当前目标', waveLabel(g.wave, g.campus), g.wave === 20 ? '击败首领' : clock(Math.ceil(g.remaining)))
    action('继续游戏', close, true)
    action('本局装备', () => this.bag(g, () => this.pause(g)))
    action('画面设置', () => this.graphics(() => this.pause(g)))
    action('结算并退出', () => {
      this.open('提前结束？', '保留校徽和成就', () => this.pause(g))
      action('继续游戏', close, true)
      action('确认结算', () => {
        g.retire()
        this.showResult(g)
      })
    })
  }
  report(id: string) {
    panel.classList.add('report')
    const avatar = node(content, 'img', '', 'reportHero')
    avatar.src = portraits[id]
    avatar.alt = heroes.find((h) => h.id === id)?.name ?? ''
  }
  end(g: Game) {
    const r = g.result!
    this.open(g.win ? '成功下课！' : '本局结束', g.map.name + ' · ' + g.hero.name, this.home)
    this.report(g.hero.id)
    tiles(['完成 ' + g.cleared + ' 波', clock(g.elapsed), g.kills + ' 击败'])
    row(g.build.title + ' Lv.' + g.build.main, '总伤害 ' + g.damageDone, '+' + r.earned + ' 校徽')
    if (r.newAwards.length) para('新成就 · ' + r.newAwards.join('　'))
    action('返回选角', this.home)
    action('再来一局', this.play, true)
  }

  private shopTab = 0
  private slot = -1
  private shopKey = ''
  private receipt?: { revision: number; note: string; focus: string }
  private noticeTimer = 0
  shop(g: Game, send?: (op: string, i: number) => void, ready = false, caption = '', leave?: () => void) {
    const b = g.build
    const key = g.wave + '-' + g.elapsed
    const same = this.shopKey === key && panel.classList.contains('market')
    const scroll = same ? content.scrollTop : 0
    const stockScroll = same ? (content.querySelector('.supply')?.scrollTop ?? 0) : 0
    const upgradeScroll = same ? (content.querySelector('.upgrades')?.scrollTop ?? 0) : 0
    if (!same) {
      this.shopTab = 0
      this.slot = -1
      this.shopKey = key
      this.receipt = undefined
    }
    clearTimeout(this.noticeTimer)
    const recent = this.receipt && this.receipt.revision < b.revision ? this.receipt : undefined
    if (recent) this.receipt = undefined
    const redraw = () => this.shop(g, send, ready, el('caption').textContent || '', leave)
    const trade = (op: string, i = 0) => {
      if (ready) return
      const item = b.offers[i],
        w = b.gear[i]
      const label = item ? weapons[item.id][0] : ''
      const slot = w ? weapons[w.id][0] : ''
      const full = b.gear.length === 5
      let note = '',
        focus = ''
      switch (op) {
        case 'stat':
          note = stats[i][0] + ' +' + stats[i][1] + stats[i][4]
          focus = '[data-stat="' + i + '"]'
          break
        case 'main':
          note = g.hero.weapon + ' Lv.' + (b.main + 1)
          focus = '.mainUp'
          break
        case 'path':
          note = '已选择 ' + b.core.paths[i][0]
          focus = '.core'
          break
        case 'refresh':
          note = '商品已刷新'
          focus = '.refresh'
          break
        case 'lock':
          note = label + (item?.locked ? ' 已解锁' : ' 已锁定')
          focus = '.shelf article:nth-child(' + (i + 1) + ') .lock'
          break
        case 'buy':
          note = full ? label + ' 合成 ' + roman[item!.tier + 1] : '已装备 ' + label
          focus = '.slots button:nth-child(' + (full ? b.match(item!) + 1 : b.gear.length + 1) + ')'
          break
        case 'merge':
        case 'upgrade':
          note = slot + ' 升至 ' + roman[w.tier + 1]
          focus = '.slots button:nth-child(' + (i + 1 - (op === 'merge' && b.match(w, i) < i ? 1 : 0)) + ')'
          break
        case 'sell':
          note = slot + ' +' + worth(w) + ' 金'
          focus = '.gold'
          break
      }
      this.receipt = { revision: b.revision, note, focus }
      if (op === 'merge' || op === 'sell') this.slot = -1
      if (send) {
        send(op, i)
        return
      }
      if (g.trade(op, i)) {
        playSound(g.sound[g.sound.length - 1])
        g.sound.length = 0
        redraw()
      }
    }
    this.open('第 ' + g.wave + ' 波完成', caption || g.map.name + ' · 单人整备', () => {}, true)
    panel.classList.add('market')
    const wallet = node(content, 'div', '', 'wallet')
    const xpBalance = node(wallet, 'span', g.xp + ' 经验', 'xp')
    const cashBalance = node(wallet, 'span', g.money + ' 金币', 'gold')
    node(xpBalance, 'small', '本波 +' + g.waveXp)
    node(cashBalance, 'small', '本波 +' + g.waveMoney)
    const nav = node(content, 'div', '', 'tabs shopTabs')
    ;['武器商店', '属性加点'].forEach((n, i) =>
      button(
        nav,
        n,
        () => {
          this.shopTab = i
          content.scrollTop = 0
          redraw()
        },
        i === this.shopTab ? 'picked' : '',
      ),
    )
    const grid = node(content, 'div', '', 'counter tab' + this.shopTab)
    const upgrades = node(grid, 'div', '', 'upgrades')
    const left = node(upgrades, 'section', '', 'attr')
    node(left, 'h3', '属性加点 · EXP')
    const amounts = b.summary()
    stats.forEach(([name, add, , limit, unit], i) => {
      const max = b.ranks[i] >= limit,
        fee = b.cost(i)
      const btn = button(left, '', () => trade('stat', i), 'stat', ready || max || g.xp < fee)
      btn.dataset.stat = String(i)
      node(btn, 'span', name + ' ' + amounts[i] + unit)
      node(btn, 'small', '+' + add + unit)
      node(btn, 'strong', max ? '满级' : fee + ' XP')
    })
    const right = node(grid, 'section', '', 'supply')
    const core = node(right, 'div', '', 'core')
    const portrait = node(core, 'img')
    portrait.src = portraits[g.hero.id]
    portrait.alt = g.hero.name
    const intro = node(core, 'div')
    node(intro, 'b', b.title + ' Lv.' + b.main + (b.path < 0 ? '' : ' · ' + b.core.paths[b.path][0]))
    node(intro, 'small', b.main === 10 ? b.core.levels[9] : '下一级 · ' + b.core.levels[b.main])
    button(
      core,
      b.main === 10 ? '已满级' : '强化 ' + b.mainCost + ' 金',
      () => trade('main'),
      'mainUp',
      ready || b.main === 10 || g.money < b.mainCost,
    )
    if (b.main >= 4 && b.path === -1) {
      node(right, 'small', '选择强化方向 · 免费，本局不可更改')
      const paths = node(right, 'div', '', 'paths')
      b.core.paths.forEach(([name, note], i) =>
        node(
          button(paths, name, () => trade('path', i), '', ready),
          'small',
          note,
        ),
      )
    }
    const head = node(right, 'div', '', 'bar')
    node(head, 'h3', '副武器 · 锁定可跨波保留')
    button(
      head,
      '刷新 ' + b.refreshCost + ' 金',
      () => trade('refresh'),
      'refresh',
      ready || g.money < b.refreshCost || b.offers.every((o) => o?.locked),
    )
    const shelf = node(right, 'div', '', 'shelf')
    b.offers.forEach((item, i) => {
      const tile = node(shelf, 'article', '', item ? 'q' + item.tier : 'empty')
      if (!item) {
        tile.textContent = '已售出'
        return
      }
      const [name, owner, tag, , note] = weapons[item.id]
      if (item.locked) tile.classList.add('locked')
      const lines = node(tile, 'div', '', 'itemName')
      lines.append(icon(item.id))
      node(lines, 'b', name + ' ' + roman[item.tier])
      node(
        tile,
        'small',
        quality[item.tier] + ' · ' + tag + ' · ' + (owner === 'all' ? '通用' : '专属'),
        'kind',
      )
      node(tile, 'small', note)
      if (counterNote(item.id)) node(tile, 'small', counterNote(item.id), 'counterMod')
      const controls = node(tile, 'div', '', 'pair')
      const full = b.gear.length >= 5,
        merge = b.match(item) >= 0
      const buy = button(
        controls,
        full && !merge ? '已满' : (full ? '合成 ' : '') + price(item) + ' 金',
        () => trade('buy', i),
        'purchase',
        ready || g.money < price(item) || (full && !merge),
      )
      buy.dataset.weapon = item.id
      if (merge) {
        tile.classList.add('match')
        if (!full) buy.textContent = '配对 ' + price(item) + ' 金'
      }
      buy.setAttribute('aria-label', name + ' ' + roman[item.tier] + ' · ' + buy.textContent)
      if (g.money < price(item)) buy.title = '还差 ' + (price(item) - g.money) + ' 金币'
      else if (full && !merge) buy.title = '选择下方装备合成或出售后可购买'
      button(
        controls,
        item.locked ? '解锁' : '锁定',
        () => trade('lock', i),
        item.locked ? 'lock held' : 'lock',
        ready,
      )
    })
    const equipment = node(upgrades, 'section', '', 'equipment')
    const gear = node(equipment, 'div', '', 'bar')
    node(gear, 'h3', '装备 ' + b.gear.length + '/5 · 点选管理')
    const bonds = keys(tags).filter((k) => b.count(k) >= 2)
    node(gear, 'small', bonds.map((k) => k + ' ×' + b.count(k)).join('　') || '羁绊 2 / 4 / 6 件')
    const slots = node(equipment, 'div', '', 'slots')
    for (let i = 0; i < 5; i++) {
      const slot = b.gear[i]
      const btn = button(
        slots,
        '',
        () => {
          this.slot = i === this.slot ? -1 : i
          redraw()
        },
        slot ? 'q' + slot.tier + (i === this.slot ? ' selected' : '') : '',
        !slot,
      )
      if (slot) {
        if (b.match(slot, i) >= 0) {
          btn.classList.add('combine')
          btn.title = '可同级合成'
        }
        btn.append(icon(slot.id))
        node(btn, 'small', weapons[slot.id][0] + ' ' + roman[slot.tier])
      } else btn.textContent = '＋'
    }
    const active = modifiers(b.gear)
    if (active.some(Boolean))
      node(equipment, 'small', '反击 · ' + modNames.filter((_, i) => active[i]).join(' ＋ '), 'bond')
    const chosen = b.gear[this.slot]
    if (chosen) {
      const tools = node(equipment, 'div', '', 'tools')
      button(
        tools,
        chosen.tier === 3 ? '传说满级' : '升级 ' + price(chosen) + ' 金',
        () => trade('upgrade', this.slot),
        '',
        ready || chosen.tier === 3 || g.money < price(chosen),
      )
      button(
        tools,
        '同级合成',
        () => trade('merge', this.slot),
        '',
        ready || b.match(chosen, this.slot) < 0,
      )
      button(tools, '出售 +' + worth(chosen) + ' 金', () => trade('sell', this.slot), '', ready)
    }
    for (const k of bonds)
      node(equipment, 'small', k + ' · ' + tags[k].slice(0, Math.floor(b.count(k) / 2)).join('　'), 'bond')
    if (leave) action('退出房间', leave)
    const upcoming = ready ? '已准备，等待队友' : '下一波 · ' + waveLabel(g.wave + 1, g.campus)
    const status = node(foot, 'span', upcoming)
    status.setAttribute('role', 'status')
    if (recent) {
      status.classList.add('receipt')
      status.textContent = recent.note
      this.noticeTimer = window.setTimeout(() => {
        status.textContent = upcoming
        status.classList.remove('receipt')
      }, 1650)
      const focused = panel.querySelector<HTMLElement>(recent.focus)
      focused?.classList.add('changed')
      if (focused?.matches('button:enabled') && focused.matches('.mainUp,.stat,.lock,.refresh'))
        focused.focus({ preventScroll: true })
    }
    action(
      send ? (ready ? '取消准备' : '准备下一波') : '开始第 ' + (g.wave + 1) + ' 波',
      () => {
        if (send) send('next', 0)
        else {
          g.advance()
          close()
        }
      },
      true,
    ).id = 'nextWave'
    content.scrollTop = scroll
    right.scrollTop = stockScroll
    upgrades.scrollTop = upgradeScroll
    if (this.slot >= 0 && chosen) {
      const tools = equipment.querySelector('.tools')!
      const overlap = tools.getBoundingClientRect().bottom - foot.getBoundingClientRect().top
      if (overlap > 0) (upgrades.clientHeight ? upgrades : content).scrollTop += overlap + 7
    }
  }
  key(e: KeyboardEvent) {
    if (!panel.open) return false
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) this.onBack()
    }
    return true
  }
}
const gains = { xp: { value: 0, added: 0, time: 0 }, cash: { value: 0, added: 0, time: 0 } }
let lastGame: Game | undefined,
  lastWave = 0
function wallet(g: Game, id: 'xp' | 'cash', amount: number) {
  const state = gains[id],
    out = el(id + 'Gain')
  if (lastGame !== g || lastWave !== g.wave || g.shop || amount < state.value) {
    state.added = 0
    out.textContent = ''
  } else if (amount > state.value) {
    state.added += amount - state.value
    out.textContent = '+' + state.added
    state.time = g.elapsed
    out.parentElement!.animate([{ backgroundColor: id === 'xp' ? '#16776e' : '#965f17' }, {}], {
      duration: 290,
    })
  } else if (state.added && g.elapsed - state.time > 0.85) {
    state.added = 0
    out.textContent = ''
  }
  state.value = amount
  set(id, String(amount))
}
export function display(g: Game) {
  const b = g.build
  set('time', g.wave === 20 ? '决战' : clock(Math.ceil(g.remaining)))
  el('time').classList.toggle('urgent', g.wave !== 20 && g.remaining <= 5 && !g.shop)
  const bar = el('waveBar')
  const value = g.wave === 20 ? 1 - (g.boss?.hp ?? 0) / (g.boss?.max || 1) : g.waveTime / duration(g.wave)
  bar.style.transform = 'scaleX(' + Math.min(1, value) + ')'
  set('level', g.wave + ' / 20')
  set('hp', b.hp + '/' + b.max)
  wallet(g, 'cash', g.money)
  wallet(g, 'xp', g.xp)
  lastGame = g
  lastWave = g.wave
  set('kills', String(g.kills))

  set('goal', g.map.name + ' · ' + (events[g.special] || waveLabel(g.wave, g.campus)))
  const ready = g.alive && b.dashCD <= 0 && g.counterTarget
  const meter =
    g.campus === 2 ? '饥饿 ' + g.meter + '/2' : g.campus === 3 ? '噪音 ' + Math.floor(g.meter) + '%' : ''
  const prompt =
    g.relay > 0
      ? '接力 ' + g.relay.toFixed(1) + 's'
      : b.frenzy > 0
        ? '凡尔赛 ' + Math.ceil(b.frenzy) + 's'
        : g.wave === 10 && g.remaining === 0
          ? '击败体育老师！'
          : ''
  set('event', [meter, prompt].filter(Boolean).join(' · '))
  const boss = g.boss
  el('boss').hidden = !boss
  if (boss) {
    set(
      'bossname',
      (boss.kind === 10 ? g.map.boss : enemyNames[boss.kind]) +
        (g.guarded
          ? ' · 反击破盾'
          : g.campus === 0
            ? ' · 破盾 ' + g.exposed.toFixed(1) + 's'
            : boss.second
              ? ' · 狂暴'
              : ''),
    )
    set('bosshp', String(Math.ceil(boss.hp)))
    ;(el('bossbar') as HTMLProgressElement).value = boss.hp / boss.max
  }
  el('notice').hidden = !g.notice || !!ready
  set('notice', g.banner)
  el('hint').hidden = g.elapsed > 5 || !!ready || g.relay > 0
  set('inventory', b.title + ' Lv.' + b.main + '  ▸  ' + b.gear.length + '/5')
  const btn = el('dash')
  btn.classList.toggle('lit', !!ready || g.relay > 0)
  set(
    'dashLabel',
    ready ? '反击！' : g.relay > 0 ? '接力！' : b.dashCD > 0 ? b.dashCD.toFixed(1) + 's' : '闪避',
  )
  btn.classList.toggle('cool', b.dashCD > 0 && g.relay <= 0)
  btn.style.setProperty('--cool', Math.round((b.dashCD / b.dashTime) * 100) + '%')
}
