import { connect } from './conexao.js'
import { setupFullscreen } from './tela-cheia.js'

const el = id => document.getElementById(id)
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const code = el('code')
const name = el('name')
setupFullscreen(el('fullscreen'), el('fullscreen-note'))
code.value = (new URLSearchParams(location.search).get('sala') || '').slice(0, 6).toUpperCase()
const read = key => { try { return sessionStorage.getItem(key) } catch { return null } }
const write = (key, value) => { try { sessionStorage.setItem(key, value) } catch {} }
name.value = read('boliche-nome') || ''
let entry = /^[A-F0-9]{6}$/.test(code.value) ? { code: code.value, name: name.value } : null
el('join').hidden = Boolean(entry)
let player
let joinTimer
let online = false
let ready = false
let sent = false
let motion = false
let armed = false
let armTimer
let holdTimer
let heldPointer = null
let cueAudio
let baseline = null
let lastGamma = null
let sensorAt = 0
let aim = 0
let lastAimAt = 0
let gravity = null
let swipe
let armedAt = 0
let wristAngle = null
let motionSamples = []

function disarm() {
  if (armed) wire.send({ type: 'arm', armed: false })
  armed = false
  clearTimeout(armTimer)
  clearTimeout(holdTimer)
  heldPointer = null
  motionSamples = []
  el('remote').classList.remove('armed')
  el('remote').classList.remove('holding')
  const trigger = el('motion-trigger')
  trigger.setAttribute('aria-pressed', 'false')
  el('trigger-label').textContent = 'Segure aqui'
}
function refreshTrigger() {
  const disabled = !ready || sent
  el('throw').disabled = disabled
  el('motion-trigger').disabled = disabled
}
function enableCue() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    cueAudio ??= new Audio()
    if (cueAudio.state === 'suspended') cueAudio.resume().catch(() => {})
  } catch { /* A TV também confirma quando o arremesso estiver preparado. */ }
}
function playReadyCue() {
  navigator.vibrate?.(45)
  if (cueAudio?.state !== 'running') return
  const now = cueAudio.currentTime
  const tone = cueAudio.createOscillator()
  const volume = cueAudio.createGain()
  tone.frequency.setValueAtTime(760, now)
  volume.gain.setValueAtTime(0, now)
  volume.gain.linearRampToValueAtTime(.07, now + .012)
  volume.gain.exponentialRampToValueAtTime(.001, now + .11)
  tone.connect(volume).connect(cueAudio.destination)
  tone.start(now)
  tone.stop(now + .12)
}
function arm() {
  if (!motion || !ready || sent || armed) return
  if (!wire.send({ type: 'arm', armed: true })) { disarm(); return }
  armed = true
  armedAt = performance.now()
  wristAngle = lastGamma
  motionSamples = []
  gravity = null
  el('remote').classList.remove('holding')
  el('remote').classList.add('armed')
  el('motion-trigger').setAttribute('aria-pressed', 'true')
  el('trigger-label').textContent = 'Balance e solte'
  playReadyCue()
  armTimer = setTimeout(disarm, 5000)
}
function showTurn(text, state) {
  el('turn-status').textContent = text
  el('remote').dataset.turn = state
  updatePadHint()
}
function showError(text, canRetry = false) {
  el('error').textContent = text
  el('retry').hidden = !canRetry
}
function updatePadHint() {
  el('pad-hint').textContent = el('remote').dataset.turn !== 'ready' ? 'Aguarde sua vez' :
    motion ? 'Incline o celular para mirar' : 'Deslize para cima para lançar'
}
function displayAim(value) {
  el('aim').value = Math.round(value * 100)
  el('aim-text').textContent = Math.abs(value) < .08 ? 'Centro' : value < 0 ? 'Esquerda' : 'Direita'
  el('remote').style.setProperty('--aim', (value * 73) + 'px')
}
function setAim(value) {
  aim = value
  displayAim(value)
  const now = performance.now()
  if (ready && !sent && now - lastAimAt >= 40) {
    lastAimAt = now
    wire.send({ type: 'aim', aim })
  }
}
function sendRoll(power, spin = 0, launchAim = aim) {
  if (!ready || sent) return
  if (wire.send({ type: 'roll', aim: launchAim, power, spin })) {
    sent = true
    disarm()
    refreshTrigger()
    showTurn('Bola na pista!', 'rolling')
    navigator.vibrate?.(30)
  }
}
const wire = connect(message => {
  if (message.type === 'error') {
    clearTimeout(joinTimer)
    showError(message.message)
    player = null
    entry = null
    el('remote').hidden = true
    el('join').hidden = false
  }
  if (message.type === 'joined') {
    clearTimeout(joinTimer)
    player = message.id
    write('boliche-token-' + entry.code, message.token)
    write('boliche-nome', message.name)
    el('join').hidden = true
    el('remote').hidden = false
    el('player-name').textContent = message.name
    name.value = message.name
    el('link').textContent = '● Na sala'
    showError('')
  }
  if (message.type === 'renamed') {
    el('player-name').textContent = message.name
    write('boliche-nome', message.name)
    el('rename-form').hidden = true
  }
  if (message.type === 'ended') {
    entry = null
    player = null
    ready = false
    disarm()
    el('remote').hidden = true
    el('join').hidden = false
    clearTimeout(joinTimer)
    showError('A sala foi encerrada. Escaneie o QR que está na TV.')
  }
  if (message.type === 'state' && player) {
    ready = message.active === player && Boolean(message.ready)
    if (!ready) {
      sent = false
      disarm()
    } else {
      setAim(aim)
    }
    refreshTrigger()
    const label = message.over ? 'Partida encerrada. Veja o placar na TV!' :
      ready ? 'É a sua vez!' : message.active === player ? 'Bola na pista!' :
      message.started ? 'Vez de ' + message.name : 'Aguardando a partida'
    el('rename').hidden = message.started
    if (message.started) el('rename-form').hidden = true
    showTurn(label, ready ? 'ready' : message.active === player ? 'rolling' : 'waiting')
  }
}, (connected, reason) => {
  online = connected
  el('link').textContent = connected ? '● Servidor conectado' : '○ Sem conexão'
  if (!connected) {
    clearTimeout(joinTimer)
    ready = false
    sent = false
    refreshTrigger()
    disarm()
    showTurn('Reconectando controle…', 'waiting')
    if (reason === 'setup') showError('Esta página ainda não tem um servidor de jogo configurado.')
    else showError('Não conseguimos chegar à sala. Confira a conexão e escaneie o QR atual da TV.', true)
  } else if (entry) {
    join()
  } else if (!player) {
    showError('')
  }
})
function join() {
  if (!entry) return
  showError('')
  const token = read('boliche-token-' + entry.code)
  clearTimeout(joinTimer)
  if (!wire.send({ type: 'join', ...entry, token })) {
    showError('A conexão ainda está indisponível. Vamos tentar entrar assim que voltar.', true)
    return
  }
  el('link').textContent = 'Entrando na sala…'
  joinTimer = setTimeout(() => showError('A sala demorou para responder. Tente novamente ou escaneie o QR da TV.', true), 6000)
}
el('join').onsubmit = event => {
  event.preventDefault()
  entry = { code: code.value.toUpperCase(), name: name.value.trim() }
  join()
}
el('retry').onclick = () => {
  if (online && entry) join()
  else location.reload()
}
el('rename').onclick = () => {
  const form = el('rename-form')
  form.hidden = !form.hidden
  if (!form.hidden) { name.focus(); name.select() }
}
el('rename-form').onsubmit = event => {
  event.preventDefault()
  const value = name.value.trim()
  if (value) wire.send({ type: 'rename', name: value })
}
el('aim').oninput = event => setAim(Number(event.target.value) / 100)
el('power').oninput = event => { el('power-text').textContent = event.target.value + '%' }
const pad = el('gesture-pad')
pad.addEventListener('pointerdown', event => {
  if (!ready || sent || motion || swipe || event.button !== 0) return
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(), aim }
  pad.setPointerCapture(event.pointerId)
  pad.classList.add('dragging')
})
pad.addEventListener('pointermove', event => {
  if (event.pointerId !== swipe?.id || !ready || sent) return
  const dx = event.clientX - swipe.x
  const lift = clamp(swipe.y - event.clientY, 0, 116)
  if (lift > 26 && !swipe.release) swipe.release = { x: event.clientX, aim }
  if (!swipe.release && Math.abs(dx) > 6) setAim(clamp(swipe.aim + dx / 95, -1, 1))
  pad.style.setProperty('--lift', lift * -.30 + 'px')
})
function finishSwipe(event, release) {
  if (event.pointerId !== swipe?.id) return
  const lift = swipe.y - event.clientY
  const duration = Math.max(70, performance.now() - swipe.time)
  const launch = swipe.release || { x: swipe.x, aim: swipe.aim }
  swipe = null
  pad.classList.remove('dragging')
  pad.style.removeProperty('--lift')
  if (!release || lift < 39 || !ready || sent || motion) return
  const spin = curve((event.clientX - launch.x) / 86)
  sendRoll(clamp(.32 + (lift / duration) * .63, .35, 1), spin, launch.aim)
}
pad.addEventListener('pointerup', event => finishSwipe(event, true))
pad.addEventListener('pointercancel', event => finishSwipe(event, false))
pad.addEventListener('lostpointercapture', event => finishSwipe(event, false))
document.addEventListener('contextmenu', event => {
  if (!event.target.closest('input:not([type=range]), a')) event.preventDefault()
})
el('throw').onclick = () => {
  if (ready && !sent && !motion) sendRoll(Number(el('power').value) / 100)
}
const trigger = el('motion-trigger')
trigger.addEventListener('pointerdown', event => {
  if (!motion || !ready || sent || heldPointer !== null || event.button !== 0) return
  event.preventDefault()
  if (armed) disarm()
  heldPointer = event.pointerId
  trigger.setPointerCapture(event.pointerId)
  enableCue()
  el('remote').classList.add('holding')
  holdTimer = setTimeout(arm, 180)
})
function releaseTrigger(event) {
  if (event.pointerId === heldPointer) disarm()
}
trigger.addEventListener('pointerup', event => {
  if (event.pointerId === heldPointer) releaseMotion()
})
for (const type of ['pointercancel', 'lostpointercapture']) {
  trigger.addEventListener(type, releaseTrigger)
}
// Keyboard and assistive technology can activate without maintaining a touch.
trigger.addEventListener('click', event => {
  if (event.detail !== 0) return
  if (armed) releaseMotion()
  else { enableCue(); arm() }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (armed || heldPointer !== null)) disarm()
})
function motionMode(enabled) {
  motion = enabled
  disarm()
  el('mode').textContent = enabled ? 'Controle por movimento' : 'Controle por toque'
  el('motion').setAttribute('aria-pressed', String(enabled))
  el('remote').classList.toggle('using-motion', enabled)
  updatePadHint()
  el('aim').disabled = enabled
  el('gesture-pad').hidden = enabled
  el('throw').hidden = enabled
  el('power-wrap').hidden = enabled
  el('calibrate').hidden = !enabled
  el('motion-action').hidden = !enabled
  el('motion').textContent = enabled ? 'Usar controle por toque' : 'Ativar movimento'
}
el('calibrate').onclick = () => { baseline = lastGamma; setAim(0) }
el('motion').onclick = async () => {
  if (motion) {
    motionMode(false)
    el('motion-note').textContent = ''
    return
  }
  if (!window.isSecureContext) {
    el('motion-note').textContent = 'O navegador exige HTTPS para liberar os sensores. Você pode continuar jogando por toque.'
    return
  }
  const orientation = window.DeviceOrientationEvent
  const acceleration = window.DeviceMotionEvent
  if (!orientation || !acceleration) {
    el('motion-note').textContent = 'Sensores indisponíveis neste navegador. Use o controle por toque.'
    return
  }
  el('motion').disabled = true
  enableCue()
  try {
    const requests = []
    if (typeof acceleration.requestPermission === 'function') requests.push(acceleration.requestPermission())
    if (typeof orientation.requestPermission === 'function' && orientation.requestPermission !== acceleration.requestPermission) {
      requests.push(orientation.requestPermission())
    }
    if (!(await Promise.all(requests)).every(value => value === 'granted')) throw new Error('permission')
    baseline = null
    lastGamma = null
    sensorAt = 0
    const started = performance.now()
    motionMode(true)
    el('motion-note').textContent = 'Incline para mirar. Balance ao ouvir o bip, sentir a vibração ou ver o aviso na TV. Gire o pulso para fazer curva.'
    setTimeout(() => {
      if (motion && (sensorAt < started || lastGamma === null)) {
        motionMode(false)
        el('motion-note').textContent = 'O navegador não enviou dados dos sensores. Confira as permissões ou jogue por toque.'
      }
    }, 3000)
  } catch {
    el('motion-note').textContent = 'Permissão de movimento indisponível. Você pode jogar por toque.'
  } finally {
    el('motion').disabled = false
  }
}
window.addEventListener('deviceorientation', event => {
  if (!motion || !Number.isFinite(event.gamma)) return
  lastGamma = event.gamma
  if (armed || heldPointer !== null) return
  if (baseline === null) baseline = lastGamma
  const value = clamp((lastGamma - baseline) / 33, -1, 1)
  setAim(aim * .68 + value * .32)
})
window.addEventListener('devicemotion', event => {
  if (!motion) return
  const measured = event.acceleration
  const raw = event.accelerationIncludingGravity
  const hasVector = vector => vector && [vector.x, vector.y, vector.z].every(Number.isFinite)
  if (!hasVector(measured) && !hasVector(raw)) return
  sensorAt = performance.now()
  if (!armed || !ready) return
  let force
  if (hasVector(measured)) force = Math.hypot(measured.x, measured.y, measured.z)
  else {
    const samples = [raw.x, raw.y, raw.z]
    if (!gravity) { gravity = samples; return }
    force = Math.hypot(...samples.map((value, i) => value - gravity[i]))
    gravity = gravity.map((value, i) => value * .92 + samples[i] * .08)
  }
  const twist = event.rotationRate?.gamma
  const spin = Number.isFinite(twist) ? twist / 170 :
    lastGamma === null || wristAngle === null ? 0 : (lastGamma - wristAngle) / 39
  const now = performance.now()
  motionSamples.push({ time: now, force, spin })
  while (motionSamples.length && now - motionSamples[0].time > 440) motionSamples.shift()
})
function curve(value) {
  if (Math.abs(value) < .13) return 0
  return Math.sign(value) * clamp((Math.abs(value) - .13) / .87, 0, 1)
}
function releaseMotion() {
  const now = performance.now()
  const recent = motionSamples.filter(sample => now - sample.time <= 380)
  const peak = recent.reduce((strongest, sample) => !strongest || sample.force > strongest.force ? sample : strongest, null)
  const strongSamples = recent.filter(sample => sample.force >= 5.6).length
  if (!armed || now - armedAt < 105 || !peak || (peak.force < 12 && strongSamples < 2)) {
    const attempted = armed
    disarm()
    if (attempted && ready) showTurn('Segure, balance e solte no fim do gesto.', 'ready')
    return
  }
  let weight = 0
  let twist = 0
  for (const sample of recent) {
    const influence = Math.max(0, 1 - (now - sample.time) / 385) * Math.max(1, sample.force)
    weight += influence
    twist += clamp(sample.spin, -1.7, 1.7) * influence
  }
  sendRoll(clamp(.29 + peak.force / 31, .39, 1), curve(twist / weight))
  if (armed) disarm()
}

