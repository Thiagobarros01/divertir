export function createRooms(makeHex) {
const rooms = new Map()
const send = (socket, data) => {
  if (socket?.readyState === 1) socket.send(JSON.stringify(data))
}
const roster = room => send(room.tv, {
  type: 'roster', players: [...room.players.values()].map(({ id, name, socket }) => ({
    id, name, online: socket?.readyState === 1
  }))
})
function closeRoom(code, room) {
  rooms.delete(code)
  for (const player of room.players.values()) {
    send(player.socket, { type: 'ended' })
    player.socket?.close()
  }
}
function attach(socket) {
  socket.alive = true
  socket.on('pong', () => { socket.alive = true })
  let room, code, player
  let lastAim = 0
  let lastRoll = 0
  socket.on('error', () => socket.terminate())
  socket.on('message', raw => {
    let msg
    try { msg = JSON.parse(raw) } catch { return }
    if (!msg || typeof msg !== 'object') return
    if (!room) {
      if (msg.type === 'host') {
        code = socket.roomCode || makeHex(3).toUpperCase()
        if (rooms.has(code)) return
        room = { tv: socket, players: new Map(), locked: false, state: {} }
        rooms.set(code, room)
        return send(socket, { type: 'room', code })
      }
      if (msg.type !== 'join' || typeof msg.code !== 'string') return
      const candidateCode = msg.code.toUpperCase().trim()
      const candidate = rooms.get(candidateCode)
      if (!candidate) return send(socket, { type: 'error', message: 'Sala indisponível. Confira o código na TV.' })
      const existing = typeof msg.token === 'string' && candidate.players.get(msg.token)
      if (!existing && (candidate.locked || candidate.players.size >= 4)) {
        return send(socket, { type: 'error', message: candidate.locked ? 'Partida em andamento. Aguarde a próxima.' : 'A sala já tem quatro jogadores.' })
      }
      const customName = typeof msg.name === 'string' ? msg.name.trim().slice(0, 18) : ''
      let number = 1
      const names = new Set([...candidate.players.values()].map(entry => entry.name))
      while (names.has('Jogador ' + number)) number++
      const name = customName || 'Jogador ' + number
      room = candidate
      code = candidateCode
      player = existing || { id: makeHex(6), token: makeHex(16), name }
      const previous = player.socket
      player.socket = socket
      if (previous && previous !== socket) previous.close()
      room.players.set(player.token, player)
      send(socket, { type: 'joined', token: player.token, id: player.id, name: player.name })
      send(socket, { ...room.state, type: 'state' })
      return roster(room)
    }
    if (!player) {
      if (msg.type !== 'state') return
      room.locked = Boolean(msg.locked)
      room.state = { active: msg.active, ready: Boolean(msg.ready), started: room.locked, over: Boolean(msg.over), name: msg.name }
      for (const entry of room.players.values()) send(entry.socket, { type: 'state', ...room.state })
      if (!room.locked) {
        for (const [token, entry] of room.players) if (!entry.socket) room.players.delete(token)
        roster(room)
      }
      return
    }
    if (player.socket !== socket) return
    if (msg.type === 'rename' && !room.locked && typeof msg.name === 'string') {
      const name = msg.name.trim().slice(0, 18)
      if (!name) return
      player.name = name
      send(socket, { type: 'renamed', name })
      return roster(room)
    }
    if (room.state.active !== player.id || !room.state.ready) return
    if (msg.type === 'arm' && typeof msg.armed === 'boolean') {
      return send(room.tv, { type: 'arm', id: player.id, armed: msg.armed })
    }
    if ((msg.type !== 'aim' && msg.type !== 'roll') || !Number.isFinite(msg.aim)) return
    const now = Date.now()
    if (msg.type === 'aim' && now - lastAim < 30) return
    if (msg.type === 'roll' && (!Number.isFinite(msg.power) || now - lastRoll < 1200)) return
    if (msg.type === 'aim') lastAim = now
    else lastRoll = now
    send(room.tv, { type: msg.type, id: player.id, aim: Math.max(-1, Math.min(1, msg.aim)),
      power: Math.max(0.25, Math.min(1, msg.power)),
      spin: Number.isFinite(msg.spin) ? Math.max(-1, Math.min(1, msg.spin)) : 0 })
  })
  socket.on('close', () => {
    if (!room) return
    if (!player) return closeRoom(code, room)
    if (player.socket !== socket) return
    player.socket = null
    if (!room.locked) room.players.delete(player.token)
    roster(room)
  })
}

return { attach, rooms }
}
