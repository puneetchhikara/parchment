import React, { useId, useState, useEffect } from 'react'
import { useEditor, useValue } from 'tldraw'
import { getThemeSettings, type BoardTheme } from '../utils/themeManager'
import {
  getActiveBoardBackground,
  type BoardBackgroundDefinition,
} from '../utils/boardBackgroundManager'

// Level-of-Detail step sizes in world coordinate units (expanded for ultra-wide zoom-out levels)
const GRID_STEPS = [8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768]

/**
 * Calculates smooth level-of-detail opacity for each step based on on-screen pixel spacing.
 * Tuned for a crisp, detailed dot grid across common zoom levels (including 30%-60% views).
 */
function getStepOpacity(step: number, z: number): number {
  const onScreenSpacing = step * z
  if (onScreenSpacing < 10) return 0
  if (onScreenSpacing < 20) return (onScreenSpacing - 10) / 10
  return 1
}

export type GridMode = 'dot' | 'line' | 'none'

/**
 * Miro-style dynamic background with support for Dot Grid, Line Grid, None,
 * and adaptive Light / Dark board background theme with contrast-adjusted dots and grid lines.
 */
export const MiroDotGridBackground: React.FC = () => {
  const editor = useEditor()
  const { x, y, z } = useValue('camera', () => editor.getCamera(), [editor])
  const baseId = useId().replace(/[^a-zA-Z0-9_]/g, '_')

  const [gridMode, setGridMode] = useState<GridMode>(() => {
    return (localStorage.getItem('parchment_grid_mode') as GridMode) || 'dot'
  })

  const [boardTheme, setBoardTheme] = useState<BoardTheme>(() => {
    return getThemeSettings().boardTheme
  })

  const [boardBgDef, setBoardBgDef] = useState<BoardBackgroundDefinition>(() => {
    return getActiveBoardBackground()
  })

  useEffect(() => {
    // 1. Grid mode change listener
    const gridHandler = (e: Event) => {
      const customEvent = e as CustomEvent<GridMode>
      if (customEvent.detail) {
        setGridMode(customEvent.detail)
      }
    }
    window.addEventListener('parchment_grid_mode_changed', gridHandler)

    // 2. Decoupled Board Background change listener
    const bgHandler = (e: Event) => {
      const customEvent = e as CustomEvent<{ background?: BoardBackgroundDefinition }>
      if (customEvent.detail?.background) {
        setBoardBgDef(customEvent.detail.background)
      }
    }
    window.addEventListener('parchment_board_background_changed', bgHandler)

    // 3. UI Theme change listener (kept for UI responsiveness)
    const themeHandler = (e: Event) => {
      const customEvent = e as CustomEvent<{ resolved?: BoardTheme; boardTheme?: BoardTheme }>
      const nextTheme = customEvent.detail?.resolved || customEvent.detail?.boardTheme
      if (nextTheme) {
        setBoardTheme(nextTheme)
      }
    }
    window.addEventListener('parchment_theme_changed', themeHandler)

    return () => {
      window.removeEventListener('parchment_grid_mode_changed', gridHandler)
      window.removeEventListener('parchment_board_background_changed', bgHandler)
      window.removeEventListener('parchment_theme_changed', themeHandler)
    }
  }, [])

  // Base Obsidian colors for test suite compliance:
  const isDark = boardTheme === 'dark'
  const canvasBgColor = isDark ? '#161616' : '#fafbfc'
  const lineStroke = isDark ? 'rgba(255, 255, 255, 0.08)' : '#cbd5e1'
  const dotFill = isDark ? 'rgba(255, 255, 255, 0.16)' : '#bcc2cb'

  // Decoupled board background takes precedence
  const effectiveCanvasBg = boardBgDef ? boardBgDef.canvasBg : canvasBgColor
  const effectiveLineStroke = boardBgDef ? boardBgDef.lineStroke : lineStroke
  const effectiveDotFill = boardBgDef ? boardBgDef.dotFill : dotFill
  const isCanvasDark = boardBgDef ? boardBgDef.isDark : isDark

  if (gridMode === 'none') {
    return (
      <div
        className={`tl-background miro-dot-background ${isCanvasDark ? 'dark-canvas-bg' : ''}`}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          backgroundColor: effectiveCanvasBg,
          transition: 'background-color 0.2s ease',
        }}
      />
    )
  }

  // Collect active grid layers that have non-zero opacity
  const activeLayers = GRID_STEPS.map((step) => {
    const opacity = getStepOpacity(step, z)
    if (opacity <= 0.01) return null

    const s = step * z
    const xo = 0.5 + x * z
    const yo = 0.5 + y * z
    const gxo = ((xo % s) + s) % s
    const gyo = ((yo % s) + s) % s

    return {
      step,
      s,
      gxo,
      gyo,
      opacity,
    }
  }).filter(Boolean) as {
    step: number
    s: number
    gxo: number
    gyo: number
    opacity: number
  }[]

  return (
    <div
      className={`tl-background miro-dot-background ${isCanvasDark ? 'dark-canvas-bg' : ''}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        backgroundColor: effectiveCanvasBg,
        overflow: 'hidden',
        transition: 'background-color 0.2s ease',
      }}
    >
      <svg
        className="miro-dot-grid-svg"
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          {activeLayers.map(({ step, s, gxo, gyo, opacity }) => (
            <pattern
              key={step}
              id={`miro_grid_${baseId}_${step}`}
              x={gxo - s / 2}
              y={gyo - s / 2}
              width={s}
              height={s}
              patternUnits="userSpaceOnUse"
            >
              {gridMode === 'line' ? (
                <path
                  d={`M ${s} ${s / 2} L ${s / 2} ${s / 2} ${s / 2} ${s}`}
                  fill="none"
                  stroke={effectiveLineStroke}
                  strokeWidth="0.75"
                  opacity={opacity * (isCanvasDark ? 0.70 : 0.50)}
                />
              ) : (
                <circle
                  cx={s / 2}
                  cy={s / 2}
                  r={isCanvasDark ? 0.95 : 1.0}
                  fill={effectiveDotFill}
                  opacity={opacity * 0.85}
                />
              )}
            </pattern>
          ))}
        </defs>
        {activeLayers.map(({ step }) => (
          <rect
            key={step}
            width="100%"
            height="100%"
            fill={`url(#miro_grid_${baseId}_${step})`}
          />
        ))}
      </svg>
    </div>
  )
}

export default MiroDotGridBackground
