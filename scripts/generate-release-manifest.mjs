/**
 * Generates latest.json update manifest for GitHub Releases & Cloudflare Pages mirror.
 *
 * Usage:
 *   node scripts/generate-release-manifest.mjs \
 *     --darwin-arm64 dist-release/Parchment-macos-arm64.tar.gz \
 *     --darwin-x64 dist-release/Parchment-macos-x64.tar.gz \
 *     --win-x64 dist-release/Parchment-windows-x64.exe \
 *     --tag v1.0.0 \
 *     --notes "Accurate Post-it colors|Auto-updater with board backup" \
 *     --out latest.json
 */

import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

function getArg(flag) {
  const idx = process.argv.indexOf(flag)
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1]
  }
  return ''
}

function hasFlag(flag) {
  return process.argv.includes(flag)
}

function sha256File(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return ''
  const buf = fs.readFileSync(filePath)
  return crypto.createHash('sha256').update(buf).digest('hex')
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'))
const rawTag = getArg('--tag') || `v${pkg.version || '1.0.0'}`
const version = rawTag.replace(/^v/i, '')
const repo = getArg('--repo') || 'puneetchhikara/parchment'
const baseUrl = `https://github.com/${repo}/releases/download/v${version}`

const notesRaw = getArg('--notes')
const notes = notesRaw
  ? notesRaw.split('|').map((s) => s.trim()).filter(Boolean)
  : [
      'Automatic in-app updater with pre-update board backup',
      'Consistent Day and Night Post-it colors across all 27 templates',
      'Settings and Update Available controls directly in the main menu',
    ]

const breaking = hasFlag('--breaking') || process.env.PARCHMENT_BREAKING_RELEASE === 'true'
const breakingNotice =
  getArg('--breaking-notice') || process.env.PARCHMENT_BREAKING_NOTICE || ''

const arm64Path = getArg('--darwin-arm64')
const x64Path = getArg('--darwin-x64')
const winPath = getArg('--win-x64')

const platforms = {}

if (arm64Path && fs.existsSync(arm64Path)) {
  platforms['darwin-aarch64'] = {
    url: `${baseUrl}/${path.basename(arm64Path)}`,
    sha256: sha256File(arm64Path),
  }
}

if (x64Path && fs.existsSync(x64Path)) {
  platforms['darwin-x86_64'] = {
    url: `${baseUrl}/${path.basename(x64Path)}`,
    sha256: sha256File(x64Path),
  }
}

if (winPath && fs.existsSync(winPath)) {
  platforms['windows-x86_64'] = {
    url: `${baseUrl}/${path.basename(winPath)}`,
    sha256: sha256File(winPath),
  }
}

const manifest = {
  version,
  pub_date: new Date().toISOString(),
  min_schema_version: 2,
  breaking,
  breaking_notice: breakingNotice,
  release_url: `https://github.com/${repo}/releases/tag/v${version}`,
  notes,
  platforms,
}

const outPath = getArg('--out') || path.join(rootDir, 'latest.json')
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n', 'utf-8')
console.log(`✔ Generated release manifest: ${outPath} (v${version})`)
