import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const width = 660
const height = 400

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
      radial-gradient(#e2dcce 1px, transparent 1px),
      linear-gradient(to bottom, #faf7f0 0%, #f4efe2 100%);
    background-size: 24px 24px, 100% 100%;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif;
    position: relative;
    overflow: hidden;
    color: #1a1815;
    -webkit-font-smoothing: antialiased;
  }

  .border-frame {
    position: absolute;
    inset: 12px;
    border: 1px solid #e0d8c8;
    border-radius: 14px;
    pointer-events: none;
  }

  .inner-frame {
    position: absolute;
    inset: 16px;
    border: 1px dashed rgba(194, 65, 12, 0.2);
    border-radius: 10px;
    pointer-events: none;
  }

  /* Left Drop Target Guide */
  .target-left {
    position: absolute;
    left: 110px;
    top: 90px;
    width: 140px;
    height: 140px;
    border-radius: 28px;
    border: 2px dashed rgba(194, 65, 12, 0.35);
    background: rgba(255, 255, 255, 0.4);
    box-shadow: inset 0 2px 6px rgba(0,0,0,0.03);
  }

  /* Right Drop Target Guide */
  .target-right {
    position: absolute;
    left: 410px;
    top: 90px;
    width: 140px;
    height: 140px;
    border-radius: 28px;
    border: 2px dashed rgba(37, 99, 235, 0.35);
    background: rgba(255, 255, 255, 0.4);
    box-shadow: inset 0 2px 6px rgba(0,0,0,0.03);
  }

  /* Central Arrow and Instruction */
  .arrow-container {
    position: absolute;
    left: 250px;
    top: 140px;
    width: 160px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .arrow-svg {
    filter: drop-shadow(0 2px 4px rgba(194, 65, 12, 0.2));
  }

  .instruction-pill {
    background: #ffffff;
    border: 1px solid #dcd3c1;
    color: #c2410c;
    font-size: 11px;
    font-weight: 700;
    padding: 5px 12px;
    border-radius: 999px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  /* Footer branding */
  .footer {
    position: absolute;
    bottom: 24px;
    left: 0;
    right: 0;
    text-align: center;
    font-size: 11px;
    color: #8c8273;
    font-weight: 500;
    letter-spacing: 0.03em;
  }

  .footer strong {
    color: #1a1815;
    font-weight: 700;
  }
</style>
</head>
<body>
  <div class="border-frame"></div>
  <div class="inner-frame"></div>

  <div class="target-left"></div>
  <div class="target-right"></div>

  <div class="arrow-container">
    <div class="instruction-pill">Drag to Install</div>
    <svg class="arrow-svg" width="90" height="34" viewBox="0 0 90 34" fill="none">
      <path d="M 6 17 C 30 17, 45 17, 76 17" stroke="#c2410c" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 4"/>
      <polygon points="74,10 86,17 74,24" fill="#c2410c" />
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
  `"${chromeBin}" --headless --disable-gpu --window-size=${width},${height} --screenshot="${outPng}" "file://${tempHtml}"`,
  { stdio: 'inherit' }
)

fs.unlinkSync(tempHtml)
console.log('✔ Generated themed DMG background:', outPng)
