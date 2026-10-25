/**
 * Miro Fonts & Color Palettes
 * Direct mapping from Miro's typography menu and highlight/text color picker
 */

export interface MiroFont {
  name: string
  label: string
  fontFamily: string
  category: 'display' | 'sans' | 'serif' | 'handwriting' | 'mono'
}

export const MIRO_FONTS: MiroFont[] = [
  { name: 'Inter', label: 'Inter', fontFamily: "'Inter', sans-serif", category: 'sans' },
  { name: 'Abril Fatface', label: 'Abril Fatface', fontFamily: "'Abril Fatface', serif", category: 'display' },
  { name: 'Arial', label: 'Arial', fontFamily: 'Arial, sans-serif', category: 'sans' },
  { name: 'BANGERS', label: 'BANGERS', fontFamily: "'Bangers', cursive, sans-serif", category: 'display' },
  { name: 'Caveat', label: 'Caveat', fontFamily: "'Caveat', cursive", category: 'handwriting' },
  { name: 'EB Garamond', label: 'EB Garamond', fontFamily: "'EB Garamond', serif", category: 'serif' },
  { name: 'Fredoka One', label: 'Fredoka One', fontFamily: "'Fredoka', sans-serif", category: 'display' },
  { name: 'Georgia', label: 'Georgia', fontFamily: 'Georgia, serif', category: 'serif' },
  { name: 'GRADUATE', label: 'GRADUATE', fontFamily: "'Graduate', cursive, serif", category: 'display' },
  { name: 'Gravitas One', label: 'Gravitas One', fontFamily: "'Gravitas One', serif", category: 'display' },
  { name: 'IBM Plex Mono', label: 'IBM Plex Mono', fontFamily: "'IBM Plex Mono', monospace", category: 'mono' },
  { name: 'IBM Plex Sans', label: 'IBM Plex Sans', fontFamily: "'IBM Plex Sans', sans-serif", category: 'sans' },
  { name: 'IBM Plex Serif', label: 'IBM Plex Serif', fontFamily: "'IBM Plex Serif', serif", category: 'serif' },
  { name: 'Lemon Tuesday', label: 'Lemon Tuesday', fontFamily: "'Lemon Tuesday', 'Nanum Brush Script', 'Caveat', cursive", category: 'handwriting' },
  { name: 'Nixie One', label: 'Nixie One', fontFamily: "'Nixie One', cursive, serif", category: 'display' },
  { name: 'Noto Sans', label: 'Noto Sans', fontFamily: "'Noto Sans', sans-serif", category: 'sans' },
  { name: 'OpenSans', label: 'OpenSans', fontFamily: "'Open Sans', sans-serif", category: 'sans' },
  { name: 'PT Sans', label: 'PT Sans', fontFamily: "'PT Sans', sans-serif", category: 'sans' },
  { name: 'PT Sans Narrow', label: 'PT Sans Narrow', fontFamily: "'PT Sans Narrow', sans-serif", category: 'sans' },
  { name: 'PT Serif', label: 'PT Serif', fontFamily: "'PT Serif', serif", category: 'serif' },
  { name: 'Permanent Marker', label: 'Permanent Marker', fontFamily: "'Permanent Marker', cursive", category: 'handwriting' },
  { name: 'Rammetto One', label: 'Rammetto One', fontFamily: "'Rammetto One', cursive, sans-serif", category: 'display' },
  { name: 'Roboto', label: 'Roboto', fontFamily: "'Roboto', sans-serif", category: 'sans' },
  { name: 'Roboto Condensed', label: 'Roboto Condensed', fontFamily: "'Roboto Condensed', sans-serif", category: 'sans' },
  { name: 'Roboto Mono', label: 'Roboto Mono', fontFamily: "'Roboto Mono', monospace", category: 'mono' },
  { name: 'Roboto Slab', label: 'Roboto Slab', fontFamily: "'Roboto Slab', serif", category: 'serif' },
  { name: 'Roobert', label: 'Roobert', fontFamily: "'Roobert', 'Inter', -apple-system, sans-serif", category: 'sans' },
  { name: 'Spoof', label: 'Spoof', fontFamily: "'Spoof', 'Inter', -apple-system, sans-serif", category: 'sans' },
  { name: 'Tiempos Text', label: 'Tiempos Text', fontFamily: "'Tiempos Text', 'EB Garamond', Georgia, serif", category: 'serif' },
  { name: 'Times New Roman', label: 'Times New Roman', fontFamily: "'Times New Roman', serif", category: 'serif' },
  { name: 'Titan One', label: 'Titan One', fontFamily: "'Titan One', cursive, sans-serif", category: 'display' },
  { name: 'Gamja Flower', label: 'Gamja Flower', fontFamily: "'Gamja Flower', cursive", category: 'handwriting' },
  { name: 'Gowun Batang', label: 'Gowun Batang', fontFamily: "'Gowun Batang', serif", category: 'serif' },
  { name: 'Klee One', label: 'Klee One', fontFamily: "'Klee One', cursive, sans-serif", category: 'handwriting' },
  { name: 'M PLUS Rounded 1c', label: 'M PLUS Rounded 1c', fontFamily: "'M PLUS Rounded 1c', sans-serif", category: 'sans' },
  { name: 'Mochiy Pop P One', label: 'Mochiy Pop P One', fontFamily: "'Mochiy Pop P One', sans-serif", category: 'display' },
  { name: 'Nanum Brush Script', label: 'Nanum Brush Script', fontFamily: "'Nanum Brush Script', cursive", category: 'handwriting' },
  { name: 'Noto Sans Japanese', label: 'Noto Sans Japanese', fontFamily: "'Noto Sans JP', sans-serif", category: 'sans' },
  { name: 'Noto Sans Korean', label: 'Noto Sans Korean', fontFamily: "'Noto Sans KR', sans-serif", category: 'sans' },
  { name: 'Noto Serif Japanese', label: 'Noto Serif Japanese', fontFamily: "'Noto Serif JP', serif", category: 'serif' },
  { name: 'Noto Serif Korean', label: 'Noto Serif Korean', fontFamily: "'Noto Serif KR', serif", category: 'serif' },
  { name: 'Pretendard', label: 'Pretendard', fontFamily: "'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif", category: 'sans' },
]

export interface MiroPaletteColor {
  name: string
  hex: string
  isTransparent?: boolean
}

/**
 * Miro's exact 28-color grid from screenshot media_1791629312948_0cf73fb3.png
 */
export const MIRO_COLOR_GRID: MiroPaletteColor[] = [
  // Row 1
  { name: 'No color', hex: 'transparent', isTransparent: true },
  { name: 'Light Yellow', hex: '#FEF3A7' },
  { name: 'Yellow', hex: '#FDE047' },
  { name: 'Gold Amber', hex: '#B45309' },
  // Row 2
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Peach', hex: '#FED7AA' },
  { name: 'Orange', hex: '#FB923C' },
  { name: 'Dark Orange', hex: '#9A3412' },
  // Row 3
  { name: 'Light Gray', hex: '#E5E7EB' },
  { name: 'Light Pink', hex: '#FECDD3' },
  { name: 'Coral Red', hex: '#F87171' },
  { name: 'Crimson', hex: '#B91C1C' },
  // Row 4
  { name: 'Gray', hex: '#9CA3AF' },
  { name: 'Mint Green', hex: '#A7F3D0' },
  { name: 'Green', hex: '#22C55E' },
  { name: 'Forest Green', hex: '#15803D' },
  // Row 5
  { name: 'Charcoal', hex: '#4B5563' },
  { name: 'Light Blue', hex: '#BFDBFE' },
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Dark Blue', hex: '#1D4ED8' },
  // Row 6
  { name: 'Black', hex: '#1F2937' },
  { name: 'Lavender', hex: '#E9D5FF' },
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Deep Purple', hex: '#6D28D9' },
  // Row 7
  { name: 'Slate', hex: '#F1F5F9' },
  { name: 'Taupe', hex: '#D1D5DB' },
  { name: 'Rose', hex: '#F43F5E' },
  { name: 'Periwinkle', hex: '#818CF8' },
]

export const MIRO_FONT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 96, 120, 144]

export const MIRO_COLOR_TO_TLDRAW: Record<string, string> = {
  transparent: 'white',
  '#FEF3A7': 'yellow',
  '#FDE047': 'yellow',
  '#B45309': 'orange',
  '#FFFFFF': 'white',
  '#FED7AA': 'orange',
  '#FB923C': 'orange',
  '#9A3412': 'orange',
  '#E5E7EB': 'grey',
  '#FECDD3': 'light-red',
  '#F87171': 'red',
  '#B91C1C': 'red',
  '#9CA3AF': 'grey',
  '#A7F3D0': 'light-green',
  '#22C55E': 'green',
  '#15803D': 'green',
  '#4B5563': 'grey',
  '#BFDBFE': 'light-blue',
  '#3B82F6': 'blue',
  '#1D4ED8': 'blue',
  '#1F2937': 'black',
  '#E9D5FF': 'light-violet',
  '#8B5CF6': 'violet',
  '#6D28D9': 'violet',
  '#F1F5F9': 'grey',
  '#D1D5DB': 'grey',
  '#F43F5E': 'red',
  '#818CF8': 'blue',
}
