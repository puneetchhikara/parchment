import React, { useState, useEffect, useRef } from 'react'
import type { Editor, TLShape, TLShapeId } from 'tldraw'
import {
  Copy,
  Trash2,
  Lock,
  Unlock,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  Link as LinkIcon,
  Check,
  Shapes,
  MoreVertical,
  Type,
  Square,
  Circle,
  Diamond,
  ExternalLink,
  ArrowRight,
  RotateCcw,
  Download,
  ArrowLeftRight,
  Crop,
  ChevronsUp,
  ChevronsDown,
  FileImage,
  Table as TableIcon,
  Plus,
  Minus,
  Palette,
  Sparkles,
} from 'lucide-react'
import { exportAs } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import { smartCopySelection, triggerParchmentToast } from '../utils/parchmentClipboard'
import { ICON_COLORS } from '../utils/iconLibrary'
import { urlToOfflineDataUrl } from '../utils/offlineAssetManager'
import {
  MIRO_FONTS,
  MIRO_COLOR_GRID,
  MIRO_FONT_SIZES,
  MIRO_COLOR_TO_TLDRAW,
  type MiroFont,
  type MiroPaletteColor,
} from '../utils/miroFonts'

interface MiroContextToolbarProps {
  editor: Editor | null
}

export const MiroContextToolbar: React.FC<MiroContextToolbarProps> = ({
  editor,
}) => {
  const [selectedShapes, setSelectedShapes] = useState<TLShape[]>([])
  const [toolbarPos, setToolbarPos] = useState<{ x: number; y: number; isFlipped: boolean } | null>(null)

  // Dropdown states
  const [fontMenuOpen, setFontMenuOpen] = useState(false)
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false)
  const [alignMenuOpen, setAlignMenuOpen] = useState(false)
  const [textColorMenuOpen, setTextColorMenuOpen] = useState(false)
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false)
  const [fillMenuOpen, setFillMenuOpen] = useState(false)
  const [typeMenuOpen, setTypeMenuOpen] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [fontSearch, setFontSearch] = useState('')

  // Arrow / Connector specific menu states
  const [arrowStartMenuOpen, setArrowStartMenuOpen] = useState(false)
  const [arrowEndMenuOpen, setArrowEndMenuOpen] = useState(false)
  const [arrowTypeMenuOpen, setArrowTypeMenuOpen] = useState(false)
  const [arrowColorMenuOpen, setArrowColorMenuOpen] = useState(false)
  const [arrowStrokeMenuOpen, setArrowStrokeMenuOpen] = useState(false)

  // Table specific menu states
  const [tableGridMenuOpen, setTableGridMenuOpen] = useState(false)
  const [gridHoverDims, setGridHoverDims] = useState<{ r: number; c: number } | null>(null)
  const [gridInputCols, setGridInputCols] = useState('')
  const [gridInputRows, setGridInputRows] = useState('')
  const [tableThemeMenuOpen, setTableThemeMenuOpen] = useState(false)
  const [tableMoreMenuOpen, setTableMoreMenuOpen] = useState(false)

  // Link edit prompt state
  const [isEditingLink, setIsEditingLink] = useState(false)
  const [linkInputVal, setLinkInputVal] = useState('')
  const [svgColorMenuOpen, setSvgColorMenuOpen] = useState(false)

  const toolbarRef = useRef<HTMLDivElement>(null)

  // Close all dropdowns
  const closeAllMenus = () => {
    setFontMenuOpen(false)
    setSizeMenuOpen(false)
    setAlignMenuOpen(false)
    setTextColorMenuOpen(false)
    setHighlightMenuOpen(false)
    setFillMenuOpen(false)
    setTypeMenuOpen(false)
    setMoreMenuOpen(false)
    setIsEditingLink(false)
    setArrowStartMenuOpen(false)
    setArrowEndMenuOpen(false)
    setArrowTypeMenuOpen(false)
    setArrowColorMenuOpen(false)
    setArrowStrokeMenuOpen(false)
    setTableGridMenuOpen(false)
    setTableThemeMenuOpen(false)
    setTableMoreMenuOpen(false)
    setSvgColorMenuOpen(false)
  }

  // Update position based on selection with viewport collision clamping and flipping
  useEffect(() => {
    if (!editor) return

    const updatePosition = () => {
      const toolId = editor.getCurrentToolId()
      const isDrawingOrPointerBusy =
        toolId === 'draw' ||
        toolId === 'highlight' ||
        toolId === 'eraser' ||
        toolId === 'laser' ||
        editor.inputs.isDragging ||
        editor.inputs.isPointing

      if (isDrawingOrPointerBusy) {
        setToolbarPos(null)
        closeAllMenus()
        return
      }

      const selected = editor.getSelectedShapes()
      setSelectedShapes(selected)

      if (selected.length === 0 || (selected.length === 1 && selected[0].type === 'draw')) {
        setToolbarPos(null)
        closeAllMenus()
        return
      }

      const bounds = editor.getSelectionPageBounds()
      if (!bounds) {
        setToolbarPos(null)
        return
      }

      // Convert page coordinates of selection to screen coordinates
      const screenTopCenter = editor.pageToScreen({
        x: bounds.midX,
        y: bounds.minY,
      })
      const screenBottomCenter = editor.pageToScreen({
        x: bounds.midX,
        y: bounds.maxY,
      })

      const toolbarEl = toolbarRef.current
      const toolbarWidth = toolbarEl ? toolbarEl.getBoundingClientRect().width : 420
      const toolbarHeight = toolbarEl ? toolbarEl.getBoundingClientRect().height : 42
      const padding = 16
      const halfWidth = toolbarWidth / 2

      // Clamp X within viewport and clear of the left drawing dock (~88px wide)
      const minX = 104 + halfWidth
      const maxX = Math.max(minX, window.innerWidth - padding - halfWidth)
      const clampedX = Math.max(minX, Math.min(maxX, screenTopCenter.x))

      // Determine vertical position: flip below element if insufficient space above (e.g. topbar is at 64px)
      const spaceAbove = screenTopCenter.y - 64 // 64px for Miro topbar
      const needsFlip = spaceAbove < toolbarHeight + 14

      const posY = needsFlip
        ? Math.min(window.innerHeight - toolbarHeight - padding, screenBottomCenter.y + 12)
        : Math.max(64 + toolbarHeight + 6, screenTopCenter.y - 12)

      setToolbarPos({
        x: clampedX,
        y: posY,
        isFlipped: needsFlip,
      })
    }

    updatePosition()
    const rafId = requestAnimationFrame(updatePosition)

    const unlisten = editor.store.listen(() => {
      updatePosition()
    })

    window.addEventListener('resize', updatePosition)

    let resizeObserver: ResizeObserver | null = null
    if (toolbarRef.current && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updatePosition()
      })
      resizeObserver.observe(toolbarRef.current)
    }

    return () => {
      cancelAnimationFrame(rafId)
      unlisten()
      window.removeEventListener('resize', updatePosition)
      if (resizeObserver) resizeObserver.disconnect()
    }
  }, [editor])

  if (!editor || !toolbarPos || selectedShapes.length === 0) {
    return null
  }

  const primaryShape = selectedShapes[0]
  const isLocked = primaryShape.isLocked
  const shapeMeta = (primaryShape.meta || {}) as Record<string, any>
  const shapeProps = (primaryShape.props || {}) as Record<string, any>

  const isStickyNote =
    primaryShape.type === 'note' ||
    (primaryShape.type === 'geo' && (primaryShape.meta as any)?.isSticky)
  const showFillColor = isStickyNote || (primaryShape.type === 'geo' && !(primaryShape.meta as any)?.isSticky)

  // Color mapping from tldraw names to hex
  const TLDRAW_COLOR_TO_HEX: Record<string, string> = {
    yellow: '#FEF3A7',
    orange: '#FED7AA',
    'light-red': '#FECDD3',
    red: '#F87171',
    'light-green': '#A7F3D0',
    green: '#22C55E',
    'light-blue': '#BFDBFE',
    blue: '#3B82F6',
    'light-violet': '#E9D5FF',
    violet: '#8B5CF6',
    grey: '#E5E7EB',
    black: '#1F2937',
    white: '#FFFFFF',
  }

  // Current values
  const currentFontFamily = shapeMeta.fontFamily || "'Inter', sans-serif"
  const currentFontName =
    shapeMeta.fontName ||
    MIRO_FONTS.find((f) => f.fontFamily === currentFontFamily)?.name ||
    'Inter'
  const currentFontSize = shapeMeta.fontSize || (shapeProps.size === 'xl' ? 48 : shapeProps.size === 'l' ? 32 : shapeProps.size === 's' ? 14 : 20)
  const isBold = shapeMeta.bold === true
  const currentHighlight = shapeMeta.highlightColor || 'transparent'
  const currentTextColor = shapeMeta.textColor || (shapeProps.color === 'black' ? '#1F2937' : shapeProps.color || '#1F2937')
  const currentAlign = shapeProps.align || shapeProps.textAlign || 'start'

  // Active fill hex for sticky notes / shapes
  const activeFillHex =
    shapeMeta.fillColor ||
    TLDRAW_COLOR_TO_HEX[shapeProps.color] ||
    (typeof shapeProps.color === 'string' && shapeProps.color.startsWith('#') ? shapeProps.color : '#FEF3A7')

  // Update shape metadata and props
  const updateSelectedMeta = (metaUpdates: Record<string, any>, propUpdates: Record<string, any> = {}) => {
    const updates = selectedShapes.map((s) => ({
      id: s.id,
      type: s.type,
      meta: {
        ...(s.meta || {}),
        ...metaUpdates,
      },
      props: {
        ...(s.props as any),
        ...propUpdates,
      },
    }))
    editor.updateShapes(updates as any)
  }

  // Handle Font Change
  const handleFontSelect = (font: MiroFont) => {
    updateSelectedMeta({
      fontFamily: font.fontFamily,
      fontName: font.name,
    })
    setFontMenuOpen(false)
  }

  // Handle Font Size Change
  const handleFontSizeChange = (size: number) => {
    const tldrawSize = size <= 14 ? 's' : size <= 24 ? 'm' : size <= 40 ? 'l' : 'xl'
    updateSelectedMeta(
      { fontSize: size },
      { size: tldrawSize }
    )
    setSizeMenuOpen(false)
  }

  // Handle Font Size Stepper (+ / -)
  const handleSizeStep = (delta: number) => {
    const nextSize = Math.max(8, Math.min(200, Number(currentFontSize) + delta))
    handleFontSizeChange(nextSize)
  }

  // Handle Bold Toggle
  const handleToggleBold = () => {
    updateSelectedMeta({ bold: !isBold })
  }

  // Handle Alignment Change
  const handleAlignChange = (align: 'start' | 'middle' | 'end') => {
    updateSelectedMeta(
      { textAlign: align },
      {
        align,
        textAlign: align,
      }
    )
    setAlignMenuOpen(false)
  }

  // Handle Text Color Change (DO NOT overwrite sticky note background color!)
  const handleTextColorChange = (color: MiroPaletteColor) => {
    const updates = selectedShapes.map((s) => ({
      id: s.id,
      type: s.type,
      meta: {
        ...(s.meta || {}),
        textColor: color.hex,
      },
      props: {
        ...(s.props as any),
        // Only update props.color for text shapes, NOT for notes or geo shapes!
        ...(s.type === 'text' ? { color: color.hex === '#FFFFFF' ? 'white' : 'black' } : {}),
      },
    }))
    editor.updateShapes(updates as any)
    setTextColorMenuOpen(false)
  }

  // Handle Highlight Color Change
  const handleHighlightColorChange = (color: MiroPaletteColor) => {
    updateSelectedMeta({ highlightColor: color.hex })
    setHighlightMenuOpen(false)
  }

  // Handle Fill / Sticky Background Color
  const handleFillColorChange = (color: MiroPaletteColor) => {
    const tldrawColor = MIRO_COLOR_TO_TLDRAW[color.hex] || 'yellow'
    const updates = selectedShapes.map((s) => ({
      id: s.id,
      type: s.type,
      meta: {
        ...(s.meta || {}),
        fillColor: color.hex,
      },
      props: {
        ...(s.props as any),
        color: tldrawColor,
        ...(s.type === 'geo' ? { fill: color.isTransparent ? 'none' : 'semi' } : {}),
      },
    }))
    editor.updateShapes(updates as any)
    setFillMenuOpen(false)
  }

  // Switch Shape Type (Sticky <-> Text <-> Rectangle <-> Circle)
  const handleSwitchType = (newType: string, geo?: string) => {
    const updates = selectedShapes.map((s) => {
      const text = (s.props as any)?.richText?.text || ''
      if (newType === 'note') {
        return {
          id: s.id,
          type: 'note',
          props: {
            color: 'yellow',
            richText: toRichText(text),
            size: 'm',
          },
        }
      } else if (newType === 'text') {
        return {
          id: s.id,
          type: 'text',
          props: {
            color: 'black',
            richText: toRichText(text || 'Text'),
            size: 'm',
          },
        }
      } else if (newType === 'geo') {
        return {
          id: s.id,
          type: 'geo',
          props: {
            geo: geo || 'rectangle',
            color: 'black',
            fill: 'semi',
            w: 180,
            h: 120,
            richText: toRichText(text),
          },
        }
      }
      return s
    })
    editor.updateShapes(updates as any)
    setTypeMenuOpen(false)
  }

  // Toggle List format in RichText
  const handleToggleList = () => {
    const updates = selectedShapes.map((shape) => {
      const current = (shape.props as any)?.richText?.text || ''
      const lines = current.split('\n')
      const isListed = lines.every((l: string) => l.startsWith('• ') || l.trim() === '')
      const newText = isListed
        ? lines.map((l: string) => l.replace(/^•\s*/, '')).join('\n')
        : lines.map((l: string) => (l.trim() ? `• ${l}` : l)).join('\n')

      return {
        id: shape.id,
        type: shape.type,
        props: {
          ...(shape.props as any),
          richText: toRichText(newText),
        },
      }
    })
    editor.updateShapes(updates as any)
  }

  // Set URL Link on Shape
  const handleSaveLink = () => {
    if (!linkInputVal.trim()) return
    const updates = selectedShapes.map((s) => ({
      id: s.id,
      type: s.type,
      props: {
        ...(s.props as any),
        url: linkInputVal.trim(),
      },
      meta: {
        ...(s.meta || {}),
        url: linkInputVal.trim(),
      },
    }))
    editor.updateShapes(updates as any)
    setIsEditingLink(false)
  }

  // Duplicate Selection
  const handleDuplicate = () => {
    editor.duplicateShapes(selectedShapes.map((s) => s.id))
  }

  // Delete Selection
  const handleDelete = () => {
    editor.deleteShapes(selectedShapes.map((s) => s.id))
  }

  // Toggle Lock
  const handleToggleLock = () => {
    editor.toggleLock(selectedShapes.map((s) => s.id))
  }

  // Bring to front
  const handleBringToFront = () => {
    editor.bringToFront(selectedShapes.map((s) => s.id))
    setMoreMenuOpen(false)
  }

  // Send to back
  const handleSendToBack = () => {
    editor.sendToBack(selectedShapes.map((s) => s.id))
    setMoreMenuOpen(false)
  }

  // Export selection as PNG
  const handleExportSelection = async () => {
    const ids = selectedShapes.map((s) => s.id) as TLShapeId[]
    await exportAs(editor, ids, { format: 'png', name: 'parchment-selection' })
    setMoreMenuOpen(false)
  }

  // Filtered fonts
  const filteredFonts = MIRO_FONTS.filter((f) =>
    f.name.toLowerCase().includes(fontSearch.toLowerCase())
  )
  // ========================================================
  // 0. TABLE TOOLBAR (First-Class Spreadsheet & Grid Toolbar)
  // ========================================================
  if (primaryShape.type === 'table') {
    const tableProps = (primaryShape.props || {}) as {
      w: number
      h: number
      rows: number
      cols: number
      data: string[][]
      theme?: string
    }
    const rows = tableProps.rows || tableProps.data?.length || 3
    const cols = tableProps.cols || tableProps.data?.[0]?.length || 3
    const data = tableProps.data || Array(rows).fill(null).map(() => Array(cols).fill(''))
    const activeTheme = tableProps.theme || 'white'

    const handleAddRow = () => {
      const newRow = Array(cols).fill('')
      const nextData = [...data, newRow]
      editor.updateShape({
        id: primaryShape.id,
        type: 'table',
        props: {
          ...tableProps,
          rows: nextData.length,
          h: Math.max(tableProps.h + 38, 140),
          data: nextData,
        },
      })
      triggerParchmentToast(`Added row (${nextData.length} total)`, '➕')
    }

    const handleRemoveRow = () => {
      if (rows <= 1) {
        triggerParchmentToast('Table must have at least 1 row', '⚠️')
        return
      }
      const nextData = data.slice(0, -1)
      editor.updateShape({
        id: primaryShape.id,
        type: 'table',
        props: {
          ...tableProps,
          rows: nextData.length,
          h: Math.max(tableProps.h - 38, 100),
          data: nextData,
        },
      })
      triggerParchmentToast(`Removed row (${nextData.length} remaining)`, '➖')
    }

    const handleAddCol = () => {
      const nextData = data.map((row) => [...row, ''])
      const nextCols = nextData[0]?.length || cols + 1
      editor.updateShape({
        id: primaryShape.id,
        type: 'table',
        props: {
          ...tableProps,
          cols: nextCols,
          w: Math.max(tableProps.w + 110, 220),
          data: nextData,
        },
      })
      triggerParchmentToast(`Added column (${nextCols} total)`, '➕')
    }

    const handleRemoveCol = () => {
      if (cols <= 1) {
        triggerParchmentToast('Table must have at least 1 column', '⚠️')
        return
      }
      const nextData = data.map((row) => row.slice(0, -1))
      const nextCols = nextData[0]?.length || 1
      editor.updateShape({
        id: primaryShape.id,
        type: 'table',
        props: {
          ...tableProps,
          cols: nextCols,
          w: Math.max(tableProps.w - 110, 160),
          data: nextData,
        },
      })
      triggerParchmentToast(`Removed column (${nextCols} remaining)`, '➖')
    }

    const handleSetTheme = (themeKey: string) => {
      editor.updateShape({
        id: primaryShape.id,
        type: 'table',
        props: {
          ...tableProps,
          theme: themeKey,
        },
      })
      setTableThemeMenuOpen(false)
    }

    const handleResizeTable = (targetRows: number, targetCols: number) => {
      const nextRows = Math.max(1, Math.min(30, Math.round(targetRows)))
      const nextCols = Math.max(1, Math.min(20, Math.round(targetCols)))
      const nextData: string[][] = Array.from({ length: nextRows }, (_, r) =>
        Array.from({ length: nextCols }, (_, c) => data[r]?.[c] ?? '')
      )
      const nextW = Math.max(160, tableProps.w + (nextCols - cols) * 110)
      const nextH = Math.max(110, tableProps.h + (nextRows - rows) * 38)
      editor.updateShape({
        id: primaryShape.id,
        type: 'table',
        props: {
          ...tableProps,
          rows: nextRows,
          cols: nextCols,
          w: nextW,
          h: nextH,
          data: nextData,
        },
      })
      setTableGridMenuOpen(false)
      setGridHoverDims(null)
      triggerParchmentToast(`Resized table to ${nextRows} × ${nextCols}`, '⊞')
    }

    const handleClearContents = () => {
      const emptyData = data.map((row) => row.map(() => ''))
      editor.updateShape({
        id: primaryShape.id,
        type: 'table',
        props: {
          ...tableProps,
          data: emptyData,
        },
      })
      triggerParchmentToast('Cleared all cell contents', '🧹')
    }

    const handleCopyCSV = () => {
      const tsv = data.map((row) => row.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join('\t')).join('\n')
      navigator.clipboard.writeText(tsv)
      triggerParchmentToast('Copied table data (pasteable into Excel / Sheets)', '📋')
    }

    const handleExportCSV = () => {
      const csv = data.map((row) => row.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join(',')).join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `parchment_table_${rows}x${cols}.csv`
      a.click()
      URL.revokeObjectURL(url)
      triggerParchmentToast('Exported table as CSV file', '📥')
    }

    const themes = [
      { id: 'white', name: 'White', color: '#ffffff', border: '#e2e8f0' },
      { id: 'cream', name: 'Parchment Cream', color: '#fdfbf7', border: '#e7dfcf' },
      { id: 'slate', name: 'Slate Gray', color: '#f8fafc', border: '#cbd5e1' },
      { id: 'blue', name: 'Soft Blue', color: '#eff6ff', border: '#bfdbfe' },
      { id: 'green', name: 'Soft Green', color: '#f0fdf4', border: '#bbf7d0' },
      { id: 'amber', name: 'Soft Amber', color: '#fffbeb', border: '#fde68a' },
    ]

    return (
      <div
        ref={toolbarRef}
        className="miro-context-toolbar table-context-toolbar"
        style={{
          left: `${toolbarPos.x}px`,
          top: `${toolbarPos.y}px`,
          transform: toolbarPos.isFlipped ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clickable Table Dimensions Chip + Figma-style Grid Picker */}
        <div className="context-item-wrapper" style={{ position: 'relative' }}>
          <button
            type="button"
            className={`context-btn ${tableGridMenuOpen ? 'active' : ''}`}
            title="Click to resize table grid"
            onClick={() => {
              const nextOpen = !tableGridMenuOpen
              closeAllMenus()
              if (nextOpen) {
                setGridInputCols(String(cols))
                setGridInputRows(String(rows))
                setGridHoverDims(null)
                setTableGridMenuOpen(true)
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 9px',
              fontSize: '12px',
              fontWeight: 600,
              color: '#1e293b',
              backgroundColor: tableGridMenuOpen ? '#e2e8f0' : '#f1f5f9',
              borderRadius: '6px',
              height: '28px',
            }}
          >
            <TableIcon size={13} strokeWidth={2.2} />
            <span>{rows} × {cols}</span>
            <ChevronDown size={11} style={{ opacity: 0.65 }} />
          </button>

          {tableGridMenuOpen && (
            <div
              className="context-dropdown"
              onMouseLeave={() => setGridHoverDims(null)}
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                backgroundColor: '#ffffff',
                borderRadius: '10px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.16)',
                border: '1px solid #e2e8f0',
                padding: '10px',
                zIndex: 1000,
                width: '204px',
                boxSizing: 'border-box',
              }}
            >
              {/* Figma-style Cols x Rows numeric inputs */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '10px',
                }}
              >
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    padding: '3px 6px',
                  }}
                  title="Columns"
                >
                  <span style={{ fontSize: '10px', fontWeight: 600, color: '#64748b' }}>C</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={gridHoverDims ? gridHoverDims.c : gridInputCols}
                    onChange={(e) => {
                      setGridHoverDims(null)
                      setGridInputCols(e.target.value)
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation()
                      if (e.key === 'Enter') {
                        const cVal = parseInt(gridInputCols, 10) || cols
                        const rVal = parseInt(gridInputRows, 10) || rows
                        handleResizeTable(rVal, cVal)
                      }
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      outline: 'none',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: '#0f172a',
                      textAlign: 'center',
                    }}
                  />
                </div>
                <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>×</span>
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    padding: '3px 6px',
                  }}
                  title="Rows"
                >
                  <span style={{ fontSize: '10px', fontWeight: 600, color: '#64748b' }}>R</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={gridHoverDims ? gridHoverDims.r : gridInputRows}
                    onChange={(e) => {
                      setGridHoverDims(null)
                      setGridInputRows(e.target.value)
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation()
                      if (e.key === 'Enter') {
                        const cVal = parseInt(gridInputCols, 10) || cols
                        const rVal = parseInt(gridInputRows, 10) || rows
                        handleResizeTable(rVal, cVal)
                      }
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      outline: 'none',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: '#0f172a',
                      textAlign: 'center',
                    }}
                  />
                </div>
              </div>

              {/* 8x8 Interactive Grid Matrix */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(8, 1fr)',
                  gap: '3px',
                }}
              >
                {Array.from({ length: 8 }, (_, rIdx) =>
                  Array.from({ length: 8 }, (_, cIdx) => {
                    const rNum = rIdx + 1
                    const cNum = cIdx + 1
                    const isHovered = gridHoverDims
                      ? rNum <= gridHoverDims.r && cNum <= gridHoverDims.c
                      : false
                    const isCurrent = !gridHoverDims && rNum <= rows && cNum <= cols
                    return (
                      <button
                        key={`${rNum}-${cNum}`}
                        type="button"
                        onMouseEnter={() => setGridHoverDims({ r: rNum, c: cNum })}
                        onClick={() => handleResizeTable(rNum, cNum)}
                        title={`${rNum} rows × ${cNum} cols`}
                        style={{
                          width: '100%',
                          aspectRatio: '1 / 1',
                          borderRadius: '3px',
                          border: isHovered
                            ? '1px solid #475569'
                            : isCurrent
                            ? '1px solid #94a3b8'
                            : '1px solid #e2e8f0',
                          backgroundColor: isHovered
                            ? '#cbd5e1'
                            : isCurrent
                            ? '#e2e8f0'
                            : '#f8fafc',
                          cursor: 'pointer',
                          padding: 0,
                          transition: 'background-color 0.06s ease, border-color 0.06s ease',
                        }}
                      />
                    )
                  })
                )}
              </div>

              <div
                style={{
                  marginTop: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '11px',
                  color: '#64748b',
                  fontWeight: 500,
                }}
              >
                <span>
                  {gridHoverDims
                    ? `${gridHoverDims.r} rows × ${gridHoverDims.c} cols`
                    : `${rows} rows × ${cols} cols`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const cVal = parseInt(gridInputCols, 10) || cols
                    const rVal = parseInt(gridInputRows, 10) || rows
                    handleResizeTable(rVal, cVal)
                  }}
                  style={{
                    border: 'none',
                    background: '#f1f5f9',
                    color: '#334155',
                    borderRadius: '4px',
                    padding: '2px 7px',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Apply
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="context-toolbar-divider" />

        {/* Clustered Row - / + Control */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '2px',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '7px',
            padding: '2px 4px',
            height: '28px',
            boxSizing: 'border-box',
          }}
        >
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: '#64748b',
              padding: '0 4px',
              userSelect: 'none',
            }}
          >
            Row
          </span>
          <button
            type="button"
            className="context-btn"
            title="Remove Last Row (-)"
            onClick={handleRemoveRow}
            style={{ width: '22px', height: '22px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px' }}
          >
            <Minus size={13} strokeWidth={2.3} />
          </button>
          <button
            type="button"
            className="context-btn"
            title="Add Row (+)"
            onClick={handleAddRow}
            style={{ width: '22px', height: '22px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px' }}
          >
            <Plus size={13} strokeWidth={2.3} />
          </button>
        </div>

        {/* Clustered Col - / + Control */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '2px',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '7px',
            padding: '2px 4px',
            height: '28px',
            boxSizing: 'border-box',
          }}
        >
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: '#64748b',
              padding: '0 4px',
              userSelect: 'none',
            }}
          >
            Col
          </span>
          <button
            type="button"
            className="context-btn"
            title="Remove Last Column (-)"
            onClick={handleRemoveCol}
            style={{ width: '22px', height: '22px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px' }}
          >
            <Minus size={13} strokeWidth={2.3} />
          </button>
          <button
            type="button"
            className="context-btn"
            title="Add Column (+)"
            onClick={handleAddCol}
            style={{ width: '22px', height: '22px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px' }}
          >
            <Plus size={13} strokeWidth={2.3} />
          </button>
        </div>

        <div className="context-toolbar-divider" />

        {/* Table Theme Picker */}
        <div className="context-item-wrapper">
          <button
            className={`context-btn ${tableThemeMenuOpen ? 'active' : ''}`}
            title="Table Style / Theme"
            onClick={() => {
              closeAllMenus()
              setTableThemeMenuOpen(!tableThemeMenuOpen)
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            <div
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '50%',
                backgroundColor: themes.find((t) => t.id === activeTheme)?.color || '#ffffff',
                border: '1.5px solid #64748b',
              }}
            />
            <ChevronDown size={11} />
          </button>

          {tableThemeMenuOpen && (
            <div
              className="context-dropdown"
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                backgroundColor: '#ffffff',
                borderRadius: '10px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
                border: '1px solid #e2e8f0',
                padding: '8px',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                zIndex: 1000,
                width: '180px',
              }}
            >
              {themes.map((t) => (
                <button
                  key={t.id}
                  onClick={() => handleSetTheme(t.id)}
                  title={t.name}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 4px',
                    borderRadius: '6px',
                    border: activeTheme === t.id ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                    backgroundColor: t.color,
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: 500,
                    color: '#334155',
                  }}
                >
                  <span style={{ fontSize: '10px', whiteSpace: 'nowrap' }}>{t.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="context-toolbar-divider" />

        {/* Copy Table as CSV/Sheets */}
        <button
          className="context-btn"
          title="Copy Table (TSV/CSV for Sheets & Excel)"
          onClick={handleCopyCSV}
        >
          <Copy size={16} />
        </button>

        {/* Lock */}
        <button
          className="context-btn"
          title={isLocked ? 'Unlock (Ctrl+Shift+L)' : 'Lock (Ctrl+Shift+L)'}
          onClick={handleToggleLock}
        >
          {isLocked ? <Unlock size={16} /> : <Lock size={16} />}
        </button>

        {/* Delete */}
        <button
          className="context-btn delete-btn"
          title="Delete Table (Del)"
          onClick={handleDelete}
        >
          <Trash2 size={16} />
        </button>

        {/* More Actions Dropdown */}
        <div className="context-item-wrapper">
          <button
            className={`context-btn ${tableMoreMenuOpen ? 'active' : ''}`}
            title="More table actions"
            onClick={() => {
              closeAllMenus()
              setTableMoreMenuOpen(!tableMoreMenuOpen)
            }}
          >
            <MoreVertical size={16} />
          </button>

          {tableMoreMenuOpen && (
            <div className="context-dropdown more-actions-dropdown">
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleAddRow()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Plus size={14} className="dropdown-action-icon" />
                  <span>Insert row below</span>
                </div>
              </button>

              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleRemoveRow()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Minus size={14} className="dropdown-action-icon" />
                  <span>Delete last row</span>
                </div>
              </button>

              <div className="dropdown-divider" />

              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleAddCol()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Plus size={14} className="dropdown-action-icon" />
                  <span>Insert column right</span>
                </div>
              </button>

              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleRemoveCol()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Minus size={14} className="dropdown-action-icon" />
                  <span>Delete last column</span>
                </div>
              </button>

              <div className="dropdown-divider" />

              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleExportCSV()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Download size={14} className="dropdown-action-icon" />
                  <span>Export as CSV file</span>
                </div>
              </button>

              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleClearContents()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <RotateCcw size={14} className="dropdown-action-icon" />
                  <span>Clear all cell contents</span>
                </div>
              </button>

              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleDuplicate()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Copy size={14} className="dropdown-action-icon" />
                  <span>Duplicate table</span>
                </div>
                <span className="shortcut-badge">Ctrl+D</span>
              </button>

              <div className="dropdown-divider" />

              <button
                className="dropdown-action-row danger"
                onClick={() => {
                  handleDelete()
                  setTableMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Trash2 size={14} className="dropdown-action-icon" />
                  <span>Delete table</span>
                </div>
                <span className="shortcut-badge">Del</span>
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ========================================================
  // 1. LINK / BOOKMARK SHAPE TOOLBAR (matching media_1791655806302_861eecd6.png)
  // ========================================================
  if (primaryShape.type === 'bookmark') {
    const bookmarkUrl = (primaryShape.props as any)?.url || ''

    return (
      <div
        ref={toolbarRef}
        className="miro-context-toolbar link-context-toolbar"
        style={{
          left: `${toolbarPos.x}px`,
          top: `${toolbarPos.y}px`,
          transform: toolbarPos.isFlipped ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Open Link in New Tab */}
        <button
          className="context-btn"
          title="Open link in new window"
          onClick={() => {
            if (bookmarkUrl) window.open(bookmarkUrl, '_blank')
          }}
        >
          <ExternalLink size={18} />
        </button>

        {/* Duplicate */}
        <button
          className="context-btn"
          title="Duplicate (Ctrl+D)"
          onClick={handleDuplicate}
        >
          <Copy size={18} />
        </button>

        {/* Delete */}
        <button
          className="context-btn text-red-500"
          title="Delete (Del)"
          onClick={handleDelete}
        >
          <Trash2 size={18} />
        </button>

        {/* Lock */}
        <button
          className={`context-btn ${isLocked ? 'locked' : ''}`}
          title={isLocked ? 'Unlock (Ctrl+Shift+L)' : 'Lock (Ctrl+Shift+L)'}
          onClick={handleToggleLock}
        >
          {isLocked ? <Unlock size={18} /> : <Lock size={18} />}
        </button>

        {/* More Options */}
        <div className="context-item-wrapper">
          <button
            className="context-btn"
            title="More actions"
            onClick={() => {
              closeAllMenus()
              setMoreMenuOpen(!moreMenuOpen)
            }}
          >
            <MoreVertical size={18} />
          </button>

          {moreMenuOpen && (
            <div className="context-dropdown more-dropdown">
              <button
                className="dropdown-action-row"
                onClick={async () => {
                  const res = await smartCopySelection(editor, 'link')
                  if (res.success) triggerParchmentToast(res.message, res.icon)
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <LinkIcon size={14} className="dropdown-action-icon" />
                  <span>Copy link</span>
                </div>
                <span className="shortcut-badge">Ctrl+C</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={async () => {
                  const res = await smartCopySelection(editor, 'image')
                  if (res.success) triggerParchmentToast(res.message, res.icon)
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Download size={14} className="dropdown-action-icon" />
                  <span>Copy as image</span>
                </div>
                <span className="shortcut-badge">Ctrl+Shift+C</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleDuplicate()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Copy size={14} className="dropdown-action-icon" />
                  <span>Duplicate</span>
                </div>
                <span className="shortcut-badge">Ctrl+D</span>
              </button>

              <div className="dropdown-divider" />

              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleBringToFront()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <ChevronsUp size={14} className="dropdown-action-icon" />
                  <span>Bring to front</span>
                </div>
                <span className="shortcut-badge">]</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleSendToBack()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <ChevronsDown size={14} className="dropdown-action-icon" />
                  <span>Send to back</span>
                </div>
                <span className="shortcut-badge">[</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleToggleLock()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  {isLocked ? (
                    <Unlock size={14} className="dropdown-action-icon" />
                  ) : (
                    <Lock size={14} className="dropdown-action-icon" />
                  )}
                  <span>{isLocked ? 'Unlock' : 'Lock'}</span>
                </div>
                <span className="shortcut-badge">Ctrl+Shift+L</span>
              </button>

              <div className="dropdown-divider" />

              <button
                className="dropdown-action-row danger"
                onClick={() => {
                  handleDelete()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Trash2 size={14} className="dropdown-action-icon" />
                  <span>Delete</span>
                </div>
                <span className="shortcut-badge">Del</span>
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ========================================================
  // 1b. IMAGE / GIF TOOLBAR (matching media_1791693230767_daa914dc.png)
  // ========================================================
  if (primaryShape.type === 'image') {
    const assetId = (primaryShape.props as any)?.assetId
    const asset = assetId ? editor.getAsset(assetId) : null
    const assetProps = (asset?.props || {}) as Record<string, any>
    const imageName = (primaryShape.meta as any)?.name || assetProps.name || 'Image'
    const truncatedName = imageName.length > 16 ? `${imageName.slice(0, 14)}...` : imageName

    const handleDownloadImage = () => {
      const src = assetProps.src
      if (!src) return
      const a = document.createElement('a')
      a.href = src
      a.download = `${imageName.replace(/\s+/g, '_') || 'image'}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    }

    const handleReplaceImage = () => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = () => {
          if (asset) {
            editor.updateAssets([
              {
                id: asset.id,
                type: 'image',
                props: {
                  ...asset.props,
                  src: reader.result as string,
                  name: file.name,
                },
              },
            ])
          }
        }
        reader.readAsDataURL(file)
      }
      input.click()
    }

    const handleAltText = () => {
      const current = (primaryShape.meta as any)?.alt || ''
      const promptVal = window.prompt('Set image ALT text (description):', current)
      if (promptVal !== null) {
        editor.updateShape({
          id: primaryShape.id,
          type: 'image',
          meta: {
            ...primaryShape.meta,
            alt: promptVal,
          },
        })
      }
    }

    const isEmojiImage =
      Boolean((primaryShape.meta as any)?.isEmoji) ||
      (primaryShape.meta as any)?.gifSource === 'noto-emoji' ||
      String(imageName).startsWith('Emoji ') ||
      String(assetProps.src || '').includes('notoemoji')

    const isSvgAsset =
      !isEmojiImage &&
      (assetProps.mimeType === 'image/svg+xml' ||
        String(assetProps.src || '').startsWith('data:image/svg+xml'))

    const isEmojiMotionActive =
      isEmojiImage &&
      (Boolean(assetProps.isAnimated) ||
        Boolean((primaryShape.meta as any)?.kineticMotion) ||
        Boolean((primaryShape.meta as any)?.isPlaying && (primaryShape.meta as any)?.gifSource === 'noto-emoji'))

    const handleToggleEmojiMotion = async () => {
      const meta = (primaryShape.meta || {}) as Record<string, any>
      const rawChar =
        meta.emojiChar ||
        (String(imageName).startsWith('Emoji ') ? String(imageName).replace(/^Emoji\s+/, '').trim() : '')

      if (isEmojiMotionActive) {
        // Turn motion OFF -> restore crisp static vector emoji if we have emojiChar
        if (rawChar && asset) {
          const emojiSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><text x="50" y="74" font-size="70" text-anchor="middle" font-family="'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif">${rawChar}</text></svg>`
          const staticSrc = `data:image/svg+xml;utf8,${encodeURIComponent(emojiSvg)}`
          editor.updateAssets([
            {
              id: asset.id,
              type: 'image',
              props: {
                ...asset.props,
                src: staticSrc,
                mimeType: 'image/svg+xml',
                isAnimated: false,
              },
            },
          ])
        }
        editor.updateShape({
          id: primaryShape.id,
          type: 'image',
          meta: {
            ...meta,
            isEmoji: true,
            emojiChar: rawChar || meta.emojiChar,
            isGif: false,
            isPlaying: false,
            kineticMotion: false,
          },
        })
        return
      }

      // Turn motion ON -> try Google Noto Animated Emoji CDN first; fall back to kinetic float
      if (rawChar && asset) {
        const fullCp = Array.from(String(rawChar))
          .map((ch) => ch.codePointAt(0)?.toString(16).toLowerCase())
          .filter(Boolean)
          .join('_')
        const noFe0fCp = fullCp.replace(/_?fe0f/g, '')
        const candidates = Array.from(new Set([fullCp, noFe0fCp].filter(Boolean)))

        for (const cp of candidates) {
          const gifUrl = `https://fonts.gstatic.com/s/e/notoemoji/latest/${cp}/512.gif`
          try {
            const res = await fetch(gifUrl, { method: 'HEAD', mode: 'cors' })
            if (res.ok) {
              editor.updateAssets([
                {
                  id: asset.id,
                  type: 'image',
                  props: {
                    ...asset.props,
                    src: gifUrl,
                    mimeType: 'image/gif',
                    isAnimated: true,
                  },
                },
              ])
              editor.updateShape({
                id: primaryShape.id,
                type: 'image',
                meta: {
                  ...meta,
                  isEmoji: true,
                  emojiChar: rawChar,
                  isGif: true,
                  isPlaying: true,
                  gifSource: 'noto-emoji',
                  originalSrc: gifUrl,
                  stillSrc: gifUrl,
                  kineticMotion: false,
                },
              })
              urlToOfflineDataUrl(gifUrl).then((dataUrl) => {
                if (dataUrl && dataUrl.startsWith('data:image/gif')) {
                  editor.updateAssets([
                    {
                      id: asset.id,
                      type: 'image',
                      props: { ...editor.getAsset(asset.id)?.props, src: dataUrl },
                    },
                  ])
                }
              })
              return
            }
          } catch {
            // Try next candidate or kinetic fallback
          }
        }
      }

      // Fallback kinetic motion for any emoji without a Noto GIF
      editor.updateShape({
        id: primaryShape.id,
        type: 'image',
        meta: {
          ...meta,
          isEmoji: true,
          emojiChar: rawChar || meta.emojiChar,
          kineticMotion: true,
        },
      })
    }

    const isDarkTheme =
      typeof document !== 'undefined' &&
      (document.documentElement.getAttribute('data-theme') === 'dark' ||
        document.body.classList.contains('dark-theme'))

    const resolveSvgColor = (c: string) =>
      c === 'default' ? (isDarkTheme ? '#fafaf9' : '#1c1917') : c

    const currentSvgColor = resolveSvgColor((primaryShape.meta as any)?.strokeColor || 'default')

    const recolorSvgDataUrl = (src: string, hexColor: string, prevColor?: string): string => {
      const commaIdx = src.indexOf(',')
      if (commaIdx === -1) return src
      const prefix = src.slice(0, commaIdx + 1)
      const payload = src.slice(commaIdx + 1)
      let decoded = payload
      try {
        decoded = prefix.includes(';base64') ? atob(payload) : decodeURIComponent(payload)
      } catch {
        decoded = payload
      }
      const prevEscaped =
        prevColor && /^#[0-9a-fA-F]{3,8}$/.test(prevColor)
          ? `|${prevColor.replace('#', '\\#')}`
          : ''
      const fillRegex = new RegExp(
        `fill="(#1c1917|#1f2937|#0f172a|#000000|#000|#f8fafc|#fafaf9|#ef4444|#f59e0b|#22c55e|#3b82f6|#8b5cf6|#ec4899|currentColor${prevEscaped})"`,
        'gi'
      )
      const updated = decoded
        .replace(/stroke="([^"]*)"/g, (_, val) =>
          val === 'none' ? 'stroke="none"' : `stroke="${hexColor}"`
        )
        .replace(fillRegex, `fill="${hexColor}"`)
        .replace(/color="([^"]*)"/g, `color="${hexColor}"`)
        .replace(/currentColor/gi, hexColor)
      return `data:image/svg+xml;utf8,${encodeURIComponent(updated)}`
    }

    const handleApplySvgColor = (swatch: string) => {
      const resolved = resolveSvgColor(swatch)
      const assetUpdates: any[] = []
      const shapeUpdates: any[] = []

      selectedShapes.forEach((sh) => {
        if (sh.type !== 'image') return
        const aId = (sh.props as any)?.assetId
        const a = aId ? editor.getAsset(aId) : null
        const rawSrc = (a?.props as any)?.src
        if (a && typeof rawSrc === 'string' && rawSrc.startsWith('data:image/svg+xml')) {
          assetUpdates.push({
            id: a.id,
            type: 'image',
            props: {
              ...a.props,
              src: recolorSvgDataUrl(rawSrc, resolved, (sh.meta as any)?.strokeColor),
            },
          })
          shapeUpdates.push({
            id: sh.id,
            type: 'image',
            meta: {
              ...sh.meta,
              strokeColor: resolved,
            },
          })
        }
      })

      if (assetUpdates.length > 0) editor.updateAssets(assetUpdates)
      if (shapeUpdates.length > 0) editor.updateShapes(shapeUpdates)
      setSvgColorMenuOpen(false)
    }

    return (
      <div
        ref={toolbarRef}
        className="miro-context-toolbar image-context-toolbar"
        style={{
          left: `${toolbarPos.x}px`,
          top: `${toolbarPos.y}px`,
          transform: toolbarPos.isFlipped ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* File / Title chip */}
        <div className="context-item-wrapper">
          <div
            className="context-title-chip"
            title={imageName}
          >
            <FileImage size={13} className="chip-icon" />
            <span className="chip-text">{truncatedName}</span>
          </div>
        </div>

        <div className="context-toolbar-divider" />

        {/* Emoji Motion Toggle (Noto Animated GIF or Kinetic Bounce) */}
        {isEmojiImage && (
          <button
            type="button"
            className={`context-btn context-motion-btn ${isEmojiMotionActive ? 'active' : ''}`}
            title={isEmojiMotionActive ? 'Disable emoji motion' : 'Animate emoji'}
            onClick={handleToggleEmojiMotion}
          >
            <Sparkles size={14} />
            <span style={{ fontSize: '12px', fontWeight: 600 }}>Motion</span>
          </button>
        )}

        {/* SVG Icon / Sketch Stroke Color Picker */}
        {isSvgAsset && (
          <div className="context-item-wrapper svg-color-wrapper">
            <button
              type="button"
              className={`context-btn context-svg-color-btn ${svgColorMenuOpen ? 'active' : ''}`}
              title="Change Icon / Sketch Stroke Color"
              onClick={() => {
                const next = !svgColorMenuOpen
                closeAllMenus()
                setSvgColorMenuOpen(next)
              }}
            >
              <Palette size={15} />
              <span
                className="svg-stroke-dot"
                style={{ backgroundColor: currentSvgColor }}
              />
            </button>

            {svgColorMenuOpen && (
              <div className="context-dropdown svg-color-popover">
                <div className="svg-color-swatches-row">
                  {ICON_COLORS.map((c) => {
                    const swatchBg = resolveSvgColor(c)
                    return (
                      <button
                        key={c}
                        type="button"
                        className={`svg-color-swatch ${currentSvgColor === swatchBg ? 'active' : ''}`}
                        style={{ backgroundColor: swatchBg }}
                        title={c === 'default' ? 'Default Ink' : c}
                        onClick={() => handleApplySvgColor(c)}
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Replace / Swap Image */}
        <button
          className="context-btn"
          title="Replace image"
          onClick={handleReplaceImage}
        >
          <ArrowLeftRight size={17} />
        </button>

        {/* Download Image */}
        <button
          className="context-btn"
          title="Download original file"
          onClick={handleDownloadImage}
        >
          <Download size={17} />
        </button>

        {/* ALT text */}
        <button
          className="context-btn context-btn-alt"
          title="Add alternative text (Alt description)"
          onClick={handleAltText}
        >
          <span className="alt-badge-pill">ALT</span>
        </button>

        {/* Crop tool */}
        <button
          className="context-btn"
          title="Crop image"
          onClick={() => {
            // Focus shape for resize / crop
            editor.select(primaryShape.id)
          }}
        >
          <Crop size={17} />
        </button>

        <div className="context-toolbar-divider" />

        {/* Copy Image as PNG */}
        <button
          className="context-btn"
          title="Copy image as PNG (Ctrl+C)"
          onClick={async () => {
            const res = await smartCopySelection(editor, 'image')
            if (res.success) triggerParchmentToast(res.message, res.icon)
          }}
        >
          <Copy size={17} />
        </button>

        {/* Delete */}
        <button
          className="context-btn delete-btn"
          title="Delete (Del)"
          onClick={handleDelete}
        >
          <Trash2 size={17} />
        </button>

        {/* Lock */}
        <button
          className="context-btn"
          title={isLocked ? 'Unlock (Ctrl+Shift+L)' : 'Lock (Ctrl+Shift+L)'}
          onClick={handleToggleLock}
        >
          {isLocked ? <Unlock size={17} /> : <Lock size={17} />}
        </button>


        {/* More Menu */}
        <div className="context-item-wrapper">
          <button
            className={`context-btn ${moreMenuOpen ? 'active' : ''}`}
            title="More actions"
            onClick={() => {
              closeAllMenus()
              setMoreMenuOpen(!moreMenuOpen)
            }}
          >
            <MoreVertical size={17} />
          </button>

          {moreMenuOpen && (
            <div className="context-dropdown more-actions-dropdown">
              <button
                className="dropdown-action-row"
                onClick={async () => {
                  const res = await smartCopySelection(editor, 'image')
                  if (res.success) triggerParchmentToast(res.message, res.icon)
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Copy size={14} className="dropdown-action-icon" />
                  <span>Copy image (PNG)</span>
                </div>
                <span className="shortcut-badge">Ctrl+C</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleDownloadImage()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Download size={14} className="dropdown-action-icon" />
                  <span>Save to device</span>
                </div>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleDuplicate()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Copy size={14} className="dropdown-action-icon" />
                  <span>Duplicate</span>
                </div>
                <span className="shortcut-badge">Ctrl+D</span>
              </button>
              <div className="dropdown-divider" />
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleBringToFront()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <ChevronsUp size={14} className="dropdown-action-icon" />
                  <span>Bring to front</span>
                </div>
                <span className="shortcut-badge">]</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleSendToBack()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <ChevronsDown size={14} className="dropdown-action-icon" />
                  <span>Send to back</span>
                </div>
                <span className="shortcut-badge">[</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleToggleLock()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  {isLocked ? (
                    <Unlock size={14} className="dropdown-action-icon" />
                  ) : (
                    <Lock size={14} className="dropdown-action-icon" />
                  )}
                  <span>{isLocked ? 'Unlock' : 'Lock'}</span>
                </div>
                <span className="shortcut-badge">Ctrl+Shift+L</span>
              </button>
              <div className="dropdown-divider" />
              <button
                className="dropdown-action-row danger"
                onClick={() => {
                  handleDelete()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Trash2 size={14} className="dropdown-action-icon" />
                  <span>Delete</span>
                </div>
                <span className="shortcut-badge">Del</span>
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ========================================================
  // 2. ARROW / CONNECTOR TOOLBAR (matching media_1791655872873_ee725a0a.png)
  // ========================================================
  if (primaryShape.type === 'arrow') {
    const arrowProps = (primaryShape.props || {}) as Record<string, any>
    const arrowheadStart = arrowProps.arrowheadStart || 'none'
    const arrowheadEnd = arrowProps.arrowheadEnd || 'arrow'
    const connectorKind = arrowProps.kind || 'arc'
    const connectorBend = typeof arrowProps.bend === 'number' ? arrowProps.bend : 0.2
    const isCurved = connectorKind === 'arc' && connectorBend !== 0
    const isOrthogonal = connectorKind === 'elbow'
    const isStraight = connectorKind === 'arc' && connectorBend === 0
    const strokeColor = arrowProps.color || 'black'
    const strokeDash = arrowProps.dash || 'draw'
    const strokeSize = arrowProps.size || 'm'

    return (
      <div
        ref={toolbarRef}
        className="miro-context-toolbar connector-context-toolbar"
        style={{
          left: `${toolbarPos.x}px`,
          top: `${toolbarPos.y}px`,
          transform: toolbarPos.isFlipped ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Start Cap */}
        <div className="context-item-wrapper">
          <button
            className="context-btn start-cap-btn"
            title="Start Arrowhead"
            onClick={() => {
              closeAllMenus()
              setArrowStartMenuOpen(!arrowStartMenuOpen)
            }}
          >
            <span className="cap-label">{arrowheadStart === 'none' ? 'None' : arrowheadStart}</span>
            <ChevronDown size={12} />
          </button>

          {arrowStartMenuOpen && (
            <div className="context-dropdown cap-dropdown">
              {[
                { id: 'none', label: 'None' },
                { id: 'arrow', label: 'Arrow (←)' },
                { id: 'dot', label: 'Dot (●)' },
                { id: 'square', label: 'Square (■)' },
                { id: 'bar', label: 'Bar (|)' },
                { id: 'diamond', label: 'Diamond (◆)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  className={`cap-choice-btn ${arrowheadStart === opt.id ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{
                      id: primaryShape.id,
                      type: 'arrow',
                      props: { arrowheadStart: opt.id as any }
                    }])
                    setArrowStartMenuOpen(false)
                  }}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. Swap Direction */}
        <button
          className="context-btn swap-dir-btn"
          title="Swap connector direction"
          onClick={() => {
            const newStart = arrowheadEnd
            const newEnd = arrowheadStart
            editor.updateShapes([{
              id: primaryShape.id,
              type: 'arrow',
              props: {
                arrowheadStart: newStart,
                arrowheadEnd: newEnd,
              }
            }])
          }}
        >
          <RotateCcw size={16} />
        </button>

        {/* 3. End Cap */}
        <div className="context-item-wrapper">
          <button
            className="context-btn end-cap-btn"
            title="End Arrowhead"
            onClick={() => {
              closeAllMenus()
              setArrowEndMenuOpen(!arrowEndMenuOpen)
            }}
          >
            <ArrowRight size={16} />
            <ChevronDown size={12} />
          </button>

          {arrowEndMenuOpen && (
            <div className="context-dropdown cap-dropdown">
              {[
                { id: 'arrow', label: 'Arrow (→)' },
                { id: 'none', label: 'None' },
                { id: 'dot', label: 'Dot (●)' },
                { id: 'square', label: 'Square (■)' },
                { id: 'bar', label: 'Bar (|)' },
                { id: 'diamond', label: 'Diamond (◆)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  className={`cap-choice-btn ${arrowheadEnd === opt.id ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{
                      id: primaryShape.id,
                      type: 'arrow',
                      props: { arrowheadEnd: opt.id as any }
                    }])
                    setArrowEndMenuOpen(false)
                  }}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="context-divider" />

        {/* 4. Connector Type Dropdown (~ Type) */}
        <div className="context-item-wrapper">
          <button
            className="context-btn connector-type-btn"
            title="Connector type (Curved, Orthogonal, Straight)"
            onClick={() => {
              closeAllMenus()
              setArrowTypeMenuOpen(!arrowTypeMenuOpen)
            }}
          >
            {isCurved ? (
              <span className="type-icon-curved">~</span>
            ) : isOrthogonal ? (
              <span className="type-icon-orthogonal">⌐</span>
            ) : (
              <span className="type-icon-straight">—</span>
            )}
            <span className="type-text-label">Type</span>
            <ChevronDown size={12} />
          </button>

          {arrowTypeMenuOpen && (
            <div className="context-dropdown connector-type-dropdown">
              <button
                className={`type-choice-row ${isCurved ? 'active' : ''}`}
                onClick={() => {
                  editor.updateShapes([{
                    id: primaryShape.id,
                    type: 'arrow',
                    props: { kind: 'arc', bend: 0.2 }
                  }])
                  setArrowTypeMenuOpen(false)
                }}
              >
                <span className="type-symbol">~</span>
                <div className="type-info">
                  <span className="type-title">Curved (Smooth)</span>
                  <span className="type-desc">Default fluid connection</span>
                </div>
              </button>

              <button
                className={`type-choice-row ${isOrthogonal ? 'active' : ''}`}
                onClick={() => {
                  editor.updateShapes([{
                    id: primaryShape.id,
                    type: 'arrow',
                    props: { kind: 'elbow', bend: 0 }
                  }])
                  setArrowTypeMenuOpen(false)
                }}
              >
                <span className="type-symbol">⌐</span>
                <div className="type-info">
                  <span className="type-title">Orthogonal</span>
                  <span className="type-desc">Right-angled grid elbow</span>
                </div>
              </button>

              <button
                className={`type-choice-row ${isStraight ? 'active' : ''}`}
                onClick={() => {
                  editor.updateShapes([{
                    id: primaryShape.id,
                    type: 'arrow',
                    props: { kind: 'arc', bend: 0 }
                  }])
                  setArrowTypeMenuOpen(false)
                }}
              >
                <span className="type-symbol">—</span>
                <div className="type-info">
                  <span className="type-title">Straight</span>
                  <span className="type-desc">Direct linear connection</span>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* 5. Line Color Picker */}
        <div className="context-item-wrapper">
          <button
            className="context-btn color-swatch-btn"
            title="Line color"
            onClick={() => {
              closeAllMenus()
              setArrowColorMenuOpen(!arrowColorMenuOpen)
            }}
          >
            <span
              className="line-color-preview-circle"
              style={{
                backgroundColor:
                  TLDRAW_COLOR_TO_HEX[strokeColor] || (strokeColor === 'black' ? '#1F2937' : '#3B82F6')
              }}
            />
          </button>

          {arrowColorMenuOpen && (
            <div className="context-dropdown color-palette-dropdown">
              {MIRO_COLOR_GRID.map((col) => (
                <button
                  key={col.hex}
                  className="color-swatch-cell"
                  style={{ backgroundColor: col.hex }}
                  title={col.name}
                  onClick={() => {
                    const tldrawCol = MIRO_COLOR_TO_TLDRAW[col.hex] || 'blue'
                    editor.updateShapes([{
                      id: primaryShape.id,
                      type: 'arrow',
                      props: { color: tldrawCol as any }
                    }])
                    setArrowColorMenuOpen(false)
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* 6. Stroke Width & Dash Style */}
        <div className="context-item-wrapper">
          <button
            className="context-btn stroke-btn"
            title="Line style & thickness"
            onClick={() => {
              closeAllMenus()
              setArrowStrokeMenuOpen(!arrowStrokeMenuOpen)
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="8" x2="21" y2="8" strokeWidth="3" />
              <line x1="3" y1="16" x2="21" y2="16" strokeDasharray="3 3" strokeWidth="2" />
            </svg>
          </button>

          {arrowStrokeMenuOpen && (
            <div className="context-dropdown stroke-dropdown">
              <div className="dropdown-section-title">THICKNESS</div>
              <div className="stroke-row">
                <button
                  className={`stroke-choice-btn ${strokeSize === 's' ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{ id: primaryShape.id, type: 'arrow', props: { size: 's' } }])
                    setArrowStrokeMenuOpen(false)
                  }}
                >
                  Thin
                </button>
                <button
                  className={`stroke-choice-btn ${strokeSize === 'm' ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{ id: primaryShape.id, type: 'arrow', props: { size: 'm' } }])
                    setArrowStrokeMenuOpen(false)
                  }}
                >
                  Medium
                </button>
                <button
                  className={`stroke-choice-btn ${strokeSize === 'l' ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{ id: primaryShape.id, type: 'arrow', props: { size: 'l' } }])
                    setArrowStrokeMenuOpen(false)
                  }}
                >
                  Thick
                </button>
              </div>

              <div className="dropdown-divider" />
              <div className="dropdown-section-title">STYLE</div>
              <div className="stroke-row">
                <button
                  className={`stroke-choice-btn ${strokeDash === 'draw' ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{ id: primaryShape.id, type: 'arrow', props: { dash: 'draw' } }])
                    setArrowStrokeMenuOpen(false)
                  }}
                >
                  Solid
                </button>
                <button
                  className={`stroke-choice-btn ${strokeDash === 'dashed' ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{ id: primaryShape.id, type: 'arrow', props: { dash: 'dashed' } }])
                    setArrowStrokeMenuOpen(false)
                  }}
                >
                  Dashed
                </button>
                <button
                  className={`stroke-choice-btn ${strokeDash === 'dotted' ? 'active' : ''}`}
                  onClick={() => {
                    editor.updateShapes([{ id: primaryShape.id, type: 'arrow', props: { dash: 'dotted' } }])
                    setArrowStrokeMenuOpen(false)
                  }}
                >
                  Dotted
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 7. Add Text to Connector (T+) */}
        <button
          className="context-btn add-text-btn"
          title="Add label text to connector"
          onClick={() => {
            const arrowId = primaryShape.id
            if (editor.getShapeUtil(primaryShape).canEdit(primaryShape)) {
              editor.setEditingShape(arrowId)
            } else {
              editor.updateShapes([{
                id: arrowId,
                type: 'arrow',
                props: { richText: toRichText('Text') }
              }])
              editor.setEditingShape(arrowId)
            }
          }}
        >
          <span className="t-plus-icon">T⁺</span>
        </button>

        <div className="context-divider" />

        {/* 8. Duplicate */}
        <button
          className="context-btn"
          title="Duplicate (Ctrl+D)"
          onClick={handleDuplicate}
        >
          <Copy size={16} />
        </button>

        {/* 9. Delete */}
        <button
          className="context-btn text-red-500"
          title="Delete (Del)"
          onClick={handleDelete}
        >
          <Trash2 size={16} />
        </button>

        {/* 10. Lock */}
        <button
          className={`context-btn ${isLocked ? 'locked' : ''}`}
          title={isLocked ? 'Unlock (Ctrl+Shift+L)' : 'Lock (Ctrl+Shift+L)'}
          onClick={handleToggleLock}
        >
          {isLocked ? <Unlock size={16} /> : <Lock size={16} />}
        </button>

        {/* 11. More */}
        <div className="context-item-wrapper">
          <button
            className="context-btn"
            title="More options"
            onClick={() => {
              closeAllMenus()
              setMoreMenuOpen(!moreMenuOpen)
            }}
          >
            <MoreVertical size={16} />
          </button>

          {moreMenuOpen && (
            <div className="context-dropdown more-dropdown">
              <button
                className="dropdown-action-row"
                onClick={async () => {
                  const res = await smartCopySelection(editor, 'auto')
                  if (res.success) triggerParchmentToast(res.message, res.icon)
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Copy size={14} className="dropdown-action-icon" />
                  <span>Copy</span>
                </div>
                <span className="shortcut-badge">Ctrl+C</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={async () => {
                  const res = await smartCopySelection(editor, 'image')
                  if (res.success) triggerParchmentToast(res.message, res.icon)
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Download size={14} className="dropdown-action-icon" />
                  <span>Copy as image</span>
                </div>
                <span className="shortcut-badge">Ctrl+Shift+C</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleDuplicate()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Copy size={14} className="dropdown-action-icon" />
                  <span>Duplicate</span>
                </div>
                <span className="shortcut-badge">Ctrl+D</span>
              </button>
              <div className="dropdown-divider" />
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleBringToFront()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <ChevronsUp size={14} className="dropdown-action-icon" />
                  <span>Bring to front</span>
                </div>
                <span className="shortcut-badge">]</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleSendToBack()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <ChevronsDown size={14} className="dropdown-action-icon" />
                  <span>Send to back</span>
                </div>
                <span className="shortcut-badge">[</span>
              </button>
              <button
                className="dropdown-action-row"
                onClick={() => {
                  handleToggleLock()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  {isLocked ? (
                    <Unlock size={14} className="dropdown-action-icon" />
                  ) : (
                    <Lock size={14} className="dropdown-action-icon" />
                  )}
                  <span>{isLocked ? 'Unlock' : 'Lock'}</span>
                </div>
                <span className="shortcut-badge">Ctrl+Shift+L</span>
              </button>
              <div className="dropdown-divider" />
              <button
                className="dropdown-action-row danger"
                onClick={() => {
                  handleDelete()
                  setMoreMenuOpen(false)
                }}
              >
                <div className="dropdown-action-left">
                  <Trash2 size={14} className="dropdown-action-icon" />
                  <span>Delete</span>
                </div>
                <span className="shortcut-badge">Del</span>
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ========================================================
  // 3. DEFAULT TEXT & SHAPE TOOLBAR
  // ========================================================
  const openUpward = toolbarPos.y > (typeof window !== 'undefined' ? window.innerHeight - 280 : 500)

  return (
    <div
      ref={toolbarRef}
      className={`miro-context-toolbar ${openUpward ? 'dropdown-open-up' : ''}`}
      style={{
        left: `${toolbarPos.x}px`,
        top: `${toolbarPos.y}px`,
        transform: toolbarPos.isFlipped ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* 1. Shape Switcher */}
      <div className="context-item-wrapper">
        <button
          className="context-btn"
          title="Switch shape type"
          onClick={() => {
            closeAllMenus()
            setTypeMenuOpen(!typeMenuOpen)
          }}
        >
          <Shapes size={16} />
        </button>

        {typeMenuOpen && (
          <div className="context-dropdown type-dropdown">
            <button
              className="type-option-btn"
              onClick={() => handleSwitchType('note')}
            >
              <Square size={16} className="text-yellow-500" />
              <span>Sticky Note</span>
            </button>
            <button
              className="type-option-btn"
              onClick={() => handleSwitchType('text')}
            >
              <Type size={16} />
              <span>Text</span>
            </button>
            <button
              className="type-option-btn"
              onClick={() => handleSwitchType('geo', 'rectangle')}
            >
              <Square size={16} />
              <span>Rectangle</span>
            </button>
            <button
              className="type-option-btn"
              onClick={() => handleSwitchType('geo', 'ellipse')}
            >
              <Circle size={16} />
              <span>Circle / Ellipse</span>
            </button>
            <button
              className="type-option-btn"
              onClick={() => handleSwitchType('geo', 'rhombus')}
            >
              <Diamond size={16} />
              <span>Diamond</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Main Color Swatch (Post-it / Shape Fill) - Right beside font & font size */}
      {showFillColor && (
        <>
          <div className="context-divider" />
          <div className="context-item-wrapper">
            <button
              className="context-btn fill-color-btn"
              title={isStickyNote ? "Post-it color" : "Background / Fill color"}
              onClick={() => {
                closeAllMenus()
                setFillMenuOpen(!fillMenuOpen)
              }}
            >
              <div
                className="fill-swatch-circle"
                style={{ backgroundColor: activeFillHex }}
              />
            </button>

            {fillMenuOpen && (
              <div className="context-dropdown miro-palette-dropdown">
                <div className="palette-header">
                  <span className="palette-title">{isStickyNote ? "Post-it color" : "Background color"}</span>
                </div>
                <div className="miro-palette-grid">
                  {MIRO_COLOR_GRID.map((col, idx) => {
                    const isActive = col.hex.toLowerCase() === activeFillHex.toLowerCase()
                    return (
                      <button
                        key={`fill_${col.hex}_${idx}`}
                        className={`palette-swatch ${isActive ? 'active-swatch' : ''} ${col.isTransparent ? 'transparent-swatch' : ''}`}
                        style={{ backgroundColor: col.isTransparent ? '#ffffff' : col.hex }}
                        title={col.name}
                        onClick={() => handleFillColorChange(col)}
                      >
                        {isActive ? (
                          <Check size={12} className={col.hex === '#FFFFFF' || col.hex === '#FEF3A7' ? 'text-black' : 'text-white'} />
                        ) : col.isTransparent ? (
                          <span className="no-color-slash">/</span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <div className="context-divider" />

      {/* 2. Font Family Dropdown */}
      <div className="context-item-wrapper">
        <button
          className="context-btn font-select-btn"
          title="Font family"
          onClick={() => {
            closeAllMenus()
            setFontMenuOpen(!fontMenuOpen)
          }}
        >
          <span className="font-name-preview" style={{ fontFamily: currentFontFamily }}>
            {currentFontName}
          </span>
          <ChevronDown size={12} className="caret-icon" />
        </button>

        {fontMenuOpen && (
          <div className="context-dropdown font-dropdown-menu">
            <div className="font-search-box">
              <input
                type="text"
                placeholder="Search fonts..."
                value={fontSearch}
                onChange={(e) => setFontSearch(e.target.value)}
                autoFocus
                onClick={(e) => e.stopPropagation()}
              />
            </div>
            <div className="font-list-scroll">
              {filteredFonts.map((font) => (
                <button
                  key={font.name}
                  className={`font-list-item ${font.name === currentFontName ? 'active' : ''}`}
                  onClick={() => handleFontSelect(font)}
                >
                  <span
                    className="font-item-text"
                    style={{ fontFamily: font.fontFamily }}
                  >
                    {font.label}
                  </span>
                  {font.name === currentFontName && (
                    <Check size={14} className="font-selected-check" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="context-divider" />

      {/* 3. Font Size Stepper */}
      <div className="context-item-wrapper font-size-wrapper">
        <button
          className="context-btn font-size-btn"
          title="Font size"
          onClick={() => {
            closeAllMenus()
            setSizeMenuOpen(!sizeMenuOpen)
          }}
        >
          <span className="size-number">{currentFontSize}</span>
          <div className="size-stepper-arrows">
            <span
              className="step-arrow"
              onClick={(e) => {
                e.stopPropagation()
                handleSizeStep(4)
              }}
            >
              ▲
            </span>
            <span
              className="step-arrow"
              onClick={(e) => {
                e.stopPropagation()
                handleSizeStep(-4)
              }}
            >
              ▼
            </span>
          </div>
        </button>

        {sizeMenuOpen && (
          <div className="context-dropdown size-dropdown-grid">
            {MIRO_FONT_SIZES.map((sz) => (
              <button
                key={sz}
                className={`size-choice-btn ${sz === currentFontSize ? 'active' : ''}`}
                onClick={() => handleFontSizeChange(sz)}
              >
                {sz}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="context-divider" />

      {/* 4. Bold (B) */}
      <button
        className={`context-btn bold-btn ${isBold ? 'active-tool' : ''}`}
        title="Bold (Ctrl+B)"
        onClick={handleToggleBold}
      >
        <span className="bold-icon-label">B</span>
      </button>

      {/* 5. Alignment Menu */}
      <div className="context-item-wrapper">
        <button
          className="context-btn"
          title="Text alignment"
          onClick={() => {
            closeAllMenus()
            setAlignMenuOpen(!alignMenuOpen)
          }}
        >
          {currentAlign === 'middle' ? (
            <AlignCenter size={16} />
          ) : currentAlign === 'end' ? (
            <AlignRight size={16} />
          ) : (
            <AlignLeft size={16} />
          )}
        </button>

        {alignMenuOpen && (
          <div className="context-dropdown align-dropdown">
            <button
              className={`align-choice-btn ${currentAlign === 'start' ? 'active' : ''}`}
              title="Align left"
              onClick={() => handleAlignChange('start')}
            >
              <AlignLeft size={16} />
            </button>
            <button
              className={`align-choice-btn ${currentAlign === 'middle' ? 'active' : ''}`}
              title="Align center"
              onClick={() => handleAlignChange('middle')}
            >
              <AlignCenter size={16} />
            </button>
            <button
              className={`align-choice-btn ${currentAlign === 'end' ? 'active' : ''}`}
              title="Align right"
              onClick={() => handleAlignChange('end')}
            >
              <AlignRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* 6. Lists */}
      <button
        className="context-btn"
        title="Bulleted list"
        onClick={handleToggleList}
      >
        <List size={16} />
      </button>

      {/* 7. Link */}
      <div className="context-item-wrapper">
        <button
          className={`context-btn ${shapeProps.url ? 'has-link' : ''}`}
          title="Insert or edit link"
          onClick={() => {
            closeAllMenus()
            setLinkInputVal(shapeProps.url || '')
            setIsEditingLink(!isEditingLink)
          }}
        >
          <LinkIcon size={16} />
        </button>

        {isEditingLink && (
          <div className="context-dropdown link-dropdown">
            <input
              type="text"
              placeholder="Paste URL (https://...)"
              value={linkInputVal}
              onChange={(e) => setLinkInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveLink()
              }}
              autoFocus
            />
            <button className="link-save-btn" onClick={handleSaveLink}>
              Apply
            </button>
          </div>
        )}
      </div>

      {/* 8. Text Color (A_) */}
      <div className="context-item-wrapper">
        <button
          className="context-btn text-color-btn"
          title="Text color"
          onClick={() => {
            closeAllMenus()
            setTextColorMenuOpen(!textColorMenuOpen)
          }}
        >
          <span className="text-color-letter">A</span>
          <span
            className="color-indicator-bar"
            style={{ backgroundColor: currentTextColor }}
          />
        </button>

        {textColorMenuOpen && (
          <div className="context-dropdown miro-palette-dropdown">
            <div className="palette-header">
              <span className="palette-title">Text color</span>
            </div>
            <div className="miro-palette-grid">
              {MIRO_COLOR_GRID.map((col, idx) => (
                <button
                  key={`${col.hex}_${idx}`}
                  className={`palette-swatch ${col.hex === currentTextColor ? 'active-swatch' : ''} ${col.isTransparent ? 'transparent-swatch' : ''}`}
                  style={{ backgroundColor: col.isTransparent ? '#ffffff' : col.hex }}
                  title={col.name}
                  onClick={() => handleTextColorChange(col)}
                >
                  {col.isTransparent ? (
                    <span className="no-color-slash">/</span>
                  ) : col.hex === currentTextColor ? (
                    <Check size={12} className={col.hex === '#FFFFFF' || col.hex === '#FEF3A7' ? 'text-black' : 'text-white'} />
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 9. Highlight Color (✎_) - Pure text only, hidden on post-it sticky notes */}
      {!isStickyNote && (
        <div className="context-item-wrapper">
          <button
            className="context-btn highlight-color-btn"
            title="Highlight text"
            onClick={() => {
              closeAllMenus()
              setHighlightMenuOpen(!highlightMenuOpen)
            }}
          >
            <span className="pen-icon">✎</span>
            <span
              className="color-indicator-bar"
              style={{
                backgroundColor: currentHighlight === 'transparent' ? '#cbd5e1' : currentHighlight,
              }}
            />
          </button>

          {highlightMenuOpen && (
            <div className="context-dropdown miro-palette-dropdown">
              <div className="palette-header">
                <span className="palette-title">Highlight text</span>
                <span className="palette-subtitle">
                  {currentHighlight === 'transparent'
                    ? 'No color'
                    : MIRO_COLOR_GRID.find((c) => c.hex === currentHighlight)?.name || 'Custom'}
                </span>
              </div>
              <div className="miro-palette-grid">
                {MIRO_COLOR_GRID.map((col, idx) => (
                  <button
                    key={`hl_${col.hex}_${idx}`}
                    className={`palette-swatch ${col.hex === currentHighlight ? 'active-swatch' : ''} ${col.isTransparent ? 'transparent-swatch' : ''}`}
                    style={{ backgroundColor: col.isTransparent ? '#ffffff' : col.hex }}
                    title={col.name}
                    onClick={() => handleHighlightColorChange(col)}
                  >
                    {col.isTransparent && currentHighlight === 'transparent' ? (
                      <Check size={12} className="text-slate-800" />
                    ) : col.hex === currentHighlight ? (
                      <Check size={12} className={col.hex === '#FFFFFF' || col.hex === '#FEF3A7' ? 'text-black' : 'text-white'} />
                    ) : col.isTransparent ? (
                      <span className="no-color-slash">/</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="context-divider" />

      {/* 10. Lock / Unlock */}
      <button
        className="context-btn"
        title={isLocked ? 'Unlock' : 'Lock (Ctrl+L)'}
        onClick={handleToggleLock}
      >
        {isLocked ? <Lock size={16} className="locked-icon" /> : <Unlock size={16} />}
      </button>

      {/* 11. More Options (Three Dots) - includes Duplicate & Delete with keyboard shortcuts */}
      <div className="context-item-wrapper">
        <button
          className="context-btn"
          title="More options"
          onClick={() => {
            closeAllMenus()
            setMoreMenuOpen(!moreMenuOpen)
          }}
        >
          <MoreVertical size={16} />
        </button>

        {moreMenuOpen && (
          <div className="context-dropdown more-dropdown">
            <button
              className="dropdown-action-row"
              onClick={async () => {
                const res = await smartCopySelection(editor, 'auto')
                if (res.success) triggerParchmentToast(res.message, res.icon)
                setMoreMenuOpen(false)
              }}
            >
              <div className="dropdown-action-left">
                <Copy size={14} className="dropdown-action-icon" />
                <span>Copy</span>
              </div>
              <span className="shortcut-badge">Ctrl+C</span>
            </button>
            <button
              className="dropdown-action-row"
              onClick={async () => {
                const res = await smartCopySelection(editor, 'image')
                if (res.success) triggerParchmentToast(res.message, res.icon)
                setMoreMenuOpen(false)
              }}
            >
              <div className="dropdown-action-left">
                <Download size={14} className="dropdown-action-icon" />
                <span>Copy as image</span>
              </div>
              <span className="shortcut-badge">Ctrl+Shift+C</span>
            </button>
            <button
              className="dropdown-action-row"
              onClick={() => {
                handleDuplicate()
                setMoreMenuOpen(false)
              }}
            >
              <div className="dropdown-action-left">
                <Copy size={14} className="dropdown-action-icon" />
                <span>Duplicate</span>
              </div>
              <span className="shortcut-badge">Ctrl+D</span>
            </button>
            <div className="dropdown-divider" />
            <button
              className="dropdown-action-row"
              onClick={() => {
                handleBringToFront()
                setMoreMenuOpen(false)
              }}
            >
              <div className="dropdown-action-left">
                <ChevronsUp size={14} className="dropdown-action-icon" />
                <span>Bring to front</span>
              </div>
            </button>
            <button
              className="dropdown-action-row"
              onClick={() => {
                handleSendToBack()
                setMoreMenuOpen(false)
              }}
            >
              <div className="dropdown-action-left">
                <ChevronsDown size={14} className="dropdown-action-icon" />
                <span>Send to back</span>
              </div>
            </button>
            <div className="dropdown-divider" />
            <button
              className="dropdown-action-row"
              onClick={() => {
                handleExportSelection()
                setMoreMenuOpen(false)
              }}
            >
              <div className="dropdown-action-left">
                <Download size={14} className="dropdown-action-icon" />
                <span>Export selection as PNG</span>
              </div>
            </button>
            <div className="dropdown-divider" />
            <button
              className="dropdown-action-row danger"
              onClick={() => {
                handleDelete()
                setMoreMenuOpen(false)
              }}
            >
              <div className="dropdown-action-left">
                <Trash2 size={14} className="dropdown-action-icon" />
                <span>Delete</span>
              </div>
              <span className="shortcut-badge">Del</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export { MiroContextToolbar as ParchmentContextToolbar }

export default MiroContextToolbar
