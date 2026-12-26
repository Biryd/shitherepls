import test from 'node:test'
import assert from 'node:assert/strict'
import { guidePin } from '../walk/guide'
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
