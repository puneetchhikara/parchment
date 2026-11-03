import React, { useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'

interface LaserPoint {
  x: number
  y: number
  time: number
}

interface LaserPointerOverlayProps {
  editor: Editor | null
  isActive: boolean
}

export const LaserPointerOverlay: React.FC<LaserPointerOverlayProps> = ({ isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointsRef = useRef<LaserPoint[]>([])
  const isMouseDownRef = useRef(false)
  const animFrameRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isActive) {
      pointsRef.current = []
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        ctx?.clearRect(0, 0, canvas.width, canvas.height)
      }
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return

    const handleResize = () => {
      canvas.width = window.innerWidth * window.devicePixelRatio
      canvas.height = window.innerHeight * window.devicePixelRatio
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        isMouseDownRef.current = true
        pointsRef.current.push({ x: e.clientX, y: e.clientY, time: Date.now() })
      }
    }

    const onMouseMove = (e: MouseEvent) => {
      if (isMouseDownRef.current) {
        pointsRef.current.push({ x: e.clientX, y: e.clientY, time: Date.now() })
      }
    }

    const onMouseUp = () => {
      isMouseDownRef.current = false
    }

    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    // Render loop with smooth laser fading
    const render = () => {
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
        const now = Date.now()
        const maxAge = 1200 // 1.2 seconds laser fade lifetime

        // Purge expired points
        pointsRef.current = pointsRef.current.filter((p) => now - p.time < maxAge)
        const pts = pointsRef.current

        if (pts.length > 1) {
          for (let i = 1; i < pts.length; i++) {
            const p0 = pts[i - 1]
            const p1 = pts[i]
            const age = now - p1.time
            const progress = 1 - age / maxAge

            if (progress > 0) {
              ctx.beginPath()
              ctx.moveTo(p0.x, p0.y)
              ctx.lineTo(p1.x, p1.y)
              ctx.strokeStyle = `rgba(249, 115, 22, ${progress * 0.85})`
              ctx.lineWidth = Math.max(2, 6 * progress)
              ctx.lineCap = 'round'
              ctx.lineJoin = 'round'
              ctx.shadowColor = 'rgba(234, 88, 12, 0.9)'
              ctx.shadowBlur = 10 * progress
              ctx.stroke()
            }
          }
        }
      }
      animFrameRef.current = requestAnimationFrame(render)
    }

    animFrameRef.current = requestAnimationFrame(render)

    return () => {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
      }
    }
  }, [isActive])

  if (!isActive) return null

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: isActive ? 'all' : 'none',
        zIndex: 9998,
        cursor: 'crosshair',
      }}
    />
  )
}
