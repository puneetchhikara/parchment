import React from 'react'
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  T,
  type TLBaseShape,
  stopEventPropagation,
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
  }
>

export class ParchmentTableShapeUtil extends BaseBoxShapeUtil<TLTableShape> {
  static override type = 'table' as const
  static override props = {
    w: T.number,
    h: T.number,
    rows: T.number,
    cols: T.number,
    data: T.arrayOf(T.arrayOf(T.string)),
    colWidths: T.optional(T.arrayOf(T.number)),
  }

  override getDefaultProps(): TLTableShape['props'] {
    return {
      w: 480,
      h: 220,
      rows: 3,
      cols: 3,
      data: [
        ['Feature', 'Status', 'Notes'],
        ['Spatial Canvas', 'Done', 'Infinite 60fps pan/zoom'],
        ['Interactive Tables', 'Active', 'First-class core tool'],
      ],
    }
  }

  override canEdit = () => true
  override isAspectRatioLocked = () => false

  override component(shape: TLTableShape) {
    const { w, h, rows, cols, data } = shape.props
    const isSelected = this.editor.getSelectedShapeIds().includes(shape.id)

    const updateCell = (rIdx: number, cIdx: number, val: string) => {
      const nextData = data.map((row, r) =>
        row.map((cell, c) => (r === rIdx && c === cIdx ? val : cell))
      )
      this.editor.updateShape<TLTableShape>({
        id: shape.id,
        type: 'table',
        props: { data: nextData },
      })
    }

    const addRow = (e: React.MouseEvent) => {
      e.stopPropagation()
      const newRow = Array(cols).fill('')
      const nextData = [...data, newRow]
      const nextRows = rows + 1
      const nextH = Math.max(h + 40, 160)
      this.editor.updateShape<TLTableShape>({
        id: shape.id,
        type: 'table',
        props: { rows: nextRows, h: nextH, data: nextData },
      })
    }

    const addCol = (e: React.MouseEvent) => {
      e.stopPropagation()
      const nextData = data.map((row, rIdx) => [...row, rIdx === 0 ? `Col ${cols + 1}` : ''])
      const nextCols = cols + 1
      const nextW = Math.max(w + 120, 240)
      this.editor.updateShape<TLTableShape>({
        id: shape.id,
        type: 'table',
        props: { cols: nextCols, w: nextW, data: nextData },
      })
    }

    return (
      <HTMLContainer
        id={shape.id}
        style={{
          width: w,
          height: h,
          backgroundColor: '#ffffff',
          borderRadius: '10px',
          boxShadow: isSelected
            ? '0 0 0 2px #3b82f6, 0 8px 24px rgba(26, 24, 21, 0.12)'
            : '0 4px 16px rgba(26, 24, 21, 0.08)',
          border: '1px solid #dfd8c8',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'visible',
          position: 'relative',
          userSelect: 'text',
        }}
        onPointerDown={stopEventPropagation}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            overflow: 'auto',
            borderRadius: '10px',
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
                      backgroundColor: isHeader ? '#f7f4ec' : rIdx % 2 === 1 ? '#ffffff' : '#faf8f5',
                    }}
                  >
                    {row.map((cellText, cIdx) => (
                      <td
                        key={cIdx}
                        style={{
                          border: '1px solid #e8e2d4',
                          padding: '8px 12px',
                          color: isHeader ? '#1a1815' : '#332f2b',
                          fontWeight: isHeader ? 650 : 400,
                          verticalAlign: 'top',
                          position: 'relative',
                        }}
                      >
                        <input
                          type="text"
                          value={cellText}
                          onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                          onPointerDown={stopEventPropagation}
                          onKeyDown={stopEventPropagation}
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
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Add Row Button at bottom */}
        {isSelected && (
          <button
            onClick={addRow}
            onPointerDown={stopEventPropagation}
            title="Add row"
            style={{
              position: 'absolute',
              bottom: '-24px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#1a1815',
              color: '#ffffff',
              border: 'none',
              borderRadius: '999px',
              padding: '3px 10px',
              fontSize: '11px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
              zIndex: 10,
            }}
          >
            <Plus size={12} strokeWidth={2.5} /> Row
          </button>
        )}

        {/* Add Column Button on right */}
        {isSelected && (
          <button
            onClick={addCol}
            onPointerDown={stopEventPropagation}
            title="Add column"
            style={{
              position: 'absolute',
              right: '-24px',
              top: '50%',
              transform: 'translateY(-50%)',
              backgroundColor: '#1a1815',
              color: '#ffffff',
              border: 'none',
              borderRadius: '999px',
              padding: '8px 4px',
              fontSize: '11px',
              fontWeight: 600,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '2px',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
              zIndex: 10,
            }}
          >
            <Plus size={12} strokeWidth={2.5} />
          </button>
        )}
      </HTMLContainer>
    )
  }

  override indicator(shape: TLTableShape) {
    return <rect width={shape.props.w} height={shape.props.h} rx={10} ry={10} />
  }
}
