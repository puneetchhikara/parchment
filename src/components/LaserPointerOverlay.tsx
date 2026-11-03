import React, { useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import { Sparkles, X } from 'lucide-react'

interface LaserPoint {
  x: number
  y: number
  time: number
}

interface LaserPointerOverlayProps {
  editor: Editor | null
  isActive: boolean
  onDeactivate?: () => void
}

export const LaserPointerOverlay: React.FC<LaserPointerOverlayProps> = ({
  isActive,
  onDeactivate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointsRef = useRef<LaserPoint[]>([])
  const currentPosRef = useRef<{ x: number; y: number } | null>(null)
  const isMouseDownRef = useRef(false)
  const animFrameRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isActive) {
      pointsRef.current = []
      currentPosRef.current = null
      isMouseDownRef.current = false
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        ctx?.clearRect(0, 0, canvas.width, canvas.height)
      }
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return

    const updateCanvasDimensions = () => {
      const dpr = window.devicePixelRatio || 1
      const width = window.innerWidth
      const height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }

    updateCanvasDimensions()
    window.addEventListener('resize', updateCanvasDimensions)

    // Check if target is part of UI (toolbars, top bar, modals, zoom controls)
    const isUIElement = (target: EventTarget | null): boolean => {
      if (!target || !(target instanceof HTMLElement)) return false
      return !!target.closest(
        '.miro-toolbar-container, .miro-top-bar, .miro-zoombar-container, .parchment-tool-hud, .modal-backdrop, .context-toolbar, .tl-ui'
      )
    }

    const onPointerDown = (e: PointerEvent) => {
      if (isUIElement(e.target)) return
      if (e.button === 0) {
        isMouseDownRef.current = true
        pointsRef.current.push({ x: e.clientX, y: e.clientY, time: Date.now() })
        currentPosRef.current = { x: e.clientX, y: e.clientY }
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (isUIElement(e.target)) {
        currentPosRef.current = null
        return
      }
      currentPosRef.current = { x: e.clientX, y: e.clientY }
      // Draw when dragging, or optionally draw continuous trail
      if (isMouseDownRef.current) {
        pointsRef.current.push({ x: e.clientX, y: e.clientY, time: Date.now() })
      }
    }

    const onPointerUp = () => {
      isMouseDownRef.current = false
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'v' || e.key === 'V') {
        e.stopPropagation()
        onDeactivate?.()
      }
    }

    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('keydown', onKeyDown, { capture: true })

    // Render loop with high-precision DPI scaling and glowing laser decay
    const render = () => {
      const cvs = canvasRef.current
      if (cvs) {
        const ctx = cvs.getContext('2d')
        if (ctx) {
          const dpr = window.devicePixelRatio || 1

          // Reset transform before clearing
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, cvs.width, cvs.height)
          ctx.scale(dpr, dpr)

          const now = Date.now()
          const maxAge = 1100 // 1.1s smooth decay

          // Filter out expired trail points
          pointsRef.current = pointsRef.current.filter((p) => now - p.time < maxAge)
          const pts = pointsRef.current

          // Draw the smooth glowing trail ribbon
          if (pts.length > 1) {
            for (let i = 1; i < pts.length; i++) {
              const p0 = pts[i - 1]
              const p1 = pts[i]
              const age = now - p1.time
              const progress = Math.max(0, 1 - age / maxAge)

              if (progress > 0) {
                ctx.beginPath()
                ctx.moveTo(p0.x, p0.y)
                ctx.lineTo(p1.x, p1.y)
                ctx.strokeStyle = `rgba(255, 69, 0, ${progress * 0.95})`
                ctx.lineWidth = Math.max(2.5, 6 * progress)
                ctx.lineCap = 'round'
                ctx.lineJoin = 'round'
                ctx.shadowColor = 'rgba(255, 45, 0, 0.9)'
                ctx.shadowBlur = 10 * progress
                ctx.stroke()

                // Core hot white line for realistic laser optic intensity
                ctx.beginPath()
                ctx.moveTo(p0.x, p0.y)
                ctx.lineTo(p1.x, p1.y)
                ctx.strokeStyle = `rgba(255, 235, 210, ${progress * 0.85})`
                ctx.lineWidth = Math.max(1, 2.5 * progress)
                ctx.shadowBlur = 0
                ctx.stroke()
              }
            }
          }

          // Draw laser pointer tip at current cursor position
          const cur = currentPosRef.current
          if (cur) {
            // Outer glowing aura
            ctx.beginPath()
            ctx.arc(cur.x, cur.y, 8, 0, Math.PI * 2)
            ctx.fillStyle = 'rgba(255, 69, 0, 0.35)'
            ctx.shadowColor = 'rgba(255, 69, 0, 0.9)'
            ctx.shadowBlur = 12
            ctx.fill()

            // Concentric laser ring
            ctx.beginPath()
            ctx.arc(cur.x, cur.y, 5, 0, Math.PI * 2)
            ctx.strokeStyle = 'rgba(255, 120, 30, 0.85)'
            ctx.lineWidth = 1.5
            ctx.stroke()

            // Center hot pinpoint
            ctx.beginPath()
            ctx.arc(cur.x, cur.y, 2.5, 0, Math.PI * 2)
            ctx.fillStyle = '#ffffff'
            ctx.shadowColor = '#ff3b00'
            ctx.shadowBlur = 8
            ctx.fill()
          }
        }
      }
      animFrameRef.current = requestAnimationFrame(render)
    }

    animFrameRef.current = requestAnimationFrame(render)

    return () => {
      window.removeEventListener('resize', updateCanvasDimensions)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
      }
    }
  }, [isActive, onDeactivate])

  if (!isActive) return null

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none', // Critical: do NOT intercept clicks so toolbar and menus remain interactive
          zIndex: 9990,
        }}
      />

      {/* Floating HUD Pill with exit button */}
      <div className="parchment-tool-hud">
        <div className="tool-hud-pill">
          <Sparkles size={14} className="tool-hud-icon" />
          <span className="tool-hud-title">Laser Pointer</span>
          <span className="tool-hud-hint">Drag to point · Esc to exit</span>
          <button
            className="tool-hud-close"
            onClick={onDeactivate}
            title="Exit Laser Pointer (Esc)"
          >
            <X size={13} />
          </button>
        </div>
      </div>
    </>
  )
}
