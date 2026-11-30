import { createShapeId, type Editor, type TLParentId, type TLShapeId } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import { graphlib, layout as dagreLayout } from '@dagrejs/dagre'
import { DESIGNER_TEMPLATES } from './designerTemplates'
import { getContrastTextColor, mapMiroColorToTldraw, resolveMiroExactColor } from './miroConverter'
import type { ParchmentProvenanceMeta, ParchmentProvenanceSource } from './spatialContext'

export type PlacementSpec =
  | 'right_of_content'
  | 'below_content'
  | 'viewport_center'
  | { x: number; y: number }

export interface CanvasActionContext {
  source: ParchmentProvenanceSource
  ghost?: boolean
  batchId?: string
  enforceLayerOrder: (ed: Editor) => void
  notify?: (summary: string) => void
}

export interface DiagramNodeInput {
  key: string
  label: string
  shape?: 'rectangle' | 'ellipse' | 'diamond' | 'note' | 'text'
  color?: string
  fill?: 'none' | 'semi' | 'solid' | 'pattern'
  w?: number
  h?: number
  x?: number
  y?: number
}

export interface DiagramEdgeInput {
  from: string
  to: string
  label?: string
  style?: 'elbow' | 'curved' | 'straight'
  dashed?: boolean
}

export interface ClusterGroupInput {
  title: string
  color?: string
  shape_ids: string[]
}

const VALID_TLDRAW_COLORS = new Set([
  'black',
  'grey',
  'light-violet',
  'violet',
  'blue',
  'light-blue',
  'yellow',
  'orange',
  'green',
  'light-green',
  'light-red',
  'red',
  'white',
])

export function generateBatchId(prefix = 'batch'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function buildParchmentMeta(
  ctx: CanvasActionContext,
  batchId: string
): { parchment: ParchmentProvenanceMeta } {
  return {
    parchment: {
      source: ctx.source,
      batchId,
      status: ctx.ghost ? 'ghost' : 'committed',
      createdAt: new Date().toISOString(),
    },
  }
}

export function normalizeColorToTldraw(raw?: string, fallback = 'yellow'): any {
  if (!raw || typeof raw !== 'string') return fallback
  const trimmed = raw.trim().toLowerCase().replace(/_/g, '-')
  if (VALID_TLDRAW_COLORS.has(trimmed)) return trimmed
  if (trimmed === 'pink' || trimmed === 'light-pink') return 'light-red'
  if (trimmed === 'purple') return 'violet'
  if (trimmed === 'lavender') return 'light-violet'
  if (trimmed === 'cyan' || trimmed === 'sky') return 'light-blue'
  if (trimmed === 'mint') return 'light-green'
  if (trimmed === 'gray') return 'grey'
  return mapMiroColorToTldraw(raw) || fallback
}

let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined

function getTextMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx !== undefined) return cachedMeasureCtx
  try {
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.font = '500 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      }
      cachedMeasureCtx = ctx
      return ctx
    }
  } catch {}
  cachedMeasureCtx = null
  return null
}

function measureTextWidthPx(text: string): number {
  const ctx = getTextMeasureContext()
  if (ctx) {
    return ctx.measureText(text).width
  }
  return text.length * 8.6
}

function measureWrappedTextBlock(
  label: string,
  targetLineWidthPx = 220
): { maxLineW: number; lineCount: number } {
  const rawParagraphs = String(label || '')
    .replace(/\r/g, '')
    .split('\n')

  let maxLineW = 0
  let totalLines = 0
  const spaceW = measureTextWidthPx(' ')

  for (const para of rawParagraphs) {
    const trimmed = para.trim()
    if (!trimmed) {
      totalLines += 1
      continue
    }
    const words = trimmed.split(/\s+/)
    let curLine = ''
    let curW = 0

    for (const word of words) {
      const wordW = measureTextWidthPx(word)
      if (!curLine) {
        curLine = word
        curW = wordW
      } else if (curW + spaceW + wordW <= targetLineWidthPx) {
        curLine += ' ' + word
        curW += spaceW + wordW
      } else {
        if (curW > maxLineW) maxLineW = curW
        totalLines += 1
        curLine = word
        curW = wordW
      }
    }
    if (curLine) {
      if (curW > maxLineW) maxLineW = curW
      totalLines += 1
    }
  }

  return {
    maxLineW: Math.max(40, Math.ceil(maxLineW)),
    lineCount: Math.max(1, totalLines),
  }
}

/**
 * Computes auto-fitted box dimensions from node label typography and shape geometry,
 * while respecting explicit width/height overrides.
 */
export function measureNodeSize(n: DiagramNodeInput): { w: number; h: number } {
  const shape = n.shape || 'rectangle'
  const wrapWidth = shape === 'note' ? 168 : shape === 'diamond' ? 160 : 220
  const { maxLineW, lineCount } = measureWrappedTextBlock(n.label || '', wrapWidth)

  let autoW = 210
  let autoH = 88

  if (shape === 'note') {
    autoW = 200
    autoH = lineCount > 5 ? 240 : 200
  } else if (shape === 'text') {
    autoW = Math.min(360, Math.max(110, maxLineW + 28))
    autoH = Math.min(260, Math.max(42, lineCount * 24 + 18))
  } else if (shape === 'diamond') {
    const innerH = lineCount * 24 + 40
    autoW = Math.min(340, Math.max(180, Math.ceil(maxLineW * 1.48) + 64))
    autoH = Math.min(260, Math.max(116, Math.ceil(innerH * 1.48)))
  } else if (shape === 'ellipse') {
    const innerH = lineCount * 24 + 36
    autoW = Math.min(340, Math.max(160, Math.ceil(maxLineW * 1.24) + 52))
    autoH = Math.min(240, Math.max(78, Math.ceil(innerH * 1.22)))
  } else {
    autoW = Math.min(320, Math.max(150, maxLineW + 52))
    autoH = Math.min(260, Math.max(68, lineCount * 24 + 38))
  }

  return {
    w: typeof n.w === 'number' && n.w > 20 ? Math.round(n.w) : autoW,
    h: typeof n.h === 'number' && n.h > 20 ? Math.round(n.h) : autoH,
  }
}

function measureEdgeLabelSize(label?: string): { width: number; height: number } {
  if (!label || !label.trim()) return { width: 0, height: 0 }
  const { maxLineW, lineCount } = measureWrappedTextBlock(label.trim(), 160)
  return {
    width: Math.min(200, Math.max(40, maxLineW + 16)),
    height: lineCount * 20 + 8,
  }
}

/**
 * Pure graph layout solver backed by @dagrejs/dagre (for flows and trees)
 * plus overlap-free grid and dynamic radial ring sizing.
 */
export function computeAutoLayoutPositions(
  nodes: DiagramNodeInput[],
  edges: DiagramEdgeInput[],
  layout: string
): Map<string, { x: number; y: number; w: number; h: number }> {
  const sizes = new Map<string, { w: number; h: number }>()
  for (const n of nodes) {
    sizes.set(n.key, measureNodeSize(n))
  }

  const out = new Map<string, { x: number; y: number; w: number; h: number }>()
  if (nodes.length === 0) return out

  if (layout === 'manual') {
    nodes.forEach((n, idx) => {
      const sz = sizes.get(n.key)!
      out.set(n.key, {
        x: typeof n.x === 'number' ? Math.round(n.x) : (idx % 3) * 280,
        y: typeof n.y === 'number' ? Math.round(n.y) : Math.floor(idx / 3) * 180,
        ...sz,
      })
    })
    return out
  }

  if (layout === 'grid') {
    const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length)))
    const rows = Math.ceil(nodes.length / cols)
    const colWidths = new Array(cols).fill(0)
    const rowHeights = new Array(rows).fill(0)

    nodes.forEach((n, idx) => {
      const sz = sizes.get(n.key)!
      const c = idx % cols
      const r = Math.floor(idx / cols)
      if (sz.w > colWidths[c]) colWidths[c] = sz.w
      if (sz.h > rowHeights[r]) rowHeights[r] = sz.h
    })

    const colX = [0]
    for (let c = 1; c < cols; c++) colX.push(colX[c - 1] + colWidths[c - 1] + 52)
    const rowY = [0]
    for (let r = 1; r < rows; r++) rowY.push(rowY[r - 1] + rowHeights[r - 1] + 52)

    nodes.forEach((n, idx) => {
      const sz = sizes.get(n.key)!
      const c = idx % cols
      const r = Math.floor(idx / cols)
      out.set(n.key, { x: Math.round(colX[c]), y: Math.round(rowY[r]), ...sz })
    })
    return out
  }

  const keySet = new Set(nodes.map((n) => n.key))

  if (layout === 'radial') {
    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()
    for (const n of nodes) {
      inDegree.set(n.key, 0)
      adj.set(n.key, [])
    }
    for (const e of edges) {
      if (keySet.has(e.from) && keySet.has(e.to)) {
        adj.get(e.from)!.push(e.to)
        inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1)
      }
    }
    const level = new Map<string, number>()
    const queue: string[] = []
    for (const n of nodes) {
      if ((inDegree.get(n.key) || 0) === 0) {
        level.set(n.key, 0)
        queue.push(n.key)
      }
    }
    if (queue.length === 0) {
      level.set(nodes[0].key, 0)
      queue.push(nodes[0].key)
    }
    let head = 0
    while (head < queue.length) {
      const cur = queue[head++]
      const curLvl = level.get(cur) || 0
      for (const nxt of adj.get(cur) || []) {
        if (!level.has(nxt)) {
          level.set(nxt, curLvl + 1)
          queue.push(nxt)
        }
      }
    }
    for (const n of nodes) {
      if (!level.has(n.key)) level.set(n.key, 0)
    }

    const layers = new Map<number, DiagramNodeInput[]>()
    for (const n of nodes) {
      const lvl = level.get(n.key) || 0
      if (!layers.has(lvl)) layers.set(lvl, [])
      layers.get(lvl)!.push(n)
    }

    let prevRadius = 0
    const sortedLvls = Array.from(layers.keys()).sort((a, b) => a - b)
    for (const lvl of sortedLvls) {
      const grp = layers.get(lvl)!
      if (lvl === 0 && grp.length === 1) {
        const sz = sizes.get(grp[0].key)!
        out.set(grp[0].key, { x: -sz.w / 2, y: -sz.h / 2, ...sz })
        prevRadius = Math.hypot(sz.w, sz.h) / 2
      } else {
        const totalArc = grp.reduce((acc, n) => {
          const sz = sizes.get(n.key)!
          return acc + Math.max(sz.w, sz.h) + 56
        }, 0)
        const minCircumferenceRadius = Math.ceil(totalArc / (2 * Math.PI))
        const radius = Math.max(prevRadius + 240, lvl * 280, minCircumferenceRadius)
        prevRadius = radius
        grp.forEach((n, idx) => {
          const angle = (idx / Math.max(1, grp.length)) * Math.PI * 2 - Math.PI / 2
          const sz = sizes.get(n.key)!
          out.set(n.key, {
            x: Math.round(Math.cos(angle) * radius - sz.w / 2),
            y: Math.round(Math.sin(angle) * radius - sz.h / 2),
            ...sz,
          })
        })
      }
    }
  } else {
    // Dagre Sugiyama layout (horizontal_flow, vertical_flow, tree)
    const g = new graphlib.Graph({ multigraph: true, compound: false })
    const isHorizontal = layout !== 'vertical_flow' && layout !== 'tree'
    g.setGraph({
      rankdir: isHorizontal ? 'LR' : 'TB',
      nodesep: isHorizontal ? 54 : 60,
      ranksep: isHorizontal ? 104 : 96,
      edgesep: 32,
      marginx: 0,
      marginy: 0,
      acyclicer: 'greedy',
      ranker: layout === 'tree' ? 'tight-tree' : 'network-simplex',
    })
    g.setDefaultEdgeLabel(() => ({}))

    for (const n of nodes) {
      const sz = sizes.get(n.key)!
      g.setNode(n.key, { width: sz.w, height: sz.h })
    }

    edges.forEach((e, idx) => {
      if (!keySet.has(e.from) || !keySet.has(e.to)) return
      const lbl = measureEdgeLabelSize(e.label)
      g.setEdge(
        e.from,
        e.to,
        lbl.width > 0
          ? { minlen: 1, width: lbl.width, height: lbl.height, labelpos: 'c' }
          : { minlen: 1 },
        `e_${idx}`
      )
    })

    dagreLayout(g)

    for (const n of nodes) {
      const sz = sizes.get(n.key)!
      const dNode = g.node(n.key)
      const cx = typeof dNode?.x === 'number' && isFinite(dNode.x) ? dNode.x : 0
      const cy = typeof dNode?.y === 'number' && isFinite(dNode.y) ? dNode.y : 0
      out.set(n.key, {
        x: Math.round(cx - sz.w / 2),
        y: Math.round(cy - sz.h / 2),
        ...sz,
      })
    }
  }

  // Normalize all positions so top-left origin is (0, 0)
  let minX = Infinity
  let minY = Infinity
  for (const box of out.values()) {
    if (box.x < minX) minX = box.x
    if (box.y < minY) minY = box.y
  }
  if (isFinite(minX) && isFinite(minY)) {
    for (const box of out.values()) {
      box.x = Math.round(box.x - minX)
      box.y = Math.round(box.y - minY)
    }
  }

  return out
}

function getContentBoundingBox(editor: Editor): {
  minX: number
  minY: number
  maxX: number
  maxY: number
  empty: boolean
} {
  const shapes = editor.getCurrentPageShapes()
  if (shapes.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, empty: true }
  }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let found = false
  for (const s of shapes) {
    const b = editor.getShapePageBounds(s.id)
    if (!b) continue
    found = true
    if (b.minX < minX) minX = b.minX
    if (b.minY < minY) minY = b.minY
    if (b.maxX > maxX) maxX = b.maxX
    if (b.maxY > maxY) maxY = b.maxY
  }
  if (!found) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, empty: true }
  }
  return { minX, minY, maxX, maxY, empty: false }
}

/**
 * Places a new block cleanly without overlapping existing canvas shapes.
 * If 'viewport_center' overlaps existing shapes, automatically steps right of content.
 */
export function resolveNonOverlappingPlacement(
  editor: Editor,
  placement: PlacementSpec | undefined,
  blockW: number,
  blockH: number
): { x: number; y: number } {
  if (
    placement &&
    typeof placement === 'object' &&
    typeof placement.x === 'number' &&
    typeof placement.y === 'number'
  ) {
    return { x: Math.round(placement.x), y: Math.round(placement.y) }
  }

  const vp = editor.getViewportPageBounds()
  const box = getContentBoundingBox(editor)

  if (placement === 'viewport_center') {
    const cx = Math.round(vp.center.x - blockW / 2)
    const cy = Math.round(vp.center.y - blockH / 2)
    if (box.empty) return { x: cx, y: cy }

    const shapes = editor.getCurrentPageShapes()
    const collides = shapes.some((s) => {
      const b = editor.getShapePageBounds(s.id)
      if (!b) return false
      return (
        cx - 40 < b.maxX &&
        cx + blockW + 40 > b.minX &&
        cy - 40 < b.maxY &&
        cy + blockH + 40 > b.minY
      )
    })
    if (!collides) return { x: cx, y: cy }
    return { x: Math.round(box.maxX + 120), y: Math.round(box.minY) }
  }

  if (box.empty) {
    return { x: Math.round(vp.center.x - blockW / 2), y: Math.round(vp.center.y - blockH / 2) }
  }
  if (placement === 'below_content') {
    return { x: Math.round(box.minX), y: Math.round(box.maxY + 120) }
  }
  return { x: Math.round(box.maxX + 120), y: Math.round(box.minY) }
}

export function actionCreateFrame(
  editor: Editor,
  args: { title?: string; width?: number; height?: number; color?: string; placement?: PlacementSpec },
  ctx: CanvasActionContext
) {
  const title = String(args?.title || 'Section').trim() || 'Section'
  const w = Math.max(200, Number(args?.width) || 800)
  const h = Math.max(160, Number(args?.height) || 560)
  const pos = resolveNonOverlappingPlacement(editor, args?.placement, w, h)
  const id = createShapeId()
  const color = normalizeColorToTldraw(args?.color, 'black')
  const batchId = ctx.batchId || generateBatchId('frame')

  editor.markHistoryStoppingPoint('ai:create_frame')
  editor.run(() => {
    editor.createShapes([
      {
        id,
        type: 'frame',
        x: pos.x,
        y: pos.y,
        props: {
          w,
          h,
          name: title,
          color,
        },
        meta: buildParchmentMeta(ctx, batchId),
      },
    ])
    ctx.enforceLayerOrder(editor)
    editor.select(id)
  })

  ctx.notify?.(
    ctx.ghost
      ? `Proposed frame "${title}" — Accept or Discard on canvas`
      : `Agent added frame "${title}"`
  )
  return {
    frame_id: id,
    title,
    bounds: { x: pos.x, y: pos.y, w, h },
    batch_id: batchId,
    ghost: Boolean(ctx.ghost),
  }
}

export function actionAddStickies(
  editor: Editor,
  args: {
    items?: Array<{ text: string; color?: string }>
    layout?: string
    columns?: number
    frame_id?: string
    placement?: PlacementSpec
  },
  ctx: CanvasActionContext
) {
  const items = Array.isArray(args?.items) ? args.items : []
  if (items.length === 0) throw new Error('items array must not be empty')

  const layout = args?.layout || 'grid'
  const cols =
    layout === 'row'
      ? items.length
      : layout === 'column'
        ? 1
        : Math.max(1, Number(args?.columns) || 3)
  const stepX = 224
  const stepY = 224
  const rows = Math.ceil(items.length / cols)
  const blockW = Math.min(items.length, cols) * stepX - 24
  const blockH = rows * stepY - 24

  const parentFrame = args?.frame_id ? editor.getShape(args.frame_id as TLShapeId) : null
  const parentId =
    parentFrame && parentFrame.type === 'frame' ? (parentFrame.id as TLParentId) : undefined

  let originX = 0
  let originY = 0
  if (parentId) {
    const existingChildren = editor.getSortedChildIdsForParent(parentId)
    if (existingChildren.length > 0) {
      const startRow = Math.ceil(existingChildren.length / cols)
      originX = 40
      originY = 56 + startRow * stepY
    } else {
      originX = 40
      originY = 56
    }
  } else {
    const pos = resolveNonOverlappingPlacement(editor, args?.placement, blockW, blockH)
    originX = pos.x
    originY = pos.y
  }

  const batchId = ctx.batchId || generateBatchId('stickies')
  const provMeta = buildParchmentMeta(ctx, batchId)
  const createdIds: string[] = []
  const partials: any[] = items.map((item: any, idx: number) => {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    const id = createShapeId()
    createdIds.push(id)
    const tlColor = normalizeColorToTldraw(item?.color, 'yellow')
    const hex = resolveMiroExactColor(item?.color || tlColor)
    const textColor = getContrastTextColor(hex)
    return {
      id,
      type: 'note',
      ...(parentId ? { parentId } : {}),
      x: Math.round(originX + col * stepX),
      y: Math.round(originY + row * stepY),
      props: {
        color: tlColor,
        richText: toRichText(String(item?.text ?? '')),
        size: 'm',
        font: 'sans',
      },
      meta: {
        ...provMeta,
        fillColor: hex,
        textColor,
        fontFamily: "'Inter', sans-serif",
        isSticky: true,
      },
    }
  })

  editor.markHistoryStoppingPoint('ai:add_stickies')
  editor.run(() => {
    editor.createShapes(partials)
    if (parentFrame && parentFrame.type === 'frame') {
      const fp: any = parentFrame.props || {}
      const neededW = originX + blockW + 40
      const neededH = originY + blockH + 40
      if ((fp.w || 0) < neededW || (fp.h || 0) < neededH) {
        editor.updateShapes([
          {
            id: parentFrame.id,
            type: 'frame',
            props: {
              w: Math.max(fp.w || 0, Math.round(neededW)),
              h: Math.max(fp.h || 0, Math.round(neededH)),
            },
          },
        ])
      }
    }
    ctx.enforceLayerOrder(editor)
    editor.select(...(createdIds as TLShapeId[]))
  })

  ctx.notify?.(
    ctx.ghost
      ? `Proposed ${createdIds.length} sticky note${createdIds.length === 1 ? '' : 's'} — Accept or Discard`
      : `Agent added ${createdIds.length} sticky note${createdIds.length === 1 ? '' : 's'}`
  )
  return {
    created_ids: createdIds,
    frame_id: parentId || undefined,
    bounds: { x: originX, y: originY, w: blockW, h: blockH },
    batch_id: batchId,
    ghost: Boolean(ctx.ghost),
  }
}

export function actionAddDiagram(
  editor: Editor,
  args: {
    nodes?: DiagramNodeInput[]
    edges?: DiagramEdgeInput[]
    auto_layout?: string
    frame_title?: string
    placement?: PlacementSpec
  },
  ctx: CanvasActionContext
) {
  const nodes: DiagramNodeInput[] = Array.isArray(args?.nodes) ? args.nodes : []
  const edges: DiagramEdgeInput[] = Array.isArray(args?.edges) ? args.edges : []
  if (nodes.length === 0) throw new Error('nodes array must not be empty')

  const layout = String(args?.auto_layout || 'horizontal_flow')
  const relPositions = computeAutoLayoutPositions(nodes, edges, layout)

  let rawMinX = Infinity
  let rawMinY = Infinity
  let rawMaxX = -Infinity
  let rawMaxY = -Infinity
  for (const r of relPositions.values()) {
    if (r.x < rawMinX) rawMinX = r.x
    if (r.y < rawMinY) rawMinY = r.y
    if (r.x + r.w > rawMaxX) rawMaxX = r.x + r.w
    if (r.y + r.h > rawMaxY) rawMaxY = r.y + r.h
  }
  const diagW = Math.max(220, rawMaxX - rawMinX)
  const diagH = Math.max(120, rawMaxY - rawMinY)
  const frameTitle =
    typeof args?.frame_title === 'string' && args.frame_title.trim() ? args.frame_title.trim() : ''
  const framePadX = frameTitle ? 56 : 0
  const framePadTop = frameTitle ? 72 : 0

  const origin = resolveNonOverlappingPlacement(
    editor,
    args?.placement,
    diagW + framePadX * 2,
    diagH + framePadTop + (frameTitle ? 56 : 0)
  )

  const batchId = ctx.batchId || generateBatchId('diagram')
  const provMeta = buildParchmentMeta(ctx, batchId)
  const frameId = frameTitle ? createShapeId() : undefined
  const keyToShapeId: Record<string, TLShapeId> = {}
  const shapePartials: any[] = []
  const createdGeom = new Map<string, { x: number; y: number; w: number; h: number }>()

  if (frameId) {
    shapePartials.push({
      id: frameId,
      type: 'frame',
      x: origin.x,
      y: origin.y,
      props: {
        w: Math.round(diagW + framePadX * 2),
        h: Math.round(diagH + framePadTop + 56),
        name: frameTitle,
        color: 'black',
      },
      meta: provMeta,
    })
  }

  for (const n of nodes) {
    const box = relPositions.get(n.key)!
    const id = createShapeId()
    keyToShapeId[n.key] = id
    const pageX = Math.round(origin.x + framePadX + (box.x - rawMinX))
    const pageY = Math.round(origin.y + framePadTop + (box.y - rawMinY))
    createdGeom.set(id, { x: pageX, y: pageY, w: box.w, h: box.h })

    const localX = frameId ? Math.round(framePadX + (box.x - rawMinX)) : pageX
    const localY = frameId ? Math.round(framePadTop + (box.y - rawMinY)) : pageY
    const tlColor = normalizeColorToTldraw(n.color, n.shape === 'note' ? 'yellow' : 'black')

    if (n.shape === 'note') {
      const hex = resolveMiroExactColor(n.color || tlColor)
      const textColor = getContrastTextColor(hex)
      shapePartials.push({
        id,
        type: 'note',
        ...(frameId ? { parentId: frameId } : {}),
        x: localX,
        y: localY,
        props: {
          color: tlColor,
          richText: toRichText(String(n.label || '')),
          size: 'm',
          font: 'sans',
        },
        meta: {
          ...provMeta,
          fillColor: hex,
          textColor,
          fontFamily: "'Inter', sans-serif",
          isSticky: true,
        },
      })
    } else if (n.shape === 'text') {
      shapePartials.push({
        id,
        type: 'text',
        ...(frameId ? { parentId: frameId } : {}),
        x: localX,
        y: localY,
        props: {
          color: tlColor,
          richText: toRichText(String(n.label || '')),
          size: 'm',
          font: 'sans',
          w: box.w,
          autoSize: false,
        },
        meta: provMeta,
      })
    } else {
      const geoKind = n.shape === 'ellipse' ? 'ellipse' : n.shape === 'diamond' ? 'diamond' : 'rectangle'
      shapePartials.push({
        id,
        type: 'geo',
        ...(frameId ? { parentId: frameId } : {}),
        x: localX,
        y: localY,
        props: {
          geo: geoKind,
          w: box.w,
          h: box.h,
          color: tlColor,
          labelColor: 'black',
          fill: n.fill || 'semi',
          dash: 'draw',
          size: 'm',
          font: 'sans',
          align: 'middle',
          verticalAlign: 'middle',
          richText: toRichText(String(n.label || '')),
        },
        meta: provMeta,
      })
    }
  }

  const defaultArrowProps = (editor.getShapeUtil('arrow') as any)?.getDefaultProps?.() || {}
  const arrowIds: TLShapeId[] = []
  const pendingBindings: Array<{ arrowId: TLShapeId; targetId: TLShapeId; terminal: 'start' | 'end' }> = []
  const arrowPartials: any[] = []

  const resolveEndpoint = (ref: string): { id: TLShapeId; cx: number; cy: number } | null => {
    if (keyToShapeId[ref]) {
      const sid = keyToShapeId[ref]
      const g = createdGeom.get(sid)!
      return { id: sid, cx: g.x + g.w / 2, cy: g.y + g.h / 2 }
    }
    const existing = editor.getShape(ref as TLShapeId)
    if (existing) {
      const b = editor.getShapePageBounds(existing.id)
      if (b) return { id: existing.id, cx: b.center.x, cy: b.center.y }
    }
    return null
  }

  for (const e of edges) {
    const src = resolveEndpoint(e.from)
    const dst = resolveEndpoint(e.to)
    if (!src || !dst) continue

    const arrowId = createShapeId()
    arrowIds.push(arrowId)
    const kind = e.style === 'curved' ? 'arc' : e.style === 'straight' ? 'arc' : 'elbow'
    const localStartX = frameId ? src.cx - origin.x : src.cx
    const localStartY = frameId ? src.cy - origin.y : src.cy

    arrowPartials.push({
      id: arrowId,
      type: 'arrow',
      ...(frameId ? { parentId: frameId } : {}),
      x: Math.round(localStartX),
      y: Math.round(localStartY),
      props: {
        ...defaultArrowProps,
        kind,
        bend: 0,
        dash: e.dashed ? 'dashed' : 'draw',
        color: 'grey',
        size: 's',
        fill: 'none',
        font: 'sans',
        labelColor: 'black',
        arrowheadStart: 'none',
        arrowheadEnd: 'arrow',
        text: String(e.label || ''),
        start: { x: 0, y: 0 },
        end: { x: Math.round(dst.cx - src.cx), y: Math.round(dst.cy - src.cy) },
      },
      meta: provMeta,
    })
    pendingBindings.push({ arrowId, targetId: src.id, terminal: 'start' })
    pendingBindings.push({ arrowId, targetId: dst.id, terminal: 'end' })
  }

  editor.markHistoryStoppingPoint('ai:add_shapes_and_connectors')
  editor.run(() => {
    editor.createShapes([...shapePartials, ...arrowPartials])
    for (const b of pendingBindings) {
      try {
        editor.createBinding({
          type: 'arrow',
          fromId: b.arrowId,
          toId: b.targetId,
          props: {
            terminal: b.terminal,
            normalizedAnchor: { x: 0.5, y: 0.5 },
            isExact: false,
            isPrecise: false,
          },
        } as any)
      } catch {}
    }
    ctx.enforceLayerOrder(editor)
    if (frameId) {
      editor.select(frameId)
    } else {
      editor.select(...Object.values(keyToShapeId))
    }
  })

  ctx.notify?.(
    ctx.ghost
      ? `Proposed diagram (${nodes.length} items) — Accept or Discard on canvas`
      : `Agent drew ${nodes.length} shape${nodes.length === 1 ? '' : 's'} & ${arrowIds.length} connector${arrowIds.length === 1 ? '' : 's'}`
  )
  return {
    created_ids: keyToShapeId,
    arrow_ids: arrowIds,
    frame_id: frameId,
    bounds: {
      x: origin.x,
      y: origin.y,
      w: Math.round(diagW + framePadX * 2),
      h: Math.round(diagH + framePadTop + (frameTitle ? 56 : 0)),
    },
    batch_id: batchId,
    ghost: Boolean(ctx.ghost),
  }
}

/**
 * Organizes existing shapes into clean side-by-side titled theme frames
 * inside one atomic undo step.
 */
export function actionClusterShapes(
  editor: Editor,
  args: { groups?: ClusterGroupInput[]; placement?: PlacementSpec; columns_per_group?: number },
  ctx: CanvasActionContext
) {
  const groups = Array.isArray(args?.groups) ? args.groups : []
  if (groups.length === 0) throw new Error('groups array must not be empty')

  const colsPerGroup = Math.max(1, Math.min(6, Number(args?.columns_per_group) || 3))
  const padX = 36
  const padTop = 60
  const padBottom = 36
  const cellGap = 24
  const groupGap = 56
  const batchId = ctx.batchId || generateBatchId('cluster')
  const provMeta = buildParchmentMeta(ctx, batchId)

  const resolvedGroups: Array<{
    title: string
    color: any
    shapes: Array<{ id: TLShapeId; type: string; w: number; h: number }>
    frameW: number
    frameH: number
  }> = []
  const skippedIds: string[] = []
  const seenShapeIds = new Set<string>()

  for (const grp of groups) {
    const title = String(grp?.title || 'Cluster').trim() || 'Cluster'
    const color = normalizeColorToTldraw(grp?.color, 'black')
    const ids = Array.isArray(grp?.shape_ids) ? grp.shape_ids : []
    const validShapes: Array<{ id: TLShapeId; type: string; w: number; h: number }> = []

    for (const rawId of ids) {
      if (typeof rawId !== 'string' || seenShapeIds.has(rawId)) continue
      const existing = editor.getShape(rawId as TLShapeId)
      if (!existing || existing.type === 'frame' || existing.type === 'arrow') {
        skippedIds.push(String(rawId))
        continue
      }
      seenShapeIds.add(rawId)
      const b = editor.getShapePageBounds(existing.id)
      validShapes.push({
        id: existing.id,
        type: existing.type,
        w: Math.max(80, Math.round(b?.w || (existing.props as any)?.w || 200)),
        h: Math.max(48, Math.round(b?.h || (existing.props as any)?.h || 200)),
      })
    }

    if (validShapes.length === 0) continue

    const cols = Math.min(colsPerGroup, validShapes.length)
    const rows = Math.ceil(validShapes.length / cols)
    const colWidths = new Array(cols).fill(0)
    const rowHeights = new Array(rows).fill(0)
    validShapes.forEach((s, idx) => {
      const c = idx % cols
      const r = Math.floor(idx / cols)
      if (s.w > colWidths[c]) colWidths[c] = s.w
      if (s.h > rowHeights[r]) rowHeights[r] = s.h
    })

    const gridW = colWidths.reduce((a, b) => a + b, 0) + Math.max(0, cols - 1) * cellGap
    const gridH = rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rows - 1) * cellGap

    resolvedGroups.push({
      title,
      color,
      shapes: validShapes,
      frameW: Math.round(gridW + padX * 2),
      frameH: Math.round(gridH + padTop + padBottom),
    })
  }

  if (resolvedGroups.length === 0) {
    throw new Error('No valid shapes found to cluster')
  }

  const totalW =
    resolvedGroups.reduce((a, g) => a + g.frameW, 0) +
    Math.max(0, resolvedGroups.length - 1) * groupGap
  const totalH = Math.max(...resolvedGroups.map((g) => g.frameH))
  const origin = resolveNonOverlappingPlacement(editor, args?.placement, totalW, totalH)

  const framePartials: any[] = []
  const reparentOps: Array<{ frameId: TLParentId; shapeIds: TLShapeId[] }> = []
  const shapeMoveUpdates: any[] = []
  const createdFrameIds: string[] = []
  let curX = origin.x

  for (const grp of resolvedGroups) {
    const frameId = createShapeId()
    createdFrameIds.push(frameId)
    framePartials.push({
      id: frameId,
      type: 'frame',
      x: Math.round(curX),
      y: Math.round(origin.y),
      props: {
        w: grp.frameW,
        h: grp.frameH,
        name: grp.title,
        color: grp.color,
      },
      meta: provMeta,
    })

    const cols = Math.min(colsPerGroup, grp.shapes.length)
    const rows = Math.ceil(grp.shapes.length / cols)
    const colWidths = new Array(cols).fill(0)
    const rowHeights = new Array(rows).fill(0)
    grp.shapes.forEach((s, idx) => {
      const c = idx % cols
      const r = Math.floor(idx / cols)
      if (s.w > colWidths[c]) colWidths[c] = s.w
      if (s.h > rowHeights[r]) rowHeights[r] = s.h
    })

    const colOffsets = [padX]
    for (let c = 1; c < cols; c++) colOffsets.push(colOffsets[c - 1] + colWidths[c - 1] + cellGap)
    const rowOffsets = [padTop]
    for (let r = 1; r < rows; r++) rowOffsets.push(rowOffsets[r - 1] + rowHeights[r - 1] + cellGap)

    reparentOps.push({
      frameId: frameId as TLParentId,
      shapeIds: grp.shapes.map((s) => s.id),
    })

    grp.shapes.forEach((s, idx) => {
      const c = idx % cols
      const r = Math.floor(idx / cols)
      shapeMoveUpdates.push({
        id: s.id,
        type: s.type,
        x: Math.round(colOffsets[c]),
        y: Math.round(rowOffsets[r]),
      })
    })

    curX += grp.frameW + groupGap
  }

  let groupedCount = 0
  editor.markHistoryStoppingPoint('ai:cluster_shapes')
  editor.run(() => {
    editor.createShapes(framePartials)
    for (const op of reparentOps) {
      try {
        editor.reparentShapes(op.shapeIds, op.frameId)
        groupedCount += op.shapeIds.length
      } catch {}
    }
    if (shapeMoveUpdates.length > 0) {
      editor.updateShapes(shapeMoveUpdates)
    }
    ctx.enforceLayerOrder(editor)
    editor.select(...(createdFrameIds as TLShapeId[]))
  })

  ctx.notify?.(
    `Grouped ${groupedCount} item${groupedCount === 1 ? '' : 's'} into ${createdFrameIds.length} cluster frame${createdFrameIds.length === 1 ? '' : 's'}`
  )
  return {
    created_frame_ids: createdFrameIds,
    grouped_count: groupedCount,
    skipped_ids: skippedIds,
    batch_id: batchId,
  }
}

export function actionInsertTemplate(
  editor: Editor,
  args: { template_id?: string; placement?: PlacementSpec },
  ctx: CanvasActionContext
) {
  const query = String(args?.template_id || '').trim().toLowerCase()
  const tpl = DESIGNER_TEMPLATES.find(
    (t) => t.id.toLowerCase() === query || t.title.toLowerCase() === query
  )
  if (!tpl) {
    throw new Error(`Unknown template_id '${args?.template_id}'. Call list_templates to see valid IDs.`)
  }
  const estW = 1100
  const estH = 720
  const pos = resolveNonOverlappingPlacement(editor, args?.placement, estW, estH)
  const centerX = pos.x + estW / 2
  const centerY = pos.y + estH / 2
  const batchId = ctx.batchId || generateBatchId('template')
  const provMeta = buildParchmentMeta(ctx, batchId)
  const shapes = tpl.generateShapes(centerX, centerY).map((s: any) => ({
    ...s,
    meta: { ...(s.meta || {}), ...provMeta },
  }))

  editor.markHistoryStoppingPoint('ai:insert_template')
  editor.run(() => {
    editor.createShapes(shapes)
    ctx.enforceLayerOrder(editor)
  })

  ctx.notify?.(`Agent inserted template "${tpl.title}"`)
  return {
    template_id: tpl.id,
    title: tpl.title,
    created_count: shapes.length,
    batch_id: batchId,
  }
}

export function actionUpdateShapes(
  editor: Editor,
  args: {
    updates?: Array<{
      id: string
      text?: string
      color?: string
      x?: number
      y?: number
      w?: number
      h?: number
      parent_frame_id?: string
    }>
  },
  ctx: CanvasActionContext
) {
  const updates = Array.isArray(args?.updates) ? args.updates : []
  if (updates.length === 0) throw new Error('updates array must not be empty')

  const toUpdate: any[] = []
  const reparentOps: Array<{ id: TLShapeId; parentId: TLParentId }> = []

  for (const u of updates) {
    const id = u?.id as TLShapeId
    if (!id) continue
    const existing = editor.getShape(id)
    if (!existing) continue

    const patch: any = { id, type: existing.type }
    if (typeof u.x === 'number') patch.x = u.x
    if (typeof u.y === 'number') patch.y = u.y

    const propsPatch: any = {}
    const metaPatch: any = {}
    if (typeof u.text === 'string') {
      if (existing.type === 'frame') {
        propsPatch.name = u.text
      } else if (existing.type === 'arrow') {
        propsPatch.text = u.text
      } else {
        propsPatch.richText = toRichText(u.text)
      }
    }
    if (typeof u.color === 'string') {
      const tlColor = normalizeColorToTldraw(u.color, (existing.props as any)?.color || 'yellow')
      propsPatch.color = tlColor
      if (existing.type === 'note') {
        const hex = resolveMiroExactColor(u.color || tlColor)
        metaPatch.fillColor = hex
        metaPatch.textColor = getContrastTextColor(hex)
      }
    }
    if (typeof u.w === 'number' && existing.type !== 'note' && existing.type !== 'arrow') {
      propsPatch.w = u.w
    }
    if (
      typeof u.h === 'number' &&
      (existing.type === 'geo' || existing.type === 'frame' || existing.type === 'image')
    ) {
      propsPatch.h = u.h
    }
    if (Object.keys(propsPatch).length > 0) patch.props = propsPatch
    if (Object.keys(metaPatch).length > 0) patch.meta = metaPatch

    toUpdate.push(patch)
    if (typeof u.parent_frame_id === 'string' && u.parent_frame_id) {
      reparentOps.push({ id, parentId: u.parent_frame_id as TLParentId })
    }
  }

  editor.markHistoryStoppingPoint('ai:update_shapes')
  editor.run(() => {
    if (toUpdate.length > 0) editor.updateShapes(toUpdate)
    for (const op of reparentOps) {
      try {
        editor.reparentShapes([op.id], op.parentId)
      } catch {}
    }
    ctx.enforceLayerOrder(editor)
  })

  ctx.notify?.(`Agent updated ${toUpdate.length} shape${toUpdate.length === 1 ? '' : 's'}`)
  return { updated_count: toUpdate.length }
}

export function actionDeleteShapes(
  editor: Editor,
  args: { ids?: string[] },
  ctx: CanvasActionContext
) {
  const ids = Array.isArray(args?.ids) ? args.ids : []
  const validIds = ids.filter((id: string) => Boolean(editor.getShape(id as TLShapeId))) as TLShapeId[]
  if (validIds.length > 0) {
    editor.markHistoryStoppingPoint('ai:delete_shapes')
    editor.run(() => {
      editor.deleteShapes(validIds)
    })
    ctx.notify?.(`Agent deleted ${validIds.length} shape${validIds.length === 1 ? '' : 's'}`)
  }
  return { deleted_count: validIds.length }
}

export function acceptGhostBatch(
  editor: Editor,
  batchId?: string,
  enforceLayerOrder?: (ed: Editor) => void
): { accepted_count: number; batch_ids: string[] } {
  const matches: any[] = []
  const batchIds = new Set<string>()

  for (const s of editor.getCurrentPageShapes()) {
    const p = (s.meta as any)?.parchment
    if (p?.status === 'ghost' && (!batchId || p.batchId === batchId)) {
      if (p.batchId) batchIds.add(p.batchId)
      matches.push({
        id: s.id,
        type: s.type,
        meta: {
          ...s.meta,
          parchment: {
            ...p,
            status: 'committed',
          },
        },
      })
    }
  }

  if (matches.length > 0) {
    editor.markHistoryStoppingPoint('ai:accept_ghost')
    editor.run(() => {
      editor.updateShapes(matches)
      enforceLayerOrder?.(editor)
    })
  }

  return { accepted_count: matches.length, batch_ids: Array.from(batchIds) }
}

export function discardGhostBatch(
  editor: Editor,
  batchId?: string
): { discarded_count: number; batch_ids: string[] } {
  const ids: TLShapeId[] = []
  const batchIds = new Set<string>()

  for (const s of editor.getCurrentPageShapes()) {
    const p = (s.meta as any)?.parchment
    if (p?.status === 'ghost' && (!batchId || p.batchId === batchId)) {
      if (p.batchId) batchIds.add(p.batchId)
      ids.push(s.id)
    }
  }

  if (ids.length > 0) {
    editor.markHistoryStoppingPoint('ai:discard_ghost')
    editor.run(() => {
      editor.deleteShapes(ids)
    })
  }

  return { discarded_count: ids.length, batch_ids: Array.from(batchIds) }
}
