import React, { useState, useMemo } from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, GeoShapeGeoStyle } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import {
  X,
  Workflow,
} from 'lucide-react'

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
  geoKey: string // TLDraw geo name or custom shape type
  svgPath: React.ReactNode
  defaultW?: number
  defaultH?: number
  customLabel?: string
}

const DIAGRAM_SHAPES: DiagramShapeItem[] = [
  // --- Basic Shapes ---
  {
    id: 'basic-rectangle',
    name: 'Rectangle',
    category: 'basic',
    geoKey: 'rectangle',
    defaultW: 160,
    defaultH: 100,
    svgPath: <rect x="3" y="5" width="18" height="14" rx="1" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-rounded-rectangle',
    name: 'Rounded Rectangle',
    category: 'basic',
    geoKey: 'rectangle',
    defaultW: 160,
    defaultH: 100,
    svgPath: <rect x="3" y="5" width="18" height="14" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-oval',
    name: 'Oval / Circle',
    category: 'basic',
    geoKey: 'ellipse',
    defaultW: 130,
    defaultH: 130,
    svgPath: <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-triangle',
    name: 'Triangle',
    category: 'basic',
    geoKey: 'triangle',
    defaultW: 140,
    defaultH: 120,
    svgPath: <polygon points="12,4 21,19 3,19" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-diamond',
    name: 'Diamond / Rhombus',
    category: 'basic',
    geoKey: 'diamond',
    defaultW: 140,
    defaultH: 120,
    svgPath: <polygon points="12,3 21,12 12,21 3,12" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-speech-bubble',
    name: 'Speech Bubble',
    category: 'basic',
    geoKey: 'cloud',
    defaultW: 160,
    defaultH: 110,
    svgPath: <path d="M4 6h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-4 3v-3H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-parallelogram',
    name: 'Parallelogram',
    category: 'basic',
    geoKey: 'rhombus',
    defaultW: 160,
    defaultH: 100,
    svgPath: <polygon points="7,5 22,5 17,19 2,19" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-star',
    name: 'Star',
    category: 'basic',
    geoKey: 'star',
    defaultW: 130,
    defaultH: 130,
    svgPath: <polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-arrow-right',
    name: 'Right Arrow',
    category: 'basic',
    geoKey: 'arrow-right',
    defaultW: 170,
    defaultH: 80,
    svgPath: <polygon points="4,9 14,9 14,5 22,12 14,19 14,15 4,15" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-arrow-left',
    name: 'Left Arrow',
    category: 'basic',
    geoKey: 'arrow-left',
    defaultW: 170,
    defaultH: 80,
    svgPath: <polygon points="20,9 10,9 10,5 2,12 10,19 10,15 20,15" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-arrow-bidirectional',
    name: 'Bidirectional Arrow',
    category: 'basic',
    geoKey: 'arrow-right',
    defaultW: 180,
    defaultH: 80,
    svgPath: <polygon points="2,12 7,6 7,9 17,9 17,6 22,12 17,18 17,15 7,15 7,18" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-pentagon',
    name: 'Pentagon',
    category: 'basic',
    geoKey: 'pentagon',
    defaultW: 130,
    defaultH: 120,
    svgPath: <polygon points="12,3 21,9 18,20 6,20 3,9" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-hexagon',
    name: 'Hexagon',
    category: 'basic',
    geoKey: 'hexagon',
    defaultW: 140,
    defaultH: 120,
    svgPath: <polygon points="7,4 17,4 22,12 17,20 7,20 2,12" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-octagon',
    name: 'Octagon',
    category: 'basic',
    geoKey: 'octagon',
    defaultW: 130,
    defaultH: 130,
    svgPath: <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-trapezoid',
    name: 'Trapezoid',
    category: 'basic',
    geoKey: 'trapezoid',
    defaultW: 160,
    defaultH: 100,
    svgPath: <polygon points="6,5 18,5 22,19 2,19" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-cloud',
    name: 'Cloud',
    category: 'basic',
    geoKey: 'cloud',
    defaultW: 160,
    defaultH: 110,
    svgPath: <path d="M17.5 19H6.5a4.5 4.5 0 0 1-1.2-8.8A6 6 0 0 1 16.8 8a5 5 0 0 1 4.7 6.2A3.5 3.5 0 0 1 17.5 19z" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-cross',
    name: 'Cross',
    category: 'basic',
    geoKey: 'x-box',
    defaultW: 120,
    defaultH: 120,
    svgPath: <polygon points="9,3 15,3 15,9 21,9 21,15 15,15 15,21 9,21 9,15 3,15 3,9 9,9" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'basic-cylinder',
    name: 'Cylinder / Database',
    category: 'basic',
    geoKey: 'oval',
    defaultW: 130,
    defaultH: 150,
    svgPath: <g fill="none" stroke="currentColor" strokeWidth="1.8"><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6" /></g>,
  },

  // --- Flowchart Shapes ---
  {
    id: 'flow-process',
    name: 'Process',
    category: 'flowchart',
    geoKey: 'rectangle',
    defaultW: 160,
    defaultH: 90,
    customLabel: 'Process',
    svgPath: <rect x="3" y="6" width="18" height="12" rx="1" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-decision',
    name: 'Decision',
    category: 'flowchart',
    geoKey: 'diamond',
    defaultW: 140,
    defaultH: 120,
    customLabel: 'Decision',
    svgPath: <polygon points="12,3 21,12 12,21 3,12" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-terminator',
    name: 'Terminator (Start / End)',
    category: 'flowchart',
    geoKey: 'oval',
    defaultW: 150,
    defaultH: 70,
    customLabel: 'Start / End',
    svgPath: <rect x="3" y="6" width="18" height="12" rx="6" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-data',
    name: 'Data (Input / Output)',
    category: 'flowchart',
    geoKey: 'rhombus',
    defaultW: 160,
    defaultH: 90,
    customLabel: 'Data',
    svgPath: <polygon points="7,5 22,5 17,19 2,19" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-predefined',
    name: 'Predefined Process',
    category: 'flowchart',
    geoKey: 'rectangle',
    defaultW: 160,
    defaultH: 90,
    svgPath: <g fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="6" width="18" height="12" /><line x1="7" y1="6" x2="7" y2="18" /><line x1="17" y1="6" x2="17" y2="18" /></g>,
  },
  {
    id: 'flow-document',
    name: 'Document',
    category: 'flowchart',
    geoKey: 'rectangle',
    defaultW: 150,
    defaultH: 100,
    svgPath: <path d="M4 4h16v13c-4-2-8 2-12 0s-4 0-4 0V4z" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-database',
    name: 'Database',
    category: 'flowchart',
    geoKey: 'oval',
    defaultW: 130,
    defaultH: 140,
    svgPath: <g fill="none" stroke="currentColor" strokeWidth="1.8"><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6" /><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" /></g>,
  },
  {
    id: 'flow-preparation',
    name: 'Preparation',
    category: 'flowchart',
    geoKey: 'hexagon',
    defaultW: 150,
    defaultH: 80,
    svgPath: <polygon points="7,5 17,5 22,12 17,19 7,19 2,12" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-merge',
    name: 'Merge / Or',
    category: 'flowchart',
    geoKey: 'triangle',
    defaultW: 110,
    defaultH: 110,
    svgPath: <polygon points="12,20 21,5 3,5" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-display',
    name: 'Display',
    category: 'flowchart',
    geoKey: 'rectangle',
    defaultW: 150,
    defaultH: 90,
    svgPath: <path d="M6 5h13a4 4 0 0 1 0 14H6l-3-7 3-7z" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
  {
    id: 'flow-delay',
    name: 'Delay',
    category: 'flowchart',
    geoKey: 'rectangle',
    defaultW: 150,
    defaultH: 90,
    svgPath: <path d="M4 5h10a7 7 0 0 1 0 14H4V5z" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  },
]

export const MiroDiagramShapesPanel: React.FC<MiroDiagramShapesPanelProps> = ({
  editor,
  isOpen,
  onClose,
  onSelectShape,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | 'basic' | 'flowchart'>('all')

  const filteredShapes = useMemo(() => {
    if (activeCategory === 'all') return DIAGRAM_SHAPES
    return DIAGRAM_SHAPES.filter((s) => s.category === activeCategory)
  }, [activeCategory])

  const basicShapesList = useMemo(() => {
    return filteredShapes.filter((s) => s.category === 'basic')
  }, [filteredShapes])

  const flowchartShapesList = useMemo(() => {
    return filteredShapes.filter((s) => s.category === 'flowchart')
  }, [filteredShapes])

  if (!isOpen) return null

  // Activate shape tool for click-to-draw on canvas
  const handleShapeClick = (shape: DiagramShapeItem) => {
    if (!editor) return
    editor.setStyleForNextShapes(GeoShapeGeoStyle, shape.geoKey as any)
    editor.setCurrentTool('geo')
    onSelectShape?.(shape.geoKey)
  }

  // Double click quickly inserts shape into center of screen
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

  // Generates a starter 3-node flowchart diagram connected with arrows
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
      // 1. Start node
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
          color: 'light-blue',
          fill: 'solid',
        },
      },
      // 2. Process node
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
          color: 'light-green',
          fill: 'solid',
        },
      },
      // 3. Decision node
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
          color: 'orange',
          fill: 'solid',
        },
      },
    ])

    editor.select(startId, processId, decisionId)
    onClose()
  }

  return (
    <div className="miro-diagram-panel">
      {/* 1. Clean Header */}
      <div className="diagram-panel-header">
        <div className="diagram-panel-title-wrap">
          <Workflow size={19} className="diagram-icon-accent" />
          <span className="diagram-panel-title-text">Diagramming shapes</span>
        </div>
        <button
          className="diagram-panel-close-btn"
          title="Close Diagramming Shapes"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>

      {/* 2. Category Tabs Filter */}
      <div className="diagram-category-tabs">
        <button
          className={`diagram-cat-tab ${activeCategory === 'all' ? 'active' : ''}`}
          onClick={() => setActiveCategory('all')}
        >
          All
        </button>
        <button
          className={`diagram-cat-tab ${activeCategory === 'basic' ? 'active' : ''}`}
          onClick={() => setActiveCategory('basic')}
        >
          Basic Shapes
        </button>
        <button
          className={`diagram-cat-tab ${activeCategory === 'flowchart' ? 'active' : ''}`}
          onClick={() => setActiveCategory('flowchart')}
        >
          Flowchart
        </button>
      </div>

      {/* 4. Shapes Content Area */}
      <div className="diagram-shapes-content">
        {/* Section: Basic Shapes */}
        {basicShapesList.length > 0 && (
          <div className="diagram-section">
            <div className="diagram-section-header">
              <span className="diagram-section-title">Basic Shapes</span>
              <span className="diagram-section-count">{basicShapesList.length}</span>
            </div>
            <div className="diagram-shapes-grid">
              {basicShapesList.map((shape) => (
                <button
                  key={shape.id}
                  className="diagram-shape-cell"
                  title={`${shape.name} (Click to select tool, Double-click to insert, or Drag onto board)`}
                  draggable={true}
                  onDragStart={(e) => {
                    const data = JSON.stringify({
                      type: 'geo',
                      geo: shape.geoKey,
                      w: shape.defaultW || 150,
                      h: shape.defaultH || 100,
                    })
                    e.dataTransfer.setData('application/parchment-tool', data)
                    e.dataTransfer.setData('text/plain', data)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  onClick={() => handleShapeClick(shape)}
                  onDoubleClick={() => handleShapeDoubleClick(shape)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="diagram-shape-svg"
                    width="24"
                    height="24"
                  >
                    {shape.svgPath}
                  </svg>
                  <span className="diagram-shape-label">{shape.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Section: Flowchart */}
        {flowchartShapesList.length > 0 && (
          <div className="diagram-section">
            <div className="diagram-section-header">
              <span className="diagram-section-title">Flowchart</span>
              <span className="diagram-section-count">{flowchartShapesList.length}</span>
            </div>
            <div className="diagram-shapes-grid">
              {flowchartShapesList.map((shape) => (
                <button
                  key={shape.id}
                  className="diagram-shape-cell"
                  title={`${shape.name} (Click to select tool, Double-click to insert, or Drag onto board)`}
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
                    e.dataTransfer.setData('text/plain', data)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  onClick={() => handleShapeClick(shape)}
                  onDoubleClick={() => handleShapeDoubleClick(shape)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="diagram-shape-svg"
                    width="24"
                    height="24"
                  >
                    {shape.svgPath}
                  </svg>
                  <span className="diagram-shape-label">{shape.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* 5. Footer Actions matching Miro Screenshot */}
      <div className="diagram-panel-footer">
        <button
          className="btn-create-diagram"
          onClick={handleCreateStarterDiagram}
          title="Insert starter diagram flow onto board"
        >
          <Workflow size={17} />
          <span>Create diagram</span>
        </button>
      </div>
    </div>
  )
}
