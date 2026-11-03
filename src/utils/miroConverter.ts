import { createShapeId, type TLShapePartial, type Editor } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import type { MiroWidgetData } from '../types/parchment'

/**
 * Strips HTML tags from Miro content
 */
export function stripHtml(html?: string): string {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return doc.body.textContent || ''
}

/**
 * Helper to convert rgb(r, g, b) strings to hex
 */
function rgbStringToHex(str: string): string {
  const match = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i)
  if (!match) return str
  const r = parseInt(match[1], 10).toString(16).padStart(2, '0')
  const g = parseInt(match[2], 10).toString(16).padStart(2, '0')
  const b = parseInt(match[3], 10).toString(16).padStart(2, '0')
  return `${r}${g}${b}`
}

/**
 * Maps Miro color strings to tldraw color styles
 */
export function mapMiroColorToTldraw(colorStr?: string): 'yellow' | 'light-green' | 'green' | 'light-blue' | 'blue' | 'light-red' | 'red' | 'light-violet' | 'orange' | 'grey' | 'black' {
  if (!colorStr) return 'yellow'
  const hexFromRgb = rgbStringToHex(colorStr)
  const c = (hexFromRgb || colorStr).toLowerCase().replace(/['"#\s]/g, '')

  // Light Blue / Cyan
  if (c.includes('bae6fd') || c.includes('6cd8fa') || c.includes('e0f2fe') || c.includes('eff6ff') || c.includes('c0ebf9') || c.includes('a6ccf5') || c.includes('blue') || c.includes('cyan')) return 'light-blue'
  // Yellow
  if (c.includes('yellow') || c.includes('fef08a') || c.includes('f5d128') || c.includes('fef9c3') || c.includes('fff9b1') || c.includes('fefce8') || c === 'fef445') return 'yellow'
  // Green
  if (c.includes('green') || c.includes('bbf7d0') || c.includes('f0fdf4') || c.includes('dcfce7') || c.includes('d5f692') || c.includes('c9df8a')) return 'light-green'
  // Pink / Light Red
  if (c.includes('pink') || c.includes('magenta') || c.includes('fbcfe8') || c.includes('fecaca') || c.includes('fce7f3') || c.includes('fdf2f8') || c.includes('ffd2df') || c.includes('f8a4d8')) return 'light-red'
  // Violet / Purple
  if (c.includes('violet') || c.includes('purple') || c.includes('be88c7') || c.includes('f3e8ff') || c.includes('fdf4ff') || c.includes('d0bfff') || c.includes('e5c0e6')) return 'light-violet'
  // Orange
  if (c.includes('orange') || c.includes('ffedd5') || c.includes('fb923c') || c.includes('ff9d48') || c.includes('fff7ed') || c.includes('ffdfa0') || c.includes('fec868')) return 'orange'
  // Red
  if (c.includes('red') || c.includes('f87171')) return 'red'
  // Black / Dark
  if (c.includes('0f172a') || c.includes('000000') || c.includes('18181b') || c.includes('2d140a') || c.includes('black')) return 'black'
  // Grey / White
  if (c.includes('gray') || c.includes('grey') || c.includes('ffffff') || c.includes('f8fafc') || c.includes('faf9f6') || c.includes('eef0f2') || c.includes('d1d5db') || c.includes('e2e8f0')) return 'grey'

  return 'yellow'
}

/**
 * Converts a list of Miro API items into native tldraw shapes
 */
export function convertMiroItemsToTldraw(items: MiroWidgetData[]): TLShapePartial[] {
  const shapes: TLShapePartial[] = []
  const idMap = new Map<string, string>()

  // First pass: generate ID mappings
  for (const item of items) {
    idMap.set(item.id, createShapeId(`miro_${item.id.replace(/[^a-zA-Z0-9_]/g, '_')}`))
  }

  for (const item of items) {
    const shapeId = idMap.get(item.id) || createShapeId()
    const x = item.position?.x ?? 0
    const y = item.position?.y ?? 0
    const width = item.geometry?.width ?? 200
    const height = item.geometry?.height ?? 150

    const itemType = (item.type || '').toLowerCase()

    if (itemType === 'sticky_note' || itemType === 'sticky') {
      const text = stripHtml(item.data?.content || item.data?.text || '')
      const color = mapMiroColorToTldraw(item.style?.fillColor || item.data?.format?.fillColor)
      const isRectangular = Math.abs(width - height) > 20 || ((item.data as any)?.shape === 'rectangle')

      if (isRectangular) {
        shapes.push({
          id: shapeId as any,
          type: 'geo',
          x,
          y,
          props: {
            geo: 'rectangle',
            w: Math.max(width, 40),
            h: Math.max(height, 40),
            color,
            fill: 'solid',
            dash: 'draw',
            richText: toRichText(text || ' '),
            size: height < 140 || text.length > 50 ? 's' : 'm',
          },
          meta: { isSticky: true },
        })
      } else {
        shapes.push({
          id: shapeId as any,
          type: 'note',
          x,
          y,
          props: {
            color,
            richText: toRichText(text || ' '),
            size: width > 260 ? 'l' : width < 150 ? 's' : 'm',
          },
        })
      }
    } else if (itemType === 'shape') {
      const text = stripHtml(item.data?.content || item.data?.text || '')
      const shapeKind = (item.data?.shape || '').toLowerCase()
      let geo: 'rectangle' | 'ellipse' | 'diamond' | 'triangle' = 'rectangle'

      if (shapeKind.includes('circle') || shapeKind.includes('ellipse')) geo = 'ellipse'
      else if (shapeKind.includes('rhombus') || shapeKind.includes('diamond')) geo = 'diamond'
      else if (shapeKind.includes('triangle')) geo = 'triangle'

      const color = mapMiroColorToTldraw(item.style?.borderColor || item.style?.fillColor)

      shapes.push({
        id: shapeId as any,
        type: 'geo',
        x,
        y,
        props: {
          geo,
          w: Math.max(width, 20),
          h: Math.max(height, 20),
          richText: toRichText(text),
          color,
          fill: item.style?.fillColor ? 'semi' : 'none',
        },
      })
    } else if (itemType === 'text') {
      const text = stripHtml(item.data?.content || item.data?.text || '')
      const fontSize = item.data?.format?.fontSize ?? 16
      const size = fontSize >= 32 ? 'l' : fontSize >= 18 ? 'm' : 's'
      const minW = !text.includes('\n') && text.length > 0 ? text.length * (size === 'l' ? 14 : size === 'm' ? 11 : 8) + 24 : 60
      shapes.push({
        id: shapeId as any,
        type: 'text',
        x,
        y,
        props: {
          richText: toRichText(text || 'Text'),
          size,
          font: 'sans',
          w: Math.max(width, minW),
          color: mapMiroColorToTldraw(item.style?.color),
        },
      })
    } else if (itemType === 'frame') {
      const title = item.data?.title || item.data?.content || 'Frame'
      shapes.push({
        id: shapeId as any,
        type: 'frame',
        x,
        y,
        props: {
          w: Math.max(width, 300),
          h: Math.max(height, 200),
          name: title,
        },
      })
    } else if (itemType === 'connector' || itemType === 'line' || itemType === 'arrow') {
      shapes.push({
        id: shapeId as any,
        type: 'arrow',
        x,
        y,
        props: {
          start: { x: 0, y: 0 },
          end: { x: width || 150, y: height || 0 },
          arrowheadEnd: 'arrow',
        },
      })
    }
  }

  return shapes
}

/**
 * Imports shapes directly into the active editor and centers viewport
 */
export function importShapesIntoEditor(editor: Editor, shapes: TLShapePartial[]) {
  if (!shapes.length) return
  editor.createShapes(shapes as any)
  setTimeout(() => {
    editor.zoomToFit({ animation: { duration: 300 } })
  }, 100)
}
