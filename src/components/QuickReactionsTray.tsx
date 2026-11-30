import React, { useState, useEffect, useRef, useCallback } from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, AssetRecordType } from 'tldraw'
import { X, Heart } from 'lucide-react'
import { timerAudio } from '../utils/timerAudioEngine'

interface QuickReactionsTrayProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
}

interface QuickStampDef {
  id: string
  label: string
  preview: string
  svg: string
}

const makeBadgeSvg = (bg: string, border: string, text: string, textColor: string, fontSize = 24) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="28" fill="${bg}" stroke="${border}" stroke-width="2.5"/><text x="32" y="${fontSize > 22 ? 41 : 39}" font-family="-apple-system, BlinkMacSystemFont, 'Inter', sans-serif" font-size="${fontSize}" font-weight="800" fill="${textColor}" text-anchor="middle">${text}</text></svg>`
  )}`

const makeEmojiStampSvg = (emoji: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="28" fill="#ffffff" stroke="rgba(28,25,23,0.12)" stroke-width="2"/><text x="32" y="42" font-size="30" text-anchor="middle" font-family="'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif">${emoji}</text></svg>`
  )}`

export const QUICK_REACTIONS_CATALOG: QuickStampDef[] = [
  { id: 'plus1', label: '+1 Vote', preview: '+1', svg: makeBadgeSvg('#FFF7ED', '#EA580C', '+1', '#C2410C', 22) },
  { id: 'heart', label: 'Love', preview: '❤️', svg: makeEmojiStampSvg('❤️') },
  { id: 'fire', label: 'Fire', preview: '🔥', svg: makeEmojiStampSvg('🔥') },
  { id: 'star', label: 'Star', preview: '⭐', svg: makeEmojiStampSvg('⭐') },
  { id: 'thumbs', label: 'Agree', preview: '👍', svg: makeEmojiStampSvg('👍') },
  { id: 'question', label: 'Question', preview: '❓', svg: makeBadgeSvg('#F5F3FF', '#7C3AED', '?', '#6D28D9', 26) },
  { id: 'rocket', label: 'Ship It', preview: '🚀', svg: makeEmojiStampSvg('🚀') },
  { id: 'bulb', label: 'Idea', preview: '💡', svg: makeEmojiStampSvg('💡') },
  { id: 'party', label: 'Celebrate', preview: '🎉', svg: makeEmojiStampSvg('🎉') },
  { id: 'eyes', label: 'Review', preview: '👀', svg: makeEmojiStampSvg('👀') },
  { id: 'check', label: 'Approved', preview: '✅', svg: makeEmojiStampSvg('✅') },
  { id: 'warn', label: 'Blocker', preview: '⚠️', svg: makeEmojiStampSvg('⚠️') },
]

export const QuickReactionsTray: React.FC<QuickReactionsTrayProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [activeStampId, setActiveStampId] = useState<string | null>(null)
  const [stampFeedback, setStampFeedback] = useState<string | null>(null)
  const trayRef = useRef<HTMLDivElement>(null)

  const stampAtPagePoint = useCallback(
    (stamp: QuickStampDef, pageX: number, pageY: number, playAudio = true) => {
      if (!editor) return
      const size = 54
      const assetId = AssetRecordType.createId()
      editor.createAssets([
        {
          id: assetId,
          typeName: 'asset',
          type: 'image',
          meta: {},
          props: {
            name: stamp.label,
            src: stamp.svg,
            w: size,
            h: size,
            mimeType: 'image/svg+xml',
            isAnimated: false,
          },
        },
      ])
      const shapeId = createShapeId()
      editor.createShape({
        id: shapeId,
        type: 'image',
        x: pageX - size / 2,
        y: pageY - size / 2,
        props: { assetId, w: size, h: size },
        meta: {
          parchmentStamp: true,
          stampId: stamp.id,
          name: stamp.label,
          originalSrc: stamp.svg,
          stillSrc: stamp.svg,
        },
      })
      editor.bringToFront([shapeId])
      if (playAudio) timerAudio.playStampPop()
    },
    [editor]
  )

  useEffect(() => {
    if (!stampFeedback) return
    const timer = window.setTimeout(() => setStampFeedback(null), 1800)
    return () => window.clearTimeout(timer)
  }, [stampFeedback])

  useEffect(() => {
    if (!isOpen || !activeStampId || !editor) return
    const canvasEl = document.querySelector('.tl-container') as HTMLElement | null
    if (!canvasEl) return

    const prevCursor = canvasEl.style.cursor
    canvasEl.style.cursor = 'crosshair'

    const handleCanvasPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      if ((e.target as HTMLElement)?.closest('.studio-bottom-tray, .miro-toolbar-container, .miro-topbar')) {
        return
      }
      const stamp = QUICK_REACTIONS_CATALOG.find((s) => s.id === activeStampId)
      if (!stamp) return
      e.preventDefault()
      e.stopPropagation()
      const pagePt = editor.screenToPage({ x: e.clientX, y: e.clientY })
      stampAtPagePoint(stamp, pagePt.x, pagePt.y, true)
    }

    canvasEl.addEventListener('pointerdown', handleCanvasPointerDown, true)
    return () => {
      canvasEl.style.cursor = prevCursor
      canvasEl.removeEventListener('pointerdown', handleCanvasPointerDown, true)
    }
  }, [isOpen, activeStampId, editor, stampAtPagePoint])

  useEffect(() => {
    if (!isOpen) {
      setActiveStampId(null)
      return
    }
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (trayRef.current && trayRef.current.contains(target)) return
      if (target.closest('.miro-toolbar-container')) return
      if (activeStampId && target.closest('.tl-container')) return
      onClose()
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (activeStampId) {
        setActiveStampId(null)
      } else {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, activeStampId, onClose])

  if (!isOpen) return null

  const handleStampClick = (stamp: QuickStampDef) => {
    if (!editor) return
    const selected = editor.getSelectedShapes()
    if (selected.length > 0) {
      const existingStamps = editor
        .getCurrentPageShapes()
        .filter((s) => (s.meta as { parchmentStamp?: boolean })?.parchmentStamp)

      selected.forEach((shape) => {
        const bounds = editor.getShapePageBounds(shape.id)
        if (!bounds) return
        const anchorX = bounds.maxX - 10
        const anchorY = bounds.minY + 10
        const nearbyCount = existingStamps.filter(
          (st) => Math.abs(st.x + 27 - anchorX) < 75 && Math.abs(st.y + 27 - anchorY) < 42
        ).length
        stampAtPagePoint(stamp, anchorX - nearbyCount * 22, anchorY + (nearbyCount % 2) * 8, true)
      })
      setActiveStampId(null)
      setStampFeedback(`Stamped ${stamp.label}`)
      return
    }

    setActiveStampId((prev) => (prev === stamp.id ? null : stamp.id))
  }

  const handleStampDoubleClick = (stamp: QuickStampDef) => {
    if (!editor) return
    const selected = editor.getSelectedShapes()
    if (selected.length > 0) return
    const vp = editor.getViewportPageBounds()
    stampAtPagePoint(stamp, vp.center.x, vp.center.y, true)
    setActiveStampId(null)
    setStampFeedback(`Placed ${stamp.label}`)
  }

  return (
    <div
      className="studio-bottom-tray reactions-bottom-tray"
      ref={trayRef}
      role="region"
      aria-label="Quick Reactions"
    >
      <div className="tray-header-row">
        <div className="tray-title-group">
          <span className="tray-accent-badge gifs-badge">
            <Heart size={14} />
          </span>
          <span className="tray-title-text">Quick Reactions</span>
          <span className="reactions-tray-hint">
            {stampFeedback
              ? stampFeedback
              : activeStampId
                ? 'Click canvas to stamp (Esc to cancel)'
                : 'Drag onto canvas, or tap with a card selected'}
          </span>
        </div>

        <button type="button" className="tray-close-btn" onClick={onClose} title="Close Quick Reactions (Esc)">
          <X size={16} />
        </button>
      </div>

      <div
        className="tray-hscroll-strip"
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.currentTarget.scrollLeft += e.deltaY
          }
        }}
      >
        <div className="tray-reactions-hgrid">
          {QUICK_REACTIONS_CATALOG.map((stamp) => {
            const isStampMode = activeStampId === stamp.id
            return (
              <button
                key={stamp.id}
                type="button"
                className={`tray-reaction-tile ${isStampMode ? 'active' : ''}`}
                title={`${stamp.label} — Drag onto board or click to stamp`}
                draggable={true}
                onDragStart={(e) => {
                  const data = JSON.stringify({
                    type: 'sticker',
                    svg: stamp.svg,
                    name: stamp.label,
                  })
                  e.dataTransfer.setData('application/parchment-tool', data)
                  e.dataTransfer.setData('text/plain', stamp.label)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                onClick={() => handleStampClick(stamp)}
                onDoubleClick={() => handleStampDoubleClick(stamp)}
              >
                <span className="tray-reaction-emoji">{stamp.preview}</span>
                <span className="tray-reaction-label">{stamp.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default QuickReactionsTray
