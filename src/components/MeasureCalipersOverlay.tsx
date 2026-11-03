import React, { useState, useEffect } from 'react'
import type { Editor } from 'tldraw'

interface Point {
  x: number
  y: number
}

interface MeasureCalipersOverlayProps {
  editor: Editor | null
  isActive: boolean
  onDeactivate?: () => void
}

export const MeasureCalipersOverlay: React.FC<MeasureCalipersOverlayProps> = ({
  isActive,
  onDeactivate,
}) => {
  const [startPt, setStartPt] = useState<Point | null>(null)
  const [isMeasuring, setIsMeasuring] = useState(false)
  const [measurement, setMeasurement] = useState<{
    start: Point
    end: Point
    distance: number
    dx: number
    dy: number
    angle: number
  } | null>(null)

  useEffect(() => {
    if (!isActive) {
      setStartPt(null)
      setIsMeasuring(false)
      setMeasurement(null)
      return
    }

    const onMouseDown = (e: MouseEvent) => {
      // Ignore clicks on UI toolbars/menus
      if ((e.target as HTMLElement).closest('.miro-toolbar-container') || (e.target as HTMLElement).closest('.miro-top-bar')) {
        return
      }
      if (e.button === 0) {
        setStartPt({ x: e.clientX, y: e.clientY })
        setIsMeasuring(true)
        setMeasurement(null)
      }
    }

    const onMouseMove = (e: MouseEvent) => {
      if (!isMeasuring || !startPt) return

      const dx = Math.round(e.clientX - startPt.x)
      const dy = Math.round(e.clientY - startPt.y)
      const dist = Math.round(Math.hypot(dx, dy))
      const rad = Math.atan2(dy, dx)
      const deg = Math.round((rad * 180) / Math.PI)

      setMeasurement({
        start: startPt,
        end: { x: e.clientX, y: e.clientY },
        distance: dist,
        dx: Math.abs(dx),
        dy: Math.abs(dy),
        angle: deg,
      })
    }

    const onMouseUp = () => {
      if (isMeasuring) {
        setIsMeasuring(false)
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMeasurement(null)
        setStartPt(null)
        setIsMeasuring(false)
        onDeactivate?.()
      }
    }

    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isActive, isMeasuring, startPt, onDeactivate])

  if (!isActive) return null

  const midX = measurement ? (measurement.start.x + measurement.end.x) / 2 : 0
  const midY = measurement ? (measurement.start.y + measurement.end.y) / 2 : 0

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 9998,
      }}
    >
      {/* Precision Crosshair Cursor Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'all',
          cursor: 'crosshair',
        }}
      />

      {measurement && (
        <svg
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          {/* Main measurement line */}
          <line
            x1={measurement.start.x}
            y1={measurement.start.y}
            x2={measurement.end.x}
            y2={measurement.end.y}
            stroke="#c2410c"
            strokeWidth="2"
            strokeDasharray="4 3"
          />

          {/* End points */}
          <circle cx={measurement.start.x} cy={measurement.start.y} r="5" fill="#c2410c" stroke="#ffffff" strokeWidth="2" />
          <circle cx={measurement.end.x} cy={measurement.end.y} r="5" fill="#c2410c" stroke="#ffffff" strokeWidth="2" />
        </svg>
      )}

      {/* Floating Measurement Badge */}
      {measurement && measurement.distance > 5 && (
        <div
          style={{
            position: 'absolute',
            left: midX,
            top: midY - 24,
            transform: 'translate(-50%, -50%)',
            backgroundColor: '#1a1815',
            color: '#ffffff',
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ color: '#fb923c' }}>{measurement.distance} px</span>
          <span style={{ color: '#a8a29e', fontSize: '11px' }}>
            (ΔX: {measurement.dx} · ΔY: {measurement.dy})
          </span>
          <span style={{ color: '#cbd5e1', fontSize: '10.5px' }}>{measurement.angle}°</span>
        </div>
      )}
    </div>
  )
}
