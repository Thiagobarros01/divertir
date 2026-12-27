import { connect, relayURL } from './conexao.js'
import { createLane } from './pista.js'
import { totalFrames, frameInfo, scores, marks } from './regras.js'
import { setupFullscreen } from './tela-cheia.js'
import qrCode from './qrcode.mjs'

const el = id => document.getElementById(id)
const lane = createLane(el('lane'))
setupFullscreen(el('fullscreen'))
let assist = true
try { assist = localStorage.getItem('boliche-mira') !== 'sem-ajuda' } catch {}
function updateAssist() {
  lane.assist(assist)
  el('aim-assist').setAttribute('aria-pressed', String(assist))
  el('aim-assist').textContent = assist ? 'Mira com ajuda' : 'Mira sem ajuda'
}
el('aim-assist').onclick = () => {
  assist = !assist
  try { localStorage.setItem('boliche-mira', assist ? 'com-ajuda' : 'sem-ajuda') } catch {}
  updateAssist()
}
updateAssist()
const colors = ['#ff85ad', '#83e5ec', '#e0ff75', '#c9a0ff']
let roster = []
let players = []
let frame = 0
let turn = 0
let phase = 'lobby'
let code = ''
let aim = 0
let rolling = false
let phoneArmed = false
let match = 0
let qrVersion = 0
const header = document.createElement('tr')
for (const label of ['Jogador', ...Array.from({ length: totalFrames }, (_, index) => index + 1), 'Total']) {
  const cell = document.createElement('th')
  cell.scope = 'col'
  cell.textContent = label
  header.append(cell)
}
el('score-head').append(header)

function callout(text) {
  const box = el('callout')
  box.classList.remove('show')
  box.textContent = text
  void box.offsetWidth
  box.classList.add('show')
  setTimeout(() => {
    if (box.textContent === text) box.classList.remove('show')
  }, 1650)
}

const wire = connect(message => {
  if (message.type === 'room') {
    code = message.code
    pairing()
  }
  if (message.type === 'roster') {
    roster = message.players
    if (!roster.some(player => player.id === players[turn]?.id && player.online)) phoneArmed = false
    render()
  }
  if (phase === 'playing' && !rolling && message.id === players[turn].id) {
    if (message.type === 'aim') setAim(message.aim)
    if (message.type === 'arm') {
      phoneArmed = message.armed
      updateHint()
    }
    if (message.type === 'roll') play(message.aim, message.power, message.spin)
  }
}, (online, reason) => {
  if (online) return wire.send({ type: 'host' })
  roster = []
  code = ''
  qrVersion++
  el('qr-placeholder').textContent = 'QR indisponível'
  el('qr-placeholder').hidden = false
  el('qr').hidden = true
  el('pair-status').textContent = reason === 'setup' ?
    'A sala precisa de um servidor configurado.' : 'A conexão caiu. Tentando de novo…'
  if (phase === 'playing' && players[0]?.id !== 'keyboard') {
    lobby()
    callout('Sala desconectada')
  }
  render()
})

async function pairing() {
  const version = ++qrVersion
  if (location.hostname.endsWith('.github.io') || new URLSearchParams(location.search).has('p2p')) {
    const url = new URL('./controle.html', location.href)
    url.searchParams.set('sala', code)
    if (new URLSearchParams(location.search).has('p2p')) url.searchParams.set('p2p', '1')
    const qr = qrCode(0, 'M')
    qr.addData(url.href)
    qr.make()
    el('qr').src = qr.createDataURL(5, 3)
    el('qr').hidden = false
    el('qr-placeholder').hidden = true
    el('pair-status').textContent = ''
    return
  }
  const relay = relayURL()
  let url = new URL('./controle.html', location.href)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  el('pair-status').textContent = ''
  try {
    if (loopback && relay.origin !== location.origin) {
      url.host = relay.host
      url.protocol = relay.protocol
    } else if (location.protocol === 'http:' && relay.origin === location.origin) {
      const config = await fetch(new URL('/config', relay)).then(response => response.json())
      if (config.publicOrigin?.startsWith('https://')) {
        url = new URL('/controle.html', config.publicOrigin)
      } else if (loopback) {
        if (!config.localIP || config.localIP === 'localhost') throw new Error('Rede indisponível')
        url.hostname = config.localIP
      }
    }
    if (version !== qrVersion) return
    url.searchParams.set('sala', code)
    if (relay.origin !== location.origin && relay.origin !== url.origin) url.searchParams.set('relay', relay.origin)
    const qr = new URL('/qr', relay)
    qr.searchParams.set('url', url.href)
    el('qr').onload = () => {
      if (version !== qrVersion) return
      el('qr').hidden = false
      el('qr-placeholder').hidden = true
    }
    el('qr').onerror = () => {
      el('qr-placeholder').textContent = 'QR indisponível'
      el('pair-status').textContent = 'Atualize esta página para tentar novamente.'
    }
    el('qr').src = qr.href
    if (url.protocol !== 'https:') el('pair-status').textContent = 'Nesta rede, o controle funciona por toque.'
  } catch {
    if (version !== qrVersion) return
    el('qr-placeholder').textContent = 'QR indisponível'
    el('pair-status').textContent = 'Não encontramos um endereço para o celular.'
  }
}

function broadcast() {
  const current = phase === 'playing' && players[turn]
  const hasPhones = players.some(player => player.id !== 'keyboard')
  wire.send({ type: 'state', active: current?.id || null, name: current?.name || '',
    ready: Boolean(current) && !rolling, locked: phase === 'playing' && hasPhones, over: phase === 'over' })
}
function setAim(value) {
  aim = value
  lane.aim(value)
}
function updateHint() {
  if (phase !== 'playing') return
  const current = players[turn]
  const keyboard = current.id === 'keyboard'
  const online = roster.some(player => player.id === current.id && player.online)
  const prepared = !rolling && online && phoneArmed
  el('ready-badge').hidden = !prepared
  el('hint').classList.toggle('prepared', prepared)
  el('hint').textContent = rolling ? 'Bola na pista!' : keyboard ? '← → Mirar  ·  Espaço Arremessar' :
    prepared ? 'Balance e solte' : online ? 'Mire e arremesse com o celular' : 'Reconecte o controle ou pule este arremesso'
}
function render() {
  document.body.dataset.phase = phase
  if (phase !== 'playing') el('ready-badge').hidden = true
  document.body.style.setProperty('--player-count', String(Math.max(1, players.length)))
  const current = players[turn]
  const list = phase === 'lobby' ? roster : players
  const ready = phase === 'playing' && !rolling
  const keyboard = current?.id === 'keyboard'
  const online = keyboard || roster.some(player => player.id === current?.id && player.online)
  el('shot-panel').hidden = phase === 'lobby'
  el('shot-marks').hidden = phase !== 'playing'
  if (phase === 'playing') {
    const rolls = current.frames[frame]
    const ended = frameInfo(rolls, frame).done
    const slots = frame === totalFrames - 1 ? 3 : 2
    const previous = marks(rolls, frame).split(' ').filter(Boolean)
    el('shot-frame').textContent = 'Rodada ' + (frame + 1) + ' de ' + totalFrames +
      (ended ? '' : ' · Arremesso ' + (rolls.length + 1))
    el('shot-marks').replaceChildren()
    for (let index = 0; index < slots; index++) {
      const mark = document.createElement('span')
      mark.textContent = previous[index] || '·'
      if (!ended && index === rolls.length) mark.className = 'next'
      el('shot-marks').append(mark)
    }
  }
  const map = el('pin-map')
  map.hidden = phase !== 'playing'
  const standing = lane.standing()
  map.setAttribute('aria-label', standing.filter(Boolean).length + ' pinos em pé')
  map.replaceChildren()
  for (const row of [standing.slice(6), standing.slice(3, 6), standing.slice(1, 3), standing.slice(0, 1)]) {
    const line = document.createElement('div')
    for (const up of row) {
      const pin = document.createElement('i')
      pin.classList.toggle('up', up)
      line.append(pin)
    }
    map.append(line)
  }
  el('pairing').hidden = phase !== 'lobby'
  el('count').textContent = list.length + ' / 4'
  el('players').replaceChildren()
  if (!list.length) {
    const row = document.createElement('li')
    row.className = 'empty'
    row.textContent = 'Aguardando celulares…'
    el('players').append(row)
  }
  list.forEach((player, index) => {
    const row = document.createElement('li')
    const dot = document.createElement('i')
    dot.className = 'dot'
    dot.style.setProperty('--dot', colors[index])
    const status = document.createElement('span')
    const connected = player.id === 'keyboard' || roster.some(entry => entry.id === player.id && entry.online)
    status.textContent = !connected ? 'Desconectado' : phase === 'playing' && current === player ? 'Na pista' : '✓'
    row.append(dot, document.createTextNode(player.name), status)
    el('players').append(row)
  })
  el('start').hidden = phase !== 'lobby'
  el('start').disabled = !roster.some(player => player.online)
  el('keyboard').hidden = phase !== 'lobby'
  el('back').hidden = phase === 'lobby'
  el('skip').hidden = !(ready && !online)
  if (phase === 'playing') {
    el('turn').textContent = 'Vez de ' + current.name
    updateHint()
  } else if (phase === 'over') {
    el('hint').classList.remove('prepared')
    el('shot-frame').textContent = 'Partida encerrada'
    const best = Math.max(...players.map(player => scores(player.frames).at(-1)))
    const winners = players.filter(player => scores(player.frames).at(-1) === best).map(player => player.name)
    el('turn').textContent = (winners.length > 1 ? 'Empate · ' : '🏆 ') + winners.join(' e ')
    el('hint').textContent = best + ' pontos'
  } else {
    el('turn').textContent = 'A pista está pronta!'
    el('hint').textContent = 'Conecte o celular ou jogue pelo teclado'
  }
  el('scores').replaceChildren()
  for (const [index, player] of players.entries()) {
    const values = scores(player.frames)
    const row = document.createElement('tr')
    const active = phase === 'playing' && turn === index
    row.classList.toggle('current', active)
    row.insertCell().textContent = player.name
    player.frames.forEach((rolls, position) => {
      const cell = row.insertCell()
      if (active && frame === position) cell.className = 'active-frame'
      const shots = document.createElement('small')
      shots.textContent = marks(rolls, position) || '·'
      cell.append(shots, document.createTextNode(values[position] ?? ''))
    })
    const total = row.insertCell()
    total.className = 'total'
    total.textContent = values.filter(value => value !== null).at(-1) ?? 0
    el('scores').append(row)
  }
  if (!players.length) {
    const row = el('scores').insertRow()
    const cell = row.insertCell()
    cell.colSpan = 12
    cell.textContent = 'O placar aparece quando a partida começar.'
  }
}
function start(group) {
  if (!group.length || phase !== 'lobby') return
  match++
  players = group.map(({ id, name }) => ({ id, name, frames: Array.from({ length: totalFrames }, () => []) }))
  turn = frame = 0
  phase = 'playing'
  phoneArmed = false
  lane.reset()
  setAim(0)
  render()
  broadcast()
}
function lobby() {
  match++
  phase = 'lobby'
  players = []
  rolling = false
  phoneArmed = false
  lane.reset()
  render()
  broadcast()
}
async function play(value, power, spin = 0, skip = false) {
  if (phase !== 'playing' || rolling) return
  const currentMatch = match
  phoneArmed = false
  rolling = true
  render()
  broadcast()
  const fallen = skip ? 0 : await lane.roll(value, power, spin)
  if (currentMatch !== match) return
  const rolls = players[turn].frames[frame]
  rolls.push(fallen)
  const last = marks(rolls, frame).split(' ').at(-1)
  callout(last === 'X' ? 'STRIKE!' : last === '/' ? 'SPARE!' : fallen === 1 ? '1 pino!' :
    fallen === 0 ? 'Nenhum pino' : fallen + ' pinos!')
  render()
  await new Promise(resolve => setTimeout(resolve, 930))
  if (currentMatch !== match) return
  const next = frameInfo(rolls, frame)
  if (next.done) {
    turn++
    if (turn === players.length) { turn = 0; frame++ }
    if (frame === totalFrames) phase = 'over'
  }
  if (next.done || next.reset) lane.reset()
  else lane.clearFallen()
  setAim(0)
  rolling = false
  render()
  broadcast()
}
el('start').onclick = () => start(roster.filter(player => player.online))
el('keyboard').onclick = () => start([{ id: 'keyboard', name: 'Teclado' }])
el('back').onclick = lobby
el('skip').onclick = () => play(0, 0, 0, true)
document.addEventListener('contextmenu', event => {
  if (!event.target.closest('a')) event.preventDefault()
})
window.addEventListener('keydown', event => {
  if (phase !== 'playing' || rolling || players[turn].id !== 'keyboard') return
  if (!['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) return
  event.preventDefault()
  if (event.code === 'Space') {
    if (!event.repeat) play(aim, .80)
  } else {
    setAim(Math.max(-1, Math.min(1, aim + (event.code === 'ArrowLeft' ? -.065 : .065))))
  }
})
render()

