export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export interface ThemeState {
  mode: ThemeMode
  resolved: ResolvedTheme
}

export type VSCodeThemeId =
  | 'paper-ledger'
  | 'dark-modern'
  | 'light-modern'
  | 'monokai'
  | 'solarized-dark'
  | 'abyss'
  | 'quiet-light'

export interface VSCodeThemeDefinition {
  id: VSCodeThemeId
  name: string
  type: 'dark' | 'light'
  description: string
  colors: {
    canvasBg: string
    canvasDot: string
    sidebarBg: string
    cardBg: string
    cardBorder: string
    accent: string
    textPrimary: string
    textSecondary: string
    titleBarColor: string
    swatch: string[]
  }
}

export const VSCODE_THEMES: VSCodeThemeDefinition[] = [
  {
    id: 'paper-ledger',
    name: 'Studio Neutral',
    type: 'light',
    description: 'Clean native studio neutral aesthetic with Inter typography and variable accent',
    colors: {
      canvasBg: '#ffffff',
      canvasDot: 'rgba(17, 17, 19, 0.14)',
      sidebarBg: '#f4f4f6',
      cardBg: '#ffffff',
      cardBorder: '#e9e9ee',
      accent: '#D94E28',
      textPrimary: '#111113',
      textSecondary: '#6e6e77',
      titleBarColor: '#f4f4f6',
      swatch: ['#ffffff', '#f4f4f6', '#D94E28', '#111113'],
    },
  },
  {
    id: 'dark-modern',
    name: 'Dark Modern',
    type: 'dark',
    description: 'Visual Studio Code signature dark theme',
    colors: {
      canvasBg: '#1f1f1f',
      canvasDot: 'rgba(255, 255, 255, 0.14)',
      sidebarBg: '#181818',
      cardBg: '#252526',
      cardBorder: '#333333',
      accent: '#0078d4',
      textPrimary: '#cccccc',
      textSecondary: '#8c8c8c',
      titleBarColor: '#181818',
      swatch: ['#1f1f1f', '#181818', '#0078d4', '#252526'],
    },
  },
  {
    id: 'light-modern',
    name: 'Light Modern',
    type: 'light',
    description: 'Visual Studio Code clean modern light theme',
    colors: {
      canvasBg: '#ffffff',
      canvasDot: 'rgba(0, 0, 0, 0.12)',
      sidebarBg: '#f8f8f8',
      cardBg: '#f3f3f3',
      cardBorder: '#e5e5e5',
      accent: '#0078d4',
      textPrimary: '#1f1f1f',
      textSecondary: '#616161',
      titleBarColor: '#f8f8f8',
      swatch: ['#ffffff', '#f8f8f8', '#0078d4', '#f3f3f3'],
    },
  },
  {
    id: 'monokai',
    name: 'Monokai',
    type: 'dark',
    description: 'Iconic retro high-contrast olive palette',
    colors: {
      canvasBg: '#272822',
      canvasDot: 'rgba(248, 248, 242, 0.16)',
      sidebarBg: '#1e1f1c',
      cardBg: '#2e2e28',
      cardBorder: '#3e3d32',
      accent: '#a6e22e',
      textPrimary: '#f8f8f2',
      textSecondary: '#75715e',
      titleBarColor: '#1e1f1c',
      swatch: ['#272822', '#1e1f1c', '#a6e22e', '#f92672'],
    },
  },
  {
    id: 'solarized-dark',
    name: 'Solarized Dark',
    type: 'dark',
    description: 'Calm precision cyan and teal palette by Ethan Schoonover',
    colors: {
      canvasBg: '#002b36',
      canvasDot: 'rgba(147, 161, 161, 0.18)',
      sidebarBg: '#073642',
      cardBg: '#0a3d4a',
      cardBorder: '#144e5c',
      accent: '#2aa198',
      textPrimary: '#93a1a1',
      textSecondary: '#586e75',
      titleBarColor: '#073642',
      swatch: ['#002b36', '#073642', '#2aa198', '#268bd2'],
    },
  },
  {
    id: 'abyss',
    name: 'Abyss',
    type: 'dark',
    description: 'Deep midnight navy ocean color scheme',
    colors: {
      canvasBg: '#000c18',
      canvasDot: 'rgba(102, 136, 204, 0.22)',
      sidebarBg: '#061528',
      cardBg: '#0a1c36',
      cardBorder: '#12335e',
      accent: '#007acc',
      textPrimary: '#6688cc',
      textSecondary: '#385682',
      titleBarColor: '#061528',
      swatch: ['#000c18', '#061528', '#80cbc4', '#007acc'],
    },
  },
  {
    id: 'quiet-light',
    name: 'Quiet Light',
    type: 'light',
    description: 'Soft warm muted lavender and teal light theme',
    colors: {
      canvasBg: '#f5f5f5',
      canvasDot: 'rgba(112, 86, 151, 0.16)',
      sidebarBg: '#ede8e8',
      cardBg: '#f2ecec',
      cardBorder: '#ded7d7',
      accent: '#705697',
      textPrimary: '#333333',
      textSecondary: '#7a7a7a',
      titleBarColor: '#ede8e8',
      swatch: ['#f5f5f5', '#ede8e8', '#705697', '#438288'],
    },
  },
]

const THEME_MODE_KEY = 'parchment_theme_mode'
const VSCODE_THEME_KEY = 'parchment_vscode_theme'

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function getThemeMode(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'light'
  const saved = localStorage.getItem(THEME_MODE_KEY) as ThemeMode
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved
  }
  const legacy = localStorage.getItem('parchment_theme')
  if (legacy === 'dark' || legacy === 'light') {
    return legacy
  }
  return 'light'
}

export function getResolvedTheme(mode?: ThemeMode): ResolvedTheme {
  const m = mode || getThemeMode()
  if (m === 'system') {
    return getSystemTheme()
  }
  return m
}

export function getVSCodeTheme(): VSCodeThemeDefinition {
  if (typeof localStorage === 'undefined') return VSCODE_THEMES[0]
  const saved = localStorage.getItem(VSCODE_THEME_KEY) as VSCodeThemeId
  const found = VSCODE_THEMES.find((t) => t.id === saved)
  if (found) return found
  const resolved = getResolvedTheme()
  return resolved === 'light' ? VSCODE_THEMES[0] : VSCODE_THEMES[1]
}

export function setVSCodeTheme(themeId: VSCodeThemeId, editor?: any): VSCodeThemeDefinition {
  const theme = VSCODE_THEMES.find((t) => t.id === themeId) || VSCODE_THEMES[0]
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(VSCODE_THEME_KEY, theme.id)
  }

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-vscode-theme', theme.id)
    document.body.setAttribute('data-vscode-theme', theme.id)

    const root = document.documentElement
    root.style.setProperty('--theme-canvas-bg', theme.colors.canvasBg)
    root.style.setProperty('--theme-canvas-dot', theme.colors.canvasDot)
    root.style.setProperty('--theme-sidebar-bg', theme.colors.sidebarBg)
    root.style.setProperty('--theme-card-bg', theme.colors.cardBg)
    root.style.setProperty('--theme-card-border', theme.colors.cardBorder)
    root.style.setProperty('--theme-accent', theme.colors.accent)
    root.style.setProperty('--theme-text-primary', theme.colors.textPrimary)
    root.style.setProperty('--theme-text-secondary', theme.colors.textSecondary)
  }

  applyTheme(theme.type, editor)

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('parchment_vscode_theme_changed', {
        detail: theme,
      })
    )
  }

  return theme
}

/**
 * Applies theme settings to DOM, meta tags, and tldraw editor, and dispatches change event
 */
export function applyTheme(mode?: ThemeMode, editor?: any): ThemeState {
  const currentMode = mode || getThemeMode()
  const resolved = getResolvedTheme(currentMode)

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(THEME_MODE_KEY, currentMode)
    localStorage.setItem('parchment_theme', resolved)
    localStorage.setItem('parchment_board_theme', resolved)
  }

  // 1. Root DOM data attributes & classes
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved)
    document.documentElement.setAttribute('data-theme-mode', currentMode)
    document.documentElement.setAttribute('data-board-theme', resolved)

    // Restore or update active VSCode theme
    const activeVSCodeTheme = getVSCodeTheme()
    document.documentElement.setAttribute('data-vscode-theme', activeVSCodeTheme.id)
    document.body.setAttribute('data-vscode-theme', activeVSCodeTheme.id)

    const root = document.documentElement
    root.style.setProperty('--theme-canvas-bg', activeVSCodeTheme.colors.canvasBg)
    root.style.setProperty('--theme-canvas-dot', activeVSCodeTheme.colors.canvasDot)
    root.style.setProperty('--theme-sidebar-bg', activeVSCodeTheme.colors.sidebarBg)
    root.style.setProperty('--theme-card-bg', activeVSCodeTheme.colors.cardBg)
    root.style.setProperty('--theme-card-border', activeVSCodeTheme.colors.cardBorder)
    root.style.setProperty('--theme-accent', activeVSCodeTheme.colors.accent)
    root.style.setProperty('--theme-text-primary', activeVSCodeTheme.colors.textPrimary)
    root.style.setProperty('--theme-text-secondary', activeVSCodeTheme.colors.textSecondary)

    if (resolved === 'dark') {
      document.documentElement.classList.add('dark-theme')
      document.body.classList.add('dark-theme')
      root.style.setProperty('--paper', '#181816')
      root.style.setProperty('--paper-deep', '#20201e')
      root.style.setProperty('--ink', '#f4f3ee')
      root.style.setProperty('--ink-soft', '#b0aea5')
      root.style.setProperty('--line', '#2d2c29')
      root.style.setProperty('--card', '#20201e')
      root.style.setProperty('--accent-red', '#da7756')
    } else {
      document.documentElement.classList.remove('dark-theme')
      document.body.classList.remove('dark-theme')
      root.style.setProperty('--paper', '#faf9f6')
      root.style.setProperty('--paper-deep', '#f4f2ee')
      root.style.setProperty('--ink', '#18181b')
      root.style.setProperty('--ink-soft', '#52525b')
      root.style.setProperty('--line', '#e8e6e1')
      root.style.setProperty('--card', '#ffffff')
      root.style.setProperty('--accent-red', '#da3e26')
      root.style.setProperty('--accent-terracotta', '#c2410c')
    }

    document.documentElement.style.colorScheme = resolved
    const metaColorScheme = document.querySelector('meta[name="color-scheme"]')
    if (metaColorScheme) {
      metaColorScheme.setAttribute('content', resolved)
    }

    // 2. Meta theme-color for Edge / PWA top bar integration
    // Light mode uses #eef1f5 (sleek light grey matching user request), dark mode uses #161616 (Obsidian dark)
    const titleBarColor = resolved === 'dark' ? '#161616' : '#eef1f5'
    const metaThemes = document.querySelectorAll('meta[name="theme-color"]')
    metaThemes.forEach((el) => {
      el.setAttribute('content', activeVSCodeTheme.colors.titleBarColor || titleBarColor)
    })
    const metaNav = document.querySelector('meta[name="msapplication-navbutton-color"]')
    if (metaNav) {
      metaNav.setAttribute('content', activeVSCodeTheme.colors.titleBarColor || titleBarColor)
    }

    // 3. Native window title bar (handled by the desktop launcher)
    const syncTitleBar = () => {
      fetch(`/titlebar?theme=${resolved}`).catch(() => {})
    }
    syncTitleBar()
    setTimeout(syncTitleBar, 1500)
    setTimeout(syncTitleBar, 4000)
  }

  // 3. Tldraw user preferences colorScheme sync
  if (editor && typeof editor.user?.updateUserPreferences === 'function') {
    editor.user.updateUserPreferences({ colorScheme: resolved })
  }

  const state: ThemeState = { mode: currentMode, resolved }

  // 4. Notify reactive components
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('parchment_theme_changed', {
        detail: {
          mode: currentMode,
          resolved,
          appTheme: resolved,
          boardTheme: resolved,
        },
      })
    )
  }

  return state
}

export function setThemeMode(mode: ThemeMode, editor?: any): ThemeState {
  return applyTheme(mode, editor)
}

/**
 * Cycles theme: light -> dark -> system -> light
 */
export function cycleThemeMode(editor?: any): ThemeState {
  const current = getThemeMode()
  let next: ThemeMode = 'dark'
  if (current === 'light') next = 'dark'
  else if (current === 'dark') next = 'system'
  else next = 'light'
  return applyTheme(next, editor)
}

// Global listener for system theme changes when mode is 'system'
if (typeof window !== 'undefined' && window.matchMedia) {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const handleSystemChange = () => {
    if (getThemeMode() === 'system') {
      applyTheme('system')
    }
  }
  if (mediaQuery.addEventListener) {
    mediaQuery.addEventListener('change', handleSystemChange)
  } else if ((mediaQuery as any).addListener) {
    ;(mediaQuery as any).addListener(handleSystemChange)
  }
}

// ---------------------------------------------------------------------
// Backwards Compatibility Adapters
// ---------------------------------------------------------------------
export type AppTheme = 'light' | 'dark'
export type BoardTheme = 'light' | 'dark'

export interface ThemeSettings {
  appTheme: AppTheme
  boardTheme: BoardTheme
  themeMode?: ThemeMode
}

export function getThemeSettings(): ThemeSettings {
  const resolved = getResolvedTheme()
  return {
    appTheme: resolved,
    boardTheme: resolved,
    themeMode: getThemeMode(),
  }
}

export function applyThemeSettings(settings: Partial<ThemeSettings>, editor?: any): ThemeSettings {
  if (settings.themeMode) {
    setThemeMode(settings.themeMode, editor)
  } else if (settings.appTheme) {
    setThemeMode(settings.appTheme, editor)
  } else {
    applyTheme(undefined, editor)
  }
  return getThemeSettings()
}

export function toggleAppTheme(editor?: any): ThemeSettings {
  const resolved = getResolvedTheme()
  const next: ThemeMode = resolved === 'dark' ? 'light' : 'dark'
  setThemeMode(next, editor)
  return getThemeSettings()
}

export function toggleBoardTheme(editor?: any): ThemeSettings {
  return toggleAppTheme(editor)
}

// ---------------------------------------------------------------------
// Variable Accent Color & Dashboard Atmosphere
// ---------------------------------------------------------------------
export type AccentColorId = 'vermilion' | 'graphite' | 'cobalt' | 'forest' | 'iris'

export interface AccentColorDef {
  id: AccentColorId
  name: string
  color: string
  hover: string
  soft: string
}

export const ACCENT_COLORS: AccentColorDef[] = [
  { id: 'vermilion', name: 'Vermilion', color: '#D94E28', hover: '#C1411E', soft: 'rgba(217, 78, 40, 0.10)' },
  { id: 'graphite', name: 'Graphite', color: '#18181B', hover: '#27272A', soft: 'rgba(24, 24, 27, 0.08)' },
  { id: 'cobalt', name: 'Cobalt', color: '#2563EB', hover: '#1D4ED8', soft: 'rgba(37, 99, 235, 0.10)' },
  { id: 'forest', name: 'Forest', color: '#15803D', hover: '#166534', soft: 'rgba(21, 128, 61, 0.10)' },
  { id: 'iris', name: 'Iris', color: '#6D28D9', hover: '#5B21B6', soft: 'rgba(109, 40, 217, 0.10)' },
]

const ACCENT_STORAGE_KEY = 'parchment_accent_color'
const ATMOSPHERE_STORAGE_KEY = 'parchment_dashboard_atmosphere'

export function getAccentColor(): AccentColorId {
  try {
    const val = localStorage.getItem(ACCENT_STORAGE_KEY) as AccentColorId | null
    if (val && ACCENT_COLORS.some((c) => c.id === val)) return val
  } catch {
    // ignore
  }
  return 'vermilion'
}

export function applyAccentColor(id?: AccentColorId): AccentColorDef {
  const targetId = id || getAccentColor()
  const def = ACCENT_COLORS.find((c) => c.id === targetId) || ACCENT_COLORS[0]
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.style.setProperty('--parchment-accent', def.color)
    root.style.setProperty('--parchment-accent-hover', def.hover)
    root.style.setProperty('--parchment-accent-soft', def.soft)
    root.style.setProperty('--accent-terracotta', def.color)
    root.setAttribute('data-accent', def.id)
  }
  return def
}

export function setAccentColor(id: AccentColorId): AccentColorDef {
  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, id)
  } catch {
    // ignore
  }
  const def = applyAccentColor(id)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('parchment_accent_changed', { detail: { id: def.id, def } }))
  }
  return def
}

export type DashboardAtmosphere = 'horizon' | 'minimal'

export function getDashboardAtmosphere(): DashboardAtmosphere {
  try {
    const val = localStorage.getItem(ATMOSPHERE_STORAGE_KEY) as DashboardAtmosphere | null
    if (val === 'horizon' || val === 'minimal') return val
  } catch {
    // ignore
  }
  return 'horizon'
}

export function setDashboardAtmosphere(mode: DashboardAtmosphere): DashboardAtmosphere {
  try {
    localStorage.setItem(ATMOSPHERE_STORAGE_KEY, mode)
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('parchment_atmosphere_changed', { detail: { mode } }))
  }
  return mode
}

if (typeof document !== 'undefined') {
  applyAccentColor()
}
