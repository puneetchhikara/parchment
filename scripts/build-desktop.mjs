/**
 * Cross-Platform Native Builder for Parchment (Windows + macOS)
 *
 * 1. Seeds ~/Documents/Parchment (macOS) or %USERPROFILE%\Documents\Parchment (Windows) from boards-seed/
 * 2. Runs Vite frontend build (`npm run build`)
 * 3. Automatically syncs the generated `dist/assets/index-*.css` and `index-*.js` hashes into `launcher.rs`
 * 4. Compiles `launcher.rs` via `rustc -O`:
 *    - Windows -> `Parchment.exe`
 *    - macOS   -> `Parchment` binary + `Parchment.app` macOS application bundle
 */

import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'
import { fileURLToPath } from 'url'
import { unpackSeedToBoards } from './seed-boards.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'))
const appVersion = pkg.version || '1.0.0'

const isMac = process.platform === 'darwin' || process.argv.includes('--mac-bundle-only')
const isWin = process.platform === 'win32'

console.log('======================================================')
console.log(`  PARCHMENT DESKTOP BUILDER (${process.platform})`)
console.log('======================================================')

if (process.platform === 'darwin') {
  migrateMacBoardsDir()
}

// 1. Only unpack seed boards if explicitly requested via --seed
if (process.argv.includes('--seed')) {
  try {
    unpackSeedToBoards()
  } catch (err) {
    console.warn('Note: Could not unpack seed boards:', err.message)
  }
}

// 2. Build frontend bundle with Vite
if (!process.argv.includes('--skip-vite')) {
  console.log('\n[1/3] Building TypeScript + Vite production bundle...')
  execSync('npm run build', { cwd: rootDir, stdio: 'inherit' })
}

// 3. Sync embedded asset filenames in launcher.rs
console.log('\n[2/3] Syncing dist/assets hashes into launcher.rs...')
const assetsDir = path.join(rootDir, 'dist', 'assets')
if (fs.existsSync(assetsDir)) {
  const files = fs.readdirSync(assetsDir)
  const cssFile = files.find((f) => f.startsWith('index-') && f.endsWith('.css'))
  const jsFile = files.find((f) => f.startsWith('index-') && f.endsWith('.js'))

  const launcherPath = path.join(rootDir, 'launcher.rs')
  let launcherSrc = fs.readFileSync(launcherPath, 'utf-8')

  if (cssFile) {
    launcherSrc = launcherSrc.replace(
      /const EMBEDDED_INDEX_CSS: &\[u8\] = include_bytes!\("dist\/assets\/index-[^"]+\.css"\);/,
      `const EMBEDDED_INDEX_CSS: &[u8] = include_bytes!("dist/assets/${cssFile}");`
    )
  }
  if (jsFile) {
    launcherSrc = launcherSrc.replace(
      /const EMBEDDED_INDEX_JS: &\[u8\] = include_bytes!\("dist\/assets\/index-[^"]+\.js"\);/,
      `const EMBEDDED_INDEX_JS: &[u8] = include_bytes!("dist/assets/${jsFile}");`
    )
  }
  launcherSrc = launcherSrc.replace(
    /const PARCHMENT_VERSION: &str = "[^"]+";/,
    `const PARCHMENT_VERSION: &str = "${appVersion}";`
  )
  fs.writeFileSync(launcherPath, launcherSrc, 'utf-8')
  console.log(`  ✔ Synced CSS: ${cssFile}`)
  console.log(`  ✔ Synced JS : ${jsFile}`)
  console.log(`  ✔ Synced Version: ${appVersion}`)
}

// 4. Compile native Rust launcher
console.log('\n[3/3] Compiling native Parchment executable...')
if (isWin) {
  const extraPaths = [
    'C:\\Users\\admin\\AppData\\Local\\Microsoft\\WinGet\\Packages\\BrechtSanders.WinLibs.POSIX.UCRT_Microsoft.Winget.Source_8wekyb3d8bbwe\\mingw64\\bin',
    path.join(process.env.USERPROFILE || 'C:\\Users\\admin', '.cargo', 'bin'),
  ].filter((p) => fs.existsSync(p))

  const env = {
    ...process.env,
    PATH: [...extraPaths, process.env.PATH].join(';'),
  }

  // Compile Windows PE icon + VERSIONINFO resource if Parchment.ico exists
  const icoPath = path.join(rootDir, 'Parchment.ico')
  const rcPath = path.join(rootDir, 'Parchment.rc')
  const resPath = path.join(rootDir, 'Parchment.res')
  let linkArg = ''
  if (fs.existsSync(icoPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'))
      const verParts = (pkg.version || '1.0.0').split('.').map((n) => parseInt(n, 10) || 0)
      while (verParts.length < 4) verParts.push(0)
      const verComma = verParts.slice(0, 4).join(',')
      const verDot = verParts.slice(0, 4).join('.')
      const rcContent = [
        'MAINICON ICON "Parchment.ico"',
        '1 VERSIONINFO',
        `FILEVERSION ${verComma}`,
        `PRODUCTVERSION ${verComma}`,
        'BEGIN',
        '  BLOCK "StringFileInfo"',
        '  BEGIN',
        '    BLOCK "040904B0"',
        '    BEGIN',
        '      VALUE "CompanyName", "Parchment\\0"',
        '      VALUE "FileDescription", "Parchment — Local-First Spatial Canvas\\0"',
        `      VALUE "FileVersion", "${verDot}\\0"`,
        '      VALUE "InternalName", "Parchment\\0"',
        '      VALUE "OriginalFilename", "Parchment.exe\\0"',
        '      VALUE "ProductName", "Parchment\\0"',
        `      VALUE "ProductVersion", "${verDot}\\0"`,
        '    END',
        '  END',
        '  BLOCK "VarFileInfo"',
        '  BEGIN',
        '    VALUE "Translation", 0x409, 1200',
        '  END',
        'END',
        '',
      ].join('\n')
      fs.writeFileSync(rcPath, rcContent)
      execSync('llvm-windres Parchment.rc -O coff -o Parchment.res', { cwd: rootDir, env })
      if (fs.existsSync(resPath)) {
        linkArg = '-C link-arg=Parchment.res '
      }
    } catch (e) {
      console.warn('  (windres icon bundling skipped:', e?.message || e, ')')
    }
  }

  execSync('cargo build --release --features frameless_webview', {
    cwd: rootDir,
    stdio: 'inherit',
    env,
  })
  fs.copyFileSync(path.join(rootDir, 'target', 'release', 'Parchment.exe'), path.join(rootDir, 'Parchment.exe'))
  execSync(`rustc launcher.rs -O --cfg parchment_setup ${linkArg}-o Parchment-windows-x64-setup.exe`, {
    cwd: rootDir,
    stdio: 'inherit',
    env,
  })
  const loaderDll = path.join(rootDir, 'WebView2Loader.dll')
  const portableZip = path.join(rootDir, 'Parchment-windows-x64-portable.zip')
  if (fs.existsSync(loaderDll)) {
    try {
      if (fs.existsSync(portableZip)) fs.unlinkSync(portableZip)
      execSync('tar -a -cf Parchment-windows-x64-portable.zip Parchment.exe WebView2Loader.dll', {
        cwd: rootDir,
        env,
      })
    } catch (e) {
      console.warn('  (portable zip bundling skipped:', e?.message || e, ')')
    }
  }
  console.log('\n✔ Built Windows executables with Bookmark "P" icon: Parchment.exe, Parchment-windows-x64-setup.exe & Parchment-windows-x64-portable.zip')
} else {
  const cargoBin = path.join(process.env.HOME || '', '.cargo', 'bin')
  const env = {
    ...process.env,
    PATH: fs.existsSync(cargoBin) ? `${cargoBin}:${process.env.PATH}` : process.env.PATH,
  }

  execSync('rustc launcher.rs -O -o Parchment', {
    cwd: rootDir,
    stdio: 'inherit',
    env,
  })
  fs.chmodSync(path.join(rootDir, 'Parchment'), 0o755)
  console.log('  ✔ Built native binary: ./Parchment')

  if (process.platform === 'darwin') {
    buildMacAppBundle()
  }
}

function buildMacAppBundle() {
  const appDir = path.join(rootDir, 'Parchment.app')
  const contentsDir = path.join(appDir, 'Contents')
  const macosDir = path.join(contentsDir, 'MacOS')
  const resourcesDir = path.join(contentsDir, 'Resources')

  fs.mkdirSync(macosDir, { recursive: true })
  fs.mkdirSync(resourcesDir, { recursive: true })

  // Copy compiled binary into Contents/MacOS/Parchment
  const binSrc = path.join(rootDir, 'Parchment')
  const binDest = path.join(macosDir, 'Parchment')
  fs.copyFileSync(binSrc, binDest)
  fs.chmodSync(binDest, 0o755)

  // Copy icon into Resources (both .icns and .png)
  const icnsSrc = path.join(rootDir, 'Parchment.icns')
  const iconSrc = path.join(rootDir, 'public', 'parchment_icon.png')
  if (fs.existsSync(icnsSrc)) {
    fs.copyFileSync(icnsSrc, path.join(resourcesDir, 'Parchment.icns'))
  }
  if (fs.existsSync(iconSrc)) {
    fs.copyFileSync(iconSrc, path.join(resourcesDir, 'Parchment.png'))
  }

  // Write Info.plist
  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>Parchment</string>
  <key>CFBundleDisplayName</key>
  <string>Parchment</string>
  <key>CFBundleIdentifier</key>
  <string>app.parchment.desktop</string>
  <key>CFBundleVersion</key>
  <string>${appVersion}</string>
  <key>CFBundleShortVersionString</key>
  <string>${appVersion}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleExecutable</key>
  <string>Parchment</string>
  <key>CFBundleIconFile</key>
  <string>Parchment.icns</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
</dict>
</plist>
`
  fs.writeFileSync(path.join(contentsDir, 'Info.plist'), infoPlist, 'utf-8')

  // Code-sign the entire app bundle (ad-hoc) and seal all resources & Info.plist
  try {
    execSync('xattr -cr "Parchment.app"', { cwd: rootDir, stdio: 'ignore' })
    execSync('codesign --force --deep --sign - "Parchment.app"', { cwd: rootDir, stdio: 'inherit' })
    console.log('  ✔ Code-signed bundle and sealed resources: Parchment.app')

    if (fs.existsSync('/Applications')) {
      execSync('rm -rf "/Applications/Parchment.app" && cp -R "Parchment.app" "/Applications/Parchment.app"', {
        cwd: rootDir,
        stdio: 'inherit',
      })
      execSync('xattr -cr "/Applications/Parchment.app"', { cwd: rootDir, stdio: 'ignore' })
      execSync('codesign --force --deep --sign - "/Applications/Parchment.app"', {
        cwd: rootDir,
        stdio: 'inherit',
      })
      console.log('  ✔ Synced and signed /Applications/Parchment.app')
    }
  } catch (err) {
    console.warn('  (Note: codesign warning:', err?.message || err, ')')
  }

  console.log('  ✔ Built macOS Application Bundle: ./Parchment.app')
  console.log('  → Run `open Parchment.app` or drag `Parchment.app` to /Applications!')
}

function copyMissingRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return 0
  fs.mkdirSync(destDir, { recursive: true })
  let copied = 0
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name)
    const destPath = path.join(destDir, entry.name)
    if (entry.isDirectory()) {
      copied += copyMissingRecursive(srcPath, destPath)
    } else if (!fs.existsSync(destPath)) {
      fs.copyFileSync(srcPath, destPath)
      copied += 1
    }
  }
  return copied
}

function migrateMacBoardsDir() {
  const home = process.env.HOME
  if (!home) return

  const legacyDir = path.join(home, 'Documents', 'Parchment')
  const newDir = path.join(home, 'Parchment')
  if (fs.existsSync(legacyDir)) {
    const copiedCount = copyMissingRecursive(legacyDir, newDir)
    if (copiedCount > 0) {
      console.log(`✔ Migrated ${copiedCount} item(s) from ~/Documents/Parchment to ~/Parchment`)
    }
  }

  const settingsPath = path.join(home, 'Library', 'Application Support', 'Parchment', 'settings.json')
  if (fs.existsSync(settingsPath)) {
    try {
      const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'))
      if (
        typeof settings.storageRoot === 'string' &&
        /Documents[\\/]Parchment[\\/]?$/.test(settings.storageRoot.trim())
      ) {
        settings.storageRoot = ''
        fs.writeFileSync(settingsPath, JSON.stringify(settings), 'utf-8')
        console.log('✔ Updated settings.json storageRoot to use ~/Parchment by default')
      }
    } catch {
      // Ignore malformed user settings
    }
  }
}
