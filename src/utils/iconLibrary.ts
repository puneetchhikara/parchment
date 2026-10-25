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
