// ============================================================================
// PARCHMENT — BOARD BACKGROUND MANAGER
// Decouples canvas background from UI Theme (Light/Dark/System)
// Provides 6 distinct, customizable board background presets with visual swatches
// ============================================================================

export type BoardBackgroundId =
  | 'pure-white'
  | 'pure-black'
  | 'graph-green'
  | 'warm-paper'
  | 'blueprint'
  | 'warm-charcoal'

export interface BoardBackgroundDefinition {
  id: BoardBackgroundId
  name: string
  shortName: string
  description: string
  canvasBg: string
  dotFill: string
  lineStroke: string
  isDark: boolean
  swatchBg: string
  swatchBorder: string
  gridDefault: 'dot' | 'line' | 'none'
  accentName: string
}

export const BOARD_BACKGROUNDS: BoardBackgroundDefinition[] = [
  {
    id: 'warm-paper',
    name: 'Warm Parchment',
    shortName: 'Parchment',
    description: 'Clean ivory stationery paper with subtle warm neutral dots',
    canvasBg: '#faf9f6',
    dotFill: '#d2cec4',
    lineStroke: '#e8e6e1',
    isDark: false,
    swatchBg: '#faf9f6',
    swatchBorder: '#e8e6e1',
    gridDefault: 'dot',
    accentName: 'Paper',
  },
  {
    id: 'pure-white',
    name: 'Pure White',
    shortName: 'Pure White',
    description: 'Crisp minimalist white with subtle cool slate dots',
    canvasBg: '#ffffff',
    dotFill: 'rgba(0, 0, 0, 0.16)',
    lineStroke: 'rgba(0, 0, 0, 0.08)',
    isDark: false,
    swatchBg: '#ffffff',
    swatchBorder: '#cbd5e1',
    gridDefault: 'dot',
    accentName: 'Whiteboard',
  },
  {
    id: 'pure-black',
    name: 'Pure Black',
    shortName: 'Pure Black',
    description: 'True deep black contrast canvas with crisp white dots',
    canvasBg: '#000000',
    dotFill: 'rgba(255, 255, 255, 0.22)',
    lineStroke: 'rgba(255, 255, 255, 0.12)',
    isDark: true,
    swatchBg: '#000000',
    swatchBorder: '#333333',
    gridDefault: 'dot',
    accentName: 'OLED Black',
  },
  {
    id: 'graph-green',
    name: 'Graph Paper Green',
    shortName: 'Graph Paper',
    description: 'Engineering drafting paper with sage green mathematical grid lines',
    canvasBg: '#edf6ee',
    dotFill: '#7cb584',
    lineStroke: 'rgba(74, 157, 92, 0.32)',
    isDark: false,
    swatchBg: '#edf6ee',
    swatchBorder: '#a3cfa8',
    gridDefault: 'line',
    accentName: 'Technical Grid',
  },
  {
    id: 'blueprint',
    name: 'Architectural Blueprint',
    shortName: 'Blueprint',
    description: 'Deep navy blueprint with precision cyan drafting lines',
    canvasBg: '#0e2b48',
    dotFill: 'rgba(186, 230, 253, 0.35)',
    lineStroke: 'rgba(147, 197, 253, 0.25)',
    isDark: true,
    swatchBg: '#0e2b48',
    swatchBorder: '#1e40af',
    gridDefault: 'line',
    accentName: 'Drafting Blue',
  },
  {
    id: 'warm-charcoal',
    name: 'Warm Charcoal (Claude)',
    shortName: 'Claude Dark',
    description: 'Warm espresso charcoal with warm cream dots inspired by Claude Design',
    canvasBg: '#181816',
    dotFill: 'rgba(244, 243, 238, 0.16)',
    lineStroke: 'rgba(244, 243, 238, 0.10)',
    isDark: true,
    swatchBg: '#181816',
    swatchBorder: '#2d2c29',
    gridDefault: 'dot',
    accentName: 'Espresso Dark',
  },
]

const STORAGE_KEY = 'parchment_board_background'

export function getActiveBoardBackgroundId(): BoardBackgroundId {
  if (typeof localStorage === 'undefined') return 'warm-paper'
  const saved = localStorage.getItem(STORAGE_KEY) as BoardBackgroundId
  if (saved && BOARD_BACKGROUNDS.some((b) => b.id === saved)) {
    return saved
  }
  return 'warm-paper'
}

export function getActiveBoardBackground(): BoardBackgroundDefinition {
  const id = getActiveBoardBackgroundId()
  return BOARD_BACKGROUNDS.find((b) => b.id === id) || BOARD_BACKGROUNDS[0]
}

export function setBoardBackground(id: BoardBackgroundId, syncGrid: boolean = true): BoardBackgroundDefinition {
  const found = BOARD_BACKGROUNDS.find((b) => b.id === id) || BOARD_BACKGROUNDS[0]
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, found.id)
    if (syncGrid && found.gridDefault) {
      localStorage.setItem('parchment_grid_mode', found.gridDefault)
    }
  }

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-board-bg', found.id)
    const root = document.documentElement
    root.style.setProperty('--board-canvas-bg', found.canvasBg)
    root.style.setProperty('--board-dot-fill', found.dotFill)
    root.style.setProperty('--board-line-stroke', found.lineStroke)
  }

  if (typeof window !== 'undefined') {
    if (syncGrid && found.gridDefault) {
      window.dispatchEvent(
        new CustomEvent('parchment_grid_mode_changed', {
          detail: found.gridDefault,
        })
      )
    }
    window.dispatchEvent(
      new CustomEvent('parchment_board_background_changed', {
        detail: {
          background: found,
          id: found.id,
        },
      })
    )
  }

  return found
}

// Initialize on script execution
if (typeof document !== 'undefined') {
  const initial = getActiveBoardBackground()
  document.documentElement.setAttribute('data-board-bg', initial.id)
  document.documentElement.style.setProperty('--board-canvas-bg', initial.canvasBg)
  document.documentElement.style.setProperty('--board-dot-fill', initial.dotFill)
  document.documentElement.style.setProperty('--board-line-stroke', initial.lineStroke)
}
