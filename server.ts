import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { WebSocketServer, WebSocket } from 'ws'
import { Hall, type Link } from './rooms'
import { tickRate } from './protocol'

const hall = new Hall()
const release = process.env.GAME_RELEASE
const files = new Map([
  ['/index.html', 'text/html'],
  ['/game.js', 'application/javascript'],
  ['/style.css', 'text/css'],
])
const server = createServer((req, res) => {
  const url = req.url?.split('?')[0]
  res.setHeader('Cache-Control', 'no-store')
  if (url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ release: release || 'dev' }))
  }
  const path = url === '/' ? '/index.html' : url || ''
  if (!release && /^\/assets\/meihua\/[esw]?(?:[0-5][0-9]|overview|heights)\.webp$/.test(path)) {
    res.setHeader('Content-Type','image/webp')
    res.setHeader('Cache-Control','no-cache')
    return createReadStream(path.slice(1))
      .on('error', () => res.writeHead(404).end())
      .pipe(res)
  }
  if (!release && files.has(path)) {
    res.setHeader('Content-Type', files.get(path) + '; charset=utf-8')
    return createReadStream(path.slice(1))
      .on('error', () => res.writeHead(404).end())
      .pipe(res)
  }
  res.writeHead(404).end()
})

const sockets = new WebSocketServer({
  noServer: true,
  maxPayload: 2048,
  perMessageDeflate: { threshold: 600, serverNoContextTakeover: true, clientNoContextTakeover: true },
})
const limits = new Map<string, { at: number; count: number }>()
server.on('upgrade', (req, socket, head) => {
  const origin = req.headers.origin
  const host = req.headers.host
  const ip = release
    ? String(req.headers['x-forwarded-for'] || 'local')
        .split(',')
        .pop()!
        .trim()
    : req.socket.remoteAddress!
  const now = Date.now()
  let rate = limits.get(ip)
  if (!rate || now - rate.at > 60000) {
    rate = { at: now, count: 0 }
    limits.set(ip, rate)
  }
  if (
    !host ||
    !(origin === 'http://' + host || origin === 'https://' + host) ||
    req.url?.split('?')[0] !== '/ws' ||
    sockets.clients.size >= 200 ||
    ++rate.count > 90
  ) {
    socket.destroy()
    return
  }
  sockets.handleUpgrade(req, socket, head, (ws) => {
    let alive = true,
      last = now,
      count = 0
    const link: Link = {
      send(m) {
        if (ws.readyState !== WebSocket.OPEN) return
        if (ws.bufferedAmount > 1024 * 1024) return ws.terminate()
        if (m.type === 'state' && ws.bufferedAmount > 65536) return
        ws.send(JSON.stringify(m))
      },
      close: () => ws.close(),
    }
    const pulse = setInterval(() => {
      if (!alive || !hall.connections.has(link)) return ws.terminate()
      alive = false
      ws.ping()
    }, 10000)
    ws.on('pong', () => {
      alive = true
    })
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      clearInterval(pulse)
      hall.close(link)
    })
    ws.on('message', (data, binary) => {
      const time = Date.now()
      if (time - last >= 1000) {
        last = time
        count = 0
      }
      if (binary || ++count > 60 || ws.readyState !== WebSocket.OPEN) return ws.close(1008)
      try {
        const message = JSON.parse(data.toString())
        if (typeof message?.type !== 'string') return ws.close(1008)
        hall.receive(link, message, time)
      } catch {
        ws.close(1007)
      }
    })
  })
})
setInterval(() => {
  const now = Date.now()
  for (const [key, rate] of limits) if (now - rate.at > 60000) limits.delete(key)
  if (hall.draining && !hall.rooms.size) process.exit(0)
}, 5000).unref()
process.on('message', (m) => {
  if (m === 'drain') hall.draining = true
})
if (process.send) process.on('disconnect', () => process.exit(0))
setInterval(() => hall.tick(), 1000 / tickRate)
server.listen(Number(process.env.PORT ?? 18765), '127.0.0.1', () => {
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw new Error('端口不可用')
  if (process.send) process.send({ type: 'ready', port: addr.port })
  else console.log('http://127.0.0.1:' + addr.port)
})
