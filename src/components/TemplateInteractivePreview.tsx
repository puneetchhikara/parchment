import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { Plus, Minus, Maximize2, Hand } from 'lucide-react'
import type { DesignerTemplate } from '../utils/designerTemplates'

interface TemplateInteractivePreviewProps {
  template: DesignerTemplate
}

// Color map for realistic sticky notes & zones in light/dark modes
const NOTE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  yellow: { bg: '#fef08a', text: '#1c1917', border: '#fde047' },
  'light-green': { bg: '#bbf7d0', text: '#14532d', border: '#86efac' },
  green: { bg: '#bbf7d0', text: '#14532d', border: '#86efac' },
  'light-violet': { bg: '#e9d5ff', text: '#581c87', border: '#d8b4fe' },
  violet: { bg: '#e9d5ff', text: '#581c87', border: '#d8b4fe' },
  'light-blue': { bg: '#bae6fd', text: '#0c4a6e', border: '#7dd3fc' },
  blue: { bg: '#bae6fd', text: '#0c4a6e', border: '#7dd3fc' },
  orange: { bg: '#fed7aa', text: '#7c2d12', border: '#fdba74' },
  'light-red': { bg: '#fecaca', text: '#7f1d1d', border: '#fca5a5' },
  red: { bg: '#fecaca', text: '#7f1d1d', border: '#fca5a5' },
  grey: { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' },
}

interface RichSpan {
  text: string
  bold?: boolean
  italic?: boolean
}

function extractRichTextLines(richText: any): RichSpan[][] {
  if (!richText) return []
  if (typeof richText === 'string') return [[{ text: richText }]]
  const lines: RichSpan[][] = []
  if (richText.content && Array.isArray(richText.content)) {
    for (const p of richText.content) {
      if (!p.content || p.content.length === 0) {
        lines.push([{ text: '' }])
        continue
      }
      const paragraphSpans: RichSpan[] = []
      for (const span of p.content) {
        const marks = span.marks || []
        const isBold = marks.some((m: any) => m.type === 'bold')
        const isItalic = marks.some((m: any) => m.type === 'italic')
        paragraphSpans.push({
          text: span.text || '',
          bold: isBold,
          italic: isItalic,
        })
      }
      lines.push(paragraphSpans)
    }
  }
  return lines
}

export const TemplateInteractivePreview: React.FC<TemplateInteractivePreviewProps> = ({ template }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(0.4)
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, panX: 0, panY: 0 })

  // Generate actual template shapes
  const shapes = useMemo(() => {
    try {
      return template.generateShapes(0, 0) || []
    } catch {
      return []
    }
  }, [template])

  // Compute bounding box of all shapes
  const bounds = useMemo(() => {
    if (shapes.length === 0) {
      return { minX: 0, minY: 0, maxX: 1200, maxY: 800, width: 1200, height: 800 }
    }
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity

    for (const s of shapes) {
      const sx = s.x || 0
      const sy = s.y || 0
      let sw = s.props?.w || 100
      let sh = s.props?.h || 100

      if (s.type === 'note') {
        const baseW = s.meta?.aspect === '2x' ? 380 : 180
        const scale = s.props?.scale || 1
        sw = baseW * scale
        sh = 180 * scale
      }

      minX = Math.min(minX, sx)
      minY = Math.min(minY, sy)
      maxX = Math.max(maxX, sx + sw)
      maxY = Math.max(maxY, sy + sh)
    }

    if (minX === Infinity) {
      return { minX: 0, minY: 0, maxX: 1200, maxY: 800, width: 1200, height: 800 }
    }

    return {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(maxX - minX, 200),
      height: Math.max(maxY - minY, 200),
    }
  }, [shapes])

  // Fit to screen helper
  const fitToScreen = useCallback(() => {
    if (!containerRef.current) return
    const container = containerRef.current
    const cw = container.clientWidth || 800
    const ch = container.clientHeight || 360
    const padding = 48

    const availW = Math.max(cw - padding * 2, 100)
    const availH = Math.max(ch - padding * 2, 100)

    const scaleX = availW / bounds.width
    const scaleY = availH / bounds.height
    const nextZoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.12), 1.0)

    const centerX = bounds.minX + bounds.width / 2
    const centerY = bounds.minY + bounds.height / 2

    const nextPanX = cw / 2 - centerX * nextZoom
    const nextPanY = ch / 2 - centerY * nextZoom

    setZoom(nextZoom)
    setPan({ x: nextPanX, y: nextPanY })
  }, [bounds])

  // Center and fit on initial mount or template change
  useEffect(() => {
    fitToScreen()
    const timer = setTimeout(fitToScreen, 60)
    return () => clearTimeout(timer)
  }, [fitToScreen])

  // Non-passive wheel event listener to support zoom in/out with cursor centering
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()

      const rect = el.getBoundingClientRect()
      const cursorX = e.clientX - rect.left
      const cursorY = e.clientY - rect.top

      setZoom((prevZoom) => {
        const factor = e.deltaY < 0 ? 1.15 : 0.87
        const newZoom = Math.max(0.12, Math.min(prevZoom * factor, 3.5))

        setPan((prevPan) => ({
          x: cursorX - ((cursorX - prevPan.x) / prevZoom) * newZoom,
          y: cursorY - ((cursorY - prevPan.y) / prevZoom) * newZoom,
        }))

        return newZoom
      })
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [])

  // Mouse drag panning handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return // Only primary mouse button
    setIsDragging(true)
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    const dx = e.clientX - dragStartRef.current.mouseX
    const dy = e.clientY - dragStartRef.current.mouseY
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const zoomIn = () => {
    if (!containerRef.current) return
    const cw = containerRef.current.clientWidth / 2
    const ch = containerRef.current.clientHeight / 2
    setZoom((prevZoom) => {
      const nextZoom = Math.min(prevZoom * 1.25, 3.5)
      setPan((prevPan) => ({
        x: cw - ((cw - prevPan.x) / prevZoom) * nextZoom,
        y: ch - ((ch - prevPan.y) / prevZoom) * nextZoom,
      }))
      return nextZoom
    })
  }

  const zoomOut = () => {
    if (!containerRef.current) return
    const cw = containerRef.current.clientWidth / 2
    const ch = containerRef.current.clientHeight / 2
    setZoom((prevZoom) => {
      const nextZoom = Math.max(prevZoom / 1.25, 0.12)
      setPan((prevPan) => ({
        x: cw - ((cw - prevPan.x) / prevZoom) * nextZoom,
        y: ch - ((ch - prevPan.y) / prevZoom) * nextZoom,
      }))
      return nextZoom
    })
  }

  return (
    <div
      ref={containerRef}
      className={`template-interactive-viewport ${isDragging ? 'is-dragging' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Interactive Transform Canvas */}
      <div
        className="template-interactive-canvas"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {shapes.map((s) => {
          const sx = s.x || 0
          const sy = s.y || 0
          const role = s.meta?.templateRole

          // 1. FRAME SHAPES
          if (s.type === 'frame') {
            const fw = s.props?.w || 800
            const fh = s.props?.h || 600
            return (
              <div
                key={s.id}
                className="preview-shape-frame"
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  width: fw,
                  height: fh,
                }}
              >
                <div className="preview-frame-header">
                  <span className="preview-frame-name">{s.props?.name || 'Section'}</span>
                </div>
              </div>
            )
          }

          // 2. ZONE SHAPES (Open Canvas Columns & Containers)
          if (role === 'zone') {
            const zw = s.props?.w || 300
            const zh = s.props?.h || 500
            const paragraphs = extractRichTextLines(s.props?.richText)

            return (
              <div
                key={s.id}
                className="preview-shape-zone"
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  width: zw,
                  height: zh,
                }}
              >
                <div className="preview-zone-header">
                  {paragraphs.map((para, pIdx) => (
                    <p key={pIdx} className={`preview-zone-line ${pIdx === 0 ? 'title' : 'prompt'}`}>
                      {para.map((span, sIdx) => (
                        <span
                          key={sIdx}
                          style={{
                            fontWeight: span.bold ? 700 : 400,
                            fontStyle: span.italic ? 'italic' : 'normal',
                          }}
                        >
                          {span.text}
                        </span>
                      ))}
                    </p>
                  ))}
                </div>
              </div>
            )
          }

          // 3. SIDE INSTRUCTION PANELS
          if (role === 'side-card') {
            const sw = s.props?.w || 320
            const sh = s.props?.h || 560
            const paragraphs = extractRichTextLines(s.props?.richText)

            return (
              <div
                key={s.id}
                className="preview-shape-sidecard"
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  width: sw,
                  height: sh,
                }}
              >
                {paragraphs.map((para, pIdx) => {
                  const text = para.map((span) => span.text).join('')
                  if (!text.trim()) return <div key={pIdx} style={{ height: 6 }} />
                  const isTitle = pIdx === 0
                  const isBadge = pIdx === 1
                  const isSectionHead = text.includes('HOW TO') || text.includes('Supply')
                  const isTip = text.startsWith('💡')

                  return (
                    <p
                      key={pIdx}
                      className={`preview-side-line ${
                        isTitle ? 'title' : isBadge ? 'badge' : isSectionHead ? 'section-head' : isTip ? 'tip' : ''
                      }`}
                    >
                      {para.map((span, sIdx) => (
                        <span
                          key={sIdx}
                          style={{
                            fontWeight: span.bold || isTitle || isSectionHead ? 700 : 400,
                            fontStyle: span.italic || isBadge || isTip ? 'italic' : 'normal',
                          }}
                        >
                          {span.text}
                        </span>
                      ))}
                    </p>
                  )
                })}
              </div>
            )
          }

          // 4. HEADER CARDS & STEP CARDS
          if (role === 'header-card' || role === 'step-card') {
            const hw = s.props?.w || 260
            const hh = s.props?.h || 90
            const paragraphs = extractRichTextLines(s.props?.richText)

            return (
              <div
                key={s.id}
                className="preview-shape-headercard"
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  width: hw,
                  height: hh,
                }}
              >
                {paragraphs.map((para, pIdx) => (
                  <p key={pIdx} className={pIdx === 0 ? 'title' : 'subtitle'}>
                    {para.map((span, sIdx) => (
                      <span
                        key={sIdx}
                        style={{
                          fontWeight: span.bold || pIdx === 0 ? 700 : 400,
                          fontStyle: span.italic ? 'italic' : 'normal',
                        }}
                      >
                        {span.text}
                      </span>
                    ))}
                  </p>
                ))}
              </div>
            )
          }

          // 4b. STICKERS & SMILEYS
          if (role === 'sticker' || s.meta?.sticker) {
            const stickerScale = s.meta?.scale || 1.0
            const emoji = s.meta?.emoji || '⭐️'
            const labelText = s.meta?.label || ''
            const colorName = s.props?.color || 'yellow'
            const colorTheme = NOTE_COLORS[colorName] || NOTE_COLORS.yellow
            const rot = s.rotation || 0

            return (
              <div
                key={s.id}
                className="preview-shape-sticker"
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  backgroundColor: colorTheme.bg,
                  borderColor: colorTheme.border,
                  color: colorTheme.text,
                  transform: rot ? `rotate(${rot}deg)` : undefined,
                  transformOrigin: 'center center',
                  zIndex: 10,
                }}
              >
                <span className="preview-sticker-emoji" style={{ fontSize: `${Math.round(22 * stickerScale)}px` }}>
                  {emoji}
                </span>
                {labelText && (
                  <span className="preview-sticker-label" style={{ fontSize: `${Math.max(Math.round(11 * stickerScale), 10)}px` }}>
                    {labelText}
                  </span>
                )}
              </div>
            )
          }

          // 5. STICKY NOTES
          if (s.type === 'note' || role === 'sticky') {
            const baseW = s.meta?.aspect === '2x' ? 380 : 180
            const scale = s.props?.scale || 0.62
            const nw = baseW * scale
            const nh = 180 * scale
            const paragraphs = extractRichTextLines(s.props?.richText)
            const colorName = s.props?.color || 'yellow'
            const colorTheme = NOTE_COLORS[colorName] || NOTE_COLORS.yellow

            return (
              <div
                key={s.id}
                className="preview-shape-sticky"
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  width: nw,
                  height: nh,
                  backgroundColor: colorTheme.bg,
                  borderColor: colorTheme.border,
                  color: colorTheme.text,
                }}
              >
                <div className="preview-sticky-body" style={{ transform: `scale(${Math.max(scale, 0.7)})`, transformOrigin: '0 0' }}>
                  {paragraphs.map((para, pIdx) => (
                    <p key={pIdx} className="preview-sticky-line">
                      {para.map((span, sIdx) => (
                        <span
                          key={sIdx}
                          style={{
                            fontWeight: span.bold ? 700 : 400,
                            fontStyle: span.italic ? 'italic' : 'normal',
                          }}
                        >
                          {span.text}
                        </span>
                      ))}
                    </p>
                  ))}
                </div>
              </div>
            )
          }

          // 6. GENERAL GEO SHAPES
          if (s.type === 'geo') {
            const gw = s.props?.w || 140
            const gh = s.props?.h || 80
            const paragraphs = extractRichTextLines(s.props?.richText)

            return (
              <div
                key={s.id}
                className="preview-shape-geo"
                style={{
                  position: 'absolute',
                  left: sx,
                  top: sy,
                  width: gw,
                  height: gh,
                }}
              >
                {paragraphs.map((para, pIdx) => (
                  <p key={pIdx}>
                    {para.map((span, sIdx) => (
                      <span
                        key={sIdx}
                        style={{
                          fontWeight: span.bold ? 700 : 400,
                          fontStyle: span.italic ? 'italic' : 'normal',
                        }}
                      >
                        {span.text}
                      </span>
                    ))}
                  </p>
                ))}
              </div>
            )
          }

          return null
        })}
      </div>

      {/* Interactive Helper Affordance Pill (Bottom-Left) */}
      <div className="preview-floating-hint">
        <Hand size={12} className="hint-icon" />
        <span>Scroll to zoom • Drag to pan</span>
      </div>

      {/* Floating Zoom & Fit Toolbar (Bottom-Right) */}
      <div className="preview-floating-controls" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="preview-ctrl-btn"
          onClick={zoomOut}
          title="Zoom out (Mouse wheel down)"
        >
          <Minus size={13} />
        </button>
        <button
          type="button"
          className="preview-ctrl-btn preview-zoom-pct"
          onClick={fitToScreen}
          title="Reset zoom to fit"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          className="preview-ctrl-btn"
          onClick={zoomIn}
          title="Zoom in (Mouse wheel up)"
        >
          <Plus size={13} />
        </button>
        <button
          type="button"
          className="preview-ctrl-btn preview-fit-btn"
          onClick={fitToScreen}
          title="Fit entire template on screen"
        >
          <Maximize2 size={13} />
          <span style={{ fontSize: 11, fontWeight: 600, marginLeft: 2 }}>Fit</span>
        </button>
      </div>
    </div>
  )
}
