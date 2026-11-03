import React, { useState, useEffect } from 'react'
import type { Editor } from 'tldraw'
import { Ruler, X } from 'lucide-react'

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
      document.body.style.cursor = ''
      return
    }

    document.body.style.cursor = 'crosshair'

    const isUIElement = (target: EventTarget | null): boolean => {
      if (!target || !(target instanceof HTMLElement)) return false
      return !!target.closest(
        '.miro-toolbar-container, .miro-top-bar, .miro-zoombar-container, .parchment-tool-hud, .modal-backdrop, .context-toolbar, .tl-ui'
      )
    }

    const onMouseDown = (e: MouseEvent) => {
      // Ignore clicks on UI toolbars/menus so user can click other tools
      if (isUIElement(e.target)) {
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
      if (e.key === 'Escape' || e.key === 'v' || e.key === 'V') {
        e.stopPropagation()
        setMeasurement(null)
        setStartPt(null)
        setIsMeasuring(false)
        onDeactivate?.()
      }
    }

    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('keydown', onKeyDown, { capture: true })

    return () => {
      document.body.style.cursor = ''
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('keydown', onKeyDown, { capture: true })
    }
  }, [isActive, isMeasuring, startPt, onDeactivate])

  if (!isActive) return null

  const midX = measurement ? (measurement.start.x + measurement.end.x) / 2 : 0
  const midY = measurement ? (measurement.start.y + measurement.end.y) / 2 : 0

  return (
    <>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 9990,
        }}
      >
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
            {/* Main measurement dashed line */}
            <line
              x1={measurement.start.x}
              y1={measurement.start.y}
              x2={measurement.end.x}
              y2={measurement.end.y}
              stroke="#ea580c"
              strokeWidth="2.5"
              strokeDasharray="5 3"
            />

            {/* End point markers */}
            <circle
              cx={measurement.start.x}
              cy={measurement.start.y}
              r="5.5"
              fill="#ea580c"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <circle
              cx={measurement.end.x}
              cy={measurement.end.y}
              r="5.5"
              fill="#ea580c"
              stroke="#ffffff"
              strokeWidth="2"
            />
          </svg>
        )}

        {/* Floating Measurement Badge */}
        {measurement && measurement.distance > 4 && (
          <div
            style={{
              position: 'absolute',
              left: midX,
              top: midY - 26,
              transform: 'translate(-50%, -50%)',
              backgroundColor: '#1c1917',
              color: '#ffffff',
              padding: '6px 14px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 18px rgba(0,0,0,0.3)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ color: '#fb923c', fontWeight: 700 }}>{measurement.distance} px</span>
            <span style={{ color: '#a8a29e', fontSize: '11px' }}>
              (ΔX: {measurement.dx} · ΔY: {measurement.dy})
            </span>
            <span style={{ color: '#cbd5e1', fontSize: '11px' }}>{measurement.angle}°</span>
          </div>
        )}
      </div>

      {/* Floating HUD Pill with exit button */}
      <div className="parchment-tool-hud">
        <div className="tool-hud-pill">
          <Ruler size={14} className="tool-hud-icon" />
          <span className="tool-hud-title">Measure & Calipers</span>
          <span className="tool-hud-hint">Click & drag to measure · Esc to exit</span>
          <button
            className="tool-hud-close"
            onClick={onDeactivate}
            title="Exit Measure Tool (Esc)"
          >
            <X size={13} />
          </button>
        </div>
      </div>
    </>
  )
}
