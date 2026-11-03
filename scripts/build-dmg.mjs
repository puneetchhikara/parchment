import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('======================================================')
console.log('  PARCHMENT macOS DMG PACKAGER')
console.log('======================================================')

// 1. Build the desktop app bundle
console.log('\n[1/3] Building native Parchment.app bundle...')
execSync('node scripts/build-desktop.mjs', { cwd: rootDir, stdio: 'inherit' })

// 2. Ensure background image exists
const bgImage = path.join(rootDir, 'scripts', 'assets', 'dmg-background.png')
if (!fs.existsSync(bgImage)) {
  console.log('\n[2/3] Generating themed DMG background...')
  execSync('node scripts/generate-dmg-background.js', { cwd: rootDir, stdio: 'inherit' })
} else {
  console.log('\n[2/3] Themed DMG background ready.')
}

// 3. Remove existing DMG
const outDmg = path.join(rootDir, 'website', 'assets', 'Parchment.dmg')
if (fs.existsSync(outDmg)) {
  fs.unlinkSync(outDmg)
}

// 4. Run create-dmg
console.log('\n[3/3] Creating branded Parchment.dmg...')
try {
  execSync(
    [
      'create-dmg',
      '--volname "Parchment"',
      '--volicon "Parchment.icns"',
      `--background "${bgImage}"`,
      '--window-pos 200 120',
      '--window-size 660 400',
      '--icon-size 110',
      '--text-size 12',
      '--icon "Parchment.app" 180 160',
      '--app-drop-link 480 160',
      '--hide-extension "Parchment.app"',
      '--no-internet-enable',
      '--overwrite',
      `"${outDmg}"`,
      '"Parchment.app"',
    ].join(' '),
    { cwd: rootDir, stdio: 'inherit' }
  )

  const stats = fs.statSync(outDmg)
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(1)
  console.log(`\n✔ Successfully built branded DMG: website/assets/Parchment.dmg (${sizeMb} MB)`)
} catch (err) {
  console.error('Error running create-dmg, falling back to native hdiutil:', err.message)
  // Fallback to simple hdiutil DMG creation if Finder AppleScript failed in headless mode
  const tmpDmg = path.join(rootDir, 'website', 'assets', 'Parchment-temp.dmg')
  execSync(`hdiutil create -volname "Parchment" -srcfolder "Parchment.app" -ov -format UDZO "${outDmg}"`, {
    cwd: rootDir,
    stdio: 'inherit',
  })
  console.log('✔ Built fallback DMG via hdiutil')
}
