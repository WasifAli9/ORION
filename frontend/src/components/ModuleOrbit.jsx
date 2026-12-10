import { useEffect, useRef, useState } from 'react'
import { business } from '../config'

const PARTS = [
  { k: 'web', name: 'orbitWeb', body: 'orbitWebBody', big: true, chat: true },
  { k: 'phone', name: 'orbitPhone', body: 'orbitPhoneBody', big: true, tel: true },
  { k: 'knowledge', name: 'orbitKnowledge', body: 'orbitKnowledgeBody', big: true, href: '#how' },
  { k: 'check', name: 'orbitCheck', body: 'orbitCheckBody', href: '#how' },
  { k: 'human', name: 'orbitHuman', body: 'orbitHumanBody', href: '#support' },
  { k: 'lang', name: 'orbitLang', body: 'orbitLangBody', href: '#top' },
  { k: 'docs', name: 'orbitDocs', body: 'orbitDocsBody', href: '#how' },
  { k: 'abstain', name: 'orbitAbstain', body: 'orbitAbstainBody', href: '#how' },
  { k: 'sample', name: 'orbitSample', body: 'orbitSampleBody', href: '#trust' },
  { k: 'privacy', name: 'orbitPrivacy', body: 'orbitPrivacyBody', href: '#trust' },
]

const INCLINATION = [0.06, -0.14, 0.11, -0.07, 0.17, -0.12, 0.08, -0.04, 0.13, -0.09]

function makeBodies() {
  return PARTS.map((part, index) => ({
    ...part,
    r: 0.56 + index * (0.42 / (PARTS.length - 1)),
    inc: INCLINATION[index],
    node: index * 0.8,
    sp: 0.42 / Math.pow(1 + index * 0.55, 1.15),
    th: index * 2.1 + 0.4,
    sparks: [],
  }))
}

function orbitPoint(body, theta) {
  let x = body.r * Math.cos(theta)
  let y = 0
  let z = body.r * Math.sin(theta)
  const cosine = Math.cos(body.inc)
  const sine = Math.sin(body.inc)
  y = -z * sine
  z *= cosine
  const nodeCos = Math.cos(body.node)
  const nodeSin = Math.sin(body.node)
  const nextX = x * nodeCos + z * nodeSin
  z = -x * nodeSin + z * nodeCos
  return [nextX, y, z]
}

function sceneScale(width, height, pitch) {
  const reach = 0.96
  const depth = 3.2
  const tilt = Math.abs(Math.sin(pitch))
  const widthScale = depth / (depth - reach * 0.25)
  const heightScale = depth / (depth - reach * Math.cos(pitch) * 0.95)
  const margin = width < 700 ? 18 : 72
  const above = height * 0.5 - 36
  const below = height * 0.5 - 18
  return Math.max(
    70,
    Math.min(
      (width / 2 - margin) / (reach * widthScale),
      below / (reach * tilt * heightScale + 0.08),
      above / Math.max(reach * tilt * heightScale + 0.08, 0.36 * Math.cos(pitch) + 0.02),
    ),
  )
}

function project(x, y, z, view) {
  const yawCos = Math.cos(view.yaw)
  const yawSin = Math.sin(view.yaw)
  let flatX = x * yawCos + z * yawSin
  let flatZ = -x * yawSin + z * yawCos
  const pitchCos = Math.cos(view.pitch)
  const pitchSin = Math.sin(view.pitch)
  const flatY = y * pitchCos - flatZ * pitchSin
  flatZ = y * pitchSin + flatZ * pitchCos
  const depth = 3.2
  const perspective = depth / (depth + flatZ)
  return {
    x: view.cx + flatX * view.scale * perspective,
    y: view.cy + flatY * view.scale * perspective,
    z: flatZ,
    k: perspective,
  }
}

function drawRing(ctx, view, body, side) {
  const steps = 180
  let previous = project(...orbitPoint(body, 0), view)
  ctx.lineWidth = 1
  for (let step = 1; step <= steps; step += 1) {
    const theta = (step / steps) * Math.PI * 2
    const point = project(...orbitPoint(body, theta), view)
    const depth = (point.z + previous.z) / 2
    const onThisSide = (side < 0 && depth > 0) || (side > 0 && depth <= 0)
    if (onThisSide) {
      const lit = view.lit === body.k
      const dark = document.documentElement.classList.contains('dark')
      let alpha = lit ? 0.72 : body.big ? 0.48 : dark ? 0.22 : 0.28
      if (depth > 0) alpha *= 0.65
      const gap = ((body.th - theta) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)
      if (gap < 0.9) alpha += (1 - gap / 0.9) * (body.big ? 0.5 : 0.35)
      ctx.strokeStyle = body.big
        ? `rgba(255,199,102,${alpha})`
        : lit
          ? dark
            ? `rgba(236,227,208,${alpha})`
            : `rgba(1,55,101,${alpha})`
          : dark
            ? `rgba(200,210,220,${alpha})`
            : `rgba(48,68,91,${alpha})`
      ctx.beginPath()
      ctx.moveTo(previous.x, previous.y)
      ctx.lineTo(point.x, point.y)
      ctx.stroke()
    }
    previous = point
  }
}

function drawPlanet(ctx, view, body, point, sun) {
  const base = view.w < 700 ? 6.5 : 10
  const radius = base * Math.max(0.8, Math.min(1.2, point.k))
  const dx = sun.x - point.x
  const dy = sun.y - point.y
  const length = Math.hypot(dx, dy) || 1
  const glow = ctx.createRadialGradient(
    point.x + (dx / length) * radius * 0.5,
    point.y + (dy / length) * radius * 0.5,
    radius * 0.1,
    point.x,
    point.y,
    radius,
  )
  if (body.big) {
    glow.addColorStop(0, '#ffe9c2')
    glow.addColorStop(0.5, '#e8901a')
    glow.addColorStop(1, '#3a2208')
  } else {
    glow.addColorStop(0, '#f2f2f0')
    glow.addColorStop(0.55, '#7c848d')
    glow.addColorStop(1, '#1c2026')
  }
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(point.x, point.y, radius, 0, Math.PI * 2)
  ctx.fill()
  const halo = ctx.createRadialGradient(point.x, point.y, radius * 0.8, point.x, point.y, radius * 2.6)
  halo.addColorStop(0, 'rgba(207,226,243,0.18)')
  halo.addColorStop(1, 'rgba(207,226,243,0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(point.x, point.y, radius * 2.6, 0, Math.PI * 2)
  ctx.fill()
  const lit = view.lit === body.k
  const dark = document.documentElement.classList.contains('dark')
  ctx.strokeStyle = lit
    ? 'rgba(180,154,102,0.95)'
    : dark
      ? 'rgba(207,226,243,0.45)'
      : 'rgba(1,55,101,0.4)'
  ctx.lineWidth = 1.25
  ctx.beginPath()
  ctx.arc(point.x, point.y, radius + 4.5, 0, Math.PI * 2)
  ctx.stroke()
  if (view.w >= 700 && !body.hide) {
    const direction = point.x < view.cx ? -1 : 1
    const dark = document.documentElement.classList.contains('dark')
    ctx.strokeStyle = dark ? 'rgba(232,228,218,0.4)' : 'rgba(23,38,61,0.35)'
    ctx.beginPath()
    ctx.moveTo(point.x + direction * radius * 0.8, point.y - radius * 0.8)
    ctx.lineTo(point.x + direction * 24, point.y - 30)
    ctx.lineTo(point.x + direction * 34, point.y - 30)
    ctx.stroke()
  }
}

function drawSparks(ctx, view, body, point, sun, dt) {
  if (!view.reduce && Math.random() < dt * (body.big ? 1.6 : 0.55)) body.sparks.push(0)
  body.sparks = body.sparks.filter((value) => value < 1)
  body.sparks.forEach((value, index) => {
    const travel = value + dt * (body.big ? 0.9 : 0.55)
    body.sparks[index] = travel
    const alpha = Math.sin(travel * Math.PI) * (view.lit === body.k ? 0.95 : 0.5)
    const x = point.x + (sun.x - point.x) * travel
    const y = point.y + (sun.y - point.y) * travel
    const tail = Math.max(0, travel - 0.08)
    ctx.strokeStyle = body.big ? `rgba(255,199,102,${alpha})` : `rgba(236,227,208,${alpha})`
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(point.x + (sun.x - point.x) * tail, point.y + (sun.y - point.y) * tail)
    ctx.lineTo(x, y)
    ctx.stroke()
  })
}

function clearBlack(image) {
  const board = document.createElement('canvas')
  board.width = image.naturalWidth
  board.height = image.naturalHeight
  const pen = board.getContext('2d', { willReadFrequently: true })
  pen.drawImage(image, 0, 0)
  const frame = pen.getImageData(0, 0, board.width, board.height)
  const { data } = frame
  for (let index = 0; index < data.length; index += 4) {
    const bright = Math.max(data[index], data[index + 1], data[index + 2])
    if (bright < 10) data[index + 3] = 0
    else if (bright < 22) data[index + 3] = Math.round(((bright - 10) / 12) * 255)
  }
  pen.putImageData(frame, 0, 0)
  return board
}

function markSize(view, center) {
  const source = view.mark
  if (!source?.width) return null
  const dark = document.documentElement.classList.contains('dark')
  const height = dark
    ? Math.min(view.h * 0.18, Math.max(72, view.scale * 0.26 * center.k))
    : Math.min(view.h * 0.28, Math.max(96, view.scale * 0.38 * center.k))
  return { width: height * (source.width / source.height), height }
}

function drawSpherePlate(ctx, cx, cy, radius) {
  const hx = cx - radius * 0.32
  const hy = cy - radius * 0.38

  const body = ctx.createRadialGradient(hx, hy, radius * 0.05, cx + radius * 0.12, cy + radius * 0.18, radius)
  body.addColorStop(0, 'rgba(255,252,245,1)')
  body.addColorStop(0.28, 'rgba(242,236,224,0.98)')
  body.addColorStop(0.62, 'rgba(214,200,172,0.96)')
  body.addColorStop(0.86, 'rgba(156,138,108,0.94)')
  body.addColorStop(1, 'rgba(92,78,58,0.9)')
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()

  const gloss = ctx.createRadialGradient(hx, hy, 0, hx, hy, radius * 0.55)
  gloss.addColorStop(0, 'rgba(255,255,255,0.72)')
  gloss.addColorStop(0.35, 'rgba(255,255,255,0.22)')
  gloss.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gloss
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()

  const rim = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius)
  rim.addColorStop(0, 'rgba(255,255,255,0)')
  rim.addColorStop(0.7, 'rgba(255,255,255,0)')
  rim.addColorStop(0.9, 'rgba(232,214,176,0.35)')
  rim.addColorStop(1, 'rgba(120,98,68,0.55)')
  ctx.fillStyle = rim
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(180,154,102,0.4)'
  ctx.lineWidth = 1.25
  ctx.beginPath()
  ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2)
  ctx.stroke()
}

function drawCore(ctx, view, front) {
  const center = project(0, 0, 0, view)
  const size = markSize(view, center)
  const glowRadius = size ? Math.max(size.width, size.height) * 0.55 : view.scale * 0.28
  const dark = document.documentElement.classList.contains('dark')
  if (!front) {
    const glow = ctx.createRadialGradient(center.x, center.y, glowRadius * 0.12, center.x, center.y, glowRadius)
    glow.addColorStop(0, dark ? 'rgba(245,165,36,0.28)' : 'rgba(245,165,36,0.2)')
    glow.addColorStop(0.5, dark ? 'rgba(180,154,102,0.12)' : 'rgba(180,154,102,0.07)')
    glow.addColorStop(1, 'rgba(245,165,36,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(center.x, center.y, glowRadius, 0, Math.PI * 2)
    ctx.fill()
  } else if (size) {
    if (dark) {
      const radius = Math.max(size.width, size.height) * 0.48
      drawSpherePlate(ctx, center.x, center.y, radius)
    }
    ctx.drawImage(view.mark, center.x - size.width / 2, center.y - size.height / 2, size.width, size.height)
  }
  const box = size
    ? { x: center.x - size.width / 2, y: center.y - size.height / 2, w: size.width, h: size.height }
    : { x: center.x - 48, y: center.y - 48, w: 96, h: 96 }
  return { ...center, box }
}

function paint(ctx, view, dt) {
  ctx.clearRect(0, 0, view.w, view.h)
  view.bodies.forEach((body) => drawRing(ctx, view, body, -1))
  const points = view.bodies.map((body) => ({ body, point: project(...orbitPoint(body, body.th), view) }))
  const behind = points.filter((item) => item.point.z > 0).sort((a, b) => b.point.z - a.point.z)
  const front = points.filter((item) => item.point.z <= 0).sort((a, b) => b.point.z - a.point.z)
  const sun = drawCore(ctx, view, false)
  behind.forEach(({ body, point }) => {
    drawSparks(ctx, view, body, point, sun, dt)
    drawPlanet(ctx, view, body, point, sun)
  })
  view.bodies.forEach((body) => drawRing(ctx, view, body, 1))
  front.forEach(({ body, point }) => {
    drawSparks(ctx, view, body, point, sun, dt)
    drawPlanet(ctx, view, body, point, sun)
  })
  drawCore(ctx, view, true)
  return { points, sun }
}

function clock(ms) {
  const total = Math.floor(ms / 1000)
  const hours = String(Math.floor(total / 3600)).padStart(2, '0')
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const seconds = String(total % 60).padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

function degrees(radians) {
  const value = ((radians * 180) / Math.PI) % 360
  return value < 0 ? value + 360 : value
}

export default function ModuleOrbit({ t, onOpenChat }) {
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const sunRef = useRef(null)
  const planetRefs = useRef({})
  const yawReadout = useRef(null)
  const pitchReadout = useRef(null)
  const timeReadout = useRef(null)
  const [selected, setSelected] = useState(null)
  const selectedRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    selectedRef.current = selected
  }, [selected])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return undefined
    const ctx = canvas.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const logo = new Image()
    logo.src = '/logo.webp'
    const bodies = makeBodies()
    const view = {
      w: 0,
      h: 0,
      yaw: 0.35,
      pitch: reduce ? 0.42 : 1.05,
      bodies,
      lit: null,
      reduce,
      logo,
      mark: null,
      scale: 80,
      cx: 0,
      cy: 0,
    }
    const intro = reduce ? null : { start: performance.now(), yaw0: view.yaw - 2.2, yaw1: view.yaw, pitch0: 1.05, pitch1: 0.42 }
    let drag = null
    let frame = 0
    let last = performance.now()
    const started = performance.now()

    const resize = () => {
      const rect = stage.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      view.w = rect.width
      view.h = rect.height
      canvas.width = Math.max(1, Math.floor(rect.width * ratio))
      canvas.height = Math.max(1, Math.floor(rect.height * ratio))
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    const onPointerDown = (event) => {
      if (event.target.closest('button, a')) return
      drag = { x: event.clientX, y: event.clientY, yaw: view.yaw, pitch: view.pitch }
      setDragging(true)
      stage.setPointerCapture(event.pointerId)
    }
    const onPointerMove = (event) => {
      if (!drag) return
      view.yaw = drag.yaw + (event.clientX - drag.x) * 0.006
      if (event.pointerType !== 'touch') {
        view.pitch = Math.max(0.12, Math.min(1.05, drag.pitch + (event.clientY - drag.y) * 0.004))
      }
    }
    const onPointerUp = () => {
      drag = null
      setDragging(false)
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      view.lit = selectedRef.current
      view.scale = sceneScale(view.w, view.h, view.pitch)
      view.cx = view.w / 2
      view.cy = view.h * 0.5
      if (!reduce && !drag) {
        const slow = view.lit ? 0.18 : 1
        bodies.forEach((body) => {
          body.th += body.sp * dt * slow
        })
        view.yaw += 0.02 * dt * slow
      }
      if (intro && !intro.done) {
        const progress = Math.min(1, (now - intro.start) / 3400)
        const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - ((-2 * progress + 2) ** 3) / 2
        view.pitch = intro.pitch0 + (intro.pitch1 - intro.pitch0) * eased
        view.yaw = intro.yaw0 + (intro.yaw1 + ((now - intro.start) / 1000) * 0.02 - intro.yaw0) * eased
        if (progress >= 1) intro.done = true
      }
      const { points, sun } = paint(ctx, view, dt)
      const placed = []
      const coreBox = sun.box
      const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
      ;[...points]
        .sort((a, b) => Number(b.body.big) - Number(a.body.big) || a.point.z - b.point.z)
        .forEach(({ body, point }) => {
          const node = planetRefs.current[body.k]
          if (!node) return
          const behind = point.z > 0
          const label = node.querySelector('.galaxy-label')
          const width = label?.offsetWidth || 120
          const height = label?.offsetHeight || 36
          const order = point.x < view.cx ? ['l', 'r'] : ['r', 'l']
          let side = null
          order.forEach((candidate) => {
            if (side) return
            const box = candidate === 'r'
              ? { x: point.x + 22, y: point.y - height - 4, w: width, h: height }
              : { x: point.x - 22 - width, y: point.y - height - 4, w: width, h: height }
            const inside = box.x > 6 && box.y > 6 && box.x + box.w < view.w - 6 && box.y + box.h < view.h - 48
            if (inside && !hits(box, coreBox) && !placed.some((item) => hits(box, item))) {
              side = candidate
              placed.push(box)
            }
          })
          body.hide = side === null
          node.style.transform = `translate(${point.x}px, ${point.y}px)`
          node.style.zIndex = behind ? '15' : '25'
          node.style.opacity = behind ? String(Math.max(0.45, 1 - point.z * 0.9)) : '1'
          node.classList.toggle('is-flip', side === 'l')
          node.classList.toggle('is-back', behind)
          node.classList.toggle('is-hide', side === null)
          node.classList.toggle('is-on', view.lit === body.k)
        })
      if (sunRef.current) {
        sunRef.current.style.transform = `translate(${sun.x}px, ${sun.y}px)`
      }
      if (yawReadout.current) yawReadout.current.textContent = `YAW ${degrees(view.yaw).toFixed(1).padStart(5, '0')}°`
      if (pitchReadout.current) pitchReadout.current.textContent = `PITCH ${degrees(view.pitch).toFixed(1).padStart(4, '0')}°`
      if (timeReadout.current) timeReadout.current.textContent = `T+ ${clock(now - started)}`
      frame = window.requestAnimationFrame(tick)
    }

    const prepare = () => {
      if (logo.naturalWidth) view.mark = clearBlack(logo)
    }
    logo.onload = prepare
    if (logo.complete) prepare()
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(stage)
    stage.addEventListener('pointerdown', onPointerDown)
    stage.addEventListener('pointermove', onPointerMove)
    stage.addEventListener('pointerup', onPointerUp)
    stage.addEventListener('pointercancel', onPointerUp)
    frame = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
      stage.removeEventListener('pointerdown', onPointerDown)
      stage.removeEventListener('pointermove', onPointerMove)
      stage.removeEventListener('pointerup', onPointerUp)
      stage.removeEventListener('pointercancel', onPointerUp)
    }
  }, [])

  const current = PARTS.find((part) => part.k === selected) || null

  return (
    <section className="orbit orbit-band land-section band-mid reveal" id="parts" aria-labelledby="orbit-title">
      <div className="orbit-head">
        <p className="land-eyebrow orbit-eyebrow">{t.orbitEyebrow}</p>
        <h2 id="orbit-title" className="font-display">
          {t.orbitTitle}
        </h2>
        <p>{t.orbitBody}</p>
      </div>
      <div className="galaxy">
        <div ref={stageRef} className={`galaxy-stage${dragging ? ' is-drag' : ''}`} aria-label={t.orbitTitle}>
          <canvas ref={canvasRef} className="galaxy-canvas" aria-hidden="true" />
          <button
            ref={sunRef}
            type="button"
            className="galaxy-sun"
            aria-label={t.orbitCoreA}
            onClick={() => setSelected(null)}
          />
          {PARTS.map((part, index) => (
            <button
              key={part.k}
              ref={(node) => {
                planetRefs.current[part.k] = node
              }}
              type="button"
              className={`galaxy-planet${part.big ? ' is-big' : ''}${selected === part.k ? ' is-on' : ''}`}
              aria-label={t[part.name]}
              aria-pressed={selected === part.k}
              onClick={() => setSelected(part.k)}
            >
              <span className="galaxy-hit" aria-hidden="true" />
              <span className="galaxy-label" aria-hidden="true">
                <em>{String(index + 1).padStart(2, '0')}</em>
                <b>{t[part.name]}</b>
              </span>
            </button>
          ))}
          <div className="galaxy-hud" aria-hidden="true">
            <b>{t.galaxyView}</b>
            <span ref={yawReadout}>YAW 000.0°</span>
            <span ref={pitchReadout}>PITCH 000.0°</span>
            <span ref={timeReadout}>T+ 00:00:00</span>
            <span>{t.galaxyCount}</span>
          </div>
          <div className="galaxy-radius" aria-hidden="true">
            <i />
            <span>{t.galaxyRadius}</span>
          </div>
          <div className="galaxy-cue" aria-hidden="true">
            <span className="galaxy-hand" />
            <span>
              {t.galaxyDrag} <i>·</i> {t.galaxySelect}
            </span>
          </div>
          <div className="galaxy-info" aria-live="polite">
            <small>{t.orbitCoreB}</small>
            <b>{current ? t[current.name] : t.orbitCoreA}</b>
            <p>{current ? t[current.body] : t.orbitBody}</p>
            {current?.chat ? (
              <button type="button" onClick={onOpenChat}>{t.openWebChat}</button>
            ) : null}
            {current?.tel ? (
              <a href={`tel:${business.phoneTel}`}>{t.callOrion}</a>
            ) : null}
            {current?.href ? (
              <a href={current.href}>{t.galaxyOpen}</a>
            ) : null}
          </div>
        </div>
        <div className="galaxy-chips" role="group" aria-label={t.orbitTitle}>
          {PARTS.map((part) => (
            <button
              key={part.k}
              type="button"
              aria-pressed={selected === part.k}
              onClick={() => setSelected(part.k)}
            >
              {t[part.name]}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
