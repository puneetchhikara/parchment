import { type Editor, type TLShapeId, type TLShape, exportAs } from 'tldraw'
import type { ParchmentBoardData } from '../types/parchment'
import { inlineLocalAssetsForExport } from './assetStorage'
import { BOARD_BACKGROUNDS, setBoardBackground, type BoardBackgroundId } from './boardBackgroundManager'
import { getUniqueBoardTitle, saveBoardToSpace } from './spacesManager'

const STORAGE_KEY = 'parchment_active_board_v1'
const TITLE_STORAGE_KEY = 'parchment_active_title_v1'

/**
 * Sanitizes snapshots before loading into tldraw to prevent schema crashes
 * (Enforces that all asset IDs strictly start with 'asset:', repairing any legacy 'shape:' IDs)
 */
export function sanitizeSnapshot(snapshot: any): any {
  if (!snapshot || typeof snapshot !== 'object') return snapshot

  try {
    const rawStore = snapshot.document?.store || snapshot.store
    if (rawStore && typeof rawStore === 'object') {
      const fixedStore: Record<string, any> = {}
      for (const [key, val] of Object.entries(rawStore)) {
        if (!val || typeof val !== 'object') continue
        const rec = { ...(val as any) }

        // Filter out any corrupt or broken error shapes
        if (rec.typeName === 'shape' && (rec.type === 'error' || rec.type === 'unknown')) {
          continue
        }

        // Strip legacy decorative rotated template stickers from existing saved boards
        if (
          rec.typeName === 'shape' &&
          rec.type === 'note' &&
          (rec.meta?.templateRole === 'sticker' || rec.meta?.sticker === true)
        ) {
          continue
        }

        // Fix asset records: must have id starting with 'asset:'
        if (rec.typeName === 'asset') {
          let fixedId = rec.id || key
          if (typeof fixedId === 'string' && !fixedId.startsWith('asset:')) {
            fixedId = fixedId.replace(/^shape:(asset:)?/, 'asset:')
            if (!fixedId.startsWith('asset:')) {
              fixedId = `asset:${fixedId}`
            }
            rec.id = fixedId
          }
          fixedStore[rec.id || key] = rec
          continue
        }

        // Fix shape records with assetId props (bookmark, image, etc.)
        if (rec.typeName === 'shape' && rec.props && typeof rec.props.assetId === 'string') {
          if (!rec.props.assetId.startsWith('asset:')) {
            let fixedAssetId = rec.props.assetId.replace(/^shape:(asset:)?/, 'asset:')
            if (!fixedAssetId.startsWith('asset:')) {
              fixedAssetId = `asset:${fixedAssetId}`
            }
            rec.props = {
              ...rec.props,
              assetId: fixedAssetId,
            }
          }
        }

        fixedStore[key] = rec
      }

      // Auto-heal missing asset records: ensure every shape with an assetId has an asset in fixedStore
      for (const rec of Object.values(fixedStore)) {
        if (rec && rec.typeName === 'shape' && rec.props && rec.props.assetId) {
          const aid = rec.props.assetId
          if (!fixedStore[aid]) {
            const meta = rec.meta || {}
            const src = meta.originalSrc || meta.stillSrc || rec.props.src || rec.props.url
            if (src) {
              const isGif = !!meta.isGif
              fixedStore[aid] = {
                id: aid,
                typeName: 'asset',
                type: 'image',
                props: {
                  name: meta.brandName || meta.gifTitle || (isGif ? 'Animated GIF' : 'Photo'),
                  src,
                  w: rec.props.w || 400,
                  h: rec.props.h || 300,
                  mimeType: isGif ? 'image/gif' : 'image/jpeg',
                  isAnimated: isGif,
                },
                meta: {},
              }
            }
          }
        }

        // Schema-compliance repair for all standard shape props to prevent tldraw load crashes
        if (rec && rec.typeName === 'shape') {
          rec.props = rec.props || {}
          if (rec.type === 'frame') {
            rec.props = {
              w: rec.props.w || 300,
              h: rec.props.h || 200,
              name: rec.props.name || 'Frame',
              color: rec.props.color || 'black',
              ...rec.props,
            }
          }

          // Auto-migrate legacy geo stickies into native note shapes for full scaling and editing
          if (rec.type === 'geo' && (rec.meta?.isSticky || rec.meta?.originalFill)) {
            const w = rec.props?.w || 200
            const is2x = w > 300
            const scale = is2x ? Math.round((w / 380) * 100) / 100 : Math.round((w / 200) * 100) / 100

            rec.type = 'note'
            rec.props = {
              color: rec.props?.color || 'yellow',
              size: rec.props?.size || 'm',
              font: rec.props?.font || 'draw',
              align: rec.props?.align || 'middle',
              verticalAlign: rec.props?.verticalAlign || 'middle',
              growY: rec.props?.growY ?? 0,
              fontSizeAdjustment: 0,
              url: rec.props?.url || '',
              scale: Math.max(0.2, scale || 1),
              richText: rec.props?.richText || {
                type: 'doc',
                content: [{ type: 'paragraph', content: rec.props?.text ? [{ type: 'text', text: rec.props.text }] : [] }],
              },
            }
            rec.meta = {
              ...rec.meta,
              isSticky: true,
              aspect: is2x ? '2x' : '1x',
            }
          }

          if (rec.type === 'note') {
            const rawAlign = rec.props.align || 'middle'
            const validAlign = rawAlign === 'left' ? 'start' : rawAlign === 'right' ? 'end' : rawAlign === 'center' ? 'middle' : ['start', 'middle', 'end'].includes(rawAlign) ? rawAlign : 'middle'
            const rawVAlign = rec.props.verticalAlign || 'middle'
            const validVAlign = rawVAlign === 'top' ? 'start' : rawVAlign === 'bottom' ? 'end' : rawVAlign === 'middle' ? 'middle' : ['start', 'middle', 'end'].includes(rawVAlign) ? rawVAlign : 'middle'

            rec.props = {
              color: rec.props.color || 'yellow',
              labelColor: rec.props.labelColor || 'black',
              size: rec.props.size || 'm',
              font: rec.props.font || 'draw',
              fontSizeAdjustment: rec.props.fontSizeAdjustment ?? 0,
              growY: rec.props.growY ?? 0,
              url: rec.props.url || '',
              scale: rec.props.scale ?? 1,
              richText: rec.props.richText || { type: 'doc', content: [{ type: 'paragraph' }] },
              ...rec.props,
              align: validAlign,
              verticalAlign: validVAlign,
            }
          } else if (rec.type === 'image') {
            rec.props = {
              w: rec.props.w || 200,
              h: rec.props.h || 200,
              playing: rec.props.playing ?? true,
              url: rec.props.url || '',
              assetId: rec.props.assetId || '',
              crop: rec.props.crop ?? null,
              flipX: rec.props.flipX ?? false,
              flipY: rec.props.flipY ?? false,
              altText: rec.props.altText || '',
              ...rec.props,
            }
          } else if (rec.type === 'bookmark') {
            rec.props = {
              w: rec.props.w || 300,
              h: rec.props.h || 320,
              assetId: rec.props.assetId || '',
              url: rec.props.url || '',
              ...rec.props,
            }
          } else if (rec.type === 'text') {
            const rawAlign = rec.props.textAlign || rec.props.align || 'start'
            const validAlign = rawAlign === 'left' ? 'start' : rawAlign === 'right' ? 'end' : rawAlign === 'center' ? 'middle' : ['start', 'middle', 'end'].includes(rawAlign) ? rawAlign : 'start'

            rec.props = {
              color: rec.props.color || 'black',
              size: rec.props.size || 'm',
              font: rec.props.font || 'draw',
              w: rec.props.w || 200,
              richText: rec.props.richText || { type: 'doc', content: [{ type: 'paragraph' }] },
              scale: rec.props.scale ?? 1,
              autoSize: rec.props.autoSize ?? false,
              ...rec.props,
              textAlign: validAlign,
            }
          } else if (rec.type === 'geo') {
            const rawAlign = rec.props.align || 'middle'
            const validAlign = rawAlign === 'left' ? 'start' : rawAlign === 'right' ? 'end' : rawAlign === 'center' ? 'middle' : ['start', 'middle', 'end'].includes(rawAlign) ? rawAlign : 'middle'
            const rawVAlign = rec.props.verticalAlign || 'middle'
            const validVAlign = rawVAlign === 'top' ? 'start' : rawVAlign === 'bottom' ? 'end' : rawVAlign === 'middle' ? 'middle' : ['start', 'middle', 'end'].includes(rawVAlign) ? rawVAlign : 'middle'

            rec.props = {
              geo: rec.props.geo || 'rectangle',
              dash: rec.props.dash || 'draw',
              url: rec.props.url || '',
              w: rec.props.w || 150,
              h: rec.props.h || 80,
              growY: rec.props.growY ?? 0,
              scale: rec.props.scale ?? 1,
              labelColor: rec.props.labelColor || 'black',
              color: rec.props.color || 'black',
              fill: rec.props.fill || 'semi',
              size: rec.props.size || 'm',
              font: rec.props.font || 'draw',
              richText: rec.props.richText || { type: 'doc', content: [{ type: 'paragraph' }] },
              ...rec.props,
              align: validAlign,
              verticalAlign: validVAlign,
            }
          }
        }
      }

      if (snapshot.document) {
        if (!snapshot.document.schema) {
          snapshot.document.schema = {
            schemaVersion: 2,
            sequences: {
              "com.tldraw.store": 4,
              "com.tldraw.asset": 1,
              "com.tldraw.camera": 1,
              "com.tldraw.document": 2,
              "com.tldraw.instance": 25,
              "com.tldraw.instance_page_state": 5,
              "com.tldraw.page": 1,
              "com.tldraw.instance_presence": 6,
              "com.tldraw.pointer": 1,
              "com.tldraw.shape": 4,
              "com.tldraw.asset.bookmark": 2,
              "com.tldraw.asset.image": 5,
              "com.tldraw.asset.video": 5,
              "com.tldraw.shape.arrow": 6,
              "com.tldraw.shape.bookmark": 2,
              "com.tldraw.shape.draw": 2,
              "com.tldraw.shape.embed": 4,
              "com.tldraw.shape.frame": 1,
              "com.tldraw.shape.geo": 10,
              "com.tldraw.shape.group": 0,
              "com.tldraw.shape.highlight": 1,
              "com.tldraw.shape.image": 5,
              "com.tldraw.shape.line": 5,
              "com.tldraw.shape.note": 9,
              "com.tldraw.shape.table": 0,
              "com.tldraw.shape.text": 3,
              "com.tldraw.shape.video": 4,
              "com.tldraw.binding.arrow": 1
            }
          }
        }
      }

      if (snapshot.document && snapshot.document.store) {
        snapshot.document.store = fixedStore
      } else if (snapshot.store) {
        snapshot.store = fixedStore
      }
    }
  } catch (err) {
    console.warn('Error during snapshot sanitization:', err)
  }

  return snapshot
}

function escapeXml(str: string): string {
  if (!str) return ''
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Generates an SVG thumbnail directly from a list of TLDraw shapes,
 * focusing on shapes within the camera viewport if available.
 */
export function generateSvgThumbnailFromShapes(
  shapes: any[],
  isDark = false,
  _camera?: { x: number; y: number; z: number },
  bgOverride?: string,
  assetsMap?: Record<string, any>
): string | null {
  if (!shapes || !Array.isArray(shapes) || shapes.length === 0) return null

  // Filter out giant banner title shapes that stretch the canvas needlessly
  const contentShapes = shapes.filter((s) => {
    if (s.id && s.id.includes('banner') && (s.props?.w || 0) > 4000) return false
    if ((s.props?.w || 0) > 5000 && (s.props?.h || 0) < 400) return false
    return true
  })
  const candidateShapes = contentShapes.length > 0 ? contentShapes : shapes

  // Compute bounding box across all shapes
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const s of candidateShapes) {
    const x = s.x || 0
    const y = s.y || 0
    const is2x = (s.meta as any)?.aspect === '2x'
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

  // Zoom-to-fit overall view: show all shapes and frames.
  // Only limit canvas if it's extraordinarily massive (> 20,000px wide or > 16,000px high)
  // to avoid shrinking shapes to an unrecognizable subpixel hairline sliver.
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

  // Calculate viewBox with comfortable 14% breathing space and normalize to 16:10
  const curW = Math.max(maxX - minX, 400)
  const curH = Math.max(maxY - minY, 240)
  const padX = curW * 0.14
  const padY = curH * 0.14
  let finalMinX = minX - padX
  let finalMinY = minY - padY
  let width = curW + padX * 2
  let height = curH + padY * 2

  const targetRatio = 1.6
  if (width / height > targetRatio) {
    const newH = width / targetRatio
    finalMinY -= (newH - height) / 2
    height = newH
  } else {
    const newW = height * targetRatio
    finalMinX -= (newW - width) / 2
    width = newW
  }

  finalMinX = Math.round(finalMinX)
  finalMinY = Math.round(finalMinY)
  width = Math.round(width)
  height = Math.round(height)
  const bg = bgOverride || (isDark ? '#141417' : '#ffffff')

  // Render shapes (cap to 120 so rich multi-frame boards show complete artwork while keeping SVG under 40KB)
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
    const is2x = (s.meta as any)?.aspect === '2x'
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

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${finalMinX} ${finalMinY} ${width} ${height}" width="480" height="300" preserveAspectRatio="xMidYMid meet"><rect x="${finalMinX}" y="${finalMinY}" width="${width}" height="${height}" fill="${bg}" />${elements}</svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

/**
 * Captures a lightweight base64 WebP thumbnail of the current board canvas.
 * Renders an immersive, zoomed-out overview so the full board is recognized.
 */
export async function generateBoardThumbnail(editor: Editor): Promise<string | null> {
  try {
    const allShapeIds = Array.from(editor.getCurrentPageShapeIds()) as TLShapeId[]
    if (allShapeIds.length === 0) return null

    // Zoom-to-fit board capture: select shapes across the entire board overview
    // Exclude giant title banners that stretch bounds unnecessarily
    const contentShapeIds = allShapeIds.filter((id) => {
      const s = editor.getShape(id)
      if (!s) return false
      if ((s.meta as any)?.templateRole === 'sticker' || (s.meta as any)?.sticker === true) {
        return false
      }
      const w = (s.props as any)?.w || 0
      const h = (s.props as any)?.h || 0
      if (w > 5000 && h < 400) return false
      return true
    })
    const candidateIds = contentShapeIds.length > 0 ? contentShapeIds : allShapeIds

    // Compute board bounds
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const id of candidateIds) {
      const bounds = editor.getShapePageBounds(id)
      if (!bounds) continue
      minX = Math.min(minX, bounds.minX)
      minY = Math.min(minY, bounds.minY)
      maxX = Math.max(maxX, bounds.maxX)
      maxY = Math.max(maxY, bounds.maxY)
    }

    const spanX = maxX - minX
    const spanY = maxY - minY
    let targetShapeIds = candidateIds

    // If board is extraordinarily massive (> 22000px wide), limit to the primary cluster
    // so shapes remain clear and recognizable
    if ((spanX > 22000 || spanY > 18000) && (spanX > 4500 || spanY > 3500)) {
      const frames = candidateIds
        .map((id) => editor.getShape(id))
        .filter((s): s is TLShape => !!s && s.type === 'frame')
      if (frames.length > 0) {
        frames.sort((a, b) => a.x - b.x)
        const firstF = frames[0]
        const clusterFx = firstF.x
        const clusterFy = firstF.y
        const maxClusterW = 18000
        const maxClusterH = 14000
        targetShapeIds = candidateIds.filter((id) => {
          const s = editor.getShape(id)
          if (!s) return false
          return (
            s.x >= clusterFx - 200 &&
            s.x <= clusterFx + maxClusterW + 200 &&
            s.y >= clusterFy - 200 &&
            s.y <= clusterFy + maxClusterH + 200
          )
        })
      }
    }

    // Limit to top 160 shapes for fast export
    if (targetShapeIds.length > 160) {
      targetShapeIds = targetShapeIds.slice(0, 160)
    }

    // Calculate zoom-to-fit scale and proportional padding so full board extent fits cleanly
    const boardSpan = Math.max(spanX, spanY, 600)
    const pad = Math.max(48, Math.round(Math.max(spanX, spanY, 400) * 0.08))
    const fitScale = Math.min(0.5, Math.max(0.06, 720 / boardSpan))

    // 1. Try tldraw's native toImage for high-fidelity, real-image WebP thumbnail
    try {
      const imgRes = await editor.toImage(targetShapeIds, {
        format: 'webp',
        scale: fitScale,
        background: true,
        padding: pad,
      })
      if (imgRes && imgRes.blob) {
        return await new Promise<string | null>((resolve) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve((reader.result as string) || null)
          reader.onerror = () => resolve(null)
          reader.readAsDataURL(imgRes.blob)
        })
      }
    } catch (err) {
      console.warn('editor.toImage thumbnail fallback to SVG:', err)
    }

    // 2. Generate SVG representation of shapes as fallback
    const svgRes = await editor.getSvgString(targetShapeIds, {
      background: true,
      scale: fitScale,
    })

    if (!svgRes || !svgRes.svg) return null

    const svgFallback = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgRes.svg)

    return await new Promise<string | null>((resolve) => {
      const img = new Image()
      const svgBlob = new Blob([svgRes.svg], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(svgBlob)

      let settled = false
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true
          URL.revokeObjectURL(url)
          resolve(svgFallback)
        }
      }, 350)

      img.onload = () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        try {
          const targetW = 340
          const imgW = img.width || 340
          const imgH = img.height || 190
          const aspect = imgH / imgW
          // Bound thumbnail height to keep card visually balanced (between 160px and 220px)
          const targetH = Math.round(targetW * Math.min(Math.max(aspect, 0.45), 0.75))

          const canvas = document.createElement('canvas')
          canvas.width = targetW
          canvas.height = targetH
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            URL.revokeObjectURL(url)
            resolve(svgFallback)
            return
          }

          let activeBoardBgId = ''
          try {
            activeBoardBgId = localStorage.getItem('parchment_board_background') || ''
          } catch {}
          const isDarkPreset = activeBoardBgId === 'pure-black' || activeBoardBgId === 'blueprint' || activeBoardBgId === 'warm-charcoal'

          let canvasBgFill = '#faf9f6' // Default clean off-white warm paper
          if (activeBoardBgId === 'pure-black') canvasBgFill = '#000000'
          else if (activeBoardBgId === 'blueprint') canvasBgFill = '#0e2b48'
          else if (activeBoardBgId === 'warm-charcoal') canvasBgFill = '#181816'
          else if (activeBoardBgId === 'graph-green') canvasBgFill = '#edf6ee'
          else if (activeBoardBgId === 'pure-white') canvasBgFill = '#ffffff'
          else if (isDarkPreset) canvasBgFill = '#141416'

          ctx.fillStyle = canvasBgFill
          ctx.fillRect(0, 0, targetW, targetH)

          // Center contained image and zoom out around 30% to reveal the full picture
          const imgRatio = imgW / imgH
          const canvasRatio = targetW / targetH
          let drawW = targetW
          let drawH = targetH

          if (imgRatio > canvasRatio) {
            drawW = targetW
            drawH = targetW / imgRatio
          } else {
            drawH = targetH
            drawW = targetH * imgRatio
          }

          // Scale down by 30% (zoom out to 0.70)
          const zoomScale = 0.70
          drawW *= zoomScale
          drawH *= zoomScale
          const drawX = (targetW - drawW) / 2
          const drawY = (targetH - drawH) / 2

          ctx.drawImage(img, drawX, drawY, drawW, drawH)
          URL.revokeObjectURL(url)

          // Export as low-resolution base64 WebP (~10-20KB) with JPEG fallback
          let dataUrl = canvas.toDataURL('image/webp', 0.75)
          if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.75)
          }
          resolve(dataUrl)
        } catch {
          URL.revokeObjectURL(url)
          resolve(svgFallback)
        }
      }

      img.onerror = () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        URL.revokeObjectURL(url)
        resolve(svgFallback)
      }

      img.src = url
    })
  } catch (err) {
    console.warn('Could not generate board thumbnail:', err)
    return null
  }
}

/**
 * Saves board snapshot and title to localStorage
 */
export function saveBoardToLocalStorage(editor: Editor, title: string) {
  try {
    const snapshot = sanitizeSnapshot(editor.getSnapshot())
    const data: ParchmentBoardData = {
      version: '1.0.0',
      title,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      snapshot,
      metadata: {
        isOffline: true,
      },
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    localStorage.setItem(TITLE_STORAGE_KEY, title)
  } catch (err) {
    console.warn('Could not auto-save to localStorage:', err)
  }
}

/**
 * Loads board from localStorage
 */
export function loadBoardFromLocalStorage(): { title: string; snapshot: any } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data: ParchmentBoardData = JSON.parse(raw)
    return {
      title: data.title || 'Untitled Parchment 1',
      snapshot: data.snapshot ? sanitizeSnapshot(data.snapshot) : null,
    }
  } catch (err) {
    console.error('Error loading board from localStorage:', err)
    return null
  }
}

/**
 * Downloads current board as a local `.parchment` file
 */
export async function exportBoardAsFile(editor: Editor, title: string) {
  const rawSnapshot = editor.getSnapshot()
  const snapshot = await inlineLocalAssetsForExport(rawSnapshot)
  const data: ParchmentBoardData = {
    version: '1.0.0',
    title,
    updatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    snapshot,
    metadata: {
      isOffline: true,
      author: 'Parchment User',
    },
  }

  const json = JSON.stringify(data, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const safeTitle = title.replace(/[^a-zA-Z0-9_\- ]/g, '_').trim() || 'parchment-board'
  
  const a = document.createElement('a')
  a.href = url
  a.download = `${safeTitle}.parchment`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Reads a local `.parchment` or `.json` file, restores assets/background/snapshot,
 * and saves it into `Documents/Parchment/<space>/` as a real board file.
 */
export async function loadBoardFromFile(
  file: File,
  editor: Editor,
  targetSpace = 'Personal'
): Promise<string> {
  const text = await file.text()
  const data = JSON.parse(text)

  const snapshot = data.snapshot || data
  const rawTitle = (data.title || file.name.replace(/\.(parchment|json)$/i, '')).trim() || 'Imported Board'

  if (data.assets && Array.isArray(data.assets) && data.assets.length > 0) {
    try {
      editor.createAssets(data.assets)
    } catch {}
  }

  // If it's a raw tldraw snapshot format
  if (snapshot) {
    editor.loadSnapshot(sanitizeSnapshot(snapshot))
    setTimeout(() => {
      editor.zoomToFit({ animation: { duration: 300 } })
    }, 100)
  }

  const rawBg = data.boardBackground || data.snapshot?.boardBackground
  const validBg: BoardBackgroundId = BOARD_BACKGROUNDS.some((b) => b.id === rawBg)
    ? (rawBg as BoardBackgroundId)
    : 'warm-paper'
  setBoardBackground(validBg, true)

  const uniqueTitle = await getUniqueBoardTitle(targetSpace, rawTitle)
  try {
    await saveBoardToSpace(
      targetSpace,
      uniqueTitle,
      {
        title: uniqueTitle,
        space: targetSpace,
        shapes: editor.getCurrentPageShapes(),
        assets: editor.getAssets(),
        snapshot: sanitizeSnapshot(editor.getSnapshot()),
        boardBackground: validBg,
        updatedAt: new Date().toISOString(),
        thumbnail: null,
      },
      null
    )
  } catch {}

  saveBoardToLocalStorage(editor, uniqueTitle)
  return uniqueTitle
}

/**
 * Exports the canvas as an image (PNG or SVG) using tldraw's exportAs
 */
export async function exportBoardAsImage(editor: Editor, format: 'png' | 'svg' = 'png') {
  const shapeIds = Array.from(editor.getCurrentPageShapeIds()) as TLShapeId[]
  if (shapeIds.length === 0) {
    alert('Canvas is empty. Add some shapes before exporting!')
    return
  }

  try {
    await exportAs(editor, shapeIds, {
      format,
      name: `parchment-export`,
    })
  } catch (err) {
    console.error('Export error:', err)
  }
}

/**
 * Exports the canvas as a vector PDF via styled print-to-PDF frame
 */
export async function exportBoardAsPdf(editor: Editor, title: string) {
  const shapeIds = Array.from(editor.getCurrentPageShapeIds()) as TLShapeId[]
  if (shapeIds.length === 0) {
    alert('Canvas is empty. Add some shapes before exporting!')
    return
  }

  try {
    const svgData = await editor.getSvgString(shapeIds, {
      background: true,
      scale: 1,
    })
    if (!svgData || !svgData.svg) {
      alert('Failed to generate export vector.')
      return
    }

    const safeTitle = title.replace(/[^a-zA-Z0-9_\- ]/g, '_').trim() || 'parchment-board'

    // Create a temporary hidden iframe for print-to-PDF
    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    document.body.appendChild(iframe)

    const doc = iframe.contentWindow?.document
    if (!doc) {
      document.body.removeChild(iframe)
      return
    }

    doc.open()
    doc.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <title>${safeTitle}</title>
    <style>
      @page {
        size: auto;
        margin: 12mm;
      }
      body {
        margin: 0;
        padding: 0;
        display: flex;
        justify-content: center;
        align-items: center;
        background: #ffffff;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      svg {
        max-width: 100%;
        height: auto;
        display: block;
      }
    </style>
  </head>
  <body>
    ${svgData.svg}
  </body>
</html>`)
    doc.close()

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
      } catch (e) {
        console.error('Print PDF error:', e)
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) {
            document.body.removeChild(iframe)
          }
        }, 1500)
      }
    }, 250)
  } catch (err) {
    console.error('PDF export error:', err)
  }
}

