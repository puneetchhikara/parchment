import React, { useState, useRef, useEffect } from 'react'
import type { Editor } from 'tldraw'
import {
  DefaultColorStyle,
  DefaultSizeStyle,
  ArrowShapeArrowheadEndStyle,
  ArrowShapeArrowheadStartStyle,
  GeoShapeGeoStyle,
  createShapeId,
  useValue,
} from 'tldraw'
import {
  MousePointer2,
  StickyNote,
  Square,
  Type,
  Pencil,
  Frame,
  Circle,
  Diamond,
  Triangle,
  Highlighter,
  Eraser,
  Image as ImageIcon,
  Shapes,
  Minus,
  MoveRight,
  CornerDownRight,
  ArrowRight,
  Workflow,
  MoreHorizontal,
  LayoutTemplate,
  Sparkles,
  Table as TableIcon,
  Boxes,
  Ruler,
  Mic,
} from 'lucide-react'
import { getEnabledTools, onToolboxChange } from '../utils/toolboxStore'
import type { ToolboxTool } from '../types/toolbox'

export function MiroStickerIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return <Sparkles size={size} strokeWidth={1.75} className={className} />
}

interface MiroToolbarProps {
  editor: Editor | null
  activeTool?: string
  onToggleStickers: () => void
  isStickersOpen: boolean
  onToggleMedia: () => void
  isMediaOpen: boolean
  onToggleDiagramShapes: () => void
  isDiagramShapesOpen: boolean
  onCloseSidePanels?: () => void
  onOpenTemplates?: () => void
  onOpenToolbox?: () => void
  onToggleToolbox?: () => void
  isToolboxOpen?: boolean
  activeToolboxTool?: string | null
  onSelectToolboxTool?: (toolId: string) => void
}

const STICKY_COLORS = [
  { name: 'Yellow', hex: '#fff9b1', tldrawColor: 'yellow' },
  { name: 'Green', hex: '#d5f692', tldrawColor: 'light-green' },
  { name: 'Blue', hex: '#c0ebf9', tldrawColor: 'light-blue' },
  { name: 'Pink', hex: '#ffd2df', tldrawColor: 'light-red' },
  { name: 'Orange', hex: '#ffdfa0', tldrawColor: 'orange' },
  { name: 'Violet', hex: '#e5c0e6', tldrawColor: 'light-violet' },
  { name: 'Cyan', hex: '#b6f3ec', tldrawColor: 'light-blue' },
  { name: 'Gray', hex: '#eef0f2', tldrawColor: 'grey' },
]

const PEN_COLORS = [
  { name: 'Blue', hex: '#3B82F6', tldrawColor: 'blue' },
  { name: 'Red', hex: '#F87171', tldrawColor: 'red' },
  { name: 'Green', hex: '#22C55E', tldrawColor: 'green' },
  { name: 'Black', hex: '#1F2937', tldrawColor: 'black' },
  { name: 'Yellow', hex: '#EAB308', tldrawColor: 'yellow' },
  { name: 'Violet', hex: '#A855F7', tldrawColor: 'violet' },
]

const createStickyDragGhost = (e: React.DragEvent, hex: string) => {
  try {
    const ghost = document.createElement('div')
    ghost.style.width = '70px'
    ghost.style.height = '70px'
    ghost.style.backgroundColor = hex
    ghost.style.borderRadius = '3px'
    ghost.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.22)'
    ghost.style.position = 'fixed'
    ghost.style.top = '-9999px'
    ghost.style.left = '-9999px'
    ghost.style.zIndex = '999999'
    document.body.appendChild(ghost)
    e.dataTransfer.setDragImage(ghost, 35, 35)
    setTimeout(() => {
      if (ghost.parentNode) ghost.parentNode.removeChild(ghost)
    }, 0)
  } catch {
    // fallback
  }
}

export const MiroToolbar: React.FC<MiroToolbarProps> = ({
  editor,
  activeTool: propActiveTool = 'select',
  onToggleStickers,
  isStickersOpen,
  onToggleMedia,
  isMediaOpen,
  onToggleDiagramShapes,
  isDiagramShapesOpen,
  onCloseSidePanels,
  onOpenTemplates,
  onOpenToolbox,
  onToggleToolbox,
  isToolboxOpen = false,
  activeToolboxTool = null,
  onSelectToolboxTool,
}) => {
  // Reactively track enabled tools from the Toolbox store
  const [enabledTools, setEnabledTools] = useState<ToolboxTool[]>(getEnabledTools())

  useEffect(() => {
    setEnabledTools(getEnabledTools())
    const unsub = onToolboxChange(() => {
      setEnabledTools(getEnabledTools())
    })
    return unsub
  }, [])

  // Reactively track the active tool from TLDraw's signals with 0ms delay
  const reactiveToolId = useValue(
    'currentToolId',
    () => (editor ? editor.getCurrentToolId() : propActiveTool),
    [editor, propActiveTool]
  )
  const activeTool = reactiveToolId || propActiveTool

  const [stickyFlyout, setStickyFlyout] = useState(false)
  const [shapesFlyout, setShapesFlyout] = useState(false)
  const [penFlyout, setPenFlyout] = useState(false)

  // Track chosen geometry and line/arrow style
  const [selectedGeo, setSelectedGeo] = useState<string>('rectangle')
  const [arrowType, setArrowType] = useState<'straight' | 'elbow' | 'line'>('straight')
  const [selectedStickyColor, setSelectedStickyColor] = useState<string>('yellow')

  // Pen Tool Settings State
  const [penSubtool, setPenSubtool] = useState<'draw' | 'highlighter' | 'eraser'>('draw')
  const [penColor, setPenColor] = useState<string>('blue')
  const [penSize, setPenSize] = useState<'s' | 'm' | 'l'>('m')

  const toolbarRef = useRef<HTMLDivElement>(null)
  const prevToolRef = useRef(activeTool)

  // Automatically close any previous tool flyouts whenever activeTool changes
  useEffect(() => {
    if (prevToolRef.current !== activeTool) {
      if (activeTool === 'draw' || activeTool === 'eraser') {
        setPenFlyout(true)
      } else {
        setPenFlyout(false)
      }
      if (activeTool !== 'note') {
        setStickyFlyout(false)
      }
      if (activeTool !== 'geo' && activeTool !== 'arrow' && activeTool !== 'line') {
        setShapesFlyout(false)
      }
      prevToolRef.current = activeTool
    }
  }, [activeTool])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setStickyFlyout(false)
        setShapesFlyout(false)
        if (activeTool !== 'draw' && activeTool !== 'eraser') {
          setPenFlyout(false)
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [activeTool])

  const isGeoActive = (geo: string) => selectedGeo === geo && activeTool === 'geo'

  const setTool = (toolName: string) => {
    if (!editor) return
    onSelectToolboxTool?.('')
    editor.setCurrentTool(toolName)
    if (toolName === 'arrow') {
      editor.setStyleForNextShapes(DefaultColorStyle, 'grey')
      editor.setStyleForNextShapes(DefaultSizeStyle, 's')
    }
    setStickyFlyout(false)
    setShapesFlyout(false)
    if (toolName !== 'draw' && toolName !== 'eraser') {
      setPenFlyout(false)
    }
    onCloseSidePanels?.()
  }

  // Handle selecting lines & arrows (Line, Arrow, Elbow arrow)
  const handleSelectLine = (type: 'line' | 'arrow' | 'elbow') => {
    if (!editor) return
    onSelectToolboxTool?.('')
    setArrowType(type === 'arrow' ? 'straight' : type)
    if (type === 'line') {
      editor.setStyleForNextShapes(ArrowShapeArrowheadEndStyle, 'none')
      editor.setStyleForNextShapes(ArrowShapeArrowheadStartStyle, 'none')
      setTool('line')
    } else {
      editor.setStyleForNextShapes(ArrowShapeArrowheadEndStyle, 'arrow')
      editor.setStyleForNextShapes(ArrowShapeArrowheadStartStyle, 'none')
      editor.setStyleForNextShapes(DefaultColorStyle, 'grey')
      editor.setStyleForNextShapes(DefaultSizeStyle, 's')
      setTool('arrow')
    }
    setShapesFlyout(false)
  }

  // Handle inserting a horizontal divider on the board
  const handleInsertDivider = () => {
    if (!editor) return
    onSelectToolboxTool?.('')
    const center = editor.getViewportPageBounds().center
    const id = createShapeId()
    editor.createShapes([
      {
        id: id as any,
        type: 'line',
        x: center.x - 200,
        y: center.y,
        props: {
          points: {
            a1: { id: 'a1', index: 'a1' as any, x: 0, y: 0 },
            a2: { id: 'a2', index: 'a2' as any, x: 400, y: 0 },
          },
          color: 'grey',
          dash: 'solid',
          size: 's',
        },
      } as any,
    ])
    editor.select(id)
    editor.setCurrentTool('select')
    setShapesFlyout(false)
    onCloseSidePanels?.()
  }

  // Handle selecting a shape geometry: sets current tool to geo and configures next shape style
  const handleSelectGeo = (geo: string) => {
    onSelectToolboxTool?.('')
    setSelectedGeo(geo)
    if (editor) {
      editor.setStyleForNextShapes(GeoShapeGeoStyle, geo as any)
      editor.setCurrentTool('geo')
    }
    setShapesFlyout(false)
    onCloseSidePanels?.()
  }

  // Handle selecting a sticky note color: sets current tool to note and configures next shape style
  const handleSelectStickyColor = (color: string) => {
    onSelectToolboxTool?.('')
    setSelectedStickyColor(color)
    if (editor) {
      editor.setStyleForNextShapes(DefaultColorStyle, color as any)
      editor.setCurrentTool('note')
    }
    setStickyFlyout(false)
    onCloseSidePanels?.()
  }

  // Handle Pen Subtool changes (Pen, Highlighter, Eraser)
  const handlePenSubtoolChange = (subtool: 'draw' | 'highlighter' | 'eraser') => {
    if (!editor) return
    onSelectToolboxTool?.('')
    setPenSubtool(subtool)
    if (subtool === 'eraser') {
      editor.setCurrentTool('eraser')
    } else {
      editor.setCurrentTool('draw')
      if (subtool === 'highlighter') {
        editor.setStyleForNextShapes(DefaultColorStyle, 'yellow')
        editor.setStyleForNextShapes(DefaultSizeStyle, 'l')
      } else {
        editor.setStyleForNextShapes(DefaultColorStyle, penColor as any)
        editor.setStyleForNextShapes(DefaultSizeStyle, penSize as any)
      }
    }
    onCloseSidePanels?.()
  }

  // Handle Pen Color preset selection
  const handlePenColorChange = (col: string) => {
    if (!editor) return
    setPenColor(col)
    setPenSubtool('draw')
    editor.setCurrentTool('draw')
    editor.setStyleForNextShapes(DefaultColorStyle, col as any)
    editor.setStyleForNextShapes(DefaultSizeStyle, penSize as any)
  }

  // Handle Pen Stroke Size selection
  const handlePenSizeChange = (size: 's' | 'm' | 'l') => {
    if (!editor) return
    setPenSize(size)
    if (penSubtool !== 'eraser') {
      editor.setCurrentTool('draw')
      editor.setStyleForNextShapes(DefaultSizeStyle, size as any)
    }
  }

  const handleFrameClick = () => {
    if (!editor) return
    setTool('frame')
  }

  // Handle inserting an interactive table on the board
  const handleInsertTable = () => {
    if (!editor) return
    onSelectToolboxTool?.('')
    const center = editor.getViewportPageBounds().center
    const id = createShapeId()
    editor.createShapes([
      {
        id: id as any,
        type: 'table',
        x: center.x - 240,
        y: center.y - 90,
        props: {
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
        },
      } as any,
    ])
    editor.select(id)
    editor.setCurrentTool('select')
    onCloseSidePanels?.()
  }

  return (
    <div className="miro-toolbar-container" ref={toolbarRef}>
      {/* 1. Select / Pointer Tool */}
      <button
        className={`toolbar-btn ${activeTool === 'select' ? 'active' : ''}`}
        title="Select (V)"
        onClick={() => setTool('select')}
      >
        <MousePointer2 size={16} strokeWidth={1.75} />
      </button>

      <div className="toolbar-divider" />

      {/* 2. Text Tool */}
      <button
        className={`toolbar-btn ${activeTool === 'text' ? 'active' : ''}`}
        title="Text (T)"
        onClick={() => setTool('text')}
      >
        <Type size={16} strokeWidth={1.75} />
      </button>

      {/* 3. Sticky Note with Palette Flyout */}
      <div className="flyout-wrapper">
        <button
          className={`toolbar-btn ${activeTool === 'note' ? 'active' : ''}`}
          title="Sticky Note (N) - Click to pick color, or Drag directly onto canvas"
          draggable={true}
          onDragStart={(e) => {
            const curCol = STICKY_COLORS.find((c) => c.tldrawColor === selectedStickyColor)?.hex || '#fff9b1'
            createStickyDragGhost(e, curCol)
            const data = JSON.stringify({ type: 'note', color: selectedStickyColor })
            e.dataTransfer.setData('application/parchment-tool', data)
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => {
            onSelectToolboxTool?.('')
            if (activeTool !== 'note') {
              if (editor) {
                editor.setStyleForNextShapes(DefaultColorStyle, selectedStickyColor as any)
                editor.setCurrentTool('note')
              }
              setStickyFlyout(true)
            } else {
              setStickyFlyout(!stickyFlyout)
            }
            setShapesFlyout(false)
            setPenFlyout(false)
            onCloseSidePanels?.()
          }}
        >
          <StickyNote size={16} strokeWidth={1.75} />
        </button>

        {stickyFlyout && activeTool === 'note' && (
          <div className="miro-flyout sticky-palette-flyout">
            <div className="flyout-title">PICK OR DRAG COLOR</div>
            <div className="sticky-color-grid">
              {STICKY_COLORS.map((col) => (
                <button
                  key={col.name}
                  className={`sticky-color-swatch ${selectedStickyColor === col.tldrawColor && activeTool === 'note' ? 'active' : ''}`}
                  style={{ backgroundColor: col.hex }}
                  title={`${col.name} Sticky Note (Click to select tool, or Drag onto board)`}
                  draggable={true}
                  onDragStart={(e) => {
                    createStickyDragGhost(e, col.hex)
                    const data = JSON.stringify({ type: 'note', color: col.tldrawColor })
                    e.dataTransfer.setData('application/parchment-tool', data)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  onClick={() => handleSelectStickyColor(col.tldrawColor)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Shapes & Lines with Flyout matching Miro Screenshot */}
      <div className="flyout-wrapper">
        <button
          className={`toolbar-btn ${activeTool === 'geo' || activeTool === 'line' || activeTool === 'arrow' ? 'active' : ''}`}
          title="Shapes & Lines (R) - Click to pick shape or line, or Drag directly onto canvas"
          draggable={true}
          onDragStart={(e) => {
            const data = JSON.stringify({ type: 'geo', geo: selectedGeo })
            e.dataTransfer.setData('application/parchment-tool', data)
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => {
            onSelectToolboxTool?.('')
            if (activeTool !== 'geo' && activeTool !== 'line' && activeTool !== 'arrow') {
              if (editor) {
                editor.setStyleForNextShapes(GeoShapeGeoStyle, selectedGeo as any)
                editor.setCurrentTool('geo')
              }
              setShapesFlyout(true)
            } else {
              setShapesFlyout(!shapesFlyout)
            }
            setStickyFlyout(false)
            setPenFlyout(false)
            onCloseSidePanels?.()
          }}
        >
          {selectedGeo === 'rectangle' && <Square size={16} strokeWidth={1.75} />}
          {selectedGeo === 'ellipse' && <Circle size={16} strokeWidth={1.75} />}
          {selectedGeo === 'diamond' && <Diamond size={16} strokeWidth={1.75} />}
          {selectedGeo === 'triangle' && <Triangle size={16} strokeWidth={1.75} />}
          {selectedGeo !== 'rectangle' && selectedGeo !== 'ellipse' && selectedGeo !== 'diamond' && selectedGeo !== 'triangle' && <Shapes size={16} strokeWidth={1.75} />}
        </button>

        {shapesFlyout && (activeTool === 'geo' || activeTool === 'line' || activeTool === 'arrow') && (
          <div className="miro-flyout shapes-and-lines-flyout">
            {/* Lines Section matching Screenshot 1 */}
            <div className="flyout-menu-section">
              <button
                className={`flyout-menu-row ${activeTool === 'line' ? 'active' : ''}`}
                onClick={() => handleSelectLine('line')}
              >
                <div className="row-left">
                  <Minus size={17} className="row-icon" />
                  <span className="row-label">Line</span>
                </div>
                <span className="row-shortcut">L</span>
              </button>

              <button
                className={`flyout-menu-row ${activeTool === 'arrow' && arrowType === 'straight' ? 'active' : ''}`}
                onClick={() => handleSelectLine('arrow')}
              >
                <div className="row-left">
                  <MoveRight size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Arrow</span>
                </div>
              </button>

              <button
                className={`flyout-menu-row ${activeTool === 'arrow' && arrowType === 'elbow' ? 'active' : ''}`}
                onClick={() => handleSelectLine('elbow')}
              >
                <div className="row-left">
                  <CornerDownRight size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Elbow arrow</span>
                </div>
              </button>

              <button
                className={`flyout-menu-row ${activeTool === 'geo' && selectedGeo === 'arrow-right' ? 'active' : ''}`}
                onClick={() => handleSelectGeo('arrow-right')}
              >
                <div className="row-left">
                  <ArrowRight size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Block arrow</span>
                </div>
              </button>
            </div>

            <div className="flyout-menu-divider" />

            {/* Shapes Section matching Screenshot 1 */}
            <div className="flyout-menu-section">
              <button
                className={`flyout-menu-row ${isGeoActive('rectangle') ? 'active' : ''}`}
                onClick={() => handleSelectGeo('rectangle')}
              >
                <div className="row-left">
                  <Square size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Rectangle</span>
                </div>
                <span className="row-shortcut">R</span>
              </button>

              <button
                className={`flyout-menu-row ${isGeoActive('ellipse') ? 'active' : ''}`}
                onClick={() => handleSelectGeo('ellipse')}
              >
                <div className="row-left">
                  <Circle size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Oval</span>
                </div>
                <span className="row-shortcut">O</span>
              </button>

              <button
                className={`flyout-menu-row ${isGeoActive('diamond') ? 'active' : ''}`}
                onClick={() => handleSelectGeo('diamond')}
              >
                <div className="row-left">
                  <Diamond size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Rhombus</span>
                </div>
              </button>

              <button
                className={`flyout-menu-row ${isGeoActive('triangle') ? 'active' : ''}`}
                onClick={() => handleSelectGeo('triangle')}
              >
                <div className="row-left">
                  <Triangle size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Triangle</span>
                </div>
              </button>

              <button
                className="flyout-menu-row"
                onClick={handleInsertDivider}
              >
                <div className="row-left">
                  <Minus size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">Divider</span>
                </div>
              </button>

              <button
                className="flyout-menu-row"
                onClick={() => {
                  setShapesFlyout(false)
                  onToggleDiagramShapes()
                }}
              >
                <div className="row-left">
                  <MoreHorizontal size={15} strokeWidth={1.75} className="row-icon" />
                  <span className="row-label">More shapes</span>
                </div>
              </button>
            </div>

            <div className="flyout-menu-divider" />

            {/* Diagramming Section matching Screenshot 1 */}
            <div className="flyout-menu-section">
              <button
                className={`flyout-menu-row diagram-row ${isDiagramShapesOpen ? 'active' : ''}`}
                onClick={() => {
                  setShapesFlyout(false)
                  onToggleDiagramShapes()
                }}
              >
                <div className="row-left">
                  <Workflow size={15} strokeWidth={1.75} className="row-icon diagram-icon" />
                  <span className="row-label diagram-label">Diagram</span>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 6. Pen / Draw Tool with Miro Flyout */}
      <div className="flyout-wrapper">
        <button
          className={`toolbar-btn ${activeTool === 'draw' || activeTool === 'eraser' ? 'active' : ''}`}
          title="Pen & Drawing tools (D)"
          onClick={() => {
            if (activeTool !== 'draw' && activeTool !== 'eraser') {
              handlePenSubtoolChange('draw')
              setPenFlyout(true)
            } else {
              setPenFlyout(!penFlyout)
            }
            setStickyFlyout(false)
            setShapesFlyout(false)
            onCloseSidePanels?.()
          }}
        >
          <Pencil size={16} strokeWidth={1.75} />
        </button>

        {penFlyout && (activeTool === 'draw' || activeTool === 'eraser') && (
          <div className="miro-flyout pen-settings-flyout">
            {/* Tool Mode selector (Pen, Highlighter, Eraser) */}
            <div className="pen-subtools-column">
              <button
                className={`pen-subtool-btn ${penSubtool === 'draw' && activeTool === 'draw' ? 'active' : ''}`}
                title="Pen (Draw)"
                onClick={() => handlePenSubtoolChange('draw')}
              >
                <Pencil size={15} strokeWidth={1.75} />
              </button>
              <button
                className={`pen-subtool-btn ${penSubtool === 'highlighter' && activeTool === 'draw' ? 'active' : ''}`}
                title="Highlighter"
                onClick={() => handlePenSubtoolChange('highlighter')}
              >
                <Highlighter size={15} strokeWidth={1.75} />
              </button>
              <button
                className={`pen-subtool-btn ${penSubtool === 'eraser' || activeTool === 'eraser' ? 'active' : ''}`}
                title="Eraser"
                onClick={() => handlePenSubtoolChange('eraser')}
              >
                <Eraser size={15} strokeWidth={1.75} />
              </button>
            </div>

            <div className="pen-flyout-divider" />

            {/* Stroke Thickness / Size Presets */}
            <div className="pen-sizes-row">
              <button
                className={`pen-size-dot-btn size-s ${penSize === 's' ? 'active' : ''}`}
                title="Fine stroke"
                onClick={() => handlePenSizeChange('s')}
              >
                <span className="dot-indicator s-dot" />
              </button>
              <button
                className={`pen-size-dot-btn size-m ${penSize === 'm' ? 'active' : ''}`}
                title="Medium stroke"
                onClick={() => handlePenSizeChange('m')}
              >
                <span className="dot-indicator m-dot" />
              </button>
              <button
                className={`pen-size-dot-btn size-l ${penSize === 'l' ? 'active' : ''}`}
                title="Thick stroke"
                onClick={() => handlePenSizeChange('l')}
              >
                <span className="dot-indicator l-dot" />
              </button>
            </div>

            <div className="pen-flyout-divider" />

            {/* Color Swatch Dots matching screenshot */}
            <div className="pen-colors-column">
              {PEN_COLORS.map((col) => (
                <button
                  key={col.name}
                  className={`pen-color-dot-btn ${penColor === col.tldrawColor && penSubtool === 'draw' ? 'active' : ''}`}
                  title={`${col.name} Pen`}
                  onClick={() => handlePenColorChange(col.tldrawColor)}
                >
                  <span
                    className="pen-color-dot"
                    style={{ backgroundColor: col.hex }}
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="toolbar-divider" />

      {/* Section / Frame Tool */}
      <button
        className={`toolbar-btn ${activeTool === 'frame' ? 'active' : ''}`}
        title="Section / Frame (F)"
        onClick={handleFrameClick}
      >
        <Frame size={16} strokeWidth={1.75} />
      </button>

      {/* Core Interactive Table Tool */}
      <button
        className="toolbar-btn"
        title="Interactive Table - Click to add table to canvas"
        onClick={handleInsertTable}
      >
        <TableIcon size={16} strokeWidth={1.75} />
      </button>

      {/* Templates Library */}
      <button
        className="toolbar-btn"
        title="Templates for Designers (Crazy Eights, Wireframes, Personas...)"
        onClick={() => {
          onSelectToolboxTool?.('')
          setStickyFlyout(false)
          setShapesFlyout(false)
          setPenFlyout(false)
          if (onCloseSidePanels) onCloseSidePanels()
          if (onOpenTemplates) onOpenTemplates()
        }}
      >
        <LayoutTemplate size={16} strokeWidth={1.75} />
      </button>

      <div className="toolbar-divider" />

      {/* Dynamic Enabled Toolbox Tools */}
      {enabledTools.map((tool) => {
        const isToolActive = activeToolboxTool === tool.id
        return (
          <button
            key={tool.id}
            className={`toolbar-btn ${isToolActive ? 'active' : ''}`}
            title={`${tool.name} (${tool.badge})`}
            onClick={() => {
              setStickyFlyout(false)
              setShapesFlyout(false)
              setPenFlyout(false)
              if (isToolActive) {
                onSelectToolboxTool?.('')
                if (editor) {
                  editor.setCurrentTool('select')
                }
              } else {
                onSelectToolboxTool?.(tool.id)
                if (editor) {
                  editor.setCurrentTool('select')
                  editor.selectNone()
                }
              }
            }}
          >
            {tool.id === 'laser' && <Sparkles size={16} strokeWidth={1.75} />}
            {tool.id === 'ruler' && <Ruler size={16} strokeWidth={1.75} />}
            {tool.id === 'audio_memo' && <Mic size={16} strokeWidth={1.75} />}
            {tool.id !== 'laser' && tool.id !== 'ruler' && tool.id !== 'audio_memo' && (
              <Boxes size={16} strokeWidth={1.75} />
            )}
          </button>
        )
      })}

      {/* Toolbox Button: Opens Toolbox Side Panel */}
      <button
        className={`toolbar-btn ${isToolboxOpen ? 'active' : ''}`}
        title="Toolbox - Add or remove workspace tools"
        onClick={() => {
          setStickyFlyout(false)
          setShapesFlyout(false)
          setPenFlyout(false)
          if (onToggleToolbox) {
            onToggleToolbox()
          } else if (onOpenToolbox) {
            onOpenToolbox()
          }
        }}
        style={{ color: isToolboxOpen ? undefined : 'var(--accent-red, #c2410c)' }}
      >
        <Boxes size={16} strokeWidth={1.75} />
      </button>

      <div className="toolbar-divider" />

      {/* Stickers, Smileys & Icons Panel */}
      <button
        className={`toolbar-btn ${isStickersOpen ? 'active' : ''}`}
        title="Stickers, Smileys & Icons"
        onClick={() => {
          onSelectToolboxTool?.('')
          setStickyFlyout(false)
          setShapesFlyout(false)
          setPenFlyout(false)
          onToggleStickers()
        }}
      >
        <MiroStickerIcon size={16} />
      </button>

      {/* Photos, GIFs & Logos Panel */}
      <button
        className={`toolbar-btn ${isMediaOpen ? 'active' : ''}`}
        title="Photos, GIFs & Logos"
        onClick={() => {
          onSelectToolboxTool?.('')
          setStickyFlyout(false)
          setShapesFlyout(false)
          setPenFlyout(false)
          onToggleMedia()
        }}
      >
        <ImageIcon size={16} strokeWidth={1.75} />
      </button>
    </div>

  )
}

export { MiroToolbar as ParchmentToolbar }
export default MiroToolbar
