import { advanceShot, createShot, guideX, rackPins } from './fisica.js'

export function createLane(canvas) {
  let ctx = canvas.getContext('2d')
  let pins = []
  let ball
  let aim = 0
  let shownAim = 0
  let rolling
  let waitingForRack = false
  let sparks = []
  let last = 0
  let accumulated = 0
  let assists = true
  let zoom = 1
  let shake = 0
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  function point(x, z, height = 0) {
    const size = 1 / (1 + z * 0.36)
    return [580 + x * 290 * size, 108 + (492 - 290 * height) * size, size]
  }
  function polygon(points, fill) {
    ctx.beginPath()
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  function stripe(x1, x2, z1, z2, color) {
    polygon([point(x1, z1), point(x2, z1), point(x2, z2), point(x1, z2)], color)
  }
  function ellipse(x, y, w, h, color) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  function background() {
    const gradient = ctx.createLinearGradient(0, 0, 0, 620)
    gradient.addColorStop(0, '#1c132f')
    gradient.addColorStop(.35, '#42305f')
    gradient.addColorStop(.65, '#241831')
    gradient.addColorStop(1, '#100d1d')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 1160, 620)
    const ambient = ctx.createRadialGradient(580, 123, 18, 580, 123, 580)
    ambient.addColorStop(0, '#d17fff59')
    ambient.addColorStop(.45, '#a84fee28')
    ambient.addColorStop(1, '#150d2800')
    ctx.fillStyle = ambient
    ctx.fillRect(0, 0, 1160, 440)
    for (let x = 0; x < 1160; x += 11) {
      ctx.fillStyle = '#100b1d43'
      ctx.fillRect(x, 0, 3, 237)
      ctx.fillStyle = '#fff4ff0a'
      ctx.fillRect(x + 3, 0, 1, 237)
    }
    ctx.fillStyle = '#150f28'
    ctx.fillRect(0, 222, 1160, 13)
    const floor = ctx.createLinearGradient(0, 225, 0, 620)
    floor.addColorStop(0, '#3e2b52')
    floor.addColorStop(1, '#14101f')
    ctx.fillStyle = floor
    ctx.fillRect(0, 235, 1160, 385)
    for (const side of [-1, 1]) {
      const light = side === 1 ? '#ff8fba' : '#8aedef'
      stripe(side * 1.72, side * 3.15, 0, 11, '#745271')
      stripe(side * 1.86, side * 3.02, 0, 11, '#57405c')
      for (let i = 0; i < 9; i++) {
        const edge = side * (1.9 + i * .12)
        stripe(edge, edge + .008, 0, 11, '#d7a6a435')
      }
      stripe(side * 1.68, side * 1.73, 0, 11, '#c27cb072')
      ctx.save()
      ctx.translate(580 + side * 324, 142)
      ctx.rotate(side * .10)
      ctx.shadowColor = '#100920'
      ctx.shadowBlur = 22
      ctx.shadowOffsetY = 9
      ctx.fillStyle = '#251b39'
      ctx.beginPath()
      ctx.roundRect(-102, -55, 204, 110, 14)
      ctx.fill()
      ctx.shadowOffsetY = 0
      ctx.shadowColor = light
      ctx.shadowBlur = 17
      ctx.strokeStyle = light
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.fillStyle = light
      ctx.textAlign = 'center'
      ctx.font = '800 22px Trebuchet MS, sans-serif'
      ctx.fillText(side === -1 ? 'STRIKE' : 'SPARE', 0, 8)
      ctx.globalAlpha = .55
      for (const offset of [-72, 72]) ellipse(offset, 1, 3, 3, light)
      ctx.restore()
    }
    const pit = ctx.createLinearGradient(0, 121, 0, 242)
    pit.addColorStop(0, '#090715')
    pit.addColorStop(1, '#2d2042')
    ctx.fillStyle = pit
    ctx.beginPath()
    ctx.roundRect(459, 122, 242, 115, [17, 17, 0, 0])
    ctx.fill()
    ctx.strokeStyle = '#7e6298'
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.fillStyle = '#dbc4f0'
    ctx.fillRect(501, 143, 158, 2)
    ctx.fillStyle = '#fff0bd'
    ctx.textAlign = 'center'
    ctx.font = '900 39px Trebuchet MS, sans-serif'
    ctx.shadowBlur = 23
    ctx.shadowColor = '#ff7fb0'
    ctx.fillText('BOLICHE', 580, 97)
    ctx.shadowBlur = 0
    for (const side of [-1, 1]) {
      stripe(side * 1.17, side * 1.46, 0, 11, '#140f2b')
      stripe(side * 1.22, side * 1.26, 0, 11, '#493452')
      stripe(side * 1.36, side * 1.43, 0, 11, '#6a547d')
      const light = side === 1 ? '#fb89b4' : '#7cefef'
      ctx.shadowColor = light
      ctx.shadowBlur = 13
      stripe(side * 1.43, side * 1.45, 0, 11, light)
      ctx.shadowBlur = 0
    }
    stripe(-1.17, 1.17, 0, 11, '#ffbc78')
    for (let i = 0; i < 12; i++) {
      const x = -1.17 + i * .195
      stripe(x, x + .194, 0, 11, ['#d48c5e', '#e4a36e', '#d69765', '#edb684'][i % 4])
      for (let j = 0; j < 5; j++) {
        const z = .41 + (j * 1.94 + i * .56) % 9.7
        stripe(x + .002, x + .193, z, z + .023, '#80443575')
      }
      for (let j = 0; j < 31; j++) {
        const grainX = x + .018 + ((i * 17 + j * 29) % 97) * .00165
        const grainZ = ((i * 97 + j * 47) % 257) / 25
        stripe(grainX, grainX + .0025, grainZ, grainZ + .26 + (j % 7) * .12,
          j % 3 ? '#81432c30' : '#ffe0a344')
      }
    }
    const varnish = ctx.createLinearGradient(0, 190, 0, 610)
    varnish.addColorStop(0, '#1a0d395e')
    varnish.addColorStop(.10, '#fff1c791')
    varnish.addColorStop(.32, '#ffcb9b1f')
    varnish.addColorStop(.66, '#fff0bd46')
    varnish.addColorStop(1, '#3d183240')
    stripe(-1.17, 1.17, 0, 11, varnish)
    stripe(-1.17, 1.17, 10.4, 11, '#664058')
    stripe(-1.17, 1.17, .25, .29, '#8e444c')
  }
  const scene = document.createElement('canvas')
  scene.width = canvas.width
  scene.height = canvas.height
  const screen = ctx
  ctx = scene.getContext('2d')
  background()
  ctx = screen
  // A revolved profile gives each pin volume from its base to its head.
  const pinProfile = [
    [0, .062], [.022, .080], [.071, .100], [.124, .104], [.175, .092], [.224, .069],
    [.268, .050], [.283, .045], [.298, .043], [.313, .042], [.330, .043], [.351, .049],
    [.380, .065], [.417, .069], [.454, .058], [.483, .032], [.495, .002]
  ]
  const ringSegments = 12
  const ringAngles = Array.from({ length: ringSegments }, (_, segment) => {
    const angle = segment * Math.PI * 2 / ringSegments
    return [Math.cos(angle), Math.sin(angle)]
  })
  const pinColors = {
    shell: ['#9684ad', '#beaec7', '#ddcde0', '#f8e6e6', '#fff6e9', '#fffdf3'],
    stripe: ['#8d2f62', '#af3168', '#cc4876', '#e75f87', '#fa7399', '#fc9cb3']
  }
  function drawPin(pin) {
    const headingX = Math.sin(pin.heading)
    const headingZ = Math.cos(pin.heading)
    const bend = Math.sin(pin.tilt)
    const upright = Math.cos(pin.tilt)
    const height = .2475 * upright + .082 * Math.abs(bend) + pin.lift
    const [x, y, size] = point(pin.x, pin.z)
    const [endX, endY] = point(pin.x + headingX * .21, pin.z + headingZ * .21)
    ctx.save()
    ctx.translate(x + 2, y + 1)
    ctx.rotate(Math.atan2(endY - y, endX - x))
    ctx.globalAlpha = Math.max(.25, 1 - pin.lift * 1.3)
    ellipse(0, 0, (34 + 39 * Math.abs(bend)) * size, 9 * size, '#2f1d395d')
    ctx.restore()

    const rings = pinProfile.map(([length, radius]) => ringAngles.map(([cos, sin]) => {
      const along = (length - .2475) * bend + sin * radius * upright
      const cross = cos * radius
      const z = pin.z + headingZ * along - headingX * cross
      const projected = point(pin.x + headingX * along + headingZ * cross,
        z, height + (length - .2475) * upright - sin * radius * bend)
      return { projected, z }
    }))
    const faces = []
    const capFacing = -pin.x * headingX * bend + (1.7 - height) * upright - (2.78 + pin.z) * headingZ * bend
    if (Math.abs(capFacing) > .01) {
      const cap = capFacing < 0 ? rings[0] : rings.at(-1)
      faces.push({
        corners: cap, depth: cap.reduce((sum, corner) => sum + corner.z, 0) / cap.length,
        color: capFacing < 0 ? '#bc9dab' : '#fbf0e7'
      })
    }
    for (let row = 0; row < rings.length - 1; row++) {
      const colors = row === 7 || row === 9 ? pinColors.stripe : pinColors.shell
      const slope = (pinProfile[row + 1][1] - pinProfile[row][1]) /
        (pinProfile[row + 1][0] - pinProfile[row][0])
      for (let side = 0; side < ringSegments; side++) {
        const next = (side + 1) % ringSegments
        const corners = [rings[row][side], rings[row][next], rings[row + 1][next], rings[row + 1][side]]
        const angle = (side + .5) * Math.PI * 2 / ringSegments
        const across = Math.cos(angle)
        const along = Math.sin(angle)
        const axisNormal = along * upright - slope * bend
        const normalX = headingZ * across + headingX * axisNormal
        const normalY = -bend * along - slope * upright
        const normalZ = -headingX * across + headingZ * axisNormal
        if (-pin.x * normalX + (1.7 - height) * normalY - (2.78 + pin.z) * normalZ < -.15) continue
        const light = 3.15 - normalX * 1.25 + normalY * 1.35 - normalZ * .88
        const color = colors[Math.max(0, Math.min(5, Math.round(light)))]
        faces.push({ corners, depth: corners.reduce((sum, corner) => sum + corner.z, 0) / corners.length, color })
      }
    }
    faces.sort((a, b) => b.depth - a.depth)
    for (const face of faces) {
      polygon(face.corners.map(corner => corner.projected), face.color)
      ctx.strokeStyle = face.color
      ctx.lineWidth = .56
      ctx.stroke()
    }
  }
  function drawBall(current) {
    const [x, y, size] = point(current.x, current.z)
    const radius = 56.8 * size
    const lift = (current.lift || 0) * 290 * size
    const gutter = current.gutter ? Math.max(0, Math.abs(current.x) - 1.05) * 80 * size : 0
    const centerY = y - radius - lift + gutter
    const reflection = ctx.createLinearGradient(0, y, 0, y + radius * .46)
    reflection.addColorStop(0, '#fa76b96b')
    reflection.addColorStop(1, '#fa76b900')
    ellipse(x, y + radius * .19, radius * .84, radius * .24, reflection)
    ellipse(x + 5 * size, y, radius * 1.19, radius * .21, '#4b223981')
    const gradient = ctx.createRadialGradient(x - radius * .33, centerY - radius * .43, 0, x, centerY, radius)
    gradient.addColorStop(0, '#ffc5e3')
    gradient.addColorStop(.36, '#f88ab8')
    gradient.addColorStop(.66, '#df508e')
    gradient.addColorStop(.88, '#a43480')
    gradient.addColorStop(1, '#5c265f')
    ellipse(x, centerY, radius, radius, gradient)
    ctx.save()
    ctx.translate(x, centerY)
    ctx.rotate(-.28 + (current.spin || 0) * Math.min(.24, (current.angle || 0) * .02))
    for (const [offset, latitude] of [[-.30, -.30], [.03, -.39], [-.12, -.08]]) {
      const angle = latitude + (current.angle || 0)
      const facing = Math.cos(angle)
      if (facing < .13) continue
      ellipse(radius * offset, radius * Math.sin(angle) * .89,
        radius * .10, radius * .115 * facing, '#56204e')
    }
    ctx.restore()
  }
  function impact(pin, strength) {
    shake = Math.min(4, shake + strength * .35)
    const [x, y] = point(pin.x, pin.z)
    for (let i = 0; i < Math.min(6, strength * 2); i++) {
      sparks.push({ x, y: y - 12, vx: (Math.random() - .5) * 120, vy: -30 - Math.random() * 80, age: 0 })
    }
  }
  function step(dt) {
    if (!rolling) return
    if (advanceShot(ball, pins, dt, impact)) {
      const { previous, resolve } = rolling
      const fallen = pins.filter(pin => pin.down).length
      rolling = null
      ball = null
      waitingForRack = true
      resolve(fallen - previous)
    }
  }
  function render(time) {
    const dt = last ? Math.min(.042, (time - last) / 1000) : 0
    last = time
    const interval = 1 / 180
    accumulated += dt
    while (accumulated >= interval) {
      step(interval)
      accumulated -= interval
    }
    shownAim += (aim - shownAim) * Math.min(1, dt * 11)
    const depth = ball ? Math.max(0, Math.min(1, (ball.z - 4.9) / 3.55)) : 0
    const goal = reduceMotion.matches ? 1 : 1 + depth * .13
    zoom += (goal - zoom) * Math.min(1, dt * 5)
    shake *= Math.exp(-10 * dt)
    const bump = reduceMotion.matches ? 0 : shake
    if (bump) ctx.drawImage(scene, 0, 0)
    ctx.save()
    ctx.translate(580 + Math.sin(time * .09) * bump, 210 + Math.cos(time * .11) * bump)
    ctx.scale(zoom, zoom)
    ctx.translate(-580, -210)
    ctx.drawImage(scene, 0, 0)
    if (assists && !ball && !waitingForRack) {
      for (let i = -3; i <= 3; i++) {
        const x = i * .255
        const z = 2.4 - Math.abs(i) * .20
        polygon([point(x - .037, z), point(x + .037, z), point(x, z + .25)], '#a1535d')
      }
      for (let i = 0; i < 11; i++) {
        const z = 1 + i * .57
        const [x, y, size] = point(guideX(shownAim, z), z)
        ellipse(x, y, 7 * size, 4 * size, '#fff6d2bb')
      }
    }
    const pieces = pins.filter(pin => !pin.cleared)
      .map(pin => ({ z: pin.z, draw: () => drawPin(pin) }))
    const visibleBall = ball || { x: guideX(shownAim, .52), z: .52 }
    if (!waitingForRack && visibleBall.z < 10.9) {
      pieces.push({ z: visibleBall.z, draw: () => drawBall(visibleBall) })
    }
    pieces.sort((a, b) => b.z - a.z).forEach(piece => piece.draw())
    sparks = sparks.filter(spark => spark.age < .6)
    for (const spark of sparks) {
      spark.x += spark.vx * dt
      spark.y += spark.vy * dt
      spark.vy += 180 * dt
      spark.age += dt
      ctx.globalAlpha = Math.max(0, 1 - spark.age / .6)
      ellipse(spark.x, spark.y, 2.5, 2.5, '#ffe982')
    }
    ctx.globalAlpha = 1
    ctx.restore()
    requestAnimationFrame(render)
  }
  pins = rackPins()
  requestAnimationFrame(render)
  return {
    aim(value) { aim = value },
    assist(enabled) { assists = enabled },
    standing() { return pins.map(pin => !pin.down) },
    reset() {
      rolling?.resolve(0)
      rolling = null
      waitingForRack = false
      pins = rackPins()
      aim = shownAim = 0
      ball = null
      sparks = []
      shake = 0
    },
    clearFallen() {
      pins.forEach(pin => { if (pin.down) pin.cleared = true })
      waitingForRack = false
    },
    roll(value, power, spin = 0) {
      const previous = pins.filter(pin => pin.down).length
      ball = createShot(value, power, spin)
      return new Promise(resolve => { rolling = { previous, resolve } })
    }
  }
}

