import React, { useState, useRef, useEffect } from 'react'
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  T,
  useValue,
  type TLBaseShape,
} from 'tldraw'
import { Plus } from 'lucide-react'

export type TLTableShape = TLBaseShape<
  'table',
  {
    w: number
    h: number
    rows: number
    cols: number
    data: string[][]
    colWidths?: number[]
    theme?: string
  }
>

const TABLE_THEMES: Record<
  string,
  {
    bg: string
    border: string
    cellBorder: string
    headerBg: string
    headerText: string
    cellText: string
    altRowBg: string
  }
> = {
  white: {
    bg: '#ffffff',
    border: '#e2e8f0',
    cellBorder: '#edf2f7',
    headerBg: '#f8fafc',
    headerText: '#1e293b',
    cellText: '#334155',
    altRowBg: '#fafbfc',
  },
  cream: {
    bg: '#fdfbf7',
    border: '#e7dfcf',
    cellBorder: '#f0eae0',
    headerBg: '#f5efe4',
    headerText: '#292524',
    cellText: '#44403c',
    altRowBg: '#faf6ee',
  },
  slate: {
    bg: '#f8fafc',
    border: '#cbd5e1',
    cellBorder: '#e2e8f0',
    headerBg: '#e2e8f0',
    headerText: '#0f172a',
    cellText: '#1e293b',
    altRowBg: '#f1f5f9',
  },
  blue: {
    bg: '#f8faff',
    border: '#bfdbfe',
    cellBorder: '#dbeafe',
    headerBg: '#eff6ff',
    headerText: '#1e3a8a',
    cellText: '#1e40af',
    altRowBg: '#f1f5fd',
  },
  green: {
    bg: '#f8fdf9',
    border: '#bbf7d0',
    cellBorder: '#dcfce7',
    headerBg: '#f0fdf4',
    headerText: '#14532d',
    cellText: '#166534',
    altRowBg: '#f1fbf3',
  },
  amber: {
    bg: '#fffdf7',
    border: '#fde68a',
    cellBorder: '#fef3c7',
    headerBg: '#fffbeb',
    headerText: '#78350f',
    cellText: '#92400e',
    altRowBg: '#fef9e8',
  },
}

const TableComponent: React.FC<{
  shape: TLTableShape
  util: ParchmentTableShapeUtil
}> = ({ shape, util }) => {
  const { w, h, rows, cols, data, theme = 'white' } = shape.props
  const editor = util.editor
  const isSelected = useValue(
    'table-selected',
    () => editor.getSelectedShapeIds().includes(shape.id),
    [editor, shape.id]
  )
  const currentTheme = TABLE_THEMES[theme] || TABLE_THEMES.white

  const [editingCell, setEditingCell] = useState<{ r: number; c: number } | null>(null)
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null)
  const activeInputRef = useRef<HTMLInputElement>(null)

  // Focus active input when cell enters edit mode
  useEffect(() => {
    if (!editingCell) return
    const focusInput = () => {
      if (activeInputRef.current) {
        activeInputRef.current.focus()
        activeInputRef.current.select()
      }
    }
    focusInput()
    const raf = requestAnimationFrame(focusInput)
    const timer = window.setTimeout(focusInput, 20)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [editingCell])

  // Deselect internal cell if table loses selection
  useEffect(() => {
    if (!isSelected) {
      setEditingCell(null)
      setSelectedCell(null)
    }
  }, [isSelected])

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    const nextData = data.map((row, r) =>
      row.map((cell, c) => (r === rIdx && c === cIdx ? val : cell))
    )
    editor.updateShape<TLTableShape>({
      id: shape.id,
      type: 'table',
      props: { data: nextData },
    })
  }

  const addRow = () => {
    const newRow = Array(cols).fill('')
    const nextData = [...data, newRow]
    const nextRows = nextData.length
    const nextH = Math.max(h + 38, 140)
    editor.updateShape<TLTableShape>({
      id: shape.id,
      type: 'table',
      props: { rows: nextRows, h: nextH, data: nextData },
    })
  }

  const addCol = () => {
    const nextData = data.map((row) => [...row, ''])
    const nextCols = nextData[0]?.length || cols + 1
    const nextW = Math.max(w + 110, 220)
    editor.updateShape<TLTableShape>({
      id: shape.id,
      type: 'table',
      props: { cols: nextCols, w: nextW, data: nextData },
    })
  }

  const handleCellKeyDown = (e: React.KeyboardEvent, r: number, c: number) => {
    // Prevent tldraw shortcuts from intercepting typing keys
    e.stopPropagation()

    if (e.key === 'Tab') {
      e.preventDefault()
      if (e.shiftKey) {
        // Navigate backwards
        if (c > 0) {
          setEditingCell({ r, c: c - 1 })
          setSelectedCell({ r, c: c - 1 })
        } else if (r > 0) {
          setEditingCell({ r: r - 1, c: cols - 1 })
          setSelectedCell({ r: r - 1, c: cols - 1 })
        }
      } else {
        // Navigate forwards
        if (c < cols - 1) {
          setEditingCell({ r, c: c + 1 })
          setSelectedCell({ r, c: c + 1 })
        } else if (r < rows - 1) {
          setEditingCell({ r: r + 1, c: 0 })
          setSelectedCell({ r: r + 1, c: 0 })
        } else {
          // At bottom-right corner: auto-append a new row and focus its first cell!
          addRow()
          setTimeout(() => {
            setEditingCell({ r: r + 1, c: 0 })
            setSelectedCell({ r: r + 1, c: 0 })
          }, 30)
        }
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (r < rows - 1) {
        setEditingCell({ r: r + 1, c })
        setSelectedCell({ r: r + 1, c })
      } else {
        // Auto-append row on enter at bottom
        addRow()
        setTimeout(() => {
          setEditingCell({ r: r + 1, c })
          setSelectedCell({ r: r + 1, c })
        }, 30)
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setEditingCell(null)
    }
  }

  return (
    <HTMLContainer
      id={shape.id}
      style={{
        width: w,
        height: h,
        backgroundColor: currentTheme.bg,
        borderRadius: '10px',
        boxShadow: isSelected
          ? '0 0 0 2px #3b82f6, 0 8px 24px rgba(26, 24, 21, 0.12)'
          : '0 4px 16px rgba(26, 24, 21, 0.08)',
        border: `1px solid ${currentTheme.border}`,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'visible',
        position: 'relative',
        userSelect: editingCell ? 'text' : 'none',
        pointerEvents: 'all',
        cursor: editingCell ? 'default' : 'grab',
      }}
    >
      {/* Top Drag Handle Strip (makes moving the whole table effortless) */}
      <div
        title="Drag to move table · Double-click any cell to edit"
        style={{
          height: '12px',
          width: '100%',
          backgroundColor: currentTheme.headerBg,
          borderTopLeftRadius: '10px',
          borderTopRightRadius: '10px',
          borderBottom: `1px solid ${currentTheme.cellBorder}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'grab',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: '28px',
            height: '3px',
            borderRadius: '999px',
            backgroundColor: currentTheme.border,
          }}
        />
      </div>
      <div
        style={{
          width: '100%',
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          borderBottomLeftRadius: '10px',
          borderBottomRightRadius: '10px',
          boxSizing: 'border-box',
        }}
      >
        <table
          style={{
            width: '100%',
            height: '100%',
            borderCollapse: 'collapse',
            fontFamily: 'inherit',
            fontSize: '13px',
            tableLayout: 'fixed',
          }}
        >
          <tbody>
            {data.map((row, rIdx) => {
              const isHeader = rIdx === 0
              return (
                <tr
                  key={rIdx}
                  style={{
                    backgroundColor: isHeader
                      ? currentTheme.headerBg
                      : rIdx % 2 === 1
                      ? currentTheme.bg
                      : currentTheme.altRowBg,
                  }}
                >
                  {row.map((cellText, cIdx) => {
                    const isCellEditing =
                      editingCell?.r === rIdx && editingCell?.c === cIdx
                    const isCellSelected =
                      selectedCell?.r === rIdx && selectedCell?.c === cIdx

                    return (
                      <td
                        key={cIdx}
                        onClick={(e) => {
                          if (editingCell) {
                            e.stopPropagation()
                          } else {
                            setSelectedCell({ r: rIdx, c: cIdx })
                          }
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation()
                          if (!isSelected) {
                            editor.select(shape.id)
                          }
                          setSelectedCell({ r: rIdx, c: cIdx })
                          setEditingCell({ r: rIdx, c: cIdx })
                        }}
                        style={{
                          border: `1px solid ${currentTheme.cellBorder}`,
                          padding: '6px 10px',
                          color: isHeader
                            ? currentTheme.headerText
                            : currentTheme.cellText,
                          fontWeight: isHeader ? 600 : 400,
                          verticalAlign: 'middle',
                          position: 'relative',
                          cursor: isCellEditing ? 'text' : 'default',
                          outline:
                            isCellSelected && !isCellEditing
                              ? '2px solid #3b82f6'
                              : 'none',
                          outlineOffset: '-2px',
                          minWidth: '60px',
                          boxSizing: 'border-box',
                        }}
                      >
                        {isCellEditing ? (
                          <input
                            ref={activeInputRef}
                            type="text"
                            autoFocus
                            value={cellText}
                            placeholder={isHeader ? `Col ${cIdx + 1}` : ''}
                            onChange={(e) =>
                              updateCell(rIdx, cIdx, e.target.value)
                            }
                            onKeyDown={(e) =>
                              handleCellKeyDown(e, rIdx, cIdx)
                            }
                            onBlur={() => setEditingCell(null)}
                            onPointerDown={(e) => e.stopPropagation()}
                            onPointerUp={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => e.stopPropagation()}
                            style={{
                              width: '100%',
                              background: 'transparent',
                              border: 'none',
                              outline: 'none',
                              fontSize: 'inherit',
                              fontWeight: 'inherit',
                              color: 'inherit',
                              fontFamily: 'inherit',
                              padding: 0,
                              margin: 0,
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              minHeight: '20px',
                              lineHeight: '20px',
                              color: cellText
                                ? 'inherit'
                                : isHeader
                                ? 'rgba(0, 0, 0, 0.3)'
                                : 'transparent',
                              userSelect: 'text',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                            }}
                          >
                            {cellText || (isHeader ? `Col ${cIdx + 1}` : ' ')}
                          </div>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Add Row Button at bottom (subtle neutral pill, offset from corner/connector handles) */}
      {isSelected && (
        <button
          type="button"
          className="parchment-table-edge-pill"
          onPointerDown={(e) => {
            e.stopPropagation()
            addRow()
          }}
          title="Add row below"
          style={{
            position: 'absolute',
            bottom: '-28px',
            right: '24px',
            backgroundColor: '#ffffff',
            color: '#475569',
            border: '1px solid #d1d5db',
            borderRadius: '999px',
            padding: '3px 10px',
            fontSize: '11px',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            cursor: 'pointer',
            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            zIndex: 50,
            pointerEvents: 'all',
          }}
        >
          <Plus size={11} strokeWidth={2.2} /> Row
        </button>
      )}

      {/* Add Column Button on right (subtle neutral pill, offset from corner/connector handles) */}
      {isSelected && (
        <button
          type="button"
          className="parchment-table-edge-pill"
          onPointerDown={(e) => {
            e.stopPropagation()
            addCol()
          }}
          title="Add column to right"
          style={{
            position: 'absolute',
            right: '-30px',
            top: '28px',
            backgroundColor: '#ffffff',
            color: '#475569',
            border: '1px solid #d1d5db',
            borderRadius: '999px',
            padding: '3px 9px',
            fontSize: '11px',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            cursor: 'pointer',
            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            zIndex: 50,
            pointerEvents: 'all',
          }}
        >
          <Plus size={11} strokeWidth={2.2} /> Col
        </button>
      )}
    </HTMLContainer>
  )
}

export class ParchmentTableShapeUtil extends BaseBoxShapeUtil<TLTableShape> {
  static override type = 'table' as const
  static override props = {
    w: T.number,
    h: T.number,
    rows: T.number,
    cols: T.number,
    data: T.arrayOf(T.arrayOf(T.string)),
    colWidths: T.optional(T.arrayOf(T.number)),
    theme: T.optional(T.string),
  }

  override getDefaultProps(): TLTableShape['props'] {
    return {
      w: 480,
      h: 180,
      rows: 3,
      cols: 3,
      data: [
        ['', '', ''],
        ['', '', ''],
        ['', '', ''],
      ],
      theme: 'white',
    }
  }

  override canEdit = () => false
  override isAspectRatioLocked = () => false

  override component(shape: TLTableShape) {
    return <TableComponent shape={shape} util={this} />
  }

  override indicator(shape: TLTableShape) {
    return <rect width={shape.props.w} height={shape.props.h} rx={10} ry={10} />
  }
}
