import React, { useEffect, useState, useRef, useCallback } from 'react'
import type { Editor } from 'tldraw'

interface MiroMinimapProps {
  editor: Editor | null
  isOpen: boolean
  onClose?: () => void
}

interface ShapeItem {
  id: string
  minX: number
  minY: number
  w: number
  h: number
  color?: string
}

const MAP_WIDTH = 250
const MAP_HEIGHT = 165

export const MiroMinimap: React.FC<MiroMinimapProps> = ({
  editor,
  isOpen,
}) => {
  const [shapes, setShapes] = useState<ShapeItem[]>([])
  const [vpBounds, setVpBounds] = useState<{
    minX: number
    minY: number
    w: number
    h: number
    center: { x: number; y: number }
  } | null>(null)
  const [contentBounds, setContentBounds] = useState<{
    minX: number
    minY: number
    w: number
    h: number
  } | null>(null)

  const [isDragging, setIsDragging] = useState(false)
  const isDraggingRef = useRef(false)
  const startPointerRef = useRef({ x: 0, y: 0 })
  const startVpCenterRef = useRef({ x: 0, y: 0 })
  const contentBoundsRef = useRef<{
    minX: number
    minY: number
    w: number
    h: number
  } | null>(null)
  const scaleRef = useRef<number>(1)
  const offsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const mapRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)

  // Update minimap geometry and shapes from editor state
  const updateMinimapData = useCallback(() => {
    if (!editor) return

    try {
      const vp = editor.getViewportPageBounds()

      // If dragging the viewport indicator, only update the viewport bounds,
      // keep content bounds and projection scale locked so there is zero jump or drift
      if (isDraggingRef.current) {
        setVpBounds({
          minX: vp.minX,
          minY: vp.minY,
          w: vp.w,
          h: vp.h,
          center: { x: vp.center.x, y: vp.center.y },
        })
        return
      }

      const currentShapes = editor.getCurrentPageShapes()
      const shapeItems: ShapeItem[] = []
      let minX = vp.minX
      let minY = vp.minY
      let maxX = vp.maxX
      let maxY = vp.maxY

      for (const s of currentShapes) {
        const bounds = editor.getShapePageBounds(s.id)
        if (bounds) {
          shapeItems.push({
            id: s.id,
            minX: bounds.minX,
            minY: bounds.minY,
            w: bounds.w,
            h: bounds.h,
            color: (s.props as any)?.color || (s.type === 'note' ? '#fde047' : '#94a3b8'),
          })
          if (bounds.minX < minX) minX = bounds.minX
          if (bounds.minY < minY) minY = bounds.minY
          if (bounds.maxX > maxX) maxX = bounds.maxX
          if (bounds.maxY > maxY) maxY = bounds.maxY
        }
      }

      const rawW = Math.max(maxX - minX, 600)
      const rawH = Math.max(maxY - minY, 400)
      const padX = Math.max(rawW * 0.15, 200)
      const padY = Math.max(rawH * 0.15, 150)

      const newContentBounds = {
        minX: minX - padX,
        minY: minY - padY,
        w: rawW + padX * 2,
        h: rawH + padY * 2,
      }

      contentBoundsRef.current = newContentBounds
      setContentBounds(newContentBounds)

      const scale = Math.min(
        (MAP_WIDTH - 24) / Math.max(newContentBounds.w, 10),
        (MAP_HEIGHT - 24) / Math.max(newContentBounds.h, 10)
      )
      scaleRef.current = scale
      offsetRef.current = {
        x: (MAP_WIDTH - newContentBounds.w * scale) / 2,
        y: (MAP_HEIGHT - newContentBounds.h * scale) / 2,
      }

      setVpBounds({
        minX: vp.minX,
        minY: vp.minY,
        w: vp.w,
        h: vp.h,
        center: { x: vp.center.x, y: vp.center.y },
      })

      setShapes(shapeItems)
    } catch {}
  }, [editor])

  // Subscribe to editor store changes and camera changes
  useEffect(() => {
    if (!editor || !isOpen) return

    updateMinimapData()

    const scheduleUpdate = () => {
      if (rafRef.current) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        updateMinimapData()
      })
    }

    const unlisten = editor.store.listen(() => {
      scheduleUpdate()
    })

    return () => {
      unlisten()
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [editor, isOpen, updateMinimapData])

  if (!isOpen || !editor || !contentBounds || !vpBounds) return null

  const activeContentBounds = contentBoundsRef.current || contentBounds
  const scale = scaleRef.current || 1
  const offsetX = offsetRef.current.x || 0
  const offsetY = offsetRef.current.y || 0

  const toMapX = (pageX: number) => offsetX + (pageX - activeContentBounds.minX) * scale
  const toMapY = (pageY: number) => offsetY + (pageY - activeContentBounds.minY) * scale
  const toPageX = (mapX: number) => activeContentBounds.minX + (mapX - offsetX) / scale
  const toPageY = (mapY: number) => activeContentBounds.minY + (mapY - offsetY) / scale

  // Click on minimap background centers camera on that spot
  const handleMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) return
    const rect = mapRef.current?.getBoundingClientRect()
    if (!rect) return
    const clickX = e.clientX - rect.left
    const clickY = e.clientY - rect.top

    const targetX = toPageX(clickX)
    const targetY = toPageY(clickY)

    editor.centerOnPoint({ x: targetX, y: targetY }, { animation: { duration: 180 } })
  }

  // Dragging the small viewport rectangle pans the current canvas in real-time
  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    e.preventDefault()

    const targetEl = e.currentTarget
    try {
      targetEl.setPointerCapture(e.pointerId)
    } catch {}

    isDraggingRef.current = true
    setIsDragging(true)
    startPointerRef.current = { x: e.clientX, y: e.clientY }

    const curVp = editor.getViewportPageBounds()
    startVpCenterRef.current = { x: curVp.center.x, y: curVp.center.y }
    const dragScale = scaleRef.current

    const onPointerMove = (moveEvt: PointerEvent) => {
      if (!isDraggingRef.current || !editor) return
      const dx = moveEvt.clientX - startPointerRef.current.x
      const dy = moveEvt.clientY - startPointerRef.current.y

      const pageDx = dx / dragScale
      const pageDy = dy / dragScale

      editor.centerOnPoint({
        x: startVpCenterRef.current.x + pageDx,
        y: startVpCenterRef.current.y + pageDy,
      })
    }

    const onPointerUp = (upEvt: PointerEvent) => {
      isDraggingRef.current = false
      setIsDragging(false)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      try {
        targetEl.releasePointerCapture(upEvt.pointerId)
      } catch {}
      updateMinimapData()
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  const boxX = toMapX(vpBounds.minX)
  const boxY = toMapY(vpBounds.minY)
  const boxW = Math.max(vpBounds.w * scale, 22)
  const boxH = Math.max(vpBounds.h * scale, 15)

  return (
    <div
      className="miro-minimap-card"
      ref={mapRef}
      onPointerDown={handleMapPointerDown}
      title="Minimap: Click to center, drag the rectangle to pan"
    >
      {/* 1. Miniature Content Shapes */}
      <div className="minimap-shapes-layer">
        {shapes.map((s) => {
          const sx = toMapX(s.minX)
          const sy = toMapY(s.minY)
          const sw = Math.max(s.w * scale, 2.5)
          const sh = Math.max(s.h * scale, 2.5)
          return (
            <div
              key={s.id}
              className="minimap-shape-node"
              style={{
                left: sx,
                top: sy,
                width: sw,
                height: sh,
              }}
            />
          )
        })}
      </div>

      {/* 2. Interactive Viewport Rectangle matching Miro Screenshot */}
      <div
        className={`minimap-viewport-indicator ${isDragging ? 'is-dragging' : ''}`}
        style={{
          left: boxX,
          top: boxY,
          width: boxW,
          height: boxH,
        }}
        onPointerDown={handleViewportPointerDown}
      />
    </div>
  )
}

export default MiroMinimap
