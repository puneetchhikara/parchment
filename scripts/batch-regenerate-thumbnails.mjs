import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

function escapeXml(unsafe) {
  if (!unsafe) return ''
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function generateSvgThumbnail(shapes, assetsMap = {}, isDark = false, bgOverride) {
  if (!shapes || !Array.isArray(shapes) || shapes.length === 0) return null

  // Filter out giant banner title shapes
  const contentShapes = shapes.filter((s) => {
    if (s.id && s.id.includes('banner') && (s.props?.w || 0) > 4000) return false
    if ((s.props?.w || 0) > 5000 && (s.props?.h || 0) < 400) return false
    return true
  })
  const candidateShapes = contentShapes.length > 0 ? contentShapes : shapes

  // Compute bounding box
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const s of candidateShapes) {
    const x = s.x || 0
    const y = s.y || 0
    const is2x = s.meta?.aspect === '2x'
    const scale = s.props?.scale ?? 1
    const defaultW = s.type === 'note' ? (is2x ? 380 : 200) * scale : 200
    const defaultH = s.type === 'note' ? 200 * scale : 200
    const w = s.props?.w || defaultW
    const h = s.props?.h || defaultH

    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x + w)
    maxY = Math.max(maxY, y + h)
  }

  if (minX === Infinity) return null

  const spanX = maxX - minX
  const spanY = maxY - minY

  let renderShapes = candidateShapes
  const isMassive = (spanX > 20000 || spanY > 16000) && (spanX > 4500 || spanY > 3500)
  if (isMassive) {
    const frames = candidateShapes.filter((s) => s.type === 'frame')
    if (frames.length > 0) {
      const sorted = [...frames].sort((a, b) => (a.x || 0) - (b.x || 0))
      const firstF = sorted[0]
      const clusterFx = firstF.x || 0
      const clusterFy = firstF.y || 0
      const maxSpanW = 16000
      const maxSpanH = 12000

      const clusterFrames = sorted.filter((f) => (f.x || 0) <= clusterFx + maxSpanW)
      const lastF = clusterFrames[clusterFrames.length - 1]
      const clusterFw = Math.min((lastF.x || 0) + (lastF.props?.w || 2500) - clusterFx, maxSpanW)
      const clusterFh = Math.min(
        Math.max(...clusterFrames.map((f) => (f.y || 0) + (f.props?.h || 2000))) - clusterFy,
        maxSpanH
      )

      const inCluster = candidateShapes.filter((s) => {
        const sx = s.x || 0
        const sy = s.y || 0
        return (
          sx >= clusterFx - 200 &&
          sx <= clusterFx + clusterFw + 200 &&
          sy >= clusterFy - 200 &&
          sy <= clusterFy + clusterFh + 200
        )
      })
      if (inCluster.length > 0) {
        renderShapes = inCluster
        minX = clusterFx
        minY = clusterFy
        maxX = clusterFx + clusterFw
        maxY = clusterFy + clusterFh
      }
    } else {
      const xs = candidateShapes.map((s) => s.x || 0).sort((a, b) => a - b)
      const ys = candidateShapes.map((s) => s.y || 0).sort((a, b) => a - b)
      const clusterX = xs[Math.floor(xs.length * 0.05)]
      const clusterY = ys[Math.floor(ys.length * 0.05)]
      const inCluster = candidateShapes.filter((s) => {
        const x = s.x || 0
        const y = s.y || 0
        return x >= clusterX - 200 && x <= clusterX + 16000 && y >= clusterY - 200 && y <= clusterY + 12000
      })
      if (inCluster.length > 0) {
        renderShapes = inCluster
        minX = clusterX
        minY = clusterY
        maxX = clusterX + 16000
        maxY = clusterY + 12000
      }
    }
  }

  const curW = Math.max(maxX - minX, 400)
  const curH = Math.max(maxY - minY, 240)
  const padX = curW * 0.10
  const padY = curH * 0.10
  const finalMinX = Math.round(minX - padX)
  const finalMinY = Math.round(minY - padY)
  const width = Math.round(curW + padX * 2)
  const height = Math.round(curH + padY * 2)
  const bg = bgOverride || (isDark ? '#141416' : '#faf9f6')

  const sortedShapes = [...renderShapes]
    .sort((a, b) => {
      if (a.type === 'frame' && b.type !== 'frame') return -1
      if (a.type !== 'frame' && b.type === 'frame') return 1
      return 0
    })
    .slice(0, 120)

  let elements = ''
  for (const s of sortedShapes) {
    const x = s.x || 0
    const y = s.y || 0
    const is2x = s.meta?.aspect === '2x'
    const scale = s.props?.scale ?? 1
    const defaultW = s.type === 'note' ? (is2x ? 380 : 200) * scale : 200
    const defaultH = s.type === 'note' ? 200 * scale : 200
    const w = s.props?.w || defaultW
    const h = s.props?.h || defaultH

    if (s.type === 'frame') {
      const name = s.props?.name || ''
      // Small, thin, unobtrusive frame outline matching true zoomed-out canvas look (no loud dotted line)
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${isDark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.015)'}" stroke="${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.09)'}" stroke-width="1" vector-effect="non-scaling-stroke"/>`
      if (name && w >= 450) {
        // Restrained font size proportional to both frame and canvas so titles never overpower or clash
        const fontSize = Math.min(Math.max(Math.round(width * 0.008), 14), Math.round(w * 0.022))
        const maxChars = Math.max(Math.floor((w - 30) / Math.max(fontSize * 0.58, 1)), 6)
        const truncatedName = name.length > maxChars ? name.slice(0, Math.max(maxChars - 1, 1)) + '…' : name
        elements += `<text x="${x + 12}" y="${y - Math.max(Math.round(fontSize * 0.35), 5)}" font-family="system-ui, -apple-system, sans-serif" font-size="${fontSize}" font-weight="500" fill="${isDark ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.38)'}">${escapeXml(truncatedName)}</text>`
      }
    } else if (s.type === 'image') {
      const assetSrc = assetsMap && s.props?.assetId ? assetsMap[s.props.assetId]?.props?.src : ''
      const src = s.meta?.stillSrc || s.meta?.originalSrc || s.props?.src || assetSrc || ''
      if (src && (src.startsWith('data:image/') || src.startsWith('/api/asset'))) {
        elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#f2ede4" stroke="#dbd4c4" stroke-width="1"/>`
        elements += `<image href="${escapeXml(src)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`
      } else {
        const cardFill = isDark ? '#232220' : '#f2ede4'
        const cardStroke = isDark ? '#3f3c37' : '#dbd4c4'
        const iconColor = isDark ? '#71717a' : '#a8a29e'
        const cx = x + w / 2
        const cy = y + h / 2
        const iconR = Math.min(w, h, 80) * 0.25
        elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${cardFill}" stroke="${cardStroke}" stroke-width="1.5"/>`
        elements += `<circle cx="${cx}" cy="${cy}" r="${iconR}" fill="none" stroke="${iconColor}" stroke-width="2" opacity="0.45"/>`
        elements += `<path d="M${cx - iconR * 0.7} ${cy + iconR * 0.5} L${cx - iconR * 0.1} ${cy - iconR * 0.3} L${cx + iconR * 0.4} ${cy + iconR * 0.2} L${cx + iconR * 0.7} ${cy - iconR * 0.1} L${cx + iconR * 0.9} ${cy + iconR * 0.5} Z" fill="${iconColor}" opacity="0.35"/>`
      }
    } else if (s.type === 'note') {
      const text = (s.props?.text || '').slice(0, 40)
      const noteColor = s.props?.color
      let noteBg = '#fef08a'
      let noteStroke = '#eab308'
      if (noteColor === 'blue') { noteBg = '#bae6fd'; noteStroke = '#38bdf8' }
      else if (noteColor === 'green') { noteBg = '#bbf7d0'; noteStroke = '#4ade80' }
      else if (noteColor === 'red' || noteColor === 'rose') { noteBg = '#fecdd3'; noteStroke = '#fb7185' }
      else if (noteColor === 'orange') { noteBg = '#fed7aa'; noteStroke = '#fb923c' }
      else if (noteColor === 'violet' || noteColor === 'purple') { noteBg = '#e9d5ff'; noteStroke = '#c084fc' }
      else if (noteColor === 'grey' || noteColor === 'gray') { noteBg = '#f3f4f6'; noteStroke = '#9ca3af' }
      const fontSize = Math.max(Math.round(w * 0.10), 16)
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${noteBg}" stroke="${noteStroke}" stroke-width="1.5" />`
      if (text) {
        elements += `<text x="${x + 12}" y="${y + fontSize + 10}" font-family="sans-serif" font-size="${fontSize}" font-weight="500" fill="#1e293b">${escapeXml(text)}</text>`
      }
    } else if (s.type === 'text') {
      const text = (s.props?.text || '').slice(0, 36)
      if (text) {
        const color = isDark ? 'rgba(255,255,255,0.70)' : 'rgba(26,24,21,0.70)'
        const fontSize = Math.max(Math.round(width * 0.010), 14)
        elements += `<text x="${x}" y="${y + fontSize}" font-family="system-ui, sans-serif" font-size="${fontSize}" font-weight="500" fill="${color}">${escapeXml(text)}</text>`
      }
    } else if (s.type === 'bookmark') {
      const titleText = s.props?.title || s.props?.url || ''
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${isDark ? '#262626' : '#ffffff'}" stroke="${isDark ? '#404040' : '#e5dfd0'}" stroke-width="1.5" />`
      elements += `<text x="${x + 12}" y="${y + 24}" font-family="sans-serif" font-size="14" font-weight="600" fill="${isDark ? '#93c5fd' : '#2563eb'}">${escapeXml(titleText.slice(0, 30))}</text>`
    } else if (s.type === 'geo') {
      const geoType = s.props?.geo || 'rectangle'
      const fill = s.props?.fill === 'solid' ? (isDark ? '#334155' : '#e2e8f0') : isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)'
      const stroke = isDark ? '#64748b' : '#94a3b8'
      if (geoType === 'ellipse' || geoType === 'circle') {
        elements += `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
      } else {
        elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${finalMinX} ${finalMinY} ${width} ${height}" width="340" height="${Math.round((340 * height) / width)}"><rect x="${finalMinX}" y="${finalMinY}" width="${width}" height="${height}" fill="${bg}" />${elements}</svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

function processDirectory(baseDir) {
  if (!fs.existsSync(baseDir)) return
  const files = []
  function walk(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      if (ent.name === '.backups' || ent.name === '.trash') continue
      const fp = path.join(d, ent.name)
      if (ent.isDirectory()) walk(fp)
      else if (ent.name.endsWith('.parchment')) files.push(fp)
    }
  }
  walk(baseDir)

  console.log(`Processing ${files.length} boards in ${baseDir}...`)
  for (const fp of files) {
    try {
      const raw = fs.readFileSync(fp, 'utf8')
      const data = JSON.parse(raw)
      const store = data.snapshot?.document?.store || {}
      const shapes = Object.values(store).filter((r) => r.typeName === 'shape')
      const assetRecs = Object.values(store).filter((r) => r.typeName === 'asset')
      const assetsMap = {}
      for (const a of assetRecs) {
        if (a.id) assetsMap[a.id] = a
      }

      if (shapes.length > 0) {
        const isDark = data.boardBackground === 'pure-black' || data.boardBackground === 'blueprint' || data.boardBackground === 'warm-charcoal'
        const newThumb = generateSvgThumbnail(shapes, assetsMap, isDark)
        if (newThumb) {
          data.thumbnail = newThumb
          fs.writeFileSync(fp, JSON.stringify(data, null, 2), 'utf8')
          console.log(`✔ Regenerated thumbnail for: ${path.basename(fp)}`)
        }
      }
    } catch (err) {
      console.error(`Error on ${fp}:`, err.message)
    }
  }
}

// 1. Process active user boards in Documents/Parchment
const userDocsDir = path.join(process.env.USERPROFILE || '', 'Documents', 'Parchment')
processDirectory(userDocsDir)

// 2. Process boards-seed in repository
const seedDir = path.join(rootDir, 'boards-seed')
processDirectory(seedDir)

console.log('Finished thumbnail regeneration!')
