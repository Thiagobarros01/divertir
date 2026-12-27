import { createRooms } from './salas.js'

const makeHex = size => Array.from(crypto.getRandomValues(new Uint8Array(size)),
  byte => byte.toString(16).padStart(2, '0')).join('')
const prefix = 'boliche-galera-'

function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer)
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = new URL('./peerjs.min.js', import.meta.url)
    script.onload = () => resolve(window.Peer)
    script.onerror = reject
    document.head.append(script)
  })
}

export function peerTransport(onMessage, onLink) {
  let peer, channel, closed = false, host = false, roomCode, retry
  let pendingJoin
  const rooms = createRooms(makeHex)
  const emit = data => queueMicrotask(() => onMessage(data))
  function wrap(connection) {
    const listeners = new Map()
    const socket = {
      roomCode,
      readyState: 1,
      on(type, fn) { listeners.set(type, fn) },
      send(raw) { if (connection.open) connection.send(JSON.parse(raw)) },
      close() { connection.close() },
      terminate() { connection.close() }
    }
    connection.on('data', data => {
      if (data?.type === 'join' && data.code !== roomCode) return socket.close()
      listeners.get('message')?.(JSON.stringify(data))
    })
    connection.on('close', () => {
      socket.readyState = 3
      listeners.get('close')?.()
    })
    connection.on('error', () => socket.close())
    return socket
  }
  function reconnect() {
    if (closed || retry) return
    onLink(false, 'offline')
    retry = setTimeout(() => { retry = null; start() }, 2200)
  }
  async function start() {
    try {
      const Peer = await loadPeer()
      if (closed) return
      const requested = new URLSearchParams(location.search).get('sala')
      host = !requested
      roomCode = host ? makeHex(3).toUpperCase() : requested.toUpperCase()
      const instance = host ? new Peer(prefix + roomCode, { secure: true }) : new Peer({ secure: true })
      peer = instance
      const timeout = setTimeout(() => { if (peer === instance && !instance.open) { instance.destroy(); reconnect() } }, 12000)
      instance.on('open', () => {
        clearTimeout(timeout)
        if (host) return onLink(true)
        channel = instance.connect(prefix + roomCode, { reliable: true, serialization: 'json' })
        const joinTimeout = setTimeout(() => { if (!channel?.open) { instance.destroy(); reconnect() } }, 12000)
        channel.on('open', () => {
          clearTimeout(joinTimeout)
          onLink(true)
          if (pendingJoin) { channel.send(pendingJoin); pendingJoin = null }
        })
        channel.on('data', emit)
        channel.on('close', () => { clearTimeout(joinTimeout); instance.destroy(); reconnect() })
        channel.on('error', () => { instance.destroy(); reconnect() })
      })
      instance.on('connection', connection => {
        if (!host) return connection.close()
        connection.on('open', () => rooms.attach(wrap(connection)))
      })
      instance.on('error', error => {
        clearTimeout(timeout)
        if (host && error.type === 'unavailable-id') { instance.destroy(); start(); return }
        instance.destroy()
        reconnect()
      })
      instance.on('disconnected', () => {
        if (!instance.destroyed) {
          try { instance.reconnect() } catch { instance.destroy(); reconnect() }
        }
      })
    } catch { reconnect() }
  }
  let hostSocket
  function makeHostSocket() {
    const listeners = new Map()
    hostSocket = {
      roomCode, readyState: 1,
      on(type, fn) { listeners.set(type, fn) },
      send(raw) { emit(JSON.parse(raw)) },
      close() { listeners.get('close')?.() },
      terminate() { this.close() }
    }
    rooms.attach(hostSocket)
    hostSocket.receive = raw => listeners.get('message')?.(raw)
  }
  start()
  return {
    send(message) {
      if (host && peer?.open) {
        if (!hostSocket) makeHostSocket()
        hostSocket.receive(JSON.stringify(message))
        return true
      }
      if (channel?.open) { channel.send(message); return true }
      return false
    }
  }
}
