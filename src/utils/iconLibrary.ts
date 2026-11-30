import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { icons } from 'lucide-react'

export interface IconEntry {
  name: string
  label: string
}

const toLabel = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2')

// Full Lucide library (clean, consistent line icons)
export const ALL_ICONS: IconEntry[] = Object.keys(icons).map((name) => ({
  name,
  label: toLabel(name),
}))

// Curated starter set shown before the user searches
const FEATURED_NAMES = [
  'Star', 'Heart', 'Check', 'X', 'Plus', 'Minus', 'Flag', 'Bookmark', 'Bell', 'Lightbulb',
  'Target', 'Rocket', 'Zap', 'Flame', 'Sun', 'Moon', 'Cloud', 'Umbrella', 'Home', 'User',
  'Users', 'Mail', 'Phone', 'MessageCircle', 'Calendar', 'Clock', 'MapPin', 'Globe', 'Link', 'Lock',
  'Key', 'Shield', 'Settings', 'Search', 'Camera', 'Image', 'Video', 'Music', 'Mic', 'Headphones',
  'Book', 'FileText', 'Folder', 'Paperclip', 'Pencil', 'Trash2', 'Download', 'Upload', 'Share2', 'ThumbsUp',
  'ThumbsDown', 'Award', 'Trophy', 'Gift', 'ShoppingCart', 'CreditCard', 'DollarSign', 'TrendingUp', 'BarChart3', 'PieChart',
  'Code', 'Terminal', 'Database', 'Server', 'Cpu', 'Wifi', 'Smartphone', 'Laptop', 'Monitor', 'Layers',
  'Puzzle', 'Compass', 'Map', 'Anchor', 'Coffee', 'Pizza', 'Leaf', 'TreePine', 'Mountain', 'Plane',
  'Car', 'Bike', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'CircleHelp', 'Info', 'TriangleAlert', 'Eye',
]
export const FEATURED_ICONS: IconEntry[] = FEATURED_NAMES.filter((n) => (icons as any)[n]).map((name) => ({
  name,
  label: toLabel(name),
}))

export function searchIcons(query: string): IconEntry[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  if (!q) return FEATURED_ICONS
  return ALL_ICONS.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 120)
}

/** Render a Lucide icon to an SVG data URL (used for the panel preview and canvas spawn). */
export function iconToSvgDataUrl(name: string, color = '#1f2937', size = 128, strokeWidth = 1.75): string {
  const Icon = (icons as any)[name]
  if (!Icon) return ''
  const svg = renderToStaticMarkup(createElement(Icon, { size, color, strokeWidth }))
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export const ICON_COLORS = ['default', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff']

/* =========================================================
   ICONIFY PUBLIC API (200,000+ Vector SVGs, Zero API Key)
   ========================================================= */

export type IconSetFilter = 'all' | 'lucide' | 'ph' | 'tabler' | 'solar' | 'heroicons' | 'iconoir' | 'ri'

export const ICON_SET_FILTERS: { id: IconSetFilter; label: string; prefixes: string }[] = [
  {
    id: 'all',
    label: '🌐 All Icon Sets (200k+)',
    prefixes: 'lucide,ph,tabler,solar,heroicons,iconoir,ri,mdi,carbon,fluent',
  },
  { id: 'lucide', label: '✨ Lucide Icons', prefixes: 'lucide' },
  { id: 'ph', label: '🔮 Phosphor Icons', prefixes: 'ph' },
  { id: 'tabler', label: '📐 Tabler Icons', prefixes: 'tabler' },
  { id: 'solar', label: '☀️ Solar Icons', prefixes: 'solar' },
  { id: 'heroicons', label: '🛡️ Heroicons', prefixes: 'heroicons' },
  { id: 'iconoir', label: '✒️ Iconoir', prefixes: 'iconoir' },
  { id: 'ri', label: '🎛️ Remix Icon', prefixes: 'ri' },
]

export interface IconifyRemoteIcon {
  id: string
  prefix: string
  name: string
  title: string
  previewUrl: string
}

const iconifySearchCache = new Map<string, IconifyRemoteIcon[]>()
const iconifySvgCache = new Map<string, string>()

function formatIconifyTitle(prefix: string, name: string): string {
  const cleanName = name
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return `${cleanName} (${prefix})`
}

/**
 * Search 200,000+ open-source vector icons via Iconify's public zero-key API.
 * Gracefully returns [] when offline or if the request fails.
 */
export async function searchIconifyOnline(
  query: string,
  setFilter: IconSetFilter = 'all',
  limit = 64
): Promise<IconifyRemoteIcon[]> {
  const trimmed = query.trim()
  if (!trimmed && setFilter === 'all') return []

  const filterMeta = ICON_SET_FILTERS.find((f) => f.id === setFilter) || ICON_SET_FILTERS[0]
  const effectiveQuery = trimmed || 'star OR arrow OR heart OR home OR user OR check'
  const cacheKey = `${setFilter}::${effectiveQuery.toLowerCase()}::${limit}`
  if (iconifySearchCache.has(cacheKey)) {
    return iconifySearchCache.get(cacheKey)!
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const url = `https://api.iconify.design/search?query=${encodeURIComponent(
      effectiveQuery
    )}&prefixes=${encodeURIComponent(filterMeta.prefixes)}&limit=${limit}`
    const res = await fetch(url, { mode: 'cors', signal: controller.signal })
    clearTimeout(timer)
    if (!res.ok) return []

    const data = (await res.json()) as { icons?: string[] }
    if (!Array.isArray(data.icons)) return []

    const mapped: IconifyRemoteIcon[] = data.icons
      .map((rawId) => {
        const idx = rawId.indexOf(':')
        if (idx === -1) return null
        const prefix = rawId.slice(0, idx)
        const name = rawId.slice(idx + 1)
        return {
          id: rawId,
          prefix,
          name,
          title: formatIconifyTitle(prefix, name),
          previewUrl: `https://api.iconify.design/${prefix}/${name}.svg`,
        }
      })
      .filter((x): x is IconifyRemoteIcon => Boolean(x))

    iconifySearchCache.set(cacheKey, mapped)
    return mapped
  } catch {
    return []
  }
}

/**
 * Fetch an Iconify icon's raw SVG XML and bake it into a standalone offline data:image/svg+xml URI
 * with explicit stroke/fill color so it works offline and with MiroContextToolbar's SVG color picker.
 */
export async function fetchIconifySvgDataUrl(
  iconId: string,
  colorHex = '#1c1917'
): Promise<string> {
  const idx = iconId.indexOf(':')
  if (idx === -1) return ''
  const prefix = iconId.slice(0, idx)
  const name = iconId.slice(idx + 1)
  const cacheKey = `${iconId}::${colorHex.toLowerCase()}`
  if (iconifySvgCache.has(cacheKey)) {
    return iconifySvgCache.get(cacheKey)!
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4500)
    const url = `https://api.iconify.design/${prefix}/${name}.svg?height=128`
    const res = await fetch(url, { mode: 'cors', signal: controller.signal })
    clearTimeout(timer)
    if (res.ok) {
      let svgText = await res.text()
      if (svgText.includes('<svg')) {
        svgText = svgText.replace(/currentColor/gi, colorHex)
        // Ensure deterministic dimensions if height=128 didn't emit width
        if (!/\swidth="/i.test(svgText)) {
          svgText = svgText.replace('<svg', '<svg width="128" height="128"')
        }
        const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgText.trim())}`
        iconifySvgCache.set(cacheKey, dataUrl)
        return dataUrl
      }
    }
  } catch {
    // Fallback to remote colorized SVG URL if offline/fetch fails
  }

  return `https://api.iconify.design/${prefix}/${name}.svg?height=128&color=${encodeURIComponent(colorHex)}`
}
