import type { Editor, TLShape, TLShapeId } from 'tldraw'
import lz from 'lz-string'

export interface CopyResult {
  success: boolean
  message: string
  icon?: string
}

export interface ToastOptions {
  text: string
  icon?: string
  type?: 'info' | 'success' | 'warning' | 'error' | 'sync'
  actionLabel?: string
  actionType?: 'notifications' | 'settings' | 'custom'
  duration?: number
  onAction?: () => void
}

/**
 * Dispatches a toast notification event that App.tsx listens to
 */
export function triggerParchmentToast(
  textOrOptions: string | ToastOptions,
  icon?: string
) {
  if (typeof window !== 'undefined') {
    const detail =
      typeof textOrOptions === 'string'
        ? { text: textOrOptions, icon }
        : textOrOptions
    window.dispatchEvent(
      new CustomEvent('parchment:toast', {
        detail,
      })
    )
  }
}

/**
 * Escapes special HTML characters
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Extracts raw plain text from ProseMirror JSON node tree
 */
function extractTextFromProseMirror(node: any): string {
  if (!node) return ''
  if (typeof node === 'string') return node
  if (node.text && typeof node.text === 'string') {
    return node.text
  }
  if (Array.isArray(node.content)) {
    const isBlock =
      node.type === 'paragraph' ||
      node.type === 'heading' ||
      node.type === 'bullet_list' ||
      node.type === 'list_item'
    const childTexts = node.content.map(extractTextFromProseMirror).filter(Boolean)
    return childTexts.join(isBlock ? '\n' : '')
  }
  return ''
}

/**
 * Extracts clean, human-readable plain text from any tldraw shape
 * Handles tldraw v3 ProseMirror richText, props.text, props.label, etc.
 */
export function extractPlainTextFromShape(shape: any, editor?: Editor): string {
  if (!shape) return ''
  const props = shape.props || {}

  // 1. Direct text string in props.text
  if (typeof props.text === 'string' && props.text.trim()) {
    return props.text.trim()
  }

  // 2. Structured ProseMirror richText (tldraw v3 TLTextShape, TLNoteShape, TLGeoShape)
  if (props.richText) {
    if (typeof props.richText === 'string') {
      try {
        const parsed = JSON.parse(props.richText)
        const extracted = extractTextFromProseMirror(parsed)
        if (extracted && extracted.trim()) return extracted.trim()
      } catch {
        const cleaned = props.richText.replace(/<[^>]*>/g, '').trim()
        if (cleaned) return cleaned
      }
    } else if (typeof props.richText === 'object') {
      const extracted = extractTextFromProseMirror(props.richText)
      if (extracted && extracted.trim()) return extracted.trim()
    }
  }

  // 3. Fallback to shape util getText method
  if (editor) {
    try {
      const util = editor.getShapeUtil(shape)
      const utilText = (util as any)?.getText?.(shape)
      if (typeof utilText === 'string' && utilText.trim()) {
        return utilText.trim()
      }
    } catch {
      // ignore
    }
  }

  // 4. Other common text-bearing props
  if (typeof props.label === 'string' && props.label.trim()) {
    return props.label.trim()
  }
  if (typeof props.title === 'string' && props.title.trim()) {
    return props.title.trim()
  }
  if (typeof props.name === 'string' && props.name.trim()) {
    return props.name.trim()
  }

  return ''
}

/**
 * Map of tldraw color tokens to authentic Miro pastel hex codes
 */
export const TLDRAW_TO_MIRO_STICKY_COLOR: Record<string, string> = {
  yellow: '#FEF3A7',
  'light-blue': '#BAE6FD',
  blue: '#93C5FD',
  'light-green': '#BBF7D0',
  green: '#86EFAC',
  'light-red': '#FBCFE8',
  red: '#FCA5A5',
  'light-violet': '#E9D5FF',
  violet: '#D0BFFF',
  orange: '#FED7AA',
  grey: '#E2E8F0',
  black: '#334155',
  white: '#FFFFFF',
}

/**
 * Returns authentic hex color code for a given shape
 */
export function getMiroColorForShape(shape: any): string {
  const colorKey = shape.props?.color || 'yellow'
  return TLDRAW_TO_MIRO_STICKY_COLOR[colorKey] || '#FEF3A7'
}

/**
 * Converts any image source URL (data URI, blob URI, http/https, file)
 * to a standardized PNG Blob suitable for Chromium / Windows clipboard write.
 */
export async function imageSourceToPngBlob(src: string): Promise<Blob> {
  // If it's already a PNG data URL, decode base64 directly to Blob
  if (src.startsWith('data:image/png;base64,')) {
    const base64Data = src.slice('data:image/png;base64,'.length)
    const binaryStr = atob(base64Data)
    const bytes = new Uint8Array(binaryStr.length)
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i)
    }
    return new Blob([bytes], { type: 'image/png' })
  }

  // Otherwise (JPEG, WebP, GIF, SVG, HTTP/HTTPS URL), render onto offscreen canvas and export PNG
  return new Promise<Blob>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        const width = img.naturalWidth || img.width || 400
        const height = img.naturalHeight || img.height || 300
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          throw new Error('Canvas 2D context not available')
        }
        ctx.drawImage(img, 0, 0, width, height)
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob)
          } else {
            reject(new Error('Canvas toBlob failed'))
          }
        }, 'image/png')
      } catch (err) {
        reject(err)
      }
    }
    img.onerror = (err) => reject(new Error('Failed to load image for clipboard conversion: ' + err))
    img.src = src
  })
}

/**
 * Builds standard tldraw v3 internal clipboard format string (<div data-tldraw>...</div>)
 * so that pasting inside Parchment preserves shapes with full fidelity across boards.
 */
export async function createTldrawClipboardData(
  editor: Editor,
  shapeIds: TLShapeId[]
): Promise<string> {
  try {
    const content = await editor.resolveAssetsInContent(
      editor.getContentFromCurrentPage(shapeIds)
    )
    if (!content) return ''
    const { assets, ...otherData } = content
    const clipboardData = {
      type: 'application/tldraw',
      kind: 'content',
      version: 3,
      data: {
        assets: assets || [],
        otherCompressed: lz.compressToBase64(JSON.stringify(otherData)),
      },
    }
    return JSON.stringify(clipboardData)
  } catch (err) {
    console.warn('Failed to serialize tldraw clipboard data:', err)
    return ''
  }
}

/**
 * Smart Copy Engine:
 * - Images: Copies as binary PNG blob for external apps (AntiGravity, Discord, etc.)
 *   + stores data-tldraw for internal paste.
 * - Links: Copies as clean text link (URL) for external apps
 *   + stores data-tldraw so internal paste restores rich bookmark card.
 * - Textboxes & Post-Its:
 *   1. Regular text fields / code editors: Pastes as clean pure text (no tags/JSON).
 *   2. Miro: Pastes as native Miro sticky notes & textboxes.
 *   3. Parchment (cross-board): Pastes as full tldraw vector shapes "as is".
 * - General Diagrams/Mixed: High-res rendered PNG + vector shapes.
 */
export async function smartCopySelection(
  editor: Editor,
  mode: 'auto' | 'image' | 'link' = 'auto'
): Promise<CopyResult> {
  const selectedShapes = editor.getSelectedShapes()
  if (!selectedShapes || selectedShapes.length === 0) {
    return { success: false, message: 'Nothing selected to copy' }
  }

  const shapeIds = selectedShapes.map((s) => s.id) as TLShapeId[]
  const stringifiedClipboard = await createTldrawClipboardData(editor, shapeIds)
  const tldrawHtmlWrapper = stringifiedClipboard ? `<div data-tldraw>${stringifiedClipboard}</div>` : ''

  // -------------------------------------------------------------
  // 1. LINK / BOOKMARK VARIATION
  // Mode forced 'link' OR single bookmark shape OR shape with url
  // -------------------------------------------------------------
  const isBookmarkOrLink =
    mode === 'link' ||
    (selectedShapes.length === 1 &&
      (selectedShapes[0].type === 'bookmark' || Boolean((selectedShapes[0].props as any)?.url)))

  if (isBookmarkOrLink && mode !== 'image') {
    const primary = selectedShapes[0]
    const rawUrl = (((primary.props as any)?.url || '') as string).trim()
    const title = (((primary.props as any)?.title || rawUrl || 'Link') as string).trim()

    if (rawUrl) {
      const items: Record<string, Blob> = {
        // Plain text: clean link text for outside apps (AntiGravity, browser address bar, chat)
        'text/plain': new Blob([rawUrl], { type: 'text/plain' }),
        // HTML: data-tldraw for internal paste + clean anchor tag for outside rich text
        'text/html': new Blob([`${tldrawHtmlWrapper}<a href="${rawUrl}">${title}</a>`], {
          type: 'text/html',
        }),
      }

      try {
        await navigator.clipboard.write([new ClipboardItem(items)])
        return {
          success: true,
          message: `Link copied: ${rawUrl.length > 30 ? rawUrl.slice(0, 28) + '...' : rawUrl}`,
          icon: '🔗',
        }
      } catch (err) {
        console.warn('ClipboardItem write failed, fallback to writeText:', err)
        await navigator.clipboard.writeText(rawUrl)
        return { success: true, message: 'Link copied to clipboard', icon: '🔗' }
      }
    }
  }

  // -------------------------------------------------------------
  // 2. IMAGE VARIATION
  // Mode forced 'image' OR single image shape OR selection of only images
  // -------------------------------------------------------------
  const isAllImages = selectedShapes.every((s) => s.type === 'image')
  const isImageSelection = mode === 'image' || (isAllImages && selectedShapes.length > 0)

  if (isImageSelection && mode !== 'link') {
    let pngBlob: Blob | null = null
    const primary = selectedShapes[0]

    // If single image shape, try to extract original source asset first
    if (selectedShapes.length === 1 && primary.type === 'image') {
      const assetId = (primary.props as any)?.assetId
      const asset = assetId ? editor.getAsset(assetId) : null
      const src = (asset?.props as any)?.src || (primary.props as any)?.url
      if (src) {
        try {
          pngBlob = await imageSourceToPngBlob(src)
        } catch (err) {
          console.warn('Could not convert asset source to PNG, fallback to editor.toImage:', err)
        }
      }
    }

    // If no asset src or multiple images (or mode === 'image'), render selection to PNG
    if (!pngBlob) {
      try {
        const rendered = await editor.toImage(selectedShapes, { format: 'png', pixelRatio: 2 })
        pngBlob = rendered.blob
      } catch (err) {
        console.warn('editor.toImage failed:', err)
      }
    }

    if (pngBlob) {
      const assetId = (primary.props as any)?.assetId
      const asset = assetId ? editor.getAsset(assetId) : null
      const name = (asset?.props as any)?.name || 'image.png'
      const src = (asset?.props as any)?.src || ''

      const items: Record<string, Blob> = {
        'image/png': pngBlob,
        'text/html': new Blob(
          [
            `${tldrawHtmlWrapper}<img src="${src.startsWith('data:') ? 'image.png' : src}" alt="${name}" />`,
          ],
          { type: 'text/html' }
        ),
        'text/plain': new Blob([src.startsWith('http') ? src : name], { type: 'text/plain' }),
      }

      try {
        await navigator.clipboard.write([new ClipboardItem(items)])
        return { success: true, message: 'Image copied as PNG', icon: '📷' }
      } catch (err) {
        console.warn('ClipboardItem write for image failed:', err)
      }
    }
  }

  // -------------------------------------------------------------
  // 3. TEXTBOXES & POST-ITS (STICKY NOTES)
  // When copying textboxes and post-its:
  // - Regular text fields: pure plain text
  // - Miro: native sticky notes and text boxes (via spreadsheet table & styled Miro divs)
  // - Parchment (cross-board): native shapes as is (via data-tldraw)
  // -------------------------------------------------------------
  const isStickyOrTextShape = (s: TLShape) =>
    s.type === 'note' ||
    s.type === 'text' ||
    Boolean(s.meta?.isSticky) ||
    (s.type === 'geo' && Boolean(extractPlainTextFromShape(s, editor)))

  const isAllTextOrNotes = selectedShapes.length > 0 && selectedShapes.every(isStickyOrTextShape)

  if (isAllTextOrNotes && mode !== 'image') {
    // Extract clean plain text for each shape
    const shapeTexts = selectedShapes.map((s) => ({
      shape: s,
      text: extractPlainTextFromShape(s, editor),
      isSticky: s.type === 'note' || Boolean(s.meta?.isSticky),
      isText: s.type === 'text',
      color: getMiroColorForShape(s),
    }))

    // Combined clean text for regular text fields (joined by double newline)
    const combinedPlainText = shapeTexts
      .map((item) => item.text)
      .filter((t) => t.length > 0)
      .join('\n\n')

    // Miro-compatible HTML:
    // 1. Spreadsheet table: Miro natively detects <table> and prompts "Paste as Sticky Notes"
    const stickyItems = shapeTexts.filter((item) => item.isSticky && item.text)
    let miroTableHtml = ''
    if (stickyItems.length > 0) {
      const rows = stickyItems
        .map(
          (item) =>
            `<tr><td style="background-color: ${item.color}; font-family: Inter, sans-serif; font-size: 14px; padding: 12px; border-radius: 4px;" bgcolor="${item.color}">${escapeHtml(item.text).replace(/\n/g, '<br/>')}</td></tr>`
        )
        .join('')
      miroTableHtml = `<table border="0" cellpadding="8" style="border-collapse: collapse; font-family: Inter, sans-serif;">${rows}</table>`
    }

    // 2. Styled divs: Miro and whiteboard tools parse elements with data-color and background-color
    const miroElementsHtml = shapeTexts
      .map((item) => {
        if (item.isSticky) {
          return `<div data-type="sticky_note" data-color="${item.color}" style="background-color: ${item.color}; background: ${item.color}; border-radius: 6px; padding: 14px 16px; min-width: 180px; min-height: 140px; font-family: Inter, sans-serif; font-size: 14px; color: #18181b; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 8px;">${escapeHtml(item.text).replace(/\n/g, '<br/>')}</div>`
        } else {
          return `<div data-type="text" style="font-family: Inter, sans-serif; font-size: 16px; color: #18181b; line-height: 1.5; margin-bottom: 8px; white-space: pre-wrap;">${escapeHtml(item.text)}</div>`
        }
      })
      .join('\n')

    // Composite HTML:
    // - data-tldraw: Parchment cross-board paste uses this to restore exact vector shapes as is
    // - Miro table & elements: Miro uses this to create authentic sticky notes and textboxes
    const fullHtml = [
      tldrawHtmlWrapper,
      miroTableHtml,
      `<div class="miro-canvas-elements" style="display: flex; flex-direction: column; gap: 8px;">${miroElementsHtml}</div>`,
    ]
      .filter(Boolean)
      .join('\n')

    const items: Record<string, Blob> = {
      'text/plain': new Blob([combinedPlainText || ' '], { type: 'text/plain' }),
      'text/html': new Blob([fullHtml], { type: 'text/html' }),
    }

    try {
      await navigator.clipboard.write([new ClipboardItem(items)])
      const count = selectedShapes.length
      const message =
        count === 1
          ? shapeTexts[0].isSticky
            ? 'Post-it copied'
            : 'Textbox copied'
          : `${count} elements copied`
      return { success: true, message, icon: shapeTexts[0]?.isSticky ? '📝' : '🔤' }
    } catch (err) {
      console.warn('ClipboardItem write for text/note failed, falling back to writeText:', err)
      await navigator.clipboard.writeText(combinedPlainText)
      return { success: true, message: 'Copied as text', icon: '📝' }
    }
  }

  // -------------------------------------------------------------
  // 4. GENERAL CANVAS SHAPES / DIAGRAMS / MIXED SELECTIONS
  // Render PNG screenshot for external apps + full tldraw vector data for internal
  // -------------------------------------------------------------
  let renderedPng: Blob | null = null
  try {
    const res = await editor.toImage(selectedShapes, { format: 'png', pixelRatio: 2 })
    renderedPng = res.blob
  } catch (err) {
    console.warn('Could not render selection PNG:', err)
  }

  const items: Record<string, Blob> = {}
  if (renderedPng) {
    items['image/png'] = renderedPng
  }
  if (tldrawHtmlWrapper) {
    items['text/html'] = new Blob([tldrawHtmlWrapper], { type: 'text/html' })
  }

  const textSnippets = selectedShapes
    .map((s) => extractPlainTextFromShape(s, editor))
    .filter(Boolean)
    .join('\n\n')

  items['text/plain'] = new Blob([textSnippets || 'Parchment Canvas Elements'], {
    type: 'text/plain',
  })

  try {
    await navigator.clipboard.write([new ClipboardItem(items)])
    return {
      success: true,
      message: renderedPng ? 'Selection copied as PNG & shapes' : 'Shapes copied to clipboard',
      icon: '📋',
    }
  } catch (err) {
    console.warn('Clipboard write fallback:', err)
    if (tldrawHtmlWrapper) {
      await navigator.clipboard.writeText(tldrawHtmlWrapper)
    }
    return { success: true, message: 'Copied to clipboard', icon: '📋' }
  }
}
