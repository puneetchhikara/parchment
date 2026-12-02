import React, { useState, useRef, useEffect } from 'react'
import type { Editor } from 'tldraw'
import {
  DefaultColorStyle,
  DefaultSizeStyle,
  ArrowShapeArrowheadEndStyle,
  ArrowShapeArrowheadStartStyle,
  ArrowShapeKindStyle,
  GeoShapeGeoStyle,
  createShapeId,
  useValue,
} from 'tldraw'
import {
  MousePointer2,
  Hand,
  Ruler,
  Sparkles,
  Mic,
  Plus,
} from 'lucide-react'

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
  { name: 'Yellow', hex: '#FDE68A', tldrawColor: 'yellow' },
  { name: 'Orange', hex: '#FED7AA', tldrawColor: 'orange' },
  { name: 'Pink', hex: '#FBCFE8', tldrawColor: 'light-red' },
  { name: 'Violet', hex: '#DDD6FE', tldrawColor: 'light-violet' },
  { name: 'Blue', hex: '#BAE6FD', tldrawColor: 'light-blue' },
  { name: 'Cyan', hex: '#A5F3FC', tldrawColor: 'light-blue' },
  { name: 'Green', hex: '#BBF7D0', tldrawColor: 'light-green' },
  { name: 'Paper Gray', hex: '#E5E7EB', tldrawColor: 'grey' },
]

const PEN_COLORS = [
  { name: 'Obsidian Ink', hex: '#1E293B', tldrawColor: 'black' },
  { name: 'Slate Gray', hex: '#64748B', tldrawColor: 'grey' },
  { name: 'Cobalt Blue', hex: '#2563EB', tldrawColor: 'blue' },
  { name: 'Sky Cyan', hex: '#0EA5E9', tldrawColor: 'light-blue' },
  { name: 'Forest Green', hex: '#16A34A', tldrawColor: 'green' },
  { name: 'Amber Gold', hex: '#D97706', tldrawColor: 'yellow' },
  { name: 'Tangerine', hex: '#EA580C', tldrawColor: 'orange' },
  { name: 'Terracotta Red', hex: '#DC2626', tldrawColor: 'red' },
  { name: 'Rose Pink', hex: '#F43F5E', tldrawColor: 'light-red' },
  { name: 'Plum Violet', hex: '#7C3AED', tldrawColor: 'violet' },
]

const HIGHLIGHTER_COLORS = [
  { name: 'Neon Sun', hex: '#FDE047', tldrawColor: 'yellow' },
  { name: 'Peach Glow', hex: '#FDBA74', tldrawColor: 'orange' },
  { name: 'Mint', hex: '#86EFAC', tldrawColor: 'light-green' },
  { name: 'Sky', hex: '#7DD3FC', tldrawColor: 'light-blue' },
  { name: 'Lavender', hex: '#D8B4FE', tldrawColor: 'light-violet' },
  { name: 'Blush', hex: '#F9A8D4', tldrawColor: 'light-red' },
  { name: 'Emerald', hex: '#4ADE80', tldrawColor: 'green' },
]

type DrawingImplement = 'fountain' | 'pencil' | 'highlighter' | 'eraser'

const createStickyDragGhost = (e: React.DragEvent, hex: string) => {
  try {
    const ghost = document.createElement('div')
    ghost.style.width = '76px'
    ghost.style.height = '76px'
    ghost.style.backgroundColor = hex
    ghost.style.borderRadius = '6px 6px 14px 6px'
    ghost.style.boxShadow = '0 10px 24px rgba(0, 0, 0, 0.22)'
    ghost.style.position = 'fixed'
    ghost.style.top = '-9999px'
    ghost.style.left = '-9999px'
    ghost.style.zIndex = '999999'
    document.body.appendChild(ghost)
    e.dataTransfer.setDragImage(ghost, 38, 38)
    setTimeout(() => {
      if (ghost.parentNode) ghost.parentNode.removeChild(ghost)
    }, 0)
  } catch {
    // fallback
  }
}

/* =========================================================
   SECTION 1: 3D PEELING STICKY NOTE STACK
   ========================================================= */
interface StickyPadButtonProps {
  colorHex: string
  backLayerHex: string
  colorName: string
  tldrawColor: string
  isActive: boolean
  onClick: () => void
  onDragEnd: () => void
}

const StickyPadButton: React.FC<StickyPadButtonProps> = ({
  colorHex,
  backLayerHex,
  colorName,
  tldrawColor,
  isActive,
  onClick,
  onDragEnd,
}) => {
  return (
    <button
      type="button"
      className={`studio-sticky-pad-btn ${isActive ? 'active' : ''}`}
      title={`${colorName} Sticky Note (N) — Click for tool & colors, or drag straight onto board`}
      draggable={true}
      onDragStart={(e) => {
        createStickyDragGhost(e, colorHex)
        const data = JSON.stringify({ type: 'note', color: tldrawColor })
        e.dataTransfer.setData('application/parchment-tool', data)
        e.dataTransfer.effectAllowed = 'copy'
      }}
      onDragEnd={onDragEnd}
      onClick={onClick}
    >
      <span
        className="sticky-pad-layer layer-back"
        style={{ backgroundColor: backLayerHex }}
        aria-hidden="true"
      />
      <span
        className="sticky-pad-layer layer-mid"
        style={{ backgroundColor: colorHex }}
        aria-hidden="true"
      />
      <svg
        className="sticky-pad-top-svg"
        width="52"
        height="52"
        viewBox="0 0 54 54"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sticky-curl-highlight" x1="37" y1="37" x2="51" y2="51" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
            <stop offset="55%" stopColor={colorHex} stopOpacity="0.96" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
          </linearGradient>
          <linearGradient id="sticky-top-adhesive" x1="0" y1="0" x2="0" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.065" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sticky-under-shadow" x1="38" y1="38" x2="53" y2="53" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M6 0H48C51.3137 0 54 2.68629 54 6V37.5L37.5 54H6C2.68629 54 0 51.3137 0 48V6C0 2.68629 2.68629 0 6 0Z"
          fill={colorHex}
        />
        <path
          d="M6 0H48C51.3137 0 54 2.68629 54 6V14H0V6C0 2.68629 2.68629 0 6 0Z"
          fill="url(#sticky-top-adhesive)"
        />
        <path
          d="M6 0.5H48C51.0376 0.5 53.5 2.96243 53.5 6V37.2929L37.2929 53.5H6C2.96243 53.5 0.5 51.0376 0.5 48V6C0.5 2.96243 2.96243 0.5 6 0.5Z"
          stroke="rgba(0,0,0,0.08)"
        />
        <path
          d="M37.5 54L41.5 41.5L54 37.5L50.5 47.5C49 51 44 52.8 37.5 54Z"
          fill="url(#sticky-under-shadow)"
        />
        <path
          d="M37.5 54C38.6 46.8 39.2 42.6 41.2 40.7C43.1 38.8 47.2 38.3 54 37.5C48.5 43.2 43.2 48.5 37.5 54Z"
          fill={colorHex}
        />
        <path
          d="M37.5 54C38.6 46.8 39.2 42.6 41.2 40.7C43.1 38.8 47.2 38.3 54 37.5C48.5 43.2 43.2 48.5 37.5 54Z"
          fill="url(#sticky-curl-highlight)"
          stroke="rgba(0,0,0,0.07)"
          strokeWidth="0.6"
        />
      </svg>
    </button>
  )
}

/* =========================================================
   SECTION 2: PAPER-INSPIRED 3D DRAWING IMPLEMENTS
   ========================================================= */
const FountainPenSvg: React.FC<{ activeColorHex: string }> = ({ activeColorHex }) => (
  <svg width="18" height="46" viewBox="0 0 18 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="studio-metal-barrel" x1="0" y1="0" x2="18" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="35%" stopColor="#e2e8f0" />
        <stop offset="72%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
      <linearGradient id="studio-pen-grip" x1="0" y1="0" x2="18" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#475569" />
        <stop offset="38%" stopColor="#1e293b" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
    </defs>
    <path d="M9 1.5L13 13.5H5L9 1.5Z" fill="url(#studio-metal-barrel)" stroke="#64748b" strokeWidth="0.55" />
    <line x1="9" y1="2.2" x2="9" y2="9.2" stroke="#334155" strokeWidth="0.7" />
    <circle cx="9" cy="9.6" r="1.05" fill="#334155" />
    <rect x="4.5" y="13.5" width="9" height="2" rx="0.5" fill="#94a3b8" />
    <path d="M4.6 15.5H13.4L14.2 28.5H3.8L4.6 15.5Z" fill="url(#studio-pen-grip)" />
    <rect x="3.5" y="28.5" width="11" height="3.2" rx="0.8" fill={activeColorHex} />
    <rect x="3.5" y="28.5" width="4" height="3.2" rx="0.8" fill="rgba(255,255,255,0.22)" />
    <rect x="3.5" y="31.7" width="11" height="17" rx="1.5" fill="url(#studio-metal-barrel)" />
    <line x1="6.4" y1="32" x2="6.4" y2="48" stroke="rgba(255,255,255,0.55)" strokeWidth="0.8" />
  </svg>
)

const GraphitePencilSvg: React.FC = () => (
  <svg width="18" height="46" viewBox="0 0 18 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="studio-pencil-wood" x1="3" y1="0" x2="15" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCE7D2" />
        <stop offset="45%" stopColor="#F3D2B3" />
        <stop offset="100%" stopColor="#D6A97E" />
      </linearGradient>
      <linearGradient id="studio-pencil-body" x1="3" y1="0" x2="15" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#64748b" />
        <stop offset="32%" stopColor="#334155" />
        <stop offset="72%" stopColor="#1e293b" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
    </defs>
    <path d="M9 2L14.2 15.5H3.8L9 2Z" fill="url(#studio-pencil-wood)" />
    <path d="M9 2L10.9 7.1C9.7 7.5 8.3 7.5 7.1 7.1L9 2Z" fill="#1e293b" />
    <path
      d="M3.8 15.5C5.2 16.5 6.8 16.5 9 15.5C11.2 16.5 12.8 16.5 14.2 15.5V48.5H3.8V15.5Z"
      fill="url(#studio-pencil-body)"
    />
    <line x1="7.2" y1="16" x2="7.2" y2="48.5" stroke="rgba(255,255,255,0.16)" strokeWidth="0.8" />
    <line x1="11.2" y1="16" x2="11.2" y2="48.5" stroke="rgba(0,0,0,0.28)" strokeWidth="0.8" />
  </svg>
)

const ChiselHighlighterSvg: React.FC<{ activeColorHex: string }> = ({ activeColorHex }) => (
  <svg width="19" height="46" viewBox="0 0 20 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="studio-highlighter-barrel" x1="2" y1="0" x2="18" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="38%" stopColor="#e2e8f0" />
        <stop offset="75%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
    </defs>
    <path d="M6.4 7.5L13.6 3.5V12.5H6.4V7.5Z" fill={activeColorHex} />
    <path d="M6.4 7.5L13.6 3.5L13.6 5.4L6.4 9.2V7.5Z" fill="rgba(255,255,255,0.35)" />
    <rect x="4.8" y="12.5" width="10.4" height="4.5" rx="1" fill="#334155" />
    <rect x="3" y="17" width="14" height="5" rx="1.2" fill={activeColorHex} />
    <rect x="2.5" y="22" width="15" height="27" rx="2" fill="url(#studio-highlighter-barrel)" />
    <rect x="7" y="26" width="6" height="19" rx="1.5" fill={activeColorHex} fillOpacity="0.88" />
  </svg>
)

const StudioEraserSvg: React.FC = () => (
  <svg width="15" height="42" viewBox="0 0 16 44" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="studio-eraser-rubber" x1="2" y1="0" x2="14" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCE7F3" />
        <stop offset="50%" stopColor="#FBCFE8" />
        <stop offset="100%" stopColor="#F472B6" stopOpacity="0.45" />
      </linearGradient>
      <linearGradient id="studio-eraser-sleeve" x1="1" y1="0" x2="15" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="45%" stopColor="#e2e8f0" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
    </defs>
    <path d="M3 6.5C3 4.8 4.2 3.5 6 3.5H10C11.8 3.5 13 4.8 13 6.5V16H3V6.5Z" fill="url(#studio-eraser-rubber)" />
    <path d="M3 6.5L13 4.5V6.2L3 8.2V6.5Z" fill="rgba(255,255,255,0.45)" />
    <rect x="2" y="15.5" width="12" height="30" rx="1.8" fill="url(#studio-eraser-sleeve)" />
    <rect x="2" y="18.5" width="12" height="2.5" fill="#475569" />
  </svg>
)

/* =========================================================
   SECTION 5: EXPRESSIVE MULTI-COLORED STUDIO MEDIA ILLUSTRATIONS
   ========================================================= */
const IllustratedMediaIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2" y="3.5" width="16" height="14" rx="2.5" transform="rotate(-5 2 3.5)" fill="#F5EDE0" stroke="rgba(0,0,0,0.16)" strokeWidth="1" />
    <rect x="3.5" y="4" width="16.5" height="14.5" rx="2.5" fill="#FFFDF9" stroke="rgba(0,0,0,0.18)" strokeWidth="1" />
    <rect x="5" y="5.5" width="13.5" height="8.8" rx="1.2" fill="#FDE68A" fillOpacity="0.48" />
    <circle cx="8.4" cy="8.6" r="1.4" fill="#F59E0B" />
    <path d="M5 14.3L8.8 10.7L11.5 12.9L14.3 9.9L18.5 14.3H5Z" fill="#C2410C" fillOpacity="0.82" />
    <circle cx="17.8" cy="17.2" r="4.8" fill="#1C1917" stroke="#FFFDF9" strokeWidth="1.2" />
    <polygon points="16.6 15.1 20.1 17.2 16.6 19.3 16.6 15.1" fill="#F59E0B" />
  </svg>
)

const IllustratedSmileysIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="8.8" fill="#FACC15" stroke="#CA8A04" strokeWidth="1" />
    <ellipse cx="9.2" cy="8.2" rx="3.2" ry="1.6" transform="rotate(-24 9.2 8.2)" fill="rgba(255,255,255,0.42)" />
    <circle cx="9.2" cy="10.5" r="1.15" fill="#422006" />
    <circle cx="14.8" cy="10.5" r="1.15" fill="#422006" />
    <path d="M8.5 13.8C9.4 15.6 10.8 16.3 12 16.3C13.2 16.3 14.6 15.6 15.5 13.8" stroke="#422006" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M19.2 3L19.8 4.8L21.6 5.4L19.8 6L19.2 7.8L18.6 6L16.8 5.4L18.6 4.8L19.2 3Z" fill="#D97706" />
  </svg>
)

const IllustratedTemplatesIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#FFFDF9" stroke="rgba(0,0,0,0.18)" strokeWidth="1" />
    <rect x="4.5" y="5.5" width="7.2" height="6" rx="1.4" fill="#FDE68A" />
    <rect x="13" y="5.5" width="6.5" height="6" rx="1.4" fill="#FED7AA" />
    <rect x="4.5" y="12.8" width="6.2" height="5.6" rx="1.4" fill="#BBF7D0" />
    <rect x="12" y="12.8" width="7.5" height="5.6" rx="1.4" fill="#DDD6FE" />
  </svg>
)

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
  // Reactively track active tool from tldraw
  const reactiveToolId = useValue(
    'currentToolId',
    () => (editor ? editor.getCurrentToolId() : propActiveTool),
    [editor, propActiveTool]
  )
  const activeTool = reactiveToolId || propActiveTool

  const [stickyFlyout, setStickyFlyout] = useState(false)
  const [penFlyout, setPenFlyout] = useState(false)

  const [selectedGeo, setSelectedGeo] = useState<string>('rectangle')
  const [selectedStickyColor, setSelectedStickyColor] = useState<string>('yellow')
  const [selectedStickyHex, setSelectedStickyHex] = useState<string>('#FDE68A')

  // Drawing implement state
  const [activeImplement, setActiveImplement] = useState<DrawingImplement>('fountain')
  const [penColor, setPenColor] = useState<string>('black')
  const [highlighterColor, setHighlighterColor] = useState<string>('yellow')
  const [penSize, setPenSize] = useState<'s' | 'm' | 'l'>('m')

  const toolbarRef = useRef<HTMLDivElement>(null)
  const prevToolRef = useRef(activeTool)

  // Sync active tool / drawing implement to html[data-parchment-cursor] for tool-specific canvas cursors
  useEffect(() => {
    let cursorMode = 'default'
    if (activeTool === 'draw') {
      cursorMode = activeImplement === 'pencil' ? 'pencil' : 'fountain'
    } else if (activeTool === 'highlight') {
      cursorMode = 'highlighter'
    } else if (activeTool === 'eraser') {
      cursorMode = 'eraser'
    } else if (activeTool === 'note') {
      cursorMode = 'note'
    } else if (activeTool === 'text') {
      cursorMode = 'text'
    } else if (activeTool === 'geo') {
      cursorMode = 'geo'
    } else if (activeTool === 'arrow') {
      cursorMode = 'arrow'
    } else if (activeTool === 'frame') {
      cursorMode = 'frame'
    }
    document.documentElement.dataset.parchmentCursor = cursorMode
    return () => {
      delete document.documentElement.dataset.parchmentCursor
    }
  }, [activeTool, activeImplement])

  useEffect(() => {
    if (prevToolRef.current !== activeTool) {
      if (activeTool === 'draw' || activeTool === 'highlight' || activeTool === 'eraser') {
        if (activeTool === 'eraser') setActiveImplement('eraser')
        else if (activeTool === 'highlight') setActiveImplement('highlighter')
        setPenFlyout(activeTool !== 'eraser')
      } else {
        setPenFlyout(false)
      }
      if (activeTool !== 'note') {
        setStickyFlyout(false)
      }
      prevToolRef.current = activeTool
    }
  }, [activeTool])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setStickyFlyout(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const isGeoActive = (geo: string) => selectedGeo === geo && activeTool === 'geo'

  const setTool = (toolName: string) => {
    if (!editor) return
    onSelectToolboxTool?.('')
    editor.setCurrentTool(toolName)
    setStickyFlyout(false)
    if (toolName !== 'draw' && toolName !== 'highlight' && toolName !== 'eraser') {
      setPenFlyout(false)
    }
    onCloseSidePanels?.()
  }

  const handleSelectConnector = (kind: 'elbow' | 'straight') => {
    if (!editor) return
    onSelectToolboxTool?.('')
    editor.setStyleForNextShapes(ArrowShapeKindStyle, kind === 'elbow' ? 'elbow' : 'arc')
    editor.setStyleForNextShapes(ArrowShapeArrowheadEndStyle, 'arrow')
    editor.setStyleForNextShapes(ArrowShapeArrowheadStartStyle, 'none')
    editor.setStyleForNextShapes(DefaultColorStyle, 'grey')
    editor.setStyleForNextShapes(DefaultSizeStyle, 's')
    editor.setCurrentTool('arrow')
    setStickyFlyout(false)
    setPenFlyout(false)
    onCloseSidePanels?.()
  }

  const handleSelectGeo = (geo: string) => {
    onSelectToolboxTool?.('')
    setSelectedGeo(geo)
    if (editor) {
      editor.setStyleForNextShapes(GeoShapeGeoStyle, geo as any)
      editor.setCurrentTool('geo')
    }
    setStickyFlyout(false)
    setPenFlyout(false)
    onCloseSidePanels?.()
  }

  const handleSelectStickySwatch = (tldrawCol: string, hex: string, closeFlyout = true) => {
    onSelectToolboxTool?.('')
    setSelectedStickyColor(tldrawCol)
    setSelectedStickyHex(hex)
    try {
      localStorage.setItem('parchment_sticky_color', JSON.stringify({ tldrawColor: tldrawCol, hex }))
      ;(window as any).__parchmentStickyColor = { tldrawColor: tldrawCol, hex }
    } catch {}
    if (editor) {
      editor.setStyleForNextShapes(DefaultColorStyle, tldrawCol as any)
      editor.setCurrentTool('note')
    }
    if (closeFlyout) setStickyFlyout(false)
    setPenFlyout(false)
    onCloseSidePanels?.()
  }

  const handleSelectImplement = (imp: DrawingImplement) => {
    if (!editor) return
    onSelectToolboxTool?.('')
    setStickyFlyout(false)
    onCloseSidePanels?.()

    const alreadySelected =
      (imp === 'fountain' && activeTool === 'draw' && activeImplement === 'fountain') ||
      (imp === 'pencil' && activeTool === 'draw' && activeImplement === 'pencil') ||
      (imp === 'highlighter' && activeTool === 'highlight') ||
      (imp === 'eraser' && activeTool === 'eraser')

    setActiveImplement(imp)

    if (imp === 'eraser') {
      editor.setCurrentTool('eraser')
      setPenFlyout(false)
      return
    }

    if (imp === 'highlighter') {
      onCloseSidePanels?.()
      editor.setStyleForNextShapes(DefaultColorStyle, highlighterColor as any)
      editor.setStyleForNextShapes(DefaultSizeStyle, 'l')
      editor.setCurrentTool('highlight')
      setPenFlyout(alreadySelected ? !penFlyout : true)
      return
    }

    if (imp === 'pencil') {
      onCloseSidePanels?.()
      const pencilSize = penSize === 'l' ? 'm' : 's'
      editor.setStyleForNextShapes(DefaultColorStyle, (penColor === 'black' ? 'grey' : penColor) as any)
      editor.setStyleForNextShapes(DefaultSizeStyle, pencilSize as any)
      editor.setCurrentTool('draw')
      setPenFlyout(alreadySelected ? !penFlyout : true)
      return
    }

    onCloseSidePanels?.()
    editor.setStyleForNextShapes(DefaultColorStyle, penColor as any)
    editor.setStyleForNextShapes(DefaultSizeStyle, penSize as any)
    editor.setCurrentTool('draw')
    setPenFlyout(alreadySelected ? !penFlyout : true)
  }

  const handlePenColorChange = (col: string) => {
    if (!editor) return
    if (activeImplement === 'highlighter') {
      setHighlighterColor(col)
      editor.setCurrentTool('highlight')
      editor.setStyleForNextShapes(DefaultColorStyle, col as any)
      editor.setStyleForNextShapes(DefaultSizeStyle, 'l')
    } else {
      setPenColor(col)
      editor.setCurrentTool('draw')
      editor.setStyleForNextShapes(DefaultColorStyle, col as any)
      editor.setStyleForNextShapes(DefaultSizeStyle, penSize as any)
    }
  }

  const handlePenSizeChange = (size: 's' | 'm' | 'l') => {
    if (!editor) return
    setPenSize(size)
    if (activeImplement === 'highlighter') {
      editor.setCurrentTool('highlight')
      editor.setStyleForNextShapes(DefaultSizeStyle, size as any)
    } else if (activeImplement !== 'eraser') {
      editor.setCurrentTool('draw')
      editor.setStyleForNextShapes(DefaultSizeStyle, size as any)
    }
  }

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
    setStickyFlyout(false)
    setPenFlyout(false)
    onCloseSidePanels?.()
  }

  const handleToggleMediaPanel = () => {
    editor?.selectNone()
    onSelectToolboxTool?.('')
    setStickyFlyout(false)
    setPenFlyout(false)
    onToggleMedia()
  }

  const toggleToolboxUtility = (toolId: string) => {
    setStickyFlyout(false)
    setPenFlyout(false)
    onCloseSidePanels?.()
    if (activeToolboxTool === toolId) {
      onSelectToolboxTool?.('')
      editor?.setCurrentTool('select')
    } else {
      onSelectToolboxTool?.(toolId)
      if (editor) {
        editor.setCurrentTool('select')
        editor.selectNone()
      }
    }
  }

  const activeStickyObj =
    STICKY_COLORS.find((c) => c.hex === selectedStickyHex) ||
    STICKY_COLORS.find((c) => c.tldrawColor === selectedStickyColor) ||
    STICKY_COLORS[0]

  const activePenHex =
    (PEN_COLORS.find((c) => c.tldrawColor === penColor) || PEN_COLORS[0]).hex
  const activeHighlighterHex =
    (HIGHLIGHTER_COLORS.find((c) => c.tldrawColor === highlighterColor) || HIGHLIGHTER_COLORS[0]).hex

  const isImplementActive = (imp: DrawingImplement) => {
    if (imp === 'eraser') return activeTool === 'eraser'
    if (imp === 'highlighter') return activeTool === 'highlight'
    return activeTool === 'draw' && activeImplement === imp
  }

  const activeDrawingPalette =
    activeImplement === 'highlighter' ? HIGHLIGHTER_COLORS : PEN_COLORS
  const currentStrokeColor =
    activeImplement === 'highlighter' ? highlighterColor : penColor

  return (
    <>
    <aside className="miro-toolbar-container studio-left-dock" ref={toolbarRef} aria-label="Studio Dock">
      {/* 1. STICKY NOTES: Asymmetric 3D Peeling Stack + 2x4 Color Dots */}
      <div className="dock-sticky-section">
        <div className="flyout-wrapper">
          <StickyPadButton
            colorHex={activeStickyObj.hex}
            backLayerHex="#F5D76E"
            colorName={activeStickyObj.name}
            tldrawColor={activeStickyObj.tldrawColor}
            isActive={activeTool === 'note'}
            onDragEnd={() => setStickyFlyout(false)}
            onClick={() => {
              onSelectToolboxTool?.('')
              if (activeTool !== 'note') {
                if (editor) {
                  editor.setStyleForNextShapes(DefaultColorStyle, activeStickyObj.tldrawColor as any)
                  editor.setCurrentTool('note')
                }
                setStickyFlyout(true)
              } else {
                setStickyFlyout(!stickyFlyout)
              }
              setPenFlyout(false)
              onCloseSidePanels?.()
            }}
          />

          {stickyFlyout && activeTool === 'note' && (
            <div className="miro-flyout studio-sticky-popover">
              {STICKY_COLORS.map((col) => (
                <button
                  key={col.name}
                  type="button"
                  className={`studio-popover-dot ${selectedStickyHex === col.hex ? 'active' : ''}`}
                  style={{ backgroundColor: col.hex }}
                  title={`${col.name} Note (Click or Drag)`}
                  draggable={true}
                  onDragStart={(e) => {
                    createStickyDragGhost(e, col.hex)
                    e.dataTransfer.setData(
                      'application/parchment-tool',
                      JSON.stringify({ type: 'note', color: col.tldrawColor })
                    )
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  onDragEnd={() => setStickyFlyout(false)}
                  onClick={() => handleSelectStickySwatch(col.tldrawColor, col.hex, true)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="dock-color-matrix" aria-label="Sticky Colors">
          {STICKY_COLORS.map((col) => (
            <button
              key={col.name}
              type="button"
              className={`dock-color-dot ${
                selectedStickyHex === col.hex && activeTool === 'note' ? 'active' : ''
              }`}
              style={{ backgroundColor: col.hex }}
              title={`${col.name} Sticky Note — Click or drag onto canvas`}
              draggable={true}
              onDragStart={(e) => {
                createStickyDragGhost(e, col.hex)
                e.dataTransfer.setData(
                  'application/parchment-tool',
                  JSON.stringify({ type: 'note', color: col.tldrawColor })
                )
                e.dataTransfer.effectAllowed = 'copy'
              }}
              onDragEnd={() => setStickyFlyout(false)}
              onClick={() => handleSelectStickySwatch(col.tldrawColor, col.hex, false)}
            />
          ))}
        </div>
      </div>

      <div className="studio-dock-divider" />

      {/* 2. DRAWING IMPLEMENTS: Recessed 3D Tray (Pen, Pencil, Highlighter, Eraser) */}
      <div className="dock-implements-section flyout-wrapper">
        <div className="dock-implements-tray">
          <button
            type="button"
            className={`studio-implement-btn ${isImplementActive('fountain') ? 'active' : ''}`}
            title="Fountain Ink Pen (D)"
            onClick={() => handleSelectImplement('fountain')}
          >
            <FountainPenSvg activeColorHex={activePenHex} />
          </button>

          <button
            type="button"
            className={`studio-implement-btn ${isImplementActive('pencil') ? 'active' : ''}`}
            title="Graphite Pencil"
            onClick={() => handleSelectImplement('pencil')}
          >
            <GraphitePencilSvg />
          </button>

          <button
            type="button"
            className={`studio-implement-btn ${isImplementActive('highlighter') ? 'active' : ''}`}
            title="Chisel Highlighter"
            onClick={() => handleSelectImplement('highlighter')}
          >
            <ChiselHighlighterSvg activeColorHex={activeHighlighterHex} />
          </button>

          <button
            type="button"
            className={`studio-implement-btn is-eraser ${isImplementActive('eraser') ? 'active' : ''}`}
            title="Eraser (E)"
            onClick={() => handleSelectImplement('eraser')}
          >
            <StudioEraserSvg />
          </button>
        </div>
      </div>

      <div className="studio-dock-divider" />

      {/* 3. SHAPES & CONNECTORS CLUSTER (3x2 Duo-Tone Stencils + More Shapes/Connectors Drawer) */}
      <div className="dock-3col-grid" aria-label="Shapes and Connectors">
        <button
          type="button"
          className={`studio-stencil-btn duotone ${isGeoActive('rectangle') ? 'active' : ''}`}
          title="Rectangle (R) — Click or drag onto canvas"
          draggable={true}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/parchment-tool', JSON.stringify({ type: 'geo', geo: 'rectangle' }))
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => handleSelectGeo('rectangle')}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <rect x="2.5" y="3.5" width="13" height="11" rx="2" fill="rgba(217, 119, 6, 0.16)" stroke="currentColor" strokeWidth="1.65" />
          </svg>
        </button>

        <button
          type="button"
          className={`studio-stencil-btn duotone ${isGeoActive('ellipse') ? 'active' : ''}`}
          title="Circle / Oval (O) — Click or drag onto canvas"
          draggable={true}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/parchment-tool', JSON.stringify({ type: 'geo', geo: 'ellipse' }))
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => handleSelectGeo('ellipse')}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <circle cx="9" cy="9" r="6" fill="rgba(217, 119, 6, 0.16)" stroke="currentColor" strokeWidth="1.65" />
          </svg>
        </button>

        <button
          type="button"
          className={`studio-stencil-btn duotone ${isGeoActive('diamond') ? 'active' : ''}`}
          title="Diamond — Click or drag onto canvas"
          draggable={true}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/parchment-tool', JSON.stringify({ type: 'geo', geo: 'diamond' }))
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => handleSelectGeo('diamond')}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <polygon points="9,2.2 15.8,9 9,15.8 2.2,9" fill="rgba(217, 119, 6, 0.16)" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          className={`studio-stencil-btn duotone ${isGeoActive('triangle') ? 'active' : ''}`}
          title="Triangle — Click or drag onto canvas"
          draggable={true}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/parchment-tool', JSON.stringify({ type: 'geo', geo: 'triangle' }))
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => handleSelectGeo('triangle')}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <polygon points="9,2.8 15.5,14.8 2.5,14.8" fill="rgba(217, 119, 6, 0.16)" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          className={`studio-stencil-btn duotone ${activeTool === 'arrow' ? 'active' : ''}`}
          title="90° Smart Connector (A)"
          onClick={() => handleSelectConnector('elbow')}
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="4.5" cy="5.5" r="2.1" fill="currentColor" fillOpacity="0.2" />
            <path d="M6.6 5.5H10.5V14.5H15.5" />
            <polyline points="13.2 12.2 15.8 14.5 13.2 16.8" />
          </svg>
        </button>

        <button
          type="button"
          className={`studio-stencil-btn more-shapes-btn ${isDiagramShapesOpen ? 'active' : ''}`}
          title="More Shapes, Flowcharts & Connectors"
          onClick={() => {
            onSelectToolboxTool?.('')
            setStickyFlyout(false)
            setPenFlyout(false)
            onToggleDiagramShapes()
          }}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <rect x="2.2" y="2.5" width="6.2" height="5.2" rx="1.3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="13.2" cy="12.8" r="2.8" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8.5 5.1H12.5V9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M5.3 8V12.8H9.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="studio-dock-divider" />

      {/* 4. SPATIAL STRUCTURE CLUSTER: Text, Frame, Table */}
      <div className="dock-3col-grid" aria-label="Text, Frame, and Table">
        <button
          type="button"
          className={`studio-stencil-btn duotone ${activeTool === 'text' ? 'active' : ''}`}
          title="Text (T)"
          onClick={() => setTool('text')}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <path d="M3.5 4.2H14.5M9 4.2V14.2M6.8 14.2H11.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            <line x1="5" y1="15.8" x2="13" y2="15.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.45" />
          </svg>
        </button>

        <button
          type="button"
          className={`studio-stencil-btn duotone ${activeTool === 'frame' ? 'active' : ''}`}
          title="Section Frame (F) — Click or drag onto canvas"
          draggable={true}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/parchment-tool', JSON.stringify({ type: 'frame' }))
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => setTool('frame')}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <rect x="4" y="4" width="10" height="10" rx="1.2" fill="currentColor" fillOpacity="0.1" />
            <path d="M5.5 2V16M12.5 2V16M2 5.5H16M2 12.5H16" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          className="studio-stencil-btn duotone"
          title="Insert Interactive Table"
          onClick={handleInsertTable}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
            <rect x="2.5" y="3.2" width="13" height="3.2" rx="1" fill="currentColor" fillOpacity="0.16" />
            <rect x="2.5" y="3.2" width="13" height="11.6" rx="1.8" stroke="currentColor" strokeWidth="1.5" />
            <path d="M2.5 6.8H15.5M2.5 10.8H15.5M7 6.8V14.8M11.2 6.8V14.8" stroke="currentColor" strokeWidth="1.3" />
          </svg>
        </button>
      </div>

      <div className="studio-dock-divider" />

      {/* 5. MEDIA, STICKERS & TEMPLATES (Compact 3-up Single Row) */}
      <div className="dock-3col-grid" aria-label="Media, Stickers and Templates">
        <button
          type="button"
          className={`studio-stencil-btn media-3up-tile ${isMediaOpen ? 'active' : ''}`}
          title="Photos, Animated GIFs & Brand Logos"
          onClick={handleToggleMediaPanel}
        >
          <IllustratedMediaIcon />
        </button>

        <button
          type="button"
          className={`studio-stencil-btn media-3up-tile ${isStickersOpen ? 'active' : ''}`}
          title="Smileys, Stickers & Icons"
          onClick={() => {
            editor?.selectNone()
            onSelectToolboxTool?.('')
            setStickyFlyout(false)
            setPenFlyout(false)
            onToggleStickers()
          }}
        >
          <IllustratedSmileysIcon />
        </button>

        <button
          type="button"
          className="studio-stencil-btn media-3up-tile"
          title="Templates for Designers"
          onClick={() => {
            editor?.selectNone()
            onSelectToolboxTool?.('')
            setStickyFlyout(false)
            setPenFlyout(false)
            onCloseSidePanels?.()
            onOpenTemplates?.()
          }}
        >
          <IllustratedTemplatesIcon />
        </button>
      </div>

      <div className="studio-dock-divider" />

      {/* 6. TOOLBOX UTILITIES ROW (Ruler, Laser, Memo, + Toolbox) */}
      <div className="dock-utilities-row" aria-label="Studio Utilities">
        <button
          type="button"
          className={`studio-utility-btn ${activeToolboxTool === 'ruler' ? 'active' : ''}`}
          title="Measure & Calipers"
          onClick={() => toggleToolboxUtility('ruler')}
        >
          <Ruler size={14} strokeWidth={1.85} />
        </button>

        <button
          type="button"
          className={`studio-utility-btn ${activeToolboxTool === 'laser' ? 'active' : ''}`}
          title="Laser Pointer"
          onClick={() => toggleToolboxUtility('laser')}
        >
          <Sparkles size={14} strokeWidth={1.85} />
        </button>

        <button
          type="button"
          className={`studio-utility-btn ${activeToolboxTool === 'audio_memo' ? 'active' : ''}`}
          title="Voice Memo"
          onClick={() => toggleToolboxUtility('audio_memo')}
        >
          <Mic size={14} strokeWidth={1.85} />
        </button>

        <button
          type="button"
          className={`studio-utility-btn accent ${isToolboxOpen ? 'active' : ''}`}
          title="Studio Toolbox & Plugins"
          onClick={() => {
            setStickyFlyout(false)
            setPenFlyout(false)
            if (onToggleToolbox) {
              onToggleToolbox()
            } else {
              onOpenToolbox?.()
            }
          }}
        >
          <Plus size={15} strokeWidth={2.1} />
        </button>
      </div>

      <div className="studio-dock-divider" />

      {/* 7. FREQUENT NAVIGATION ANCHORED AT BOTTOM (Select & Pan Hand) */}
      <div className="dock-2col-row dock-nav-row" aria-label="Canvas Navigation Tools">
        <button
          type="button"
          className={`studio-tile-btn ${activeTool === 'select' && !activeToolboxTool ? 'active' : ''}`}
          title="Select / Move (V)"
          onClick={() => setTool('select')}
        >
          <MousePointer2 size={17} strokeWidth={1.85} />
        </button>
        <button
          type="button"
          className={`studio-tile-btn ${activeTool === 'hand' ? 'active' : ''}`}
          title="Pan / Hand (H)"
          onClick={() => setTool('hand')}
        >
          <Hand size={17} strokeWidth={1.85} />
        </button>
      </div>
    </aside>

    {penFlyout && (activeTool === 'draw' || activeTool === 'highlight') && (
      <div className="miro-flyout studio-pen-pill" role="toolbar" aria-label="Stroke Size and Ink Color">
        <div className="studio-pen-sizes">
          {(['s', 'm', 'l'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              className={`pen-size-dot-btn size-${sz} ${penSize === sz ? 'active' : ''}`}
              title={sz === 's' ? 'Fine' : sz === 'm' ? 'Medium' : 'Bold'}
              onClick={() => handlePenSizeChange(sz)}
            >
              <span className={`dot-indicator ${sz}-dot`} />
            </button>
          ))}
        </div>
        <div className="studio-pill-sep" />
        <div className="studio-pen-colors">
          {activeDrawingPalette.map((col) => (
            <button
              key={col.name}
              type="button"
              className={`pen-color-dot-btn ${currentStrokeColor === col.tldrawColor ? 'active' : ''}`}
              title={col.name}
              onClick={() => handlePenColorChange(col.tldrawColor)}
            >
              <span className="pen-color-dot" style={{ backgroundColor: col.hex }} />
            </button>
          ))}
        </div>
      </div>
    )}
    </>
  )
}

export { MiroToolbar as ParchmentToolbar }
export default MiroToolbar
