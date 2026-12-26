// Stable loopback listener. The game workers never need systemd or SSH privileges.
'use strict'
const { createServer } = require('node:http')
const { connect } = require('node:net')
const { readlinkSync, statSync } = require('node:fs')
const { fork } = require('node:child_process')
const { join } = require('node:path')

const base = '/var/www/second-game'
let current,
  candidate,
  retryAfter = 0
const releases = new Map()
function publish(worker) {
  if (current === worker) return
  if (current) {
    const old = current
    old.child.send('drain', () => {})
    old.deadline = setTimeout(() => old.child.kill(), 40 * 60 * 1000)
  }
  current = worker
  releases.set(worker.release, worker)
}
function refresh() {
  if (candidate || Date.now() < retryAfter) return
  let folder
  try {
    folder = readlinkSync(join(base, 'current'))
    if (folder === current?.folder || !/^actions\.[a-f0-9]{40}\.[a-zA-Z0-9]{8}$/.test(folder)) return
    if (!statSync(join(base, folder, 'server.cjs')).isFile()) return
  } catch {
    return
  }
  const release = folder.slice(8, 20)
  const child = fork(join(base, folder, 'server.cjs'), [], {
    cwd: base,
    env: { GAME_RELEASE: release, PORT: '0', NODE_ENV: 'production' },
    execArgv: ['--max-old-space-size=512'],
  })
  const worker = (candidate = { child, release, folder })
  const startup = setTimeout(() => child.kill(), 7000)
  child.on('error', (e) => console.error('worker', release, e.message))
  child.on('exit', () => {
    clearTimeout(startup)
    clearTimeout(worker.deadline)
    if (releases.get(release) === worker) releases.delete(release)
    if (current === worker) current = undefined
    if (candidate === worker) candidate = undefined
    retryAfter = Date.now() + 1000
  })
  child.on('message', (msg) => {
    if (
      worker !== candidate ||
      msg?.type !== 'ready' ||
      !Number.isInteger(msg.port) ||
      msg.port <= 0 ||
      msg.port > 65535
    )
      return
    clearTimeout(startup)
    candidate = undefined
    try {
      if (readlinkSync(join(base, 'current')) !== folder) {
        child.kill()
        return
      }
    } catch {
      child.kill()
      return
    }
    worker.port = msg.port
    publish(worker)
    console.log('Ready', release)
  })
}
const gateway = createServer((req, res) => {
  if (req.url?.split('?')[0] !== '/healthz') return res.writeHead(404).end()
  res.writeHead(current ? 200 : 503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ release: current?.release || 'waiting' }))
})
gateway.on('upgrade', (req, socket, head) => {
  socket.on('error', () => socket.destroy())
  let url
  try {
    url = new URL(req.url, 'http://localhost')
  } catch {
    return socket.destroy()
  }
  if (url.pathname !== '/ws' || req.method !== 'GET' || req.headers.upgrade?.toLowerCase() !== 'websocket')
    return socket.destroy()
  const v = url.searchParams.get('v')
  const worker = v ? releases.get(v) : current
  if (!worker) return socket.destroy()
  const backend = connect(worker.port, '127.0.0.1', () => {
    const fields = [
      'host',
      'origin',
      'sec-websocket-key',
      'sec-websocket-version',
      'sec-websocket-extensions',
      'x-forwarded-for',
    ]
    const lines = ['GET /ws HTTP/1.1', 'Connection: Upgrade', 'Upgrade: websocket']
    for (const key of fields) if (req.headers[key]) lines.push(key + ': ' + req.headers[key])
    backend.write(lines.join('\r\n') + '\r\n\r\n')
    if (head.length) backend.write(head)
    backend.pipe(socket).pipe(backend)
  })
  backend.on('error', () => socket.destroy())
  backend.on('close', () => socket.destroy())
  socket.on('close', () => backend.destroy())
})
gateway.listen(18765, '127.0.0.1')
refresh()
setInterval(refresh, 500)
