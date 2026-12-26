import test from 'node:test'
import assert from 'node:assert/strict'
import { guidePin } from '../walk/guide'
import { camera, facing, north, project, tileSize, turn, views, worldDirection } from '../walk/projection'
import { nearbyTiles } from '../walk/maps'
import { existsSync } from 'node:fs'
import { blocks, destination, elevation, free, move, places, spawn, type Point } from '../walk/plan'

test('全校各落点均在室外，并能从双塔前步行抵达', () => {
  assert.ok(free(...spawn))
  assert.equal(new Set(places.map((p) => p[0])).size, places.length)
  // Flood the accessible one-metre grid without using fast travel.
  const index = (x: number, y: number) => (y + 370) * 420 + x + 210
  const seen = new Uint8Array(420 * 700)
  const queue: Point[] = [spawn]
  seen[index(...spawn)] = 1
  function visit(x: number, y: number) {
    const k = index(x, y)
    if (seen[k]) return
    seen[k] = free(x, y) ? 1 : 2
    if (seen[k] === 1) queue.push([x, y])
  }
  for (const [x, y] of queue) {
    visit(x + 1, y)
    visit(x - 1, y)
    visit(x, y + 1)
    visit(x, y - 1)
  }
  for (const [name, x, y] of places) {
    assert.ok(free(x, y), name)
    assert.equal(seen[index(Math.round(x), Math.round(y))], 1, name)
  }
})
test('双塔门洞和耕读园曲桥通行，建筑、水面、校界挡住移动', () => {
  const p: Point = [...spawn]
  move(p, 0, 196 - spawn[1])
  assert.ok(Math.abs(p[1] - 196) < 0.01)
  move(p, -40, 0)
  assert.ok(p[0] > -110)
  const bridge: Point = [-102, -19]
  move(bridge, 0, 15)
  assert.ok(Math.abs(bridge[1] + 4) < 0.01)
  assert.equal(free(-114, -9), false)
  assert.equal(free(-40, -16), false)
  assert.equal(free(100, -92), false)
  assert.equal(free(-94, -182), false)
})
test('点选体育馆和艺体楼屋顶会到达各自门前', () => {
  for (const name of ['体育馆', '艺体楼', '图书馆', '一饭堂', '格致楼②']) {
    const b = blocks.find((b) => b.name === name)!
    const [, x, y] = places.find((p) => p[0] === name)!
    assert.deepEqual(destination(b.x, b.y - 5.25 * b.floors - (name === '体育馆' ? 13 : 0)), [x, y])
  }
})
test('南门花坛与体育馆台阶同模型地形对齐', () => {
  assert.equal(free(-92, 260), false)
  assert.ok(elevation(-124, -282) > 6)
  assert.ok(elevation(...spawn) < 0.3)
  assert.ok(elevation(-92, 225) > 0.5)
  assert.equal(free(-92 + 432, 239), false)
})

test('导览图上的所有编号互不重叠', () => {
  const pins = places.map(guidePin)
  pins.forEach(([x, y], i) => {
    for (let j = 0; j < i; j++)
      assert.ok(Math.hypot(pins[j][0] - x, pins[j][1] - y) >= 42, places[i][0] + ' / ' + places[j][0])
  })
})

test('从正北连续右转四次回到起点，反向旋转互为逆操作', () => {
  let view: (typeof views)[number] = north
  for (const [i, label] of [...'北东南西'].entries()) {
    assert.equal(view.label, label)
    assert.equal(turn(turn(view, 1), -1), view)
    assert.equal(facing(view, [0, 1]), ['down', 'right', 'up', 'left'][i])
    view = turn(view, 1)
  }
  assert.equal(view, north)
  assert.equal(turn(north, -1).label, '西')
  assert.deepEqual(
    views.map((v) => project(v, -92, 239, 0)),
    [
      [1860, 5751],
      [9585, 3528],
      [4620, 729],
      [1215, 1872],
    ],
  )
})

test('四个镜头下方向键和摇杆跟随屏幕，地面碰撞始终使用同一组世界坐标', () => {
  for (const view of views) {
    const [px, py] = project(view, ...spawn)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
      [1, -1],
    ]) {
      const [u, v] = worldDirection(view, dx, dy)
      const next = project(view, spawn[0] + u, spawn[1] + v)
      assert.deepEqual(next, [px + 15 * dx, py + 9 * dy])
    }
    const pos: Point = [...spawn]
    // Walk geographically north through the gate, then back to the same flower bed.
    const [u, v] = worldDirection(view, -view.s, -view.c)
    move(pos, 43 * u, 43 * v)
    assert.ok(Math.abs(pos[1] - 196) < 0.01)
    move(pos, -80 * u, -80 * v)
    assert.ok(pos[1] > 244 && pos[1] < 245)
  }
})

test('所有地标的四面投影均在分块内，镜头缩放到极限时仍覆盖人物', () => {
  for (const view of views) {
    const files = new Set([view.prefix + 'overview', view.prefix + 'heights'])
    for (const [place, x, y] of places) {
      const [px, py] = project(view, x, y, elevation(x, y))
      const id = view.prefix + Math.floor(py / tileSize) + Math.floor(px / tileSize)
      for (const [w, h] of [
        [390, 844],
        [1280, 720],
        [3780, 3240],
      ]) {
        const { left, top } = camera(view, px, py, w, h)
        assert.ok(px >= left && px < left + w && py >= top && py < top + h, place)
        assert.ok(
          left >= 0 && top >= 0 && left + w <= view.cols * tileSize && top + h <= view.rows * tileSize,
        )
        const tiles = nearbyTiles(view, left, top, w, h)
        assert.ok(tiles.includes(id), view.label + place + ' ' + id)
        for (const tile of tiles) files.add(tile)
      }
    }
    for (const file of files) assert.ok(existsSync('assets/meihua/' + file + '.webp'), file)
  }
})
