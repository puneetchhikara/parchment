import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

// 1. Generate the Clean Parchment Card SVG
// The card ITSELF with its folded bottom-right corner and Bookmark "P" IS the icon.
// There is NO outer enclosing square/box. Background is 100% transparent.
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <!-- Card Drop Shadow -->
    <filter id="card_shadow" x="-15%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#2a2216" flood-opacity="0.18" />
      <feDropShadow dx="0" dy="5" stdDeviation="8" flood-color="#2a2216" flood-opacity="0.10" />
    </filter>

    <!-- Folded Corner Flap Shadow -->
    <filter id="fold_shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="-3" dy="-3" stdDeviation="6" flood-color="#2a2216" flood-opacity="0.22" />
    </filter>

    <!-- Parchment Paper Gradients -->
    <linearGradient id="parchment_sheet_bg" x1="0%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#fffefc" />
      <stop offset="55%" stop-color="#fdfbf7" />
      <stop offset="100%" stop-color="#f3ede0" />
    </linearGradient>

    <linearGradient id="parchment_fold_bg" x1="100%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="#eae2d2" />
      <stop offset="50%" stop-color="#dfd5bf" />
      <stop offset="100%" stop-color="#cdbe9f" />
    </linearGradient>

    <!-- Bookmark "P" Logo Gradients (Parchment Red #d22600 & Orange #f25b2a) -->
    <linearGradient id="bookmark_ribbon_grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f25b2a" />
      <stop offset="100%" stop-color="#d22600" />
    </linearGradient>

    <linearGradient id="bookmark_bowl_grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f25b2a" />
      <stop offset="100%" stop-color="#d22600" />
    </linearGradient>
  </defs>

  <!-- Parchment Paper Card matching Apple macOS Squircle Grid (continuous curvature superellipse) -->
  <path d="M 142.5,50 
           H 369.5 
           C 401.5,50 423.5,54 440,70.5 
           C 458,88.5 462,110.5 462,142.5 
           V 360 
           L 360,462 
           H 142.5 
           C 110.5,462 88.5,458 70.5,440 
           C 54,423.5 50,401.5 50,369.5 
           V 142.5 
           C 50,110.5 54,88.5 70.5,70.5 
           C 88.5,54 110.5,50 142.5,50 Z"
        fill="url(#parchment_sheet_bg)"
        stroke="#ded6c2"
        stroke-width="2.5"
        filter="url(#card_shadow)" />

  <!-- Subtle Top/Left Paper Edge Highlight -->
  <path d="M 142.5,52 
           H 368.5 
           C 400.5,52 422,56 438,72 
           C 456,90 460,111.5 460,142.5 
           V 358 
           L 358,460 
           H 142.5 
           C 111.5,460 90,456 72,438 
           C 56,422 52,400.5 52,368.5 
           V 142.5 
           C 52,111.5 56,90 72,72 
           C 90,56 111.5,52 142.5,52 Z"
        fill="none"
        stroke="#ffffff"
        stroke-width="1.8"
        opacity="0.85" />

  <!-- Bottom-Right Folded Corner Flap with soft curved apex -->
  <path d="M 360,462 L 360,380 Q 360,360 380,360 L 462,360 Z"
        fill="url(#parchment_fold_bg)"
        stroke="#cdbe9f"
        stroke-width="1.5"
        filter="url(#fold_shadow)" />

  <!-- Fold Under-Shadow Line -->
  <path d="M 360,462 L 462,360"
        stroke="#b8aa8e"
        stroke-width="1.5"
        opacity="0.45" />

  <!-- Bookmark Ribbon Stem (Left leg of P with iconic swallowtail cutout) -->
  <path d="M 172,135 L 240,135 L 240,375 L 206,342 L 172,375 Z"
        fill="url(#bookmark_ribbon_grad)" />

  <!-- Rounded Bowl of P -->
  <path d="M 240,135 L 292,135 C 348,135 382,166 382,214 C 382,262 348,293 292,293 L 240,293 Z
           M 240,181 L 284,181 C 310,181 330,195 330,214 C 330,233 310,247 284,247 L 240,247 Z"
        fill="url(#bookmark_bowl_grad)"
        fill-rule="evenodd" />
</svg>
`

// Write SVG across all public and website paths
fs.writeFileSync(path.join(rootDir, 'public', 'favicon.svg'), svgContent, 'utf-8')
if (fs.existsSync(path.join(rootDir, 'dist'))) {
  fs.writeFileSync(path.join(rootDir, 'dist', 'favicon.svg'), svgContent, 'utf-8')
}
if (fs.existsSync(path.join(rootDir, 'website'))) {
  fs.writeFileSync(path.join(rootDir, 'website', 'favicon.svg'), svgContent, 'utf-8')
}
console.log('✔ Generated new Parchment Card favicon.svg')

// 2. Render pixel-perfect PNGs via headless Chrome
const tempSvgPath = path.join(rootDir, 'temp_icon.svg')
fs.writeFileSync(tempSvgPath, svgContent, 'utf-8')

const tempHtmlPath = path.join(rootDir, 'temp_icon.html')
const htmlWrapper = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1024px; height: 1024px; overflow: hidden; background: transparent; }
  svg { width: 1024px; height: 1024px; display: block; }
</style>
</head>
<body>
${svgContent.replace(/width="512"\s+height="512"/, 'width="1024" height="1024"')}
</body>
</html>`
fs.writeFileSync(tempHtmlPath, htmlWrapper, 'utf-8')

const chromePaths = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'google-chrome',
  'chromium',
]
const chromeBin = chromePaths.find(p => fs.existsSync(p))

if (chromeBin) {
  const master1024 = path.join(rootDir, 'public', 'parchment_icon.png')
  const tempDir = path.join(rootDir, 'scripts', 'temp_ico')
  fs.mkdirSync(tempDir, { recursive: true })

  try {
    console.log('Rendering 1024x1024 master icon from SVG...')
    execSync(
      `"${chromeBin}" --headless=new --disable-gpu --force-device-scale-factor=1 --screenshot="${master1024}" --window-size=1024,1024 --default-background-color=00000000 "file://${tempHtmlPath}"`,
      { stdio: 'ignore' }
    )
  } catch (e) {
    console.warn('Could not render 1024px master icon:', e.message)
  }

  const targetSizes = [512, 256, 128, 64, 48, 32, 16]
  for (const sz of targetSizes) {
    const outPng = path.join(tempDir, `icon_${sz}.png`)
    try {
      if (process.platform === 'darwin') {
        execSync(`sips -z ${sz} ${sz} "${master1024}" --out "${outPng}"`, { stdio: 'ignore' })
      } else {
        execSync(
          `"${chromeBin}" --headless=new --disable-gpu --screenshot="${outPng}" --window-size=${sz},${sz} --default-background-color=00000000 "file://${tempSvgPath}"`,
          { stdio: 'ignore' }
        )
      }
    } catch (e) {
      console.warn(`Could not render ${sz}px icon:`, e.message)
    }
  }

  // Copy 512px and 256px to official icon destinations
  const png512 = path.join(tempDir, 'icon_512.png')
  const png256 = path.join(tempDir, 'icon_256.png')
  const chosenPng = fs.existsSync(png512) ? png512 : png256

  if (fs.existsSync(chosenPng)) {
    fs.copyFileSync(chosenPng, path.join(rootDir, 'public', 'parchment-logo.png'))

    if (fs.existsSync(path.join(rootDir, 'dist'))) {
      fs.copyFileSync(master1024, path.join(rootDir, 'dist', 'parchment_icon.png'))
      fs.copyFileSync(chosenPng, path.join(rootDir, 'dist', 'parchment-logo.png'))
    }
    if (fs.existsSync(path.join(rootDir, 'website', 'assets'))) {
      fs.copyFileSync(master1024, path.join(rootDir, 'website', 'assets', 'parchment_icon.png'))
      fs.copyFileSync(chosenPng, path.join(rootDir, 'website', 'assets', 'parchment-logo.png'))
    }
    if (fs.existsSync(path.join(rootDir, 'website'))) {
      fs.copyFileSync(chosenPng, path.join(rootDir, 'website', 'favicon.png'))
    }
    console.log('✔ Updated official parchment_icon.png and parchment-logo.png')
  }

  // Generate multi-resolution ICO via create-ico.mjs
  try {
    execSync('node scripts/create-ico.mjs', { cwd: rootDir, stdio: 'inherit' })
  } catch (e) {
    console.warn('ICO generation note:', e.message)
  }

  // Generate macOS .icns if on darwin
  if (process.platform === 'darwin') {
    try {
      const iconsetDir = path.join(rootDir, 'Parchment.iconset')
      if (fs.existsSync(iconsetDir)) fs.rmSync(iconsetDir, { recursive: true, force: true })
      fs.mkdirSync(iconsetDir, { recursive: true })

      const srcPng = path.join(rootDir, 'public', 'parchment_icon.png')
      const iconMap = [
        { name: 'icon_16x16.png', size: 16 },
        { name: 'icon_16x16@2x.png', size: 32 },
        { name: 'icon_32x32.png', size: 32 },
        { name: 'icon_32x32@2x.png', size: 64 },
        { name: 'icon_128x128.png', size: 128 },
        { name: 'icon_128x128@2x.png', size: 256 },
        { name: 'icon_256x256.png', size: 256 },
        { name: 'icon_256x256@2x.png', size: 512 },
        { name: 'icon_512x512.png', size: 512 },
        { name: 'icon_512x512@2x.png', size: 1024 }
      ]

      for (const item of iconMap) {
        execSync(`sips -z ${item.size} ${item.size} "${srcPng}" --out "${path.join(iconsetDir, item.name)}"`, { stdio: 'ignore' })
      }
      execSync(`iconutil -c icns "${iconsetDir}" -o "${path.join(rootDir, 'Parchment.icns')}"`, { stdio: 'ignore' })
      fs.rmSync(iconsetDir, { recursive: true, force: true })
      console.log('✔ Generated macOS Parchment.icns')
    } catch (e) {
      console.warn('ICNS generation note:', e.message)
    }
  }
}

if (fs.existsSync(tempSvgPath)) {
  fs.unlinkSync(tempSvgPath)
}
if (fs.existsSync(tempHtmlPath)) {
  fs.unlinkSync(tempHtmlPath)
}
console.log('✔ Icon generation complete!')
