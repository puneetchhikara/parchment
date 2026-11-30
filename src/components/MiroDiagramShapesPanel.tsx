import React, { useState, useMemo, useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import {
  createShapeId,
  GeoShapeGeoStyle,
  ArrowShapeArrowheadEndStyle,
  ArrowShapeArrowheadStartStyle,
  ArrowShapeKindStyle,
  DefaultColorStyle,
  DefaultSizeStyle,
} from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import { X, Sparkles, Maximize2, Minimize2 } from 'lucide-react'

interface MiroDiagramShapesPanelProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
  onSelectShape?: (geo: string) => void
}

export interface DiagramShapeItem {
  id: string
  name: string
  category: 'basic' | 'flowchart'
  geoKey: string
  svgPath: React.ReactNode
  defaultW?: number
  defaultH?: number
  customLabel?: string
}

interface ConnectorPreset {
  id: string
  name: string
  kind: 'elbow' | 'arc' | 'straight' | 'bi' | 'line'
  svg: React.ReactNode
}

const CONNECTOR_PRESETS: ConnectorPreset[] = [
  {
    id: 'conn-elbow',
    name: '90° Elbow',
    kind: 'elbow',
    svg: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="5" cy="6" r="2" fill="#D97706" fillOpacity="0.28" />
        <path d="M7 6H12V18H19" />
        <polyline points="16.5 15 19.5 18 16.5 21" />
      </svg>
    ),
  },
  {
    id: 'conn-arc',
    name: 'Curved Flow',
    kind: 'arc',
    svg: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 18C6 8 15 7 19 8" />
        <polyline points="16.5 5 19.5 8 16 10.5" />
      </svg>
    ),
  },
  {
    id: 'conn-straight',
    name: 'Straight Arrow',
    kind: 'straight',
    svg: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <line x1="4" y1="18" x2="19" y2="5" />
        <polyline points="13 5 19 5 19 11" />
      </svg>
    ),
  },
  {
    id: 'conn-bi',
    name: 'Two-Way',
    kind: 'bi',
    svg: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <line x1="4" y1="12" x2="20" y2="12" />
        <polyline points="7.5 8.5 4 12 7.5 15.5" />
        <polyline points="16.5 8.5 20 12 16.5 15.5" />
      </svg>
    ),
  },
  {
    id: 'conn-line',
    name: 'Plain Line',
    kind: 'line',
    svg: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <line x1="4" y1="18" x2="20" y2="6" />
      </svg>
    ),
  },
]

const DIAGRAM_SHAPES: DiagramShapeItem[] = [
  {
    id: 'basic-rectangle',
    name: 'Rectangle',
    category: 'basic',
    geoKey: 'rectangle',
    defaultW: 160,
    defaultH: 100,
    svgPath: <rect x="3" y="5" width="18" height="14" rx="1.5" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-oval',
    name: 'Circle / Oval',
    category: 'basic',
    geoKey: 'ellipse',
    defaultW: 130,
    defaultH: 130,
    svgPath: <circle cx="12" cy="12" r="8" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-diamond',
    name: 'Diamond',
    category: 'basic',
    geoKey: 'diamond',
    defaultW: 140,
    defaultH: 120,
    svgPath: <polygon points="12,3 21,12 12,21 3,12" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-triangle',
    name: 'Triangle',
    category: 'basic',
    geoKey: 'triangle',
    defaultW: 140,
    defaultH: 120,
    svgPath: <polygon points="12,4 21,19 3,19" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-speech-bubble',
    name: 'Callout',
    category: 'basic',
    geoKey: 'cloud',
    defaultW: 160,
    defaultH: 110,
    svgPath: <path d="M4 6h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-4 3v-3H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-parallelogram',
    name: 'Parallelogram',
    category: 'basic',
    geoKey: 'rhombus',
    defaultW: 160,
    defaultH: 100,
    svgPath: <polygon points="7,5 22,5 17,19 2,19" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-star',
    name: 'Star',
    category: 'basic',
    geoKey: 'star',
    defaultW: 130,
    defaultH: 130,
    svgPath: <polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" fill="rgba(217,119,6,0.14)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-arrow-right',
    name: 'Right Block',
    category: 'basic',
    geoKey: 'arrow-right',
    defaultW: 170,
    defaultH: 80,
    svgPath: <polygon points="4,9 14,9 14,5 22,12 14,19 14,15 4,15" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-arrow-left',
    name: 'Left Block',
    category: 'basic',
    geoKey: 'arrow-left',
    defaultW: 170,
    defaultH: 80,
    svgPath: <polygon points="20,9 10,9 10,5 2,12 10,19 10,15 20,15" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-pentagon',
    name: 'Pentagon',
    category: 'basic',
    geoKey: 'pentagon',
    defaultW: 130,
    defaultH: 120,
    svgPath: <polygon points="12,3 21,9 18,20 6,20 3,9" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-hexagon',
    name: 'Hexagon',
    category: 'basic',
    geoKey: 'hexagon',
    defaultW: 140,
    defaultH: 120,
    svgPath: <polygon points="7,4 17,4 22,12 17,20 7,20 2,12" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-octagon',
    name: 'Octagon',
    category: 'basic',
    geoKey: 'octagon',
    defaultW: 130,
    defaultH: 130,
    svgPath: <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-trapezoid',
    name: 'Trapezoid',
    category: 'basic',
    geoKey: 'trapezoid',
    defaultW: 160,
    defaultH: 100,
    svgPath: <polygon points="6,5 18,5 22,19 2,19" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-cloud',
    name: 'Cloud',
    category: 'basic',
    geoKey: 'cloud',
    defaultW: 160,
    defaultH: 110,
    svgPath: <path d="M17.5 19H6.5a4.5 4.5 0 0 1-1.2-8.8A6 6 0 0 1 16.8 8a5 5 0 0 1 4.7 6.2A3.5 3.5 0 0 1 17.5 19z" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-cross',
    name: 'Cross Box',
    category: 'basic',
    geoKey: 'x-box',
    defaultW: 120,
    defaultH: 120,
    svgPath: <polygon points="9,3 15,3 15,9 21,9 21,15 15,15 15,21 9,21 9,15 3,15 3,9 9,9" fill="rgba(217,119,6,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-process',
    name: 'Process',
    category: 'flowchart',
    geoKey: 'rectangle',
    defaultW: 160,
    defaultH: 90,
    customLabel: 'Process',
    svgPath: <rect x="3" y="6" width="18" height="12" rx="1" fill="rgba(194,65,12,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-decision',
    name: 'Decision',
    category: 'flowchart',
    geoKey: 'diamond',
    defaultW: 140,
    defaultH: 120,
    customLabel: 'Decision',
    svgPath: <polygon points="12,3 21,12 12,21 3,12" fill="rgba(194,65,12,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-terminator',
    name: 'Start / End',
    category: 'flowchart',
    geoKey: 'oval',
    defaultW: 150,
    defaultH: 70,
    customLabel: 'Start / End',
    svgPath: <rect x="3" y="6" width="18" height="12" rx="6" fill="rgba(194,65,12,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-data',
    name: 'Data I/O',
    category: 'flowchart',
    geoKey: 'rhombus',
    defaultW: 160,
    defaultH: 90,
    customLabel: 'Data',
    svgPath: <polygon points="7,5 22,5 17,19 2,19" fill="rgba(194,65,12,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-database',
    name: 'Database',
    category: 'flowchart',
    geoKey: 'oval',
    defaultW: 130,
    defaultH: 140,
    svgPath: (
      <g fill="rgba(194,65,12,0.1)" stroke="currentColor" strokeWidth="1.8">
        <ellipse cx="12" cy="6" rx="8" ry="3" />
        <path d="M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6" />
      </g>
    ),
  },
  {
    id: 'flow-preparation',
    name: 'Prep Hex',
    category: 'flowchart',
    geoKey: 'hexagon',
    defaultW: 150,
    defaultH: 80,
    svgPath: <polygon points="7,5 17,5 22,12 17,19 7,19 2,12" fill="rgba(194,65,12,0.12)" stroke="currentColor" strokeWidth="1.8" />,
  },
]

export const MiroDiagramShapesPanel: React.FC<MiroDiagramShapesPanelProps> = ({
  editor,
  isOpen,
  onClose,
  onSelectShape,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | 'connectors' | 'basic' | 'flowchart'>('all')
  const [activeConnId, setActiveConnId] = useState<string>('conn-elbow')
  const [isExpanded, setIsExpanded] = useState(false)
  const trayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const onDown = (e: MouseEvent) => {
      if (trayRef.current && !trayRef.current.contains(e.target as Node)) {
        if ((e.target as HTMLElement)?.closest('.miro-toolbar-container')) return
        onClose()
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, onClose])

  const filteredShapes = useMemo(() => {
    if (activeCategory === 'connectors') return []
    if (activeCategory === 'all') return DIAGRAM_SHAPES
    return DIAGRAM_SHAPES.filter((s) => s.category === activeCategory)
  }, [activeCategory])

  if (!isOpen) return null

  const handleSelectConnectorPreset = (preset: ConnectorPreset) => {
    if (!editor) return
    setActiveConnId(preset.id)
    if (preset.kind === 'line') {
      editor.setStyleForNextShapes(ArrowShapeArrowheadEndStyle, 'none')
      editor.setStyleForNextShapes(ArrowShapeArrowheadStartStyle, 'none')
      editor.setStyleForNextShapes(DefaultColorStyle, 'grey')
      editor.setStyleForNextShapes(DefaultSizeStyle, 's')
      editor.setCurrentTool('line')
      return
    }
    editor.setStyleForNextShapes(ArrowShapeKindStyle, preset.kind === 'elbow' ? 'elbow' : 'arc')
    editor.setStyleForNextShapes(ArrowShapeArrowheadStartStyle, preset.kind === 'bi' ? 'arrow' : 'none')
    editor.setStyleForNextShapes(ArrowShapeArrowheadEndStyle, 'arrow')
    editor.setStyleForNextShapes(DefaultColorStyle, 'grey')
    editor.setStyleForNextShapes(DefaultSizeStyle, 's')
    editor.setCurrentTool('arrow')
  }

  const handleShapeClick = (shape: DiagramShapeItem) => {
    if (!editor) return
    editor.setStyleForNextShapes(GeoShapeGeoStyle, shape.geoKey as any)
    editor.setCurrentTool('geo')
    onSelectShape?.(shape.geoKey)
  }

  const handleShapeDoubleClick = (shape: DiagramShapeItem) => {
    if (!editor) return
    const center = editor.getViewportPageBounds().center
    const id = createShapeId()
    const w = shape.defaultW || 150
    const h = shape.defaultH || 100
    editor.createShapes([
      {
        id: id as any,
        type: 'geo',
        x: center.x - w / 2,
        y: center.y - h / 2,
        props: {
          geo: shape.geoKey as any,
          w,
          h,
          richText: toRichText(shape.customLabel || ''),
          color: 'black',
          fill: 'semi',
        },
      },
    ])
    editor.setCurrentTool('select')
    editor.select(id)
  }

  const handleCreateStarterDiagram = () => {
    if (!editor) return
    const center = editor.getViewportPageBounds().center
    const startId = createShapeId()
    const processId = createShapeId()
    const decisionId = createShapeId()

    const startX = center.x - 280
    const processX = center.x - 80
    const decisionX = center.x + 130
    const centerY = center.y - 45

    editor.createShapes([
      {
        id: startId as any,
        type: 'geo',
        x: startX,
        y: centerY,
        props: {
          geo: 'oval',
          w: 130,
          h: 70,
          richText: toRichText('Start'),
          color: 'orange',
          fill: 'semi',
        },
      },
      {
        id: processId as any,
        type: 'geo',
        x: processX,
        y: centerY - 10,
        props: {
          geo: 'rectangle',
          w: 150,
          h: 90,
          richText: toRichText('Step 1: Process'),
          color: 'yellow',
          fill: 'semi',
        },
      },
      {
        id: decisionId as any,
        type: 'geo',
        x: decisionX,
        y: centerY - 20,
        props: {
          geo: 'diamond',
          w: 140,
          h: 110,
          richText: toRichText('Valid?'),
          color: 'green',
          fill: 'semi',
        },
      },
    ])

    editor.select(startId, processId, decisionId)
    onClose()
  }

  return (
    <div
      className={`studio-bottom-tray shapes-bottom-tray ${isExpanded ? 'is-expanded' : ''}`}
      ref={trayRef}
      role="dialog"
      aria-label="Shapes and Connectors"
    >
      {/* Compact Header: Category Tabs | Starter Flow + Expand + Close */}
      <div className="tray-header-row">
        <div className="tray-segmented-pills" role="tablist" aria-label="Shape Categories">
          {[
            { id: 'all', label: 'All' },
            { id: 'connectors', label: 'Connectors' },
            { id: 'basic', label: 'Basic & Callouts' },
            { id: 'flowchart', label: 'Flowchart' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tray-pill-btn ${activeCategory === tab.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(tab.id as any)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tray-header-right">
          <button
            type="button"
            className="tray-action-chip"
            onClick={handleCreateStarterDiagram}
            title="Insert starter 3-step flowchart onto canvas"
          >
            <Sparkles size={13} />
            <span>Starter Flow</span>
          </button>
          <button
            type="button"
            className={`tray-filter-btn tray-expand-btn ${isExpanded ? 'active' : ''}`}
            onClick={() => setIsExpanded((v) => !v)}
            title={isExpanded ? 'Collapse tray' : 'Expand tray to browse more'}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button type="button" className="tray-close-btn" onClick={onClose} title="Close (Esc)">
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Compact 2-Row Horizontal Tray Content */}
      {(activeCategory === 'all' || activeCategory === 'connectors') && (
        <div className="tray-connectors-strip">
          <span className="tray-mini-label">CONNECTORS</span>
          <div className="tray-connectors-list">
            {CONNECTOR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`tray-connector-chip ${activeConnId === preset.id ? 'active' : ''}`}
                onClick={() => handleSelectConnectorPreset(preset)}
                title={`Draw ${preset.name}`}
              >
                {preset.svg}
                <span>{preset.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {filteredShapes.length > 0 && (
        <div
          className="tray-hscroll-strip"
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              e.currentTarget.scrollLeft += e.deltaY
            }
          }}
        >
          <div className="tray-shapes-hgrid">
            {filteredShapes.map((shape) => (
              <button
                key={shape.id}
                type="button"
                className="tray-shape-tile"
                title={`${shape.name} — Click to draw, double-click or drag onto canvas`}
                draggable={true}
                onDragStart={(e) => {
                  const data = JSON.stringify({
                    type: 'geo',
                    geo: shape.geoKey,
                    w: shape.defaultW || 150,
                    h: shape.defaultH || 100,
                    label: shape.customLabel || '',
                  })
                  e.dataTransfer.setData('application/parchment-tool', data)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                onClick={() => handleShapeClick(shape)}
                onDoubleClick={() => handleShapeDoubleClick(shape)}
              >
                <svg viewBox="0 0 24 24" width="20" height="20">
                  {shape.svgPath}
                </svg>
                <span>{shape.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default MiroDiagramShapesPanel
