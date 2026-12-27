import { relayOrigin } from './config.js'
import { peerTransport } from './peer-transport.js'

const relayOverride = new URLSearchParams(location.search).get('relay')
export function relayURL() {
  const custom = relayOrigin || relayOverride
  if (!custom && location.hostname.endsWith('.github.io')) return null
  try {
    const url = new URL(custom || location.origin)
    if (!['http:', 'https:'].includes(url.protocol)) return null
    if (location.protocol === 'https:' && url.protocol !== 'https:') return null
    return new URL(url.origin)
  } catch { return null }
}

export function connect(onMessage, onLink) {
  if (location.hostname.endsWith('.github.io') || new URLSearchParams(location.search).has('p2p')) {
    return peerTransport(onMessage, onLink)
  }
  let socket
  let retry = 450
  const origin = relayURL()
  function open() {
    const url = new URL('/ws', origin)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    socket = new WebSocket(url)
    const timeout = setTimeout(() => {
      if (socket.readyState === WebSocket.CONNECTING) socket.close()
    }, 5500)
    socket.onopen = () => { clearTimeout(timeout); retry = 450; onLink(true) }
    socket.onmessage = event => onMessage(JSON.parse(event.data))
    socket.onclose = () => {
      clearTimeout(timeout)
      onLink(false, 'offline')
      setTimeout(open, retry)
      retry = Math.min(retry * 2, 5000)
    }
  }
  if (origin) open()
  else queueMicrotask(() => onLink(false, 'setup'))
  return {
    send(message) {
      if (socket?.readyState !== WebSocket.OPEN) return false
      socket.send(JSON.stringify(message))
      return true
    }
  }
}

