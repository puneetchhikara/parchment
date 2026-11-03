import {
  AssetRecordType,
  createShapeId,
  type Editor,
} from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import { mapMiroColorToTldraw, convertMiroItemsToTldraw } from './miroConverter'
import { isValidUrl, resolveLinkMetadata } from './linkPreviewEngine'
import { triggerParchmentToast } from './parchmentClipboard'

/**
 * Creates an image asset & shape from a data URL or image source URL
 */
export async function createParchmentImageShape(
  editor: Editor,
  src: string,
  fileName = 'Pasted Image',
  mimeType = 'image/png',
  center?: { x: number; y: number }
): Promise<boolean> {
  const c = center || editor.getViewportPageBounds().center
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const naturalW = img.naturalWidth || 400
      const naturalH = img.naturalHeight || 300
      const maxDimension = 680
      let w = naturalW
      let h = naturalH
      if (w > maxDimension || h > maxDimension) {
        const ratio = Math.min(maxDimension / w, maxDimension / h)
        w = Math.round(w * ratio)
        h = Math.round(h * ratio)
      }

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
      editor.createShapes([
        {
          id: shapeId as any,
          type: 'image',
          x: c.x - w / 2,
          y: c.y - h / 2,
          props: {
            assetId: assetId as any,
            w,
            h,
          },
        },
      ])
      editor.select(shapeId)
      resolve(true)
    }
    img.onerror = () => {
      resolve(false)
    }
    img.src = src
  })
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
    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId as any,
        type: 'bookmark',
        typeName: 'asset',
        props: {
          title: meta.title,
          description: meta.description,
          image: meta.image,
          favicon: meta.favicon,
          src: meta.url,
        },
        meta: {
          domain: meta.domain,
        },
      },
    ])

    const shapeId = createShapeId()
    editor.createShapes([
      {
        id: shapeId as any,
        type: 'bookmark',
        x: c.x - 170,
        y: c.y - 175,
        props: {
          assetId: assetId as any,
          url: meta.url,
          w: 340,
          h: 360,
        },
      },
    ])
    editor.select(shapeId)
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
 * Main Universal Paste Handler for Miro elements (Images, Post-Its, Boards, Links, Tables)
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
        const dataUrl = reader.result as string
        await createParchmentImageShape(editor, dataUrl, file.name || 'Pasted Image', file.type, center)
        triggerParchmentToast('Pasted image', '🖼️')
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
      const dataUrl = reader.result as string
      await createParchmentImageShape(editor, dataUrl, imageFile.name || 'Pasted Image', imageFile.type, center)
      triggerParchmentToast('Pasted image', '🖼️')
    }
    reader.readAsDataURL(imageFile)
    return true
  }

  // 3. Miro JSON Payload detection (application/x-vnd.miro.widget-data or JSON in comments)
  try {
    const miroJsonMatch = htmlText.match(/<!--\s*(\{.*"widgets".*\})\s*-->/s) || htmlText.match(/data-widget-data=["'](\{.*?\})["']/s)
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

    // 4c. Check for Images in HTML (<img> tag or style="background-image: ...")
    const imgEl = doc.querySelector('img')
    if (imgEl && imgEl.src) {
      const src = imgEl.src
      // If image is a data URL or valid http URL
      if (src.startsWith('data:image/') || src.startsWith('http') || src.startsWith('blob:')) {
        e.preventDefault()
        e.stopPropagation()
        const success = await createParchmentImageShape(editor, src, 'Pasted Image', 'image/png', center)
        if (success) {
          triggerParchmentToast('Pasted image', '🖼️')
          return true
        }
      }
    }

    const bgEl = doc.querySelector('[style*="background-image"]')
    if (bgEl) {
      const style = bgEl.getAttribute('style') || ''
      const urlMatch = style.match(/background-image:\s*url\(['"]?(.*?)['"]?\)/i)
      if (urlMatch && urlMatch[1]) {
        e.preventDefault()
        e.stopPropagation()
        const success = await createParchmentImageShape(editor, urlMatch[1], 'Pasted Image', 'image/png', center)
        if (success) {
          triggerParchmentToast('Pasted image', '🖼️')
          return true
        }
      }
    }

    // 4d. Check for Miro Post-Its / Sticky Notes
    // Miro post-its have distinct background colors (rgb, hex) or classes / attributes
    const candidateElements = Array.from(
      doc.querySelectorAll(
        '[data-widget-type*="sticky"], [data-type*="sticky"], .sticky-note, .miro-item, [data-color], div[style*="background"], p[style*="background"], article, section'
      )
    )

    const foundStickies: { text: string; color: any }[] = []

    for (const el of candidateElements) {
      const style = el.getAttribute('style') || ''
      const dataColor = el.getAttribute('data-color') || ''
      const bgMatch = style.match(/background(?:-color)?:\s*([#a-zA-Z0-9(),.\s]+)/i)
      const colorRaw = dataColor || (bgMatch ? bgMatch[1] : '')
      const text = (el.textContent || '').trim()

      if (colorRaw && text && text.length > 0 && text.length < 2500) {
        const mappedColor = mapMiroColorToTldraw(colorRaw)
        foundStickies.push({
          text,
          color: mappedColor,
        })
      }
    }

    // If candidateElements did not find explicit colors, check SVG rects + text
    if (foundStickies.length === 0) {
      const svgGroups = Array.from(doc.querySelectorAll('g, svg'))
      for (const g of svgGroups) {
        const rect = g.querySelector('rect')
        const textEl = g.querySelector('text')
        if (rect && textEl && textEl.textContent?.trim()) {
          const fill = rect.getAttribute('fill') || ''
          const mappedColor = mapMiroColorToTldraw(fill)
          foundStickies.push({
            text: textEl.textContent.trim(),
            color: mappedColor,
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
            color: st.color || 'yellow',
            richText: toRichText(st.text),
            size: 'm',
          },
        })
      })

      editor.createShapes(shapesToCreate)
      editor.setSelectedShapes(shapesToCreate.map((s) => s.id))
      triggerParchmentToast(
        shapesToCreate.length === 1 ? 'Pasted sticky note from Miro' : `Pasted ${shapesToCreate.length} sticky notes from Miro`,
        '📝'
      )
      return true
    }

    // 4e. Check for HTML links: <a href="...">
    const linkEl = doc.querySelector('a')
    if (linkEl && linkEl.href && isValidUrl(linkEl.href)) {
      e.preventDefault()
      e.stopPropagation()
      const title = linkEl.textContent?.trim() || undefined
      await createParchmentBookmarkCard(editor, linkEl.href, center, title)
      triggerParchmentToast('Pasted link card', '🔗')
      return true
    }
  }

  // 5. Plain Text URLs & Fallbacks
  if (plainText) {
    // 5a. Miro Board Link in plain text (e.g. https://miro.com/app/board/uXjVO...)
    const isMiroBoard =
      /miro\.com\/(?:app\/)?(?:board|live-embed)\/([^/?#]+)/i.test(plainText) ||
      (plainText.includes('miro.com') && plainText.includes('board'))

    if (isMiroBoard && isValidUrl(plainText)) {
      e.preventDefault()
      e.stopPropagation()
      await createParchmentBookmarkCard(editor, plainText, center, 'Miro Collaborative Board')
      triggerParchmentToast('Pasted Miro Board link', '🟡')
      return true
    }

    // 5b. Direct image URL in plain text (including Miro image CDN / AWS S3 image URLs)
    const isDirectImage =
      plainText.startsWith('data:image/') ||
      /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(plainText) ||
      /miro\.com\/.*\/files/i.test(plainText) ||
      /cloudfront\.net\/.*image/i.test(plainText)

    if (isDirectImage && (isValidUrl(plainText) || plainText.startsWith('data:image/'))) {
      e.preventDefault()
      e.stopPropagation()
      const success = await createParchmentImageShape(
        editor,
        plainText,
        'Pasted Image',
        plainText.toLowerCase().includes('.gif') ? 'image/gif' : 'image/jpeg',
        center
      )
      if (success) {
        triggerParchmentToast('Pasted image', '🖼️')
        return true
      }
    }

    // 5c. General web link (YouTube, GitHub, Figma, articles, websites)
    if (isValidUrl(plainText)) {
      e.preventDefault()
      e.stopPropagation()
      await createParchmentBookmarkCard(editor, plainText, center)
      triggerParchmentToast('Pasted bookmark card', '🔗')
      return true
    }

    // 5d. Extracted URL from multiline text (e.g., "Project Board\nhttps://miro.com/app/board/...")
    const urlInText = plainText.match(/https?:\/\/[^\s]+/i)
    if (urlInText && urlInText[0] && isValidUrl(urlInText[0])) {
      e.preventDefault()
      e.stopPropagation()
      const extractedUrl = urlInText[0]
      const titleCandidate = plainText.replace(extractedUrl, '').trim()
      await createParchmentBookmarkCard(editor, extractedUrl, center, titleCandidate || undefined)
      triggerParchmentToast('Pasted bookmark card', '🔗')
      return true
    }

    // 5e. Miro Post-It heuristic fallback:
    // If the copied text came from Miro (detected via HTML containing 'miro' or 'rt-text'),
    // create a note shape instead of generic plain text!
    if (htmlText.includes('miro') || htmlText.includes('rt-text') || htmlText.includes('sticky')) {
      e.preventDefault()
      e.stopPropagation()
      const shapeId = createShapeId()
      editor.createShapes([
        {
          id: shapeId,
          type: 'note',
          x: center.x - 100,
          y: center.y - 100,
          props: {
            color: 'yellow',
            richText: toRichText(plainText),
            size: 'm',
          },
        },
      ])
      editor.select(shapeId)
      triggerParchmentToast('Pasted sticky note from Miro', '📝')
      return true
    }
  }

  return false
}
