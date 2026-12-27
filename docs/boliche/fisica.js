const laneEdge = 1.055
const pinRadius = .145
const ballRadius = .196
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function rackPins() {
  const pins = []
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column <= row; column++) {
      pins.push({
        x: (column - row / 2) * .44, z: 8.25 + row * .385,
        vx: 0, vz: 0, lift: 0, vy: 0, tilt: 0, tilting: 0, heading: 0, spin: 0,
        down: false, cleared: false
      })
    }
  }
  return pins
}

export function guideX(aim, z) {
  return aim * (.38 + (z - .52) * .107)
}

export function createShot(aim, power, spin) {
  const speed = 5.1 + Math.pow(power, 1.12) * 5.4
  return {
    x: guideX(aim, .52), z: .52, vx: aim * .107 * speed, vz: speed,
    power, spin, lift: 0, vy: .24 + .90 * power, angle: 0, gutter: 0,
    elapsed: 0, settling: 0
  }
}

function groundBounce(body, dt, bounce) {
  if (body.lift <= 0 && body.vy <= 0) return
  body.vy -= 13.8 * dt
  body.lift += body.vy * dt
  if (body.lift > 0) return
  body.lift = 0
  body.vy = body.vy < -.78 ? -body.vy * bounce : 0
}

function strikePin(pin, nx, nz, strength, side, onImpact) {
  if (pin.down) {
    pin.spin += side * strength * 2.5
    return
  }
  const direction = Math.atan2(nx, nz)
  if (strength < .67) {
    pin.heading = direction
    pin.tilting += strength * 1.45
    pin.vx *= .30
    pin.vz *= .30
    return
  }
  pin.down = true
  pin.heading = direction
  pin.tilting = Math.max(pin.tilting, 1.7 + strength * .63)
  pin.vy = clamp(strength * .29, .06, 1.5)
  pin.spin = side * (1.1 + strength * .38)
  onImpact(pin, strength)
}

function advanceBall(ball, dt) {
  if (ball.gutter) {
    ball.vx = (ball.gutter * 1.285 - ball.x) * 8
  } else {
    const dryLane = clamp((ball.z - 2.9) / 4.8, 0, 1)
    const grip = dryLane * dryLane * (3 - 2 * dryLane)
    ball.vx += ball.spin * grip * (8.6 - ball.power * 2.55) * dt
  }
  ball.vz *= Math.exp(-(ball.gutter ? .23 : .062) * dt)
  ball.x += ball.vx * dt
  ball.z += ball.vz * dt
  ball.angle += Math.hypot(ball.vx, ball.vz) * dt / ballRadius
  if (!ball.gutter && Math.abs(ball.x) > laneEdge) {
    ball.gutter = Math.sign(ball.x)
    ball.vy = 0
  }
  groundBounce(ball, dt, .28)
}

function advancePin(pin, dt) {
  if (pin.down) {
    groundBounce(pin, dt, .24)
    pin.tilting += Math.sin(pin.tilt + .15) * 23 * dt
    pin.tilt += pin.tilting * dt
    if (pin.tilt >= Math.PI / 2) {
      pin.tilt = Math.PI / 2
      pin.tilting = pin.tilting > 1.1 ? pin.tilting * -.22 : 0
      if (pin.tilting) pin.vy = Math.max(pin.vy, -.08 * pin.tilting)
    }
    pin.heading += pin.spin * dt
    pin.spin *= Math.exp(-3.4 * dt)
  } else {
    pin.tilting += -pin.tilt * 95 * dt
    pin.tilting *= Math.exp(-7 * dt)
    pin.tilt = clamp(pin.tilt + pin.tilting * dt, -.25, .25)
  }
  pin.x += pin.vx * dt
  pin.z += pin.vz * dt
  const drag = Math.exp(-(pin.down ? 2.5 : 10) * dt)
  pin.vx *= drag
  pin.vz *= drag
  if (Math.abs(pin.x) > 1.37) {
    pin.x = Math.sign(pin.x) * 1.37
    pin.vx *= -.33
    pin.spin += pin.vz * .65
  }
  if (pin.z > 10.69) {
    pin.z = 10.69
    pin.vz *= -.29
  }
}

function ballContact(ball, pin, onImpact) {
  const dx = pin.x - ball.x
  const dz = pin.z - ball.z
  const distance = Math.hypot(dx, dz)
  if (distance >= ballRadius + pinRadius || distance < .00001) return
  const nx = dx / distance
  const nz = dz / distance
  const approach = (ball.vx - pin.vx) * nx + (ball.vz - pin.vz) * nz
  if (approach <= 0) return
  const impulse = approach * .91
  ball.vx -= impulse * nx * .20
  ball.vz -= impulse * nz * .20
  pin.vx += impulse * nx
  pin.vz += impulse * nz
  // A glancing hit transfers some of the ball's side rotation to the pin.
  const tangent = ball.spin * .46 + (-ball.vx * nz + ball.vz * nx) * .10
  pin.vx -= tangent * nz
  pin.vz += tangent * nx
  strikePin(pin, nx, nz, impulse, tangent, onImpact)
}

function pinContact(a, b, onImpact) {
  // A tilted pin can reach its neighbor with its neck as well as its base.
  const reachA = a.down ? Math.sin(a.tilt) * .14 : 0
  const reachB = b.down ? Math.sin(b.tilt) * .14 : 0
  const dx = b.x + Math.sin(b.heading) * reachB - a.x - Math.sin(a.heading) * reachA
  const dz = b.z + Math.cos(b.heading) * reachB - a.z - Math.cos(a.heading) * reachA
  const distance = Math.hypot(dx, dz)
  const contact = pinRadius * 2 + (reachA + reachB) * .54
  if (distance >= contact || distance < .00001) return
  const nx = dx / distance
  const nz = dz / distance
  const avx = a.vx + Math.sin(a.heading) * a.tilting * reachA
  const avz = a.vz + Math.cos(a.heading) * a.tilting * reachA
  const bvx = b.vx + Math.sin(b.heading) * b.tilting * reachB
  const bvz = b.vz + Math.cos(b.heading) * b.tilting * reachB
  const approach = (avx - bvx) * nx + (avz - bvz) * nz
  const separation = (contact - distance) * .25
  if (a.down) { a.x -= nx * separation; a.z -= nz * separation }
  if (b.down) { b.x += nx * separation; b.z += nz * separation }
  if (approach <= 0) return
  const impulse = approach * .70
  a.vx -= impulse * nx
  a.vz -= impulse * nz
  b.vx += impulse * nx
  b.vz += impulse * nz
  strikePin(a, -nx, -nz, impulse, nz * -.5, onImpact)
  strikePin(b, nx, nz, impulse, nz * .5, onImpact)
}

export function advanceShot(ball, pins, dt, onImpact) {
  ball.elapsed += dt
  advanceBall(ball, dt)
  for (const pin of pins) {
    if (pin.cleared) continue
    advancePin(pin, dt)
    if (!ball.gutter && ball.lift < .19) ballContact(ball, pin, onImpact)
  }
  for (let a = 0; a < pins.length - 1; a++) {
    if (pins[a].cleared) continue
    for (let b = a + 1; b < pins.length; b++) {
      if (pins[b].cleared || (!pins[a].down && !pins[b].down)) continue
      pinContact(pins[a], pins[b], onImpact)
    }
  }
  if (ball.z > 10.65 || (ball.z > 7.9 && ball.vz < .35) || ball.elapsed > 3.3) ball.settling += dt
  return ball.settling > .89
}
