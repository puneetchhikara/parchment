import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const width = 680
const height = 480

const htmlContent = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: ${width}px;
    height: ${height}px;
    background-color: #f7f4ec;
    background-image: 
      radial-gradient(#dfd8c8 1px, transparent 1px),
      linear-gradient(to bottom, #faf7f0 0%, #f4eee0 100%);
    background-size: 24px 24px, 100% 100%;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif;
    position: relative;
    overflow: hidden;
    color: #1a1815;
    -webkit-font-smoothing: antialiased;
  }

  .border-frame {
    position: absolute;
    inset: 16px;
    border: 1.5px solid #dfd8c8;
    border-radius: 18px;
    pointer-events: none;
  }

  /* Central Arrow and Instruction */
  .arrow-container {
    position: absolute;
    left: 260px;
    top: 170px;
    width: 160px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .arrow-svg {
    filter: drop-shadow(0 2px 4px rgba(194, 65, 12, 0.18));
  }

  .instruction-pill {
    background: #ffffff;
    border: 1px solid #dcd3c1;
    color: #c2410c;
    font-size: 11px;
    font-weight: 700;
    padding: 5px 14px;
    border-radius: 999px;
    box-shadow: 0 2px 8px rgba(26, 24, 21, 0.06);
    letter-spacing: 0.03em;
    white-space: nowrap;
  }

  /* Footer branding - comfortably positioned with 48px bottom clearance to prevent any window clipping */
  .footer {
    position: absolute;
    bottom: 48px;
    left: 0;
    right: 0;
    text-align: center;
    font-size: 11px;
    color: #8c8273;
    font-weight: 500;
    letter-spacing: 0.04em;
  }

  .footer strong {
    color: #1a1815;
    font-weight: 700;
  }
</style>
</head>
<body>
  <div class="border-frame"></div>

  <div class="arrow-container">
    <div class="instruction-pill">Drag to Install</div>
    <svg class="arrow-svg" width="100" height="30" viewBox="0 0 100 30" fill="none">
      <path d="M 8 15 H 84" stroke="#c2410c" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="5 4"/>
      <polygon points="82,8 96,15 82,22" fill="#c2410c" />
    </svg>
  </div>

  <div class="footer">
    <strong>Parchment</strong> · Spatial Canvas & Visual Thinking Studio · Offline First & Pay Once
  </div>
</body>
</html>`

const tempHtml = path.join(rootDir, 'scripts', 'assets', 'dmg-temp.html')
const outPng = path.join(rootDir, 'scripts', 'assets', 'dmg-background.png')

fs.writeFileSync(tempHtml, htmlContent, 'utf-8')

const chromeBin = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
execSync(
  `"${chromeBin}" --headless --disable-gpu --force-device-scale-factor=1 --window-size=${width},${height} --screenshot="${outPng}" "file://${tempHtml}"`,
  { stdio: 'inherit' }
)

fs.unlinkSync(tempHtml)
console.log(`✔ Generated updated themed DMG background (${width}x${height}):`, outPng)

