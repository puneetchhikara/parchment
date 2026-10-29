import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

// 1. Generate Bookmark "P" SVG
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <defs>
    <linearGradient id="p_bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fdfbf7" />
      <stop offset="100%" stop-color="#f1ecdf" />
    </linearGradient>
  </defs>
  <rect width="100" height="100" rx="20" fill="url(#p_bg)" stroke="#ded7c4" stroke-width="2" />
  <!-- Folded Bookmark Ribbon Stem (Left of P) -->
  <path d="M22 18 L44 18 L44 82 L33 73 L22 82 Z" fill="#d22600" />
  <!-- Rounded Bowl of P -->
  <path d="M44 18 L64 18 C77 18 86 26 86 38 C86 50 77 58 64 58 L44 58 Z" fill="#f25b2a" />
</svg>
`

fs.writeFileSync(path.join(rootDir, 'public', 'favicon.svg'), svgContent, 'utf-8')
if (fs.existsSync(path.join(rootDir, 'dist'))) {
  fs.writeFileSync(path.join(rootDir, 'dist', 'favicon.svg'), svgContent, 'utf-8')
}
if (fs.existsSync(path.join(rootDir, 'website'))) {
  fs.writeFileSync(path.join(rootDir, 'website', 'favicon.svg'), svgContent, 'utf-8')
}
console.log('✔ Generated Bookmark "P" favicon.svg')
