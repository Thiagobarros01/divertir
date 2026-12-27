import { createRooms } from './docs/boliche/salas.js'
import http from 'node:http'
import https from 'node:https'
import { networkInterfaces } from 'node:os'
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import QRCode from 'qrcode'
import { WebSocket, WebSocketServer } from 'ws'

const lan = Object.values(networkInterfaces()).flat().filter(ip =>
  ip.family === 'IPv4' && !ip.internal && !ip.address.startsWith('169.254.')
)
const localIP = process.env.BOLICHE_IP || lan.find(ip => ip.address.startsWith('192.168.') && !ip.address.endsWith('.1'))?.address || lan[0]?.address || 'localhost'
const port = Number(process.env.PORT || 3000)
const securePort = Number(process.env.HTTPS_PORT || 3443)
const publicOrigin = process.env.BOLICHE_PUBLIC_URL ? new URL(process.env.BOLICHE_PUBLIC_URL).origin : ''
const mime = {
  html:'text/html; charset=utf-8', css:'text/css; charset=utf-8',
  js:'text/javascript; charset=utf-8', mjs:'text/javascript; charset=utf-8',
  png:'image/png', webp:'image/webp', txt:'text/plain; charset=utf-8',
  webmanifest:'application/manifest+json'
}
const tls = process.env.TLS_KEY && process.env.TLS_CERT ? {
  key: readFileSync(process.env.TLS_KEY),
  cert: readFileSync(process.env.TLS_CERT)
} : null

async function serve(req, res) {
  try {
    const url = new URL(req.url, 'http://local')
    res.setHeader('Cache-Control', 'no-store')
    if (url.pathname === '/config') {
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify({ localIP, publicOrigin }))
    }
    if (url.pathname === '/uno/runtime.json') {
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify({ address:localIP }))
    }
    if (['/boliche','/motion-fight','/uno','/tenis','/controle'].includes(url.pathname)) {
      const target=url.pathname==='/controle'?'/boliche/controle.html':url.pathname+'/'
      res.writeHead(302,{Location:target+url.search})
      return res.end()
    }
    if (url.pathname === '/qr') {
      const value = url.searchParams.get('url') || ''
      if (value.length > 512 || !/^https?:\/\//.test(value)) {
        res.writeHead(400)
        return res.end()
      }
      res.setHeader('Content-Type', 'image/png')
      return res.end(await QRCode.toBuffer(value, { width: 280, margin: 2, errorCorrectionLevel: 'M' }))
    }
    const pathname=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname
    const type=mime[pathname.split('.').at(-1)]
    if (req.method==='GET' && type && /^\/(?:[\w-]+\/)*[\w.-]+$/.test(pathname)) {
      const body = await readFile(new URL('./docs' + pathname, import.meta.url))
      res.setHeader('Content-Type', type)
      return res.end(body)
    }
    res.writeHead(404)
    res.end('Não encontrado')
  } catch {
    res.writeHead(404)
    res.end('Não encontrado')
  }
}

const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
const { attach } = createRooms(size => randomBytes(size).toString('hex'))
wss.on('connection', attach)
setInterval(() => {
  for (const socket of wss.clients) {
    if (!socket.alive) { socket.terminate(); continue }
    socket.alive = false
    socket.ping()
  }
}, 25000).unref()

function listen(server, listenPort, protocol) {
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/ws') return socket.destroy()
    wss.handleUpgrade(req, socket, head, client => wss.emit('connection', client))
  })
  server.listen(listenPort, '0.0.0.0', () => console.log(`Boliche · ${protocol}://${localIP}:${listenPort}`))
}
listen(http.createServer(serve), port, 'http')
if (tls) listen(https.createServer(tls, serve), securePort, 'https')

