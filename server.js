import { createRooms } from './docs/salas.js'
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
const files = {
  '/': ['index.html', 'text/html'], '/controle': ['controle.html', 'text/html'],
  '/styles.css': ['styles.css', 'text/css'], '/tv.js': ['tv.js', 'text/javascript'],
  '/controle.js': ['controle.js', 'text/javascript'], '/pista.js': ['pista.js', 'text/javascript'],
  '/regras.js': ['regras.js', 'text/javascript'], '/conexao.js': ['conexao.js', 'text/javascript'],
  '/tela-cheia.js': ['tela-cheia.js', 'text/javascript'], '/config.js': ['config.js', 'text/javascript'],
  '/fisica.js': ['fisica.js', 'text/javascript'],
  '/peer-transport.js': ['peer-transport.js', 'text/javascript'], '/salas.js': ['salas.js', 'text/javascript'],
  '/peerjs.min.js': ['peerjs.min.js', 'text/javascript'], '/qrcode.mjs': ['qrcode.mjs', 'text/javascript'],
  '/index.html': ['index.html', 'text/html'], '/controle.html': ['controle.html', 'text/html']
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
    if (url.pathname === '/qr') {
      const value = url.searchParams.get('url') || ''
      if (value.length > 512 || !/^https?:\/\//.test(value)) {
        res.writeHead(400)
        return res.end()
      }
      res.setHeader('Content-Type', 'image/png')
      return res.end(await QRCode.toBuffer(value, { width: 280, margin: 2, errorCorrectionLevel: 'M' }))
    }
    const entry = req.method === 'GET' && files[url.pathname]
    if (Array.isArray(entry)) {
      const body = await readFile(new URL('./docs/' + entry[0], import.meta.url))
      res.setHeader('Content-Type', entry[1] + '; charset=utf-8')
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

