import React, { useState, useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import { react } from 'tldraw'
import {
  Scan,
  Minus,
  Plus,
  HelpCircle,
  X,
  Maximize2,
  Minimize2,
  Map,
  Grid,
  ChevronRight,
  RotateCcw,
  Ban,
  Magnet,
  Sun,
  Moon,
  Monitor,
  Palette,
  Check,
} from 'lucide-react'
import { MiroMinimap } from './MiroMinimap'
import type { GridMode } from './MiroDotGridBackground'
import {
  getThemeMode,
  setThemeMode,
  getResolvedTheme,
  type ThemeMode,
  type ResolvedTheme,
} from '../utils/themeManager'
import {
  BOARD_BACKGROUNDS,
  getActiveBoardBackgroundId,
  setBoardBackground,
  type BoardBackgroundId,
} from '../utils/boardBackgroundManager'
import { getModKeyLabel, isMacPlatform } from '../utils/platform'

interface MiroZoomBarProps {
  editor: Editor | null
  zoomPercentage: number
}

export function formatZoomPercentage(zoom: number): string {
  const percent = zoom * 100
  if (percent >= 10) {
    return `${Math.round(percent)}%`
  }
  if (percent >= 1) {
    return `${percent % 1 === 0 ? percent.toFixed(0) : percent.toFixed(1)}%`
  }
  return `${percent.toFixed(1)}%`
}

const MOD_KEY = getModKeyLabel()
const ALT_KEY = isMacPlatform() ? '⌥' : 'Alt'

const ZOOM_PRESETS = [
  { label: '0.6% (Full Board)', zoom: 0.00625 },
  { label: '2.5%', zoom: 0.025 },
  { label: '5%', zoom: 0.05 },
  { label: '10%', zoom: 0.1 },
  { label: '50%', zoom: 0.5 },
  { label: '70%', zoom: 0.7 },
  { label: '100%', zoom: 1.0, shortcut: `${MOD_KEY} 0` },
  { label: '400%', zoom: 4.0 },
  { label: '1200%', zoom: 12.0 },
  { label: '2000%', zoom: 20.0, shortcut: `${ALT_KEY} 3` },
]

export function MiroMinimapIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="17" x2="20" y2="17" />
      <line x1="7" y1="4" x2="7" y2="20" />
      <line x1="17" y1="4" x2="17" y2="20" />
      <line x1="9.5" y1="10.5" x2="14.5" y2="10.5" />
      <line x1="9.5" y1="13.5" x2="14.5" y2="13.5" />
    </svg>
  )
}

export const MiroZoomBar: React.FC<MiroZoomBarProps> = ({
  editor,
  zoomPercentage = 100,
}) => {
  const [currentZoomRatio, setCurrentZoomRatio] = useState(
    editor ? editor.getZoomLevel() : (zoomPercentage ? zoomPercentage / 100 : 1)
  )

  useEffect(() => {
    if (!editor) return
    const unlisten = react('track zoom', () => {
      setCurrentZoomRatio(editor.getZoomLevel())
    })
    return () => unlisten()
  }, [editor])

  const displayZoomText = formatZoomPercentage(currentZoomRatio)

  const [helpOpen, setHelpOpen] = useState(false)
  const [viewControlsOpen, setViewControlsOpen] = useState(false)
  const [gridSubmenuOpen, setGridSubmenuOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showMinimap, setShowMinimap] = useState(false)
  const [snapToGrid, setSnapToGrid] = useState(() => {
    return editor?.user.getUserPreferences().isSnapMode ?? false
  })
  const [gridMode, setGridMode] = useState<GridMode>(() => {
    return (localStorage.getItem('parchment_grid_mode') as GridMode) || 'dot'
  })

  // Decoupled Board Background State
  const [activeBoardBg, setActiveBoardBg] = useState<BoardBackgroundId>(() => getActiveBoardBackgroundId())
  const [boardBgMenuOpen, setBoardBgMenuOpen] = useState(false)
  const bgMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleBgChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ id?: BoardBackgroundId }>
      if (customEvent.detail?.id) {
        setActiveBoardBg(customEvent.detail.id)
      }
    }
    window.addEventListener('parchment_board_background_changed', handleBgChange)
    return () => window.removeEventListener('parchment_board_background_changed', handleBgChange)
  }, [])

  // Theme settings (Unified Light / Dark / System sync)
  const [themeMode, setLocalThemeMode] = useState<ThemeMode>(() => getThemeMode())
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => getResolvedTheme())

  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode?: ThemeMode; resolved?: ResolvedTheme }>
      if (customEvent.detail) {
        if (customEvent.detail.mode) setLocalThemeMode(customEvent.detail.mode)
        if (customEvent.detail.resolved) setResolvedTheme(customEvent.detail.resolved)
      }
    }
    window.addEventListener('parchment_theme_changed', handler)
    return () => window.removeEventListener('parchment_theme_changed', handler)
  }, [])

  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handleFsChange)
    return () => document.removeEventListener('fullscreenchange', handleFsChange)
  }, [])

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setViewControlsOpen(false)
        setGridSubmenuOpen(false)
        setBoardBgMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Listen to keyboard shortcut M for Minimap
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'm' || e.key === 'M') {
        if (!e.ctrlKey && !e.altKey && !e.metaKey) {
          setShowMinimap((prev) => !prev)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {})
    } else {
      document.exitFullscreen().catch(() => {})
    }
  }

  const handleZoomIn = () => {
    if (!editor) return
    editor.zoomIn(undefined, { animation: { duration: 180 } })
  }

  const handleZoomOut = () => {
    if (!editor) return
    editor.zoomOut(undefined, { animation: { duration: 180 } })
  }

  const handleFit = () => {
    if (!editor) return
    editor.zoomToFit({ animation: { duration: 250 } })
  }

  const handleSetPresetZoom = (zoomLevel: number) => {
    if (!editor) return
    const camera = editor.getCamera()
    editor.setCamera({ ...camera, z: zoomLevel }, { animation: { duration: 200 } })
    setViewControlsOpen(false)
  }

  const handleSelectTheme = (mode: ThemeMode) => {
    const res = setThemeMode(mode, editor)
    setLocalThemeMode(res.mode)
    setResolvedTheme(res.resolved)
  }

  const handleSelectGrid = (mode: GridMode) => {
    setGridMode(mode)
    localStorage.setItem('parchment_grid_mode', mode)
    window.dispatchEvent(new CustomEvent('parchment_grid_mode_changed', { detail: mode }))
  }

  const handleToggleSnap = () => {
    const next = !snapToGrid
    setSnapToGrid(next)
    if (editor) {
      editor.user.updateUserPreferences({ isSnapMode: next })
    }
  }

  return (
    <>
      <div
        className={`miro-zoombar-container ${showMinimap ? 'minimap-open' : ''}`}
        ref={containerRef}
      >
        {/* Interactive Minimap Window (Matching Screenshot) */}
        {showMinimap && (
          <MiroMinimap editor={editor} isOpen={showMinimap} onClose={() => setShowMinimap(false)} />
        )}

        {/* BOTTOM DOCK BAR: Frosted Glass Zoom + Minimap Preview Capsule */}
        <div className="miro-zoombar-dock">
          {/* 1. Zoom Out ( - ) */}
          <button
            type="button"
            className="zoom-btn"
            title={`Zoom Out (${MOD_KEY} -)`}
            onClick={handleZoomOut}
          >
            <Minus size={14} />
          </button>

          {/* 2. Clickable Zoom Percentage Button (Pill) */}
          <button
            type="button"
            className={`zoom-percentage-btn ${viewControlsOpen ? 'active' : ''}`}
            title="View controls & Zoom settings"
            onClick={() => {
              setViewControlsOpen(!viewControlsOpen)
              setGridSubmenuOpen(false)
            }}
          >
            {displayZoomText}
          </button>

          {/* 3. Zoom In ( + ) */}
          <button
            type="button"
            className="zoom-btn"
            title={`Zoom In (${MOD_KEY} +)`}
            onClick={handleZoomIn}
          >
            <Plus size={14} />
          </button>

          <span className="zoombar-divider" />

          {/* 4. Board Background (Decoupled Property) */}
          <button
            type="button"
            className={`zoom-btn bg-palette-btn ${boardBgMenuOpen ? 'active' : ''}`}
            title="Board Background (Pure White, Pure Black, Graph Paper, Warm Parchment...)"
            onClick={() => {
              setBoardBgMenuOpen(!boardBgMenuOpen)
              setViewControlsOpen(false)
            }}
          >
            <Palette size={14} />
          </button>

          {/* 5. Help / Shortcuts ( ? ) */}
          <button
            type="button"
            className="zoom-btn help-btn"
            title="Shortcuts & Help"
            onClick={() => setHelpOpen(true)}
          >
            <HelpCircle size={15} />
          </button>

          {/* 6. Compact Integrated Minimap Preview Box */}
          <button
            type="button"
            className={`zoom-minimap-preview-btn ${showMinimap ? 'active' : ''}`}
            title="Toggle Minimap (M)"
            onClick={() => setShowMinimap(!showMinimap)}
          >
            <svg width="34" height="22" viewBox="0 0 34 22" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="7" height="5" rx="1" fill="currentColor" fillOpacity="0.28" />
              <rect x="13" y="5" width="8" height="4" rx="1" fill="currentColor" fillOpacity="0.22" />
              <rect x="23" y="11" width="7" height="6" rx="1" fill="currentColor" fillOpacity="0.28" />
              <rect x="7" y="13" width="6" height="4" rx="1" fill="currentColor" fillOpacity="0.2" />
              <rect
                x="8"
                y="4"
                width="17"
                height="13"
                rx="2"
                stroke="#D97706"
                strokeWidth="1.3"
                fill="rgba(217, 119, 6, 0.08)"
              />
            </svg>
          </button>
        </div>

        {/* Dedicated Board Background Flyout */}
        {boardBgMenuOpen && (
          <div className="board-bg-flyout-menu" ref={bgMenuRef}>
            <div className="board-bg-header">
              <div className="board-bg-header-left">
                <Palette size={14} className="board-bg-icon" />
                <span className="board-bg-title">Board Background</span>
              </div>
              <span className="board-bg-pill">Independent</span>
            </div>
            <div className="board-bg-grid">
              {BOARD_BACKGROUNDS.map((bg) => {
                const isSelected = activeBoardBg === bg.id
                return (
                  <button
                    key={bg.id}
                    type="button"
                    className={`board-bg-card-btn ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      setBoardBackground(bg.id)
                      setActiveBoardBg(bg.id)
                    }}
                    title={bg.description}
                  >
                    <div
                      className="board-bg-swatch-box"
                      style={{
                        backgroundColor: bg.swatchBg,
                        borderColor: bg.swatchBorder,
                      }}
                    >
                      <div className={`swatch-pattern ${bg.gridDefault === 'line' ? 'line-pattern' : 'dot-pattern'}`} />
                      {isSelected && (
                        <div className="swatch-check-badge">
                          <Check size={10} />
                        </div>
                      )}
                    </div>
                    <span className="board-bg-card-name">{bg.shortName}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Upgraded View Controls Flyout Menu (Screenshot 4 & 5) */}
        {viewControlsOpen && (
          <div className="view-controls-menu">
            {/* 1. Enter/Exit Fullscreen */}
            <button
              className="view-menu-item"
              onClick={() => {
                toggleFullscreen()
                setViewControlsOpen(false)
              }}
            >
              <div className="item-left">
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                <span>{isFullscreen ? 'Exit full screen' : 'Enter full screen'}</span>
              </div>
            </button>

            {/* 2. Show minimap */}
            <button
              className={`view-menu-item ${showMinimap ? 'active-opt' : ''}`}
              onClick={() => setShowMinimap(!showMinimap)}
            >
              <div className="item-left">
                <Map size={16} />
                <span>Show minimap</span>
              </div>
              <span className="item-shortcut">M</span>
            </button>

            {/* 3. Grid (Hover / Click expands Submenu) */}
            <div
              className="view-menu-parent-item"
              onMouseEnter={() => setGridSubmenuOpen(true)}
            >
              <button
                className={`view-menu-item has-submenu ${gridSubmenuOpen ? 'submenu-open' : ''}`}
                onClick={() => setGridSubmenuOpen(!gridSubmenuOpen)}
              >
                <div className="item-left">
                  <Grid size={16} />
                  <span>Grid</span>
                </div>
                <ChevronRight size={15} className="item-chevron" />
              </button>

              {/* Grid Submenu Flyout (Screenshot 5) */}
              {gridSubmenuOpen && (
                <div
                  className="grid-submenu-flyout"
                  onMouseLeave={() => setGridSubmenuOpen(false)}
                >
                  {/* None */}
                  <button
                    className={`grid-option-item ${gridMode === 'none' ? 'selected' : ''}`}
                    onClick={() => handleSelectGrid('none')}
                  >
                    <div className="item-left">
                      <Ban size={15} />
                      <span>None</span>
                    </div>
                    <span className={`grid-radio ${gridMode === 'none' ? 'active' : ''}`}>
                      {gridMode === 'none' && <span className="radio-inner-dot" />}
                    </span>
                  </button>

                  {/* Line grid */}
                  <button
                    className={`grid-option-item ${gridMode === 'line' ? 'selected' : ''}`}
                    onClick={() => handleSelectGrid('line')}
                  >
                    <div className="item-left">
                      <Grid size={15} />
                      <span>Line grid</span>
                    </div>
                    <span className={`grid-radio ${gridMode === 'line' ? 'active' : ''}`}>
                      {gridMode === 'line' && <span className="radio-inner-dot" />}
                    </span>
                  </button>

                  {/* Dot grid */}
                  <button
                    className={`grid-option-item ${gridMode === 'dot' ? 'selected' : ''}`}
                    onClick={() => handleSelectGrid('dot')}
                  >
                    <div className="item-left">
                      <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor">
                        <circle cx="4" cy="4" r="1.5" />
                        <circle cx="12" cy="4" r="1.5" />
                        <circle cx="4" cy="12" r="1.5" />
                        <circle cx="12" cy="12" r="1.5" />
                      </svg>
                      <span>Dot grid</span>
                    </div>
                    <span className={`grid-radio ${gridMode === 'dot' ? 'active' : ''}`}>
                      {gridMode === 'dot' && <span className="radio-inner-dot" />}
                    </span>
                  </button>

                  <div className="view-menu-divider" />

                  {/* Snap to grid switch */}
                  <div className="grid-toggle-row" onClick={handleToggleSnap}>
                    <div className="item-left">
                      <Magnet size={15} />
                      <span>Snap to grid</span>
                    </div>
                    <div className={`switch-track ${snapToGrid ? 'checked' : ''}`}>
                      <div className="switch-thumb" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="view-menu-divider" />

            {/* Unified Theme Selector: Light / Dark / System */}
            <div className="view-menu-theme-section">
              <div className="theme-section-label">
                <span className="theme-label-title">Theme</span>
                <span className="theme-current-badge">
                  {themeMode === 'system' ? `System (${resolvedTheme})` : themeMode === 'dark' ? 'Dark' : 'Light'}
                </span>
              </div>
              <div className="theme-segmented-control">
                <button
                  type="button"
                  className={`theme-segment-btn ${themeMode === 'light' ? 'active' : ''}`}
                  onClick={() => handleSelectTheme('light')}
                  title="Light theme"
                >
                  <Sun size={14} />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  className={`theme-segment-btn ${themeMode === 'dark' ? 'active' : ''}`}
                  onClick={() => handleSelectTheme('dark')}
                  title="Dark theme (Obsidian)"
                >
                  <Moon size={14} />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  className={`theme-segment-btn ${themeMode === 'system' ? 'active' : ''}`}
                  onClick={() => handleSelectTheme('system')}
                  title="Sync with system setting"
                >
                  <Monitor size={14} />
                  <span>System</span>
                </button>
              </div>
            </div>

            <div className="view-menu-divider" />

            {/* Decoupled Board Background Selector (6 Presets) */}
            <div className="view-menu-theme-section">
              <div className="theme-section-label">
                <span className="theme-label-title">Board Background</span>
                <span className="theme-current-badge">
                  {BOARD_BACKGROUNDS.find((b) => b.id === activeBoardBg)?.shortName || 'Parchment'}
                </span>
              </div>
              <div className="board-bg-flyout-strip">
                {BOARD_BACKGROUNDS.map((bg) => {
                  const isSelected = activeBoardBg === bg.id
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      className={`board-bg-chip-btn ${isSelected ? 'active' : ''}`}
                      onClick={() => {
                        setBoardBackground(bg.id)
                        setActiveBoardBg(bg.id)
                      }}
                      title={`${bg.name} — ${bg.description}`}
                    >
                      <span
                        className="board-chip-swatch"
                        style={{
                          backgroundColor: bg.swatchBg,
                          borderColor: bg.swatchBorder,
                        }}
                      />
                      <span className="board-chip-name">{bg.shortName}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="view-menu-divider" />

            {/* 5. Fit to screen */}
            <button
              className="view-menu-item"
              onClick={() => {
                handleFit()
                setViewControlsOpen(false)
              }}
            >
              <div className="item-left">
                <Scan size={16} />
                <span>Fit to screen</span>
              </div>
              <span className="item-shortcut">Alt 1</span>
            </button>

            {/* 6. Percentage Presets */}
            {ZOOM_PRESETS.map((p) => (
              <button
                key={p.label}
                className="view-menu-item"
                onClick={() => handleSetPresetZoom(p.zoom)}
              >
                <div className="item-left">
                  <RotateCcw size={14} className="preset-icon" />
                  <span>{p.label}</span>
                </div>
                {p.shortcut && <span className="item-shortcut">{p.shortcut}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div className="miro-modal-backdrop" onClick={() => setHelpOpen(false)}>
          <div className="miro-modal help-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <h3>Parchment Shortcuts &amp; Guide</h3>
                <span className="modal-subtitle">Local-First Infinite Paper Canvas</span>
              </div>
              <button className="modal-close-btn" onClick={() => setHelpOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div className="shortcuts-grid">
                <div className="shortcut-row">
                  <span className="shortcut-action">Select Tool</span>
                  <kbd>V</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Sticky Note</span>
                  <kbd>N</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Shapes (Rectangle/Circle)</span>
                  <kbd>R</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Text Box</span>
                  <kbd>T</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Connection Line</span>
                  <kbd>A</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Pen / Drawing</span>
                  <kbd>D</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Fit to Screen</span>
                  <kbd>{ALT_KEY} + 1</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Reset to 100%</span>
                  <kbd>{MOD_KEY} + 0</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Show Minimap</span>
                  <kbd>M</kbd>
                </div>
                <div className="shortcut-row">
                  <span className="shortcut-action">Full Screen</span>
                  <kbd>F11</kbd>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default MiroZoomBar
