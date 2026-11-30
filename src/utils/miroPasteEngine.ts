import {
  AssetRecordType,
  createShapeId,
  getHashForString,
  type Editor,
  type TLShapeId,
} from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import {
  mapMiroColorToTldraw,
  convertMiroItemsToTldraw,
  resolveMiroExactColor,
  getContrastTextColor,
} from './miroConverter'
import { isValidUrl, normalizeUrlCandidate, resolveLinkMetadata } from './linkPreviewEngine'
import { triggerParchmentToast } from './parchmentClipboard'

/**
 * Creates an image asset & shape from a data URL or image source URL.
 * Robust cross-origin handling without CORS rejection and with timeout safety.
 */
export async function createParchmentImageShape(
  editor: Editor,
  src: string,
  fileName = 'Pasted Image',
  mimeType = 'image/png',
  center?: { x: number; y: number },
  options?: {
    parentId?: TLShapeId
    overrideW?: number
    overrideH?: number
    targetX?: number
    targetY?: number
  }
): Promise<{ assetId: string; shapeId: TLShapeId } | null> {
  const c = center || editor.getViewportPageBounds().center

  try {
    // Resolve image dimensions with fallback timeout (never abort on CDN CORS)
    const { w, h } = await new Promise<{ w: number; h: number }>((resolve) => {
      if (options?.overrideW && options?.overrideH) {
        return resolve({ w: options.overrideW, h: options.overrideH })
      }

      const img = new Image()
      let resolved = false

      const finish = (width: number, height: number) => {
        if (resolved) return
        resolved = true
        const maxDimension = 680
        let fw = width || 480
        let fh = height || 360
        if (fw > maxDimension || fh > maxDimension) {
          const ratio = Math.min(maxDimension / fw, maxDimension / fh)
          fw = Math.round(fw * ratio)
          fh = Math.round(fh * ratio)
        }
        resolve({ w: Math.max(fw, 100), h: Math.max(fh, 80) })
      }

      // Safety timeout: if loading is slow or restricted, use sensible defaults
      const timer = setTimeout(() => {
        finish(480, 360)
      }, 1000)

      img.onload = () => {
        clearTimeout(timer)
        finish(img.naturalWidth, img.naturalHeight)
      }

      img.onerror = () => {
        clearTimeout(timer)
        finish(480, 360)
      }

      // Notice: Do NOT set img.crossOrigin = 'anonymous' as it causes CORS failures on Miro/CDN image URLs
      img.src = src
    })

    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId as any,
        type: 'image',
        typeName: 'asset',
        props: {
          name: fileName,
          src,
          w,
          h,
          mimeType,
          isAnimated: mimeType === 'image/gif' || src.includes('.gif'),
        },
        meta: {},
      },
    ])

    const shapeId = createShapeId()
    const posX = options?.targetX !== undefined ? options.targetX : c.x - w / 2
    const posY = options?.targetY !== undefined ? options.targetY : c.y - h / 2

    const shapeRecord: any = {
      id: shapeId as any,
      type: 'image',
      x: posX,
      y: posY,
      props: {
        assetId: assetId as any,
        w,
        h,
      },
    }

    // Only assign parentId if explicitly provided to avoid tldraw schema validation error
    if (options?.parentId) {
      shapeRecord.parentId = options.parentId
    }

    editor.createShapes([shapeRecord])
    return { assetId: assetId as any, shapeId }
  } catch (err) {
    console.error('createParchmentImageShape failed:', err)
    return null
  }
}

/**
 * Creates a Bookmark Card from a web link / Miro board URL
 */
export async function createParchmentBookmarkCard(
  editor: Editor,
  url: string,
  center?: { x: number; y: number },
  overrideTitle?: string
): Promise<boolean> {
  const c = center || editor.getViewportPageBounds().center
  try {
    const meta = await resolveLinkMetadata(url)
    if (overrideTitle) {
      meta.title = overrideTitle
    }
    const safeUrl = meta.url || url
    const assetId = AssetRecordType.createId(getHashForString(safeUrl))
    const shapeId = createShapeId()

    editor.run(() => {
      // 1. Create asset if not existing yet
      if (!editor.getAsset(assetId as any)) {
        editor.createAssets([
          {
            id: assetId as any,
            type: 'bookmark',
            typeName: 'asset',
            props: {
              title: String(meta.title || meta.domain || 'Web Link'),
              description: String(meta.description || ''),
              image: String(meta.image || ''),
              favicon: String(meta.favicon || ''),
              src: safeUrl,
            },
            meta: {
              domain: String(meta.domain || 'web'),
            },
          },
        ])
      }

      // 2. Create shape (omit undefined meta keys for strict tldraw JsonObject validation)
      editor.createShapes([
        {
          id: shapeId as any,
          type: 'bookmark',
          x: c.x - 170,
          y: c.y - 150,
          props: {
            assetId: assetId as any,
            url: safeUrl,
            w: 340,
            h: 300,
          },
          meta: meta.isVideo ? { isVideo: true } : {},
        },
      ])

      editor.bringToFront([shapeId])
      editor.setCurrentTool('select')
      editor.select(shapeId)
    })

    return true
  } catch (err) {
    console.warn('Failed creating bookmark preview on paste:', err)
    return false
  }
}

/**
 * Creates native Parchment Table shape from an HTML Table Element
 */
export function createParchmentTableFromHtml(
  editor: Editor,
  tableEl: HTMLTableElement,
  center?: { x: number; y: number }
): boolean {
  const c = center || editor.getViewportPageBounds().center
  const rows = Array.from(tableEl.querySelectorAll('tr'))
  if (!rows.length) return false

  const data: string[][] = []
  let maxCols = 0

  for (const tr of rows) {
    const cells = Array.from(tr.querySelectorAll('td, th'))
    const rowValues = cells.map((cell) => (cell.textContent || '').trim())
    if (rowValues.length > maxCols) maxCols = rowValues.length
    data.push(rowValues)
  }

  if (!data.length || maxCols === 0) return false

  const normalizedData = data.map((row) => {
    while (row.length < maxCols) row.push('')
    return row
  })

  const shapeId = createShapeId()
  const tableW = Math.max(maxCols * 120, 360)
  const tableH = Math.max(normalizedData.length * 40 + 40, 160)

  editor.createShapes([
    {
      id: shapeId as any,
      type: 'table',
      x: c.x - tableW / 2,
      y: c.y - tableH / 2,
      props: {
        w: tableW,
        h: tableH,
        rows: normalizedData.length,
        cols: maxCols,
        data: normalizedData,
        theme: 'white',
      },
    } as any,
  ])
  editor.select(shapeId)
  return true
}

/**
 * Extracts all valid image source URLs and dimensions from HTML Document
 */
function extractAllImagesFromHtml(
  doc: Document
): { src: string; w?: number; h?: number; alt?: string }[] {
  const images: { src: string; w?: number; h?: number; alt?: string }[] = []
  const seenSrc = new Set<string>()

  // 1. All <img> tags
  const imgEls = Array.from(doc.querySelectorAll('img'))
  for (const img of imgEls) {
    const src = img.getAttribute('src') || img.getAttribute('data-src') || ''
    const cls = (img.getAttribute('class') || '').toLowerCase()
    const w = parseInt(img.getAttribute('width') || '0', 10) || undefined
    const h = parseInt(img.getAttribute('height') || '0', 10) || undefined

    // Skip small UI icons, user avatars, emojis, tracking pixels
    if ((w && w < 32) || (h && h < 32)) continue
    if (cls.includes('avatar') || cls.includes('icon') || cls.includes('emoji')) continue

    if (
      src &&
      !seenSrc.has(src) &&
      (src.startsWith('data:image/') || src.startsWith('http') || src.startsWith('blob:'))
    ) {
      seenSrc.add(src)
      images.push({ src, w, h, alt: img.getAttribute('alt') || undefined })
    }
  }

  // 2. All [style*="background-image"]
  const bgEls = Array.from(doc.querySelectorAll('[style*="background-image"]'))
  for (const el of bgEls) {
    const style = el.getAttribute('style') || ''
    const match = style.match(/background-image:\s*url\(['"]?(.*?)['"]?\)/i)
    if (match && match[1] && !seenSrc.has(match[1])) {
      const src = match[1]
      if (src.startsWith('data:image/') || src.startsWith('http') || src.startsWith('blob:')) {
        seenSrc.add(src)
        images.push({ src })
      }
    }
  }

  // 3. SVG <image> tags
  const svgImages = Array.from(doc.querySelectorAll('image'))
  for (const svgImg of svgImages) {
    const href = svgImg.getAttribute('href') || svgImg.getAttribute('xlink:href') || ''
    if (
      href &&
      !seenSrc.has(href) &&
      (href.startsWith('data:image/') || href.startsWith('http') || href.startsWith('blob:'))
    ) {
      seenSrc.add(href)
      const w = parseInt(svgImg.getAttribute('width') || '0', 10) || undefined
      const h = parseInt(svgImg.getAttribute('height') || '0', 10) || undefined
      images.push({ src: href, w, h })
    }
  }

  return images
}

/**
 * Main Universal Paste Handler for Miro elements (Images, Frames, Sticky Notes, Boards, Tables)
 * Returns true if handled, false to allow native fallback.
 */
export async function handleMiroUniversalPaste(
  e: ClipboardEvent,
  editor: Editor
): Promise<boolean> {
  const clipboard = e.clipboardData
  if (!clipboard) return false

  const center = editor.getViewportPageBounds().center
  const htmlText = clipboard.getData('text/html') || ''
  const plainText = (clipboard.getData('text/plain') || '').trim()

  // 1. If internal Parchment/tldraw clipboard (contains data-tldraw), let tldraw restore shapes directly
  if (htmlText.includes('data-tldraw')) {
    return false
  }

  // 2. Direct Image Files & Blobs (from clipboard.items or clipboard.files)
  const items = Array.from(clipboard.items || [])
  const imageItem = items.find((i) => i.type.startsWith('image/'))
  if (imageItem) {
    const file = imageItem.getAsFile()
    if (file) {
      e.preventDefault()
      e.stopPropagation()
      const reader = new FileReader()
      reader.onload = async () => {
        try {
          const dataUrl = reader.result as string
          const res = await createParchmentImageShape(
            editor,
            dataUrl,
            file.name || 'Pasted Image',
            file.type,
            center
          )
          if (res) {
            editor.select(res.shapeId)
            triggerParchmentToast('Pasted image', '🖼️')
          }
        } catch (err) {
          console.error('Error pasting image file:', err)
        }
      }
      reader.readAsDataURL(file)
      return true
    }
  }

  const files = Array.from(clipboard.files || [])
  const imageFile = files.find((f) => f.type.startsWith('image/'))
  if (imageFile) {
    e.preventDefault()
    e.stopPropagation()
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const dataUrl = reader.result as string
        const res = await createParchmentImageShape(
          editor,
          dataUrl,
          imageFile.name || 'Pasted Image',
          imageFile.type,
          center
        )
        if (res) {
          editor.select(res.shapeId)
          triggerParchmentToast('Pasted image', '🖼️')
        }
      } catch (err) {
        console.error('Error pasting image file:', err)
      }
    }
    reader.readAsDataURL(imageFile)
    return true
  }

  // 3. Miro Structured Data / JSON Payload detection
  try {
    const miroJsonMatch =
      htmlText.match(/<!--\s*(\{.*"widgets".*\})\s*-->/s) ||
      htmlText.match(/data-widget-data=["'](\{.*?\})["']/s)
    if (miroJsonMatch && miroJsonMatch[1]) {
      const parsed = JSON.parse(miroJsonMatch[1])
      const widgets = parsed.widgets || parsed.items || (Array.isArray(parsed) ? parsed : null)
      if (widgets && Array.isArray(widgets) && widgets.length > 0) {
        e.preventDefault()
        e.stopPropagation()
        const shapes = convertMiroItemsToTldraw(widgets)
        if (shapes.length > 0) {
          editor.createShapes(shapes as any)
          editor.setSelectedShapes(shapes.map((s) => s.id!))
          triggerParchmentToast(`Imported ${shapes.length} elements from Miro`, '🟡')
          return true
        }
      }
    }
  } catch {}

  // 4. HTML Content Parsing
  if (htmlText) {
    const parser = new DOMParser()
    const doc = parser.parseFromString(htmlText, 'text/html')

    // 4a. Check for Miro Board Embed Iframes: <iframe src="https://miro.com/app/live-embed/...">
    const iframe = doc.querySelector('iframe')
    if (iframe && iframe.src && iframe.src.includes('miro.com')) {
      e.preventDefault()
      e.stopPropagation()
      await createParchmentBookmarkCard(editor, iframe.src, center, 'Miro Collaborative Board')
      triggerParchmentToast('Pasted Miro Board embed', '🟡')
      return true
    }

    // 4b. Check for HTML Table (Miro table, Excel, Google Sheets)
    const tableEl = doc.querySelector('table')
    if (tableEl && tableEl.querySelectorAll('tr').length > 0) {
      e.preventDefault()
      e.stopPropagation()
      const created = createParchmentTableFromHtml(editor, tableEl, center)
      if (created) {
        triggerParchmentToast('Pasted table from clipboard', '📊')
        return true
      }
    }

    // 4c. Check for Images in HTML (handles Miro Cmd+C on images and Frames containing images)
    const extractedImages = extractAllImagesFromHtml(doc)
    if (extractedImages.length > 0) {
      e.preventDefault()
      e.stopPropagation()

      // Determine frame title:
      // If plainText is short, non-URL text (e.g. "Industry Research"), or if frame element exists in doc
      const isPlainTitle =
        plainText &&
        !isValidUrl(plainText) &&
        plainText.length > 0 &&
        plainText.length < 90 &&
        !plainText.includes('\n')
      const frameTitle =
        (isPlainTitle ? plainText : '') ||
        doc.querySelector('.frame-title, [class*="frame-title"], [data-type="frame"], h1, h2, h3, header')
          ?.textContent?.trim() ||
        ''

      if (extractedImages.length > 1) {
        // Multiple images copied (e.g. "Industry Research" frame with 4 images)
        const imgW = 340
        const imgH = 260
        const gap = 20
        const padX = 24
        const padY = 56
        const totalW = padX * 2 + extractedImages.length * imgW + (extractedImages.length - 1) * gap
        const totalH = padY + imgH + 28
        const frameX = center.x - totalW / 2
        const frameY = center.y - totalH / 2

        if (frameTitle) {
          // Create Frame shape with original title
          const frameId = createShapeId()
          editor.createShapes([
            {
              id: frameId,
              type: 'frame',
              x: frameX,
              y: frameY,
              props: {
                name: frameTitle,
                w: totalW,
                h: totalH,
              },
            },
          ])

          // Create all child images inside the frame
          for (let i = 0; i < extractedImages.length; i++) {
            const img = extractedImages[i]
            const targetX = padX + i * (imgW + gap)
            const targetY = padY
            await createParchmentImageShape(
              editor,
              img.src,
              img.alt || `Image ${i + 1}`,
              'image/png',
              undefined,
              {
                parentId: frameId,
                targetX,
                targetY,
                overrideW: imgW,
                overrideH: imgH,
              }
            )
          }

          editor.select(frameId)
          triggerParchmentToast(
            `Pasted frame "${frameTitle}" with ${extractedImages.length} images from Miro`,
            '🖼️'
          )
          return true
        } else {
          // No frame title: arrange images horizontally side-by-side
          const createdShapeIds: TLShapeId[] = []
          for (let i = 0; i < extractedImages.length; i++) {
            const img = extractedImages[i]
            const targetX = center.x - totalW / 2 + i * (imgW + gap)
            const targetY = center.y - imgH / 2
            const res = await createParchmentImageShape(
              editor,
              img.src,
              img.alt || `Image ${i + 1}`,
              'image/png',
              undefined,
              {
                targetX,
                targetY,
                overrideW: imgW,
                overrideH: imgH,
              }
            )
            if (res) createdShapeIds.push(res.shapeId)
          }
          if (createdShapeIds.length > 0) {
            editor.setSelectedShapes(createdShapeIds)
          }
          triggerParchmentToast(`Pasted ${extractedImages.length} images from Miro`, '🖼️')
          return true
        }
      } else {
        // Single image copied (e.g. Cmd+C on "Booking Matrix" image widget)
        const res = await createParchmentImageShape(
          editor,
          extractedImages[0].src,
          extractedImages[0].alt || 'Pasted Image',
          'image/png',
          center
        )
        if (res) {
          editor.select(res.shapeId)
          triggerParchmentToast('Pasted image from Miro', '🖼️')
          return true
        }
      }
    }

    // 4d. Check for Miro Post-Its / Sticky Notes with exact color parity
    const candidateElements = Array.from(
      doc.querySelectorAll(
        '[data-widget-type*="sticky"], [data-type*="sticky"], .sticky-note, .miro-item, [data-color], div[style*="background"], p[style*="background"], article, section'
      )
    )

    const foundStickies: { text: string; exactHex: string; tldrawColor: any; textColor: string }[] = []

    for (const el of candidateElements) {
      const style = el.getAttribute('style') || ''
      const dataColor = el.getAttribute('data-color') || ''
      const bgMatch = style.match(/background(?:-color)?:\s*([#a-zA-Z0-9(),.\s]+)/i)
      const colorRaw = dataColor || (bgMatch ? bgMatch[1] : '')
      const text = (el.textContent || '').trim()

      if (colorRaw && text && text.length > 0 && text.length < 2500) {
        const exactHex = resolveMiroExactColor(colorRaw)
        const tldrawColor = mapMiroColorToTldraw(exactHex)
        const textColor = getContrastTextColor(exactHex)
        foundStickies.push({
          text,
          exactHex,
          tldrawColor,
          textColor,
        })
      }
    }

    // Fallback: SVG rects + text
    if (foundStickies.length === 0) {
      const svgGroups = Array.from(doc.querySelectorAll('g, svg'))
      for (const g of svgGroups) {
        const rect = g.querySelector('rect')
        const textEl = g.querySelector('text')
        if (rect && textEl && textEl.textContent?.trim()) {
          const fill = rect.getAttribute('fill') || ''
          const exactHex = resolveMiroExactColor(fill)
          const tldrawColor = mapMiroColorToTldraw(exactHex)
          const textColor = getContrastTextColor(exactHex)
          foundStickies.push({
            text: textEl.textContent.trim(),
            exactHex,
            tldrawColor,
            textColor,
          })
        }
      }
    }

    if (foundStickies.length > 0) {
      e.preventDefault()
      e.stopPropagation()

      // Deduplicate nested container text captures
      const seen = new Set<string>()
      const uniqueStickies = foundStickies.filter((st) => {
        if (seen.has(st.text)) return false
        seen.add(st.text)
        return true
      })

      const cols = Math.ceil(Math.sqrt(uniqueStickies.length))
      const shapesToCreate: any[] = []

      uniqueStickies.forEach((st, idx) => {
        const row = Math.floor(idx / cols)
        const col = idx % cols
        const shapeId = createShapeId()
        shapesToCreate.push({
          id: shapeId,
          type: 'note',
          x: center.x - (cols * 220) / 2 + col * 230,
          y: center.y - (Math.ceil(uniqueStickies.length / cols) * 220) / 2 + row * 230,
          props: {
            color: st.tldrawColor || 'yellow',
            richText: toRichText(st.text),
            size: 'm',
          },
          meta: {
            fillColor: st.exactHex,
            textColor: st.textColor,
          },
        })
      })

      editor.createShapes(shapesToCreate)
      editor.setSelectedShapes(shapesToCreate.map((s) => s.id))
      triggerParchmentToast(
        shapesToCreate.length === 1
          ? 'Pasted sticky note from Miro'
          : `Pasted ${shapesToCreate.length} sticky notes from Miro`,
        '📝'
      )
      return true
    }

    // 4e. Check for HTML links: <a href="...">
    const linkEl = doc.querySelector('a')
    if (linkEl && linkEl.href && isValidUrl(linkEl.href)) {
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      const title = linkEl.textContent?.trim() || undefined
      await createParchmentBookmarkCard(editor, linkEl.href, center, title)
      triggerParchmentToast('Pasted link card', '🔗')
      return true
    }
  }

  // 5. Plain Text URLs & Fallbacks
  if (plainText) {
    const normalizedUrl = normalizeUrlCandidate(plainText)

    if (normalizedUrl) {
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()

      // 5a. Miro Board Link in plain text (e.g. https://miro.com/app/board/uXjVJ9ng_VE=/)
      const isMiroBoard =
        /miro\.com\/(?:app\/)?(?:board|live-embed)\/([^/?#]+)/i.test(normalizedUrl) ||
        (normalizedUrl.includes('miro.com') && normalizedUrl.includes('board'))

      if (isMiroBoard) {
        await createParchmentBookmarkCard(editor, normalizedUrl, center, 'Miro Collaborative Board')
        triggerParchmentToast('Pasted Miro Board link', '🟡')
        return true
      }

      // 5b. Direct image URL in plain text (including Miro image CDN / AWS S3 image URLs)
      const isDirectImage =
        normalizedUrl.startsWith('data:image/') ||
        /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(normalizedUrl) ||
        /miro\.com\/.*\/files/i.test(normalizedUrl) ||
        /cloudfront\.net\/.*image/i.test(normalizedUrl)

      if (isDirectImage) {
        const res = await createParchmentImageShape(
          editor,
          normalizedUrl,
          'Pasted Image',
          normalizedUrl.toLowerCase().includes('.gif') ? 'image/gif' : 'image/jpeg',
          center
        )
        if (res) {
          editor.select(res.shapeId)
          triggerParchmentToast('Pasted image', '🖼️')
          return true
        }
      }

      // 5c. General web link (YouTube, GitHub, Figma, articles, websites, Midjourney)
      await createParchmentBookmarkCard(editor, normalizedUrl, center)
      triggerParchmentToast('Pasted bookmark card', '🔗')
      return true
    }

    // 5d. Extracted URL from multiline text (e.g., "Project Board\nhttps://miro.com/app/board/...")
    const urlInText = plainText.match(/https?:\/\/[^\s]+/i)
    if (urlInText && urlInText[0] && isValidUrl(urlInText[0])) {
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      const extractedUrl = normalizeUrlCandidate(urlInText[0]) || urlInText[0]
      const titleCandidate = plainText.replace(urlInText[0], '').trim()
      await createParchmentBookmarkCard(editor, extractedUrl, center, titleCandidate || undefined)
      triggerParchmentToast('Pasted bookmark card', '🔗')
      return true
    }
  }

  return false
}
