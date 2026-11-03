import React, { useState, useEffect, useRef } from 'react'
import type { Editor, TLShape, TLShapeId } from 'tldraw'
import { createShapeId } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import {
  Type,
  Square,
  FileText,
  Circle,
  Diamond,
  Triangle,
} from 'lucide-react'

// Custom Parallelogram icon
function ParallelogramIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="6 4 21 4 18 20 3 20" />
    </svg>
  )
}

// Custom Rounded Rectangle icon
function RoundedRectIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="16" rx="5" />
    </svg>
  )
}

// Custom Miro-style Sticky Note icon with folded corner
function StickyNoteIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9Z" />
      <path d="M15 3v6h6" />
    </svg>
  )
}

interface ConnectorHandle {
  id: string
  screenX: number
  screenY: number
  anchor: { x: number; y: number }
  normal: { x: number; y: number }
}

interface SnappedAnchorInfo {
  shapeId: TLShapeId
  anchor: { x: number; y: number }
  normal: { x: number; y: number }
  pagePt: { x: number; y: number }
  screenX: number
  screenY: number
}

interface MiroConnectorOverlayProps {
  editor: Editor | null
}

export const MiroConnectorOverlay: React.FC<MiroConnectorOverlayProps> = ({ editor }) => {
  const [selectedShape, setSelectedShape] = useState<TLShape | null>(null)
  const [handles, setHandles] = useState<ConnectorHandle[]>([])
  const [activeDrag, setActiveDrag] = useState<{
    arrowId: TLShapeId
    sourceShapeId: TLShapeId
    startPagePt: { x: number; y: number }
    normal: { x: number; y: number }
  } | null>(null)

  // Smart snapping anchor target during drag
  const [snappedAnchor, setSnappedAnchor] = useState<SnappedAnchorInfo | null>(null)
  const snappedAnchorRef = useRef<SnappedAnchorInfo | null>(null)
  snappedAnchorRef.current = snappedAnchor

  // Floating Miro-style Element Picker at end of released connector
  const [pickerState, setPickerState] = useState<{
    arrowId: TLShapeId
    pagePt: { x: number; y: number }
    screenPt: { x: number; y: number }
  } | null>(null)

  const activeDragRef = useRef(activeDrag)
  activeDragRef.current = activeDrag

  const pickerRef = useRef<HTMLDivElement>(null)

  // Sync handles with selected shape
  useEffect(() => {
    if (!editor) return

    let rafId: number | null = null
    const updateHandles = () => {
      // Don't show handles during active drag or when picker is open
      if (activeDragRef.current) return

      const selected = editor.getSelectedShapes()
      // Hide connector handles if not exactly 1 shape is selected, or if shape is an arrow or a table
      if (selected.length !== 1 || selected[0].type === 'arrow' || selected[0].type === 'table') {
        setSelectedShape((prev) => (prev === null ? prev : null))
        setHandles((prev) => (prev.length === 0 ? prev : []))
        return
      }

      const shape = selected[0]
      const bounds = editor.getShapePageBounds(shape.id)
      if (!bounds) {
        setSelectedShape((prev) => (prev === null ? prev : null))
        setHandles((prev) => (prev.length === 0 ? prev : []))
        return
      }

      setSelectedShape(shape)

      // Connection handles ONLY in the middle of 4 edges (90° normal directions).
      // Corners are strictly reserved for element resizing!
      const points = [
        { id: 'top', page: { x: bounds.midX, y: bounds.minY }, anchor: { x: 0.5, y: 0.0 }, normal: { x: 0, y: -1 } },
        { id: 'right', page: { x: bounds.maxX, y: bounds.midY }, anchor: { x: 1.0, y: 0.5 }, normal: { x: 1, y: 0 } },
        { id: 'bottom', page: { x: bounds.midX, y: bounds.maxY }, anchor: { x: 0.5, y: 1.0 }, normal: { x: 0, y: 1 } },
        { id: 'left', page: { x: bounds.minX, y: bounds.midY }, anchor: { x: 0.0, y: 0.5 }, normal: { x: -1, y: 0 } },
      ]

      const newHandles: ConnectorHandle[] = points.map((p) => {
        const screen = editor.pageToScreen(p.page)
        return {
          id: p.id,
          screenX: screen.x,
          screenY: screen.y,
          anchor: p.anchor,
          normal: p.normal,
        }
      })

      setHandles(newHandles)
    }

    updateHandles()

    const unlisten = editor.store.listen(() => {
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        updateHandles()
      })
    })

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      unlisten()
    }
  }, [editor])

  // Mouse Move & Mouse Up global handlers for connector dragging with smart cardinal anchor snapping
  useEffect(() => {
    if (!editor) return

    const handleWindowMouseMove = (e: MouseEvent) => {
      const drag = activeDragRef.current
      if (!drag) return

      const curPagePt = editor.screenToPage({ x: e.clientX, y: e.clientY })

      // Detect closest cardinal anchor point across all bindable canvas elements
      const candidateShapes = editor.getCurrentPageShapes().filter(
        (s) => s.id !== drag.sourceShapeId && s.id !== drag.arrowId && s.type !== 'arrow'
      )

      let bestAnchor: SnappedAnchorInfo | null = null
      let minDistance = 36 // 36px snap radius in canvas space

      for (const target of candidateShapes) {
        const tBounds = editor.getShapePageBounds(target.id)
        if (!tBounds) continue

        const tIs2x = target.type === 'note' && (target.meta as any)?.aspect === '2x'
        const tScale = (target.props as any)?.scale ?? 1
        const tWidth = tIs2x ? Math.max(tBounds.width, 380 * tScale) : tBounds.width
        const tHeight = tBounds.height
        const tMidX = tBounds.minX + tWidth / 2
        const tMaxX = tBounds.minX + tWidth
        const tMidY = tBounds.minY + tHeight / 2
        const tMaxY = tBounds.minY + tHeight

        const targetAnchors = [
          { anchor: { x: 0.5, y: 0.0 }, normal: { x: 0, y: -1 }, page: { x: tMidX, y: tBounds.minY } },
          { anchor: { x: 1.0, y: 0.5 }, normal: { x: 1, y: 0 }, page: { x: tMaxX, y: tMidY } },
          { anchor: { x: 0.5, y: 1.0 }, normal: { x: 0, y: 1 }, page: { x: tMidX, y: tMaxY } },
          { anchor: { x: 0.0, y: 0.5 }, normal: { x: -1, y: 0 }, page: { x: tBounds.minX, y: tMidY } },
        ]

        for (const ta of targetAnchors) {
          const adx = curPagePt.x - ta.page.x
          const ady = curPagePt.y - ta.page.y
          const dist = Math.sqrt(adx * adx + ady * ady)
          if (dist < minDistance) {
            minDistance = dist
            const screen = editor.pageToScreen(ta.page)
            bestAnchor = {
              shapeId: target.id,
              anchor: ta.anchor,
              normal: ta.normal,
              pagePt: ta.page,
              screenX: screen.x,
              screenY: screen.y,
            }
          }
        }
      }

      setSnappedAnchor(bestAnchor)
      snappedAnchorRef.current = bestAnchor

      // Target endpoint coordinates: snapped anchor page coordinate or cursor
      const targetPt = bestAnchor ? bestAnchor.pagePt : curPagePt
      const dx = targetPt.x - drag.startPagePt.x
      const dy = targetPt.y - drag.startPagePt.y
      const dist = Math.sqrt(dx * dx + dy * dy)

      if (dist < 2) return

      // Compute geometric normal angle (90 degrees to element edge)
      const normalAngle = Math.atan2(drag.normal.y, drag.normal.x)
      const chordAngle = Math.atan2(dy, dx)

      let delta = normalAngle - chordAngle
      while (delta > Math.PI) delta -= 2 * Math.PI
      while (delta < -Math.PI) delta += 2 * Math.PI

      // Circular arc bend calculation to make tangent at start point emerge at 90deg normal
      const clampedHalfDelta = Math.max(-0.75, Math.min(0.75, delta / 2))
      const calculatedBend = - (dist / 2) * Math.tan(clampedHalfDelta)
      const maxBend = Math.min(dist * 0.45, 140)
      const bend = Math.max(-maxBend, Math.min(maxBend, calculatedBend))

      editor.updateShapes([
        {
          id: drag.arrowId,
          type: 'arrow',
          props: {
            end: { x: dx, y: dy },
            bend,
          },
        },
      ])
    }

    const handleWindowMouseUp = (e: MouseEvent) => {
      const drag = activeDragRef.current
      if (!drag) return

      const curPagePt = editor.screenToPage({ x: e.clientX, y: e.clientY })
      const snap = snappedAnchorRef.current

      setActiveDrag(null)
      setSnappedAnchor(null)
      snappedAnchorRef.current = null

      // Case 1: Snapped cleanly to a highlighted cardinal anchor on any element
      if (snap) {
        try {
          editor.createBinding({
            type: 'arrow',
            fromId: drag.arrowId,
            toId: snap.shapeId,
            props: {
              terminal: 'end',
              normalizedAnchor: snap.anchor,
              isExact: true,
              isPrecise: true,
            },
          } as any)
        } catch {}
        editor.select(drag.arrowId)
        return
      }

      // Case 2: Dropped inside another shape on canvas (snap to closest cardinal midpoint)
      const hitShape = editor.getShapeAtPoint(curPagePt, { hitInside: true, margin: 16 })
      if (
        hitShape &&
        hitShape.id !== drag.sourceShapeId &&
        hitShape.id !== drag.arrowId &&
        hitShape.type !== 'arrow'
      ) {
        const hBounds = editor.getShapePageBounds(hitShape.id)
        if (hBounds) {
          const is2x = hitShape.type === 'note' && (hitShape.meta as any)?.aspect === '2x'
          const scale = (hitShape.props as any)?.scale ?? 1
          const w = is2x ? Math.max(hBounds.width, 380 * scale) : hBounds.width
          const h = hBounds.height
          const midX = hBounds.minX + w / 2
          const maxX = hBounds.minX + w
          const midY = hBounds.minY + h / 2
          const maxY = hBounds.minY + h

          const anchors = [
            { anchor: { x: 0.5, y: 0.0 }, pt: { x: midX, y: hBounds.minY } },
            { anchor: { x: 1.0, y: 0.5 }, pt: { x: maxX, y: midY } },
            { anchor: { x: 0.5, y: 1.0 }, pt: { x: midX, y: maxY } },
            { anchor: { x: 0.0, y: 0.5 }, pt: { x: hBounds.minX, y: midY } },
          ]

          let closest = anchors[0]
          let closestDist = Infinity
          for (const a of anchors) {
            const d = (curPagePt.x - a.pt.x) ** 2 + (curPagePt.y - a.pt.y) ** 2
            if (d < closestDist) {
              closestDist = d
              closest = a
            }
          }

          try {
            editor.createBinding({
              type: 'arrow',
              fromId: drag.arrowId,
              toId: hitShape.id,
              props: {
                terminal: 'end',
                normalizedAnchor: closest.anchor,
                isExact: true,
                isPrecise: true,
              },
            } as any)
          } catch {}
          editor.select(drag.arrowId)
          return
        }
      }

      const dx = curPagePt.x - drag.startPagePt.x
      const dy = curPagePt.y - drag.startPagePt.y
      const dist = Math.sqrt(dx * dx + dy * dy)

      if (dist < 15) {
        // Drag was too small: remove temporary arrow
        editor.deleteShapes([drag.arrowId])
        return
      }

      // Dropped on empty canvas: open Miro element quick-picker at connector end!
      setPickerState({
        arrowId: drag.arrowId,
        pagePt: curPagePt,
        screenPt: { x: e.clientX, y: e.clientY },
      })
    }

    window.addEventListener('mousemove', handleWindowMouseMove)
    window.addEventListener('mouseup', handleWindowMouseUp)

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove)
      window.removeEventListener('mouseup', handleWindowMouseUp)
    }
  }, [editor])

  // Handle click outside picker to dismiss
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        if (pickerState?.arrowId && editor) {
          // If picker was cancelled, clean up dangling arrow
          editor.deleteShapes([pickerState.arrowId])
        }
        setPickerState(null)
      }
    }
    if (pickerState) {
      document.addEventListener('mousedown', handleOutsideClick)
      return () => document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [pickerState, editor])

  // Handle mousedown on a connector handle dot
  const handleDotMouseDown = (e: React.MouseEvent, handle: ConnectorHandle) => {
    e.preventDefault()
    e.stopPropagation()
    if (!editor || !selectedShape) return

    const bounds = editor.getShapePageBounds(selectedShape.id)
    if (!bounds) return

    const startPagePt = {
      x: bounds.minX + bounds.width * handle.anchor.x,
      y: bounds.minY + bounds.height * handle.anchor.y,
    }

    const arrowId = createShapeId()
    const defaultArrowProps = (editor.getShapeUtil('arrow') as any)?.getDefaultProps?.() || {}

    // Create thin grey connector (size: 's', color: 'grey') with curved smooth arc
    editor.createShapes([
      {
        id: arrowId,
        type: 'arrow',
        x: startPagePt.x,
        y: startPagePt.y,
        props: {
          ...defaultArrowProps,
          kind: 'arc',
          bend: 0,
          arrowheadStart: 'none',
          arrowheadEnd: 'arrow',
          color: 'grey', // Thin and grey!
          size: 's',     // 's' = thin stroke
          dash: 'draw',
          fill: 'none',
          font: 'sans',
          text: '',
          labelColor: 'black',
          labelPosition: 0.5,
          scale: 1,
          elbowMidPoint: 0.5,
          start: { x: 0, y: 0 },
          end: { x: 1, y: 1 },
        },
      },
    ])

    // Bind start terminal exactly to the control point dragged out geometrically
    try {
      editor.createBinding({
        type: 'arrow',
        fromId: arrowId,
        toId: selectedShape.id,
        props: {
          terminal: 'start',
          normalizedAnchor: handle.anchor,
          isExact: true, // Lock precisely to the control point geometrically
          isPrecise: true,
        },
      } as any)
    } catch {}

    setActiveDrag({
      arrowId,
      sourceShapeId: selectedShape.id,
      startPagePt,
      normal: handle.normal,
    })
  }

  // Handle creating a shape from the Miro element picker popup
  const handleSpawnElement = (type: string, geoType?: string) => {
    if (!editor || !pickerState) return

    const { arrowId, pagePt } = pickerState
    const newShapeId = createShapeId()

    if (type === 'note') {
      editor.createShapes([
        {
          id: newShapeId,
          type: 'note',
          x: pagePt.x - 80,
          y: pagePt.y - 80,
          props: {
            color: 'yellow',
            richText: toRichText(''),
            size: 'm',
          },
        },
      ])
    } else if (type === 'text') {
      editor.createShapes([
        {
          id: newShapeId,
          type: 'text',
          x: pagePt.x - 50,
          y: pagePt.y - 20,
          props: {
            color: 'black',
            richText: toRichText('Text'),
            size: 'm',
          },
        },
      ])
    } else if (type === 'card') {
      // Rounded card note
      editor.createShapes([
        {
          id: newShapeId,
          type: 'geo',
          x: pagePt.x - 90,
          y: pagePt.y - 60,
          props: {
            geo: 'rectangle',
            color: 'blue',
            fill: 'semi',
            w: 180,
            h: 120,
            richText: toRichText(''),
          },
        },
      ])
    } else if (type === 'geo' && geoType) {
      editor.createShapes([
        {
          id: newShapeId,
          type: 'geo',
          x: pagePt.x - 80,
          y: pagePt.y - 50,
          props: {
            geo: geoType as any,
            color: 'blue',
            fill: 'semi',
            w: 160,
            h: 100,
            richText: toRichText(''),
          },
        },
      ])
    }

    // Connect arrow end to newly created shape
    try {
      editor.createBinding({
        type: 'arrow',
        fromId: arrowId,
        toId: newShapeId,
        props: {
          terminal: 'end',
          normalizedAnchor: { x: 0.5, y: 0.5 },
          isExact: false,
          isPrecise: true,
        },
      } as any)
    } catch {}

    editor.select(newShapeId)
    const createdShape = editor.getShape(newShapeId)
    if (createdShape && editor.getShapeUtil(createdShape).canEdit(createdShape)) {
      editor.setEditingShape(newShapeId)
    }

    setPickerState(null)
  }

  return (
    <>
      {/* 1. Connector Handles around Selected Shape (Floating Miro blue anchor dots at a distance) */}
      {!activeDrag && !pickerState && handles.map((h) => (
        <div
          key={h.id}
          className="miro-connector-handle"
          style={{
            left: `${h.screenX + h.normal.x * 14}px`,
            top: `${h.screenY + h.normal.y * 14}px`,
          }}
          onMouseDown={(e) => handleDotMouseDown(e, h)}
          title="Drag to connect"
        >
          <div className="miro-connector-dot" />
        </div>
      ))}

      {/* 2. Smart Anchor Snap Highlight Indicator (active while dragging over cardinal midpoints) */}
      {activeDrag && snappedAnchor && (
        <div
          className="miro-connector-snap-target"
          style={{
            left: `${snappedAnchor.screenX + snappedAnchor.normal.x * 14}px`,
            top: `${snappedAnchor.screenY + snappedAnchor.normal.y * 14}px`,
          }}
        >
          <div className="connector-snap-outer-ring" />
          <div className="connector-snap-dot" />
        </div>
      )}

      {/* 2. Floating Element Picker (matching media_1791656258323_64131673.png) */}
      {pickerState && (
        <div
          ref={pickerRef}
          className="miro-connector-picker-card"
          style={{
            left: `${Math.min(window.innerWidth - 220, Math.max(16, pickerState.screenPt.x - 20))}px`,
            top: `${Math.min(window.innerHeight - 250, Math.max(16, pickerState.screenPt.y - 120))}px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="picker-grid-3x3">
            {/* Row 1: Text, Sticky Note, Card */}
            <button
              className="picker-element-btn"
              title="Text"
              onClick={() => handleSpawnElement('text')}
            >
              <Type size={20} />
            </button>
            <button
              className="picker-element-btn"
              title="Sticky Note"
              onClick={() => handleSpawnElement('note')}
            >
              <StickyNoteIcon size={20} />
            </button>
            <button
              className="picker-element-btn"
              title="Card / Note"
              onClick={() => handleSpawnElement('card')}
            >
              <FileText size={20} />
            </button>

            {/* Row 2: Rectangle, Rounded Rect, Circle */}
            <button
              className="picker-element-btn"
              title="Rectangle"
              onClick={() => handleSpawnElement('geo', 'rectangle')}
            >
              <Square size={20} />
            </button>
            <button
              className="picker-element-btn"
              title="Rounded Rectangle"
              onClick={() => handleSpawnElement('geo', 'rectangle')}
            >
              <RoundedRectIcon size={20} />
            </button>
            <button
              className="picker-element-btn"
              title="Circle"
              onClick={() => handleSpawnElement('geo', 'ellipse')}
            >
              <Circle size={20} />
            </button>

            {/* Row 3: Diamond, Parallelogram, Triangle */}
            <button
              className="picker-element-btn"
              title="Diamond"
              onClick={() => handleSpawnElement('geo', 'diamond')}
            >
              <Diamond size={20} />
            </button>
            <button
              className="picker-element-btn"
              title="Parallelogram"
              onClick={() => handleSpawnElement('geo', 'rhombus')}
            >
              <ParallelogramIcon size={20} />
            </button>
            <button
              className="picker-element-btn"
              title="Triangle"
              onClick={() => handleSpawnElement('geo', 'triangle')}
            >
              <Triangle size={20} />
            </button>
          </div>

          <div className="picker-divider" />

          {/* Bottom action: All shapes */}
          <button
            className="picker-all-shapes-btn"
            onClick={() => handleSpawnElement('geo', 'rectangle')}
          >
            <span>All shapes</span>
          </button>
        </div>
      )}
    </>
  )
}
