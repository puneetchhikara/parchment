import type { Editor, TLShape, TLShapeId } from 'tldraw'

export interface MarkdownExportOptions {
  selectionOnly?: boolean
}

export interface MarkdownExportResult {
  markdown: string
  itemCount: number
  scope: 'selection' | 'board'
}

export function extractRichTextPlain(richTextOrText: any): string {
  if (!richTextOrText) return ''
  if (typeof richTextOrText === 'string') return richTextOrText.trim()

  const parts: string[] = []
  const walk = (node: any, isDocChild = false) => {
    if (!node || typeof node !== 'object') return
    if (typeof node.text === 'string') {
      parts.push(node.text)
    }
    if (Array.isArray(node.content)) {
      for (let i = 0; i < node.content.length; i++) {
        walk(node.content[i], node.type === 'doc')
        if (isDocChild && i + 1 < node.content.length) {
          parts.push('\n')
        }
      }
    }
  }
  walk(richTextOrText)
  return parts.join('').trim()
}

function escapeTableCell(raw: string): string {
  return (raw || '').replace(/\|/g, '\\|').replace(/\r?\n+/g, ' ').trim()
}

function formatTableMarkdown(data: string[][]): string {
  if (!Array.isArray(data) || data.length === 0) return ''
  const colCount = Math.max(...data.map((r) => (Array.isArray(r) ? r.length : 0)), 1)
  const padRow = (row: string[]) => {
    const cells: string[] = []
    for (let c = 0; c < colCount; c++) {
      cells.push(escapeTableCell(String(row?.[c] ?? '')))
    }
    return `| ${cells.join(' | ')} |`
  }

  const lines: string[] = []
  lines.push(padRow(data[0] || []))
  lines.push(`| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`)
  for (let r = 1; r < data.length; r++) {
    lines.push(padRow(data[r] || []))
  }
  return lines.join('\n')
}

function getShapeShortLabel(editor: Editor, s: TLShape): string {
  const props: any = s.props || {}
  const meta: any = s.meta || {}
  if (s.type === 'frame') {
    return (props.name || 'Untitled Frame').trim()
  }
  if (s.type === 'arrow') {
    return (extractRichTextPlain(props.richText) || props.text || '').trim()
  }
  if (s.type === 'table') {
    const firstCell = props?.data?.[0]?.[0]
    return firstCell ? `Table (${String(firstCell).trim()})` : 'Table'
  }
  const text =
    extractRichTextPlain(props.richText) ||
    (typeof props.text === 'string' ? props.text.trim() : '') ||
    (typeof props.label === 'string' ? props.label.trim() : '') ||
    (typeof props.title === 'string' ? props.title.trim() : '') ||
    (typeof meta.title === 'string' ? meta.title.trim() : '') ||
    (typeof props.altText === 'string' ? props.altText.trim() : '') ||
    (typeof meta.brandName === 'string' ? meta.brandName.trim() : '') ||
    (typeof meta.gifTitle === 'string' ? meta.gifTitle.trim() : '')
  if (text) return text.replace(/\s+/g, ' ').slice(0, 60)

  if (s.type === 'image' && props.assetId) {
    const asset: any = editor.getAsset(props.assetId)
    if (asset?.props?.name) return String(asset.props.name)
    return 'Image'
  }
  if (s.type === 'bookmark' && props.url) return String(props.url)
  return s.type === 'note' ? 'Sticky' : s.type
}

function formatSingleShape(editor: Editor, s: TLShape): string | null {
  const props: any = s.props || {}
  const meta: any = s.meta || {}

  if (s.type === 'table') {
    const md = formatTableMarkdown(props.data || [])
    return md ? md : null
  }

  if (s.type === 'note') {
    const color = props.color ? ` · ${props.color}` : ''
    const text = extractRichTextPlain(props.richText) || props.text || ''
    const formattedText = text ? text.replace(/\n+/g, '\n  ') : '_(empty)_'
    return `- **[Sticky${color}]** ${formattedText}`
  }

  if (s.type === 'text') {
    const text = extractRichTextPlain(props.richText) || props.text || ''
    if (!text) return null
    return `- ${text.replace(/\n+/g, '\n  ')}`
  }

  if (s.type === 'geo') {
    const geoType = props.geo ? String(props.geo) : 'shape'
    const text = extractRichTextPlain(props.richText) || props.text || props.label || ''
    return text
      ? `- **[${geoType}]** ${text.replace(/\n+/g, ' / ')}`
      : `- **[${geoType}]** _(unlabeled)_`
  }

  if (s.type === 'bookmark' || s.type === 'embed') {
    const url = typeof props.url === 'string' && !props.url.startsWith('data:') ? props.url : ''
    const title =
      (typeof meta.title === 'string' && meta.title.trim()) ||
      (typeof props.title === 'string' && props.title.trim()) ||
      url
    if (!url && !title) return null
    return url && title && title !== url
      ? `- **[Link]** [${title}](${url})`
      : `- **[Link]** ${url || title}`
  }

  if (s.type === 'image') {
    let label =
      (typeof props.altText === 'string' && props.altText.trim()) ||
      (typeof meta.gifTitle === 'string' && meta.gifTitle.trim()) ||
      (typeof meta.brandName === 'string' && meta.brandName.trim()) ||
      ''
    let ref = ''
    if (props.assetId) {
      const asset: any = editor.getAsset(props.assetId)
      if (!label && asset?.props?.name) label = String(asset.props.name)
      const src = asset?.props?.src
      if (typeof src === 'string' && src && !src.startsWith('data:')) {
        ref = src
      }
    }
    if (!ref && typeof props.url === 'string' && !props.url.startsWith('data:')) {
      ref = props.url
    }
    const cleanLabel = label || 'Image'
    return ref ? `- **[Image]** ${cleanLabel} (\`${ref}\`)` : `- **[Image]** ${cleanLabel}`
  }

  if (s.type === 'draw' || s.type === 'highlight' || s.type === 'line') {
    return `- **[${s.type === 'highlight' ? 'Highlight' : 'Sketch'}]** _(freehand stroke)_`
  }

  const genericText = extractRichTextPlain(props.richText) || props.text || props.name || ''
  if (genericText) {
    return `- **[${s.type}]** ${genericText.replace(/\n+/g, ' / ')}`
  }
  return null
}

/**
 * Formats the current board (or current selection) into structured Markdown
 * suitable for ChatGPT, Claude, Notion, Obsidian, or Cursor/Antigravity.
 */
export function formatBoardAsMarkdown(
  editor: Editor,
  boardTitle: string,
  options: MarkdownExportOptions = {}
): MarkdownExportResult {
  const allShapes = editor.getCurrentPageShapes()
  const selectedIds = new Set<TLShapeId>(editor.getSelectedShapeIds())
  const useSelection = Boolean(options.selectionOnly && selectedIds.size > 0)
  const scope: 'selection' | 'board' = useSelection ? 'selection' : 'board'

  const boundsById = new Map<string, { x: number; y: number; w: number; h: number; minX: number; minY: number; maxX: number; maxY: number }>()
  for (const s of allShapes) {
    const b = editor.getShapePageBounds(s.id)
    if (b) boundsById.set(s.id, b)
  }

  let includedShapes: TLShape[] = allShapes
  if (useSelection) {
    const includedIds = new Set<string>()
    for (const id of selectedIds) includedIds.add(id)

    // Include shapes nested inside selected frames (parented or spatially enclosed)
    const selectedFrames = allShapes.filter((s) => s.type === 'frame' && selectedIds.has(s.id))
    for (const s of allShapes) {
      if (includedIds.has(s.id)) continue
      if (selectedIds.has(s.parentId as TLShapeId)) {
        includedIds.add(s.id)
        continue
      }
      if (s.type !== 'frame' && s.type !== 'arrow' && selectedFrames.length > 0) {
        const sb = boundsById.get(s.id)
        if (sb) {
          const cx = sb.minX + sb.w / 2
          const cy = sb.minY + sb.h / 2
          for (const fr of selectedFrames) {
            const fb = boundsById.get(fr.id)
            if (fb && cx >= fb.minX && cx <= fb.maxX && cy >= fb.minY && cy <= fb.maxY) {
              includedIds.add(s.id)
              break
            }
          }
        }
      }
    }

    // Include arrows connecting shapes inside the selection
    for (const s of allShapes) {
      if (s.type !== 'arrow' || includedIds.has(s.id)) continue
      const bindings = editor.getBindingsFromShape(s.id, 'arrow') as any[]
      const startTo = bindings.find((b) => b.props?.terminal === 'start')?.toId
      const endTo = bindings.find((b) => b.props?.terminal === 'end')?.toId
      if (startTo && endTo && includedIds.has(startTo) && includedIds.has(endTo)) {
        includedIds.add(s.id)
      }
    }

    includedShapes = allShapes.filter((s) => includedIds.has(s.id))
  }

  const sortReadingOrder = (list: TLShape[]) =>
    [...list].sort((a, b) => {
      const ba = boundsById.get(a.id)
      const bb = boundsById.get(b.id)
      const ay = ba ? Math.round(ba.minY / 60) : 0
      const by = bb ? Math.round(bb.minY / 60) : 0
      if (ay !== by) return ay - by
      return (ba?.minX ?? 0) - (bb?.minX ?? 0)
    })

  const frames = sortReadingOrder(includedShapes.filter((s) => s.type === 'frame'))
  const arrows = sortReadingOrder(includedShapes.filter((s) => s.type === 'arrow'))
  const elements = sortReadingOrder(
    includedShapes.filter((s) => s.type !== 'frame' && s.type !== 'arrow')
  )

  const frameById = new Map<string, TLShape>(frames.map((f) => [f.id, f]))
  const childrenByFrame = new Map<string, TLShape[]>(frames.map((f) => [f.id, []]))
  const unframed: TLShape[] = []

  // Assign shapes to explicit parent frames or smallest enclosing spatial frame
  for (const el of elements) {
    if (frameById.has(el.parentId)) {
      childrenByFrame.get(el.parentId)!.push(el)
      continue
    }
    const eb = boundsById.get(el.id)
    let bestFrameId: string | null = null
    if (eb && frames.length > 0) {
      const cx = eb.minX + eb.w / 2
      const cy = eb.minY + eb.h / 2
      let bestArea = Infinity
      for (const fr of frames) {
        const fb = boundsById.get(fr.id)
        if (fb && cx >= fb.minX && cx <= fb.maxX && cy >= fb.minY && cy <= fb.maxY) {
          const area = fb.w * fb.h
          if (area < bestArea) {
            bestArea = area
            bestFrameId = fr.id
          }
        }
      }
    }
    if (bestFrameId) {
      childrenByFrame.get(bestFrameId)!.push(el)
    } else {
      unframed.push(el)
    }
  }

  const labelById = new Map<string, string>()
  for (const s of allShapes) {
    labelById.set(s.id, getShapeShortLabel(editor, s))
  }

  const cleanTitle = (boardTitle || 'Untitled Board').trim()
  const lines: string[] = [
    `# ${cleanTitle}${scope === 'selection' ? ' (Selection)' : ''}`,
    '',
  ]

  let count = 0
  for (const fr of frames) {
    count++
    const fName = ((fr.props as any)?.name || 'Untitled Frame').trim()
    lines.push(`## ${fName}`)
    const kids = childrenByFrame.get(fr.id) || []
    let renderedInFrame = 0
    for (const child of kids) {
      const formatted = formatSingleShape(editor, child)
      if (formatted) {
        lines.push(formatted)
        count++
        renderedInFrame++
      }
    }
    if (renderedInFrame === 0) {
      lines.push('- _(empty frame)_')
    }
    lines.push('')
  }

  if (unframed.length > 0) {
    if (frames.length > 0) {
      lines.push('## Notes & Elements')
    }
    for (const el of unframed) {
      const formatted = formatSingleShape(editor, el)
      if (formatted) {
        lines.push(formatted)
        count++
      }
    }
    lines.push('')
  }

  if (arrows.length > 0) {
    const connLines: string[] = []
    for (const ar of arrows) {
      const bindings = editor.getBindingsFromShape(ar.id, 'arrow') as any[]
      const startTo = bindings.find((b) => b.props?.terminal === 'start')?.toId
      const endTo = bindings.find((b) => b.props?.terminal === 'end')?.toId
      const fromLabel = startTo ? labelById.get(startTo) || startTo : 'unattached'
      const toLabel = endTo ? labelById.get(endTo) || endTo : 'unattached'
      const p: any = ar.props || {}
      const arrowLabel = (extractRichTextPlain(p.richText) || p.text || '').trim().replace(/\n+/g, ' ')
      if (arrowLabel) {
        connLines.push(`- **${fromLabel}** — *${arrowLabel}* → **${toLabel}**`)
      } else {
        connLines.push(`- **${fromLabel}** → **${toLabel}**`)
      }
      count++
    }
    if (connLines.length > 0) {
      lines.push('## Connections')
      lines.push(...connLines)
      lines.push('')
    }
  }

  if (count === 0) {
    lines.push('_(empty selection)_' + '\n')
  }

  return {
    markdown: lines.join('\n').trimEnd() + '\n',
    itemCount: count,
    scope,
  }
}

export async function copyBoardAsMarkdown(
  editor: Editor,
  boardTitle: string,
  options: MarkdownExportOptions = {}
): Promise<MarkdownExportResult & { ok: boolean }> {
  const result = formatBoardAsMarkdown(editor, boardTitle, options)

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(result.markdown)
      return { ...result, ok: true }
    }
  } catch {}

  try {
    const ta = document.createElement('textarea')
    ta.value = result.markdown
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    ta.style.top = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return { ...result, ok }
  } catch {
    return { ...result, ok: false }
  }
}
