// Downsample zh1z-campus's 32 cm outdoor survey to a metre grid with height in 5 cm units.
// Numbers are stored as (run length, height+1) pairs, zero for closed areas.
const fs = require('node:fs')
const field = JSON.parse(
  fs.readFileSync(process.argv[2] || 'node_modules/.cache/zh1z-reference/src/ground.json', 'utf8'),
)
const grid = new Uint16Array(field.w * field.h)
let cursor = 0
for (let i = 0; i < field.runs.length; i += 2) {
  const length = field.runs[i]
  grid.fill(field.runs[i + 1], cursor, cursor + length)
  cursor += length
}
if (cursor !== grid.length) throw new Error('Ground data is incomplete')
function cell(x, y) {
  const u = Math.round((x - field.x) / field.step),
    v = Math.round((-y - field.y) / field.step)
  if (u < 0 || v < 0 || u >= field.w || v >= field.h) return 0
  return grid[v * field.w + u]
}
function sample(x, y) {
  // Small bollards are below the walkable grid's resolution. Retain the passage down the central axis.
  if (Math.abs(x + 92) <= 2 && y >= 183 && y <= 243) return y >= 215 && y <= 232 ? 13 : 3
  if (Math.abs(x + 93) <= 6 && y >= 245 && y <= 276) return 0
  if (Math.hypot(x + 94, y - 160) < 3 || Math.hypot(x + 94, y + 182) < 5.5) return 0
  if (Math.abs(x + 102.5 - 0.12 * (y + 12)) <= 1.52 && y >= -19 && y <= -4) return 7
  if (Math.abs(x + 19) < 25.5 && Math.abs(y + 16) < 10.5) return 0
  const h = []
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const a = cell(x + field.step * i, y + field.step * j)
      if (a) h.push((a & 255) + 1)
    }
  if (h.length < 3) return 0
  return h.sort((a, b) => a - b)[Math.floor(h.length / 2)]
}
const width = 432,
  height = 720
const map = new Uint16Array(width * height)
for (let y = -399; y < 319; y++)
  for (let x = -215; x < 215; x++) map[(y + 400) * width + x + 216] = sample(x, y)
// Only keep outdoor cells connected to the spawn. Map clicks cannot strand the player in isolated pockets.
const reachable = new Uint16Array(map.length)
const queue = [(239 + 400) * width + 216 - 92]
for (const i of queue) {
  for (const n of [i - 1, i + 1, i - width, i + width]) {
    if (!reachable[n] && map[n]) {
      reachable[n] = map[n]
      queue.push(n)
    }
  }
}
if (queue.length < 65000) throw new Error('Campus grid disconnected')
const runs = []
for (let i = 0; i < map.length;) {
  const h = reachable[i]
  let n = 1
  while (reachable[i + n] === h) n++
  runs.push(n, h)
  i += n
}
fs.writeFileSync('walk/ground.json', JSON.stringify({ width, height, runs }) + '\n')
