import type { Editor, TLShape, TLShapeId } from 'tldraw'

export type ParchmentProvenanceSource = 'user' | 'mcp' | 'copilot'
export type ParchmentProposalStatus = 'committed' | 'ghost'

export type ParchmentProvenanceMeta = {
  source: ParchmentProvenanceSource
  batchId?: string
  status: ParchmentProposalStatus
  createdAt?: string
}

export interface SpatialBounds {
  x: number
  y: number
  w: number
  h: number
}

export interface SpatialCluster {
  id: string
  frameId: string | null
  shapeIds: string[]
  count: number
  bounds: SpatialBounds
  dominantColor?: string
  summaryTexts: string[]
}

export interface GhostBatchSummary {
  batchId: string
  source: ParchmentProvenanceSource
  shapeIds: TLShapeId[]
  count: number
}

export interface CompiledShapeSummary {
  id: string
  type: string
  text: string
  color?: string
  parentId: string
  inferredFrameId?: string
  url?: string
  bounds?: SpatialBounds
  provenance?: ParchmentProvenanceMeta
}

export interface CompiledFrameSummary {
  id: string
  type: string
  text: string
  color?: string
  parentId: string
  spatialChildCount: number
  bounds?: SpatialBounds
  provenance?: ParchmentProvenanceMeta
}

export interface CompiledConnectionSummary {
  id: string
  from: string
  to: string
  label: string
  color: string
}

export interface CompiledSpatialContext {
  title: string
  scope: string
  shapeCount: number
  selectedIds: string[]
  viewportBounds: SpatialBounds
  frames: CompiledFrameSummary[]
  shapes: CompiledShapeSummary[]
  connections: CompiledConnectionSummary[]
  clusters: SpatialCluster[]
  pendingGhostBatches: Array<{
    batchId: string
    source: ParchmentProvenanceSource
    count: number
  }>
}

/**
 * Extracts readable plain text from a tldraw ProseMirror richText AST or raw string.
 */
export function extractShapePlainText(richTextOrText: any): string {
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

export function sanitizeAssetUrlForAi(url?: string): string {
  if (!url || typeof url !== 'string') return ''
  if (url.startsWith('data:')) {
    const semi = url.indexOf(';')
    return semi > 5 ? `[embedded ${url.slice(5, semi)}]` : '[embedded asset]'
  }
  return url
}

export function getParchmentMeta(shape: TLShape): ParchmentProvenanceMeta | null {
  const p = (shape.meta as any)?.parchment
  if (!p || typeof p !== 'object') return null
  if (p.status !== 'ghost' && p.status !== 'committed') return null
  return {
    source: (p.source as ParchmentProvenanceSource) || 'user',
    batchId: typeof p.batchId === 'string' ? p.batchId : undefined,
    status: p.status,
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : undefined,
  }
}

interface PageBox {
  x: number
  y: number
  w: number
  h: number
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/**
 * Resolves the owning frame for a shape via explicit tldraw parentId first,
 * falling back to spatial containment (smallest enclosing frame by area).
 */
export function inferSpatialFrameId(
  shape: TLShape,
  shapeBounds: PageBox | null,
  frameBoundsMap: Map<string, PageBox>
): string | null {
  if (frameBoundsMap.has(shape.parentId)) {
    return shape.parentId
  }
  if (!shapeBounds || frameBoundsMap.size === 0) return null

  const cx = shapeBounds.minX + shapeBounds.w / 2
  const cy = shapeBounds.minY + shapeBounds.h / 2
  let bestFrameId: string | null = null
  let bestArea = Infinity

  for (const [frameId, fb] of frameBoundsMap.entries()) {
    if (frameId === shape.id) continue
    if (cx >= fb.minX && cx <= fb.maxX && cy >= fb.minY && cy <= fb.maxY) {
      const area = Math.max(1, fb.w * fb.h)
      if (area < bestArea) {
        bestArea = area
        bestFrameId = frameId
      }
    }
  }
  return bestFrameId
}

/**
 * Detects visual clusters of nearby elements within the same frame scope using Union-Find.
 */
export function detectProximityClusters(
  editor: Editor,
  elements: TLShape[],
  boundsById: Map<string, PageBox>,
  frameByShapeId: Map<string, string | null>,
  gapThreshold = 140
): SpatialCluster[] {
  const candidates = elements.filter(
    (s) => s.type !== 'frame' && s.type !== 'arrow' && boundsById.has(s.id)
  )
  if (candidates.length < 2) return []

  const n = candidates.length
  const parent = Array.from({ length: n }, (_, i) => i)
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const union = (a: number, b: number) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[rb] = ra
  }

  for (let i = 0; i < n; i++) {
    const si = candidates[i]
    const bi = boundsById.get(si.id)!
    const fi = frameByShapeId.get(si.id) ?? null
    for (let j = i + 1; j < n; j++) {
      const sj = candidates[j]
      const fj = frameByShapeId.get(sj.id) ?? null
      if (fi !== fj) continue
      const bj = boundsById.get(sj.id)!
      const overlaps =
        bi.minX - gapThreshold <= bj.maxX &&
        bj.minX - gapThreshold <= bi.maxX &&
        bi.minY - gapThreshold <= bj.maxY &&
        bj.minY - gapThreshold <= bi.maxY
      if (overlaps) {
        union(i, j)
      }
    }
  }

  const groups = new Map<number, TLShape[]>()
  for (let i = 0; i < n; i++) {
    const root = find(i)
    if (!groups.has(root)) groups.set(root, [])
    groups.get(root)!.push(candidates[i])
  }

  const clusters: SpatialCluster[] = []
  let idx = 1
  for (const grp of groups.values()) {
    if (grp.length < 2) continue
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    const colorCounts = new Map<string, number>()
    const summaryTexts: string[] = []

    for (const s of grp) {
      const b = boundsById.get(s.id)!
      if (b.minX < minX) minX = b.minX
      if (b.minY < minY) minY = b.minY
      if (b.maxX > maxX) maxX = b.maxX
      if (b.maxY > maxY) maxY = b.maxY

      const c = (s.props as any)?.color
      if (typeof c === 'string' && c) {
        colorCounts.set(c, (colorCounts.get(c) || 0) + 1)
      }
      if (summaryTexts.length < 5) {
        const p: any = s.props || {}
        const txt = (extractShapePlainText(p.richText) || p.text || '').replace(/\s+/g, ' ').trim()
        if (txt) summaryTexts.push(txt.slice(0, 64))
      }
    }

    let dominantColor: string | undefined
    let bestCount = 0
    for (const [color, count] of colorCounts.entries()) {
      if (count > bestCount) {
        bestCount = count
        dominantColor = color
      }
    }

    clusters.push({
      id: `cluster_${idx++}`,
      frameId: frameByShapeId.get(grp[0].id) ?? null,
      shapeIds: grp.map((s) => s.id),
      count: grp.length,
      bounds: {
        x: Math.round(minX),
        y: Math.round(minY),
        w: Math.round(maxX - minX),
        h: Math.round(maxY - minY),
      },
      ...(dominantColor ? { dominantColor } : {}),
      summaryTexts,
    })
  }

  clusters.sort((a, b) => b.count - a.count)
  void editor
  return clusters
}

function serializeShapeSummary(
  editor: Editor,
  s: TLShape,
  bounds: PageBox | null,
  includeBounds: boolean,
  inferredFrameId: string | null
): CompiledShapeSummary {
  const props: any = s.props || {}
  const meta: any = s.meta || {}

  let text = ''
  if (s.type === 'frame') {
    text = props.name || 'Untitled Frame'
  } else if (s.type === 'arrow') {
    text = extractShapePlainText(props.richText) || props.text || ''
  } else {
    text = extractShapePlainText(props.richText) || (typeof props.text === 'string' ? props.text : '')
  }

  if (!text) {
    text = props.altText || meta.title || meta.brandName || meta.gifTitle || ''
  }

  let url = sanitizeAssetUrlForAi(props.url)
  if (!url && props.assetId) {
    const asset: any = editor.getAsset(props.assetId)
    if (asset?.props) {
      if (!text && asset.props.name) text = asset.props.name
      url = sanitizeAssetUrlForAi(asset.props.src)
    }
  }

  const out: CompiledShapeSummary = {
    id: s.id,
    type: s.type === 'geo' && props.geo ? props.geo : s.type,
    text,
    color: props.color || undefined,
    parentId: s.parentId,
  }
  if (inferredFrameId && inferredFrameId !== s.parentId) {
    out.inferredFrameId = inferredFrameId
  }
  if (url) out.url = url
  if (includeBounds && bounds) {
    out.bounds = {
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      w: Math.round(bounds.w),
      h: Math.round(bounds.h),
    }
  }
  const prov = getParchmentMeta(s)
  if (prov) out.provenance = prov
  return out
}

export function getGhostShapeSummary(editor: Editor): {
  totalCount: number
  batches: GhostBatchSummary[]
} {
  const byBatch = new Map<string, GhostBatchSummary>()
  let totalCount = 0

  for (const s of editor.getCurrentPageShapes()) {
    const p = getParchmentMeta(s)
    if (p && p.status === 'ghost') {
      totalCount++
      const batchId = p.batchId || 'unbatched'
      if (!byBatch.has(batchId)) {
        byBatch.set(batchId, {
          batchId,
          source: p.source,
          shapeIds: [],
          count: 0,
        })
      }
      const entry = byBatch.get(batchId)!
      entry.shapeIds.push(s.id)
      entry.count++
    }
  }

  return {
    totalCount,
    batches: Array.from(byBatch.values()),
  }
}

/**
 * Shared Spatial Context Compiler used by MCP and upcoming Right-Side AI Copilot.
 * Infers frame containment spatially, computes proximity clusters, and surfaces pending ghost proposals.
 */
export function compileSpatialContext(
  editor: Editor,
  boardTitle: string,
  args: {
    scope?: string
    frame_id?: string
    include_bounds?: boolean
    include_clusters?: boolean
  } = {}
): CompiledSpatialContext {
  const scope = args.scope || 'all'
  const includeBounds = args.include_bounds !== false
  const includeClusters = args.include_clusters !== false

  const allShapes = editor.getCurrentPageShapes()
  const selectedSet = new Set(editor.getSelectedShapeIds())
  const vp = editor.getViewportPageBounds()

  const boundsById = new Map<string, PageBox>()
  const frameBoundsMap = new Map<string, PageBox>()

  for (const s of allShapes) {
    const b = editor.getShapePageBounds(s.id)
    if (b) {
      boundsById.set(s.id, b)
      if (s.type === 'frame') {
        frameBoundsMap.set(s.id, b)
      }
    }
  }

  const inferredFrameById = new Map<string, string | null>()
  const spatialChildCounts = new Map<string, number>()

  for (const s of allShapes) {
    if (s.type === 'frame') continue
    const fid = inferSpatialFrameId(s, boundsById.get(s.id) || null, frameBoundsMap)
    inferredFrameById.set(s.id, fid)
    if (fid && s.type !== 'arrow') {
      spatialChildCounts.set(fid, (spatialChildCounts.get(fid) || 0) + 1)
    }
  }

  let filtered: TLShape[] = allShapes
  if (scope === 'selection') {
    filtered = allShapes.filter((s) => selectedSet.has(s.id))
  } else if (scope === 'viewport') {
    filtered = allShapes.filter((s) => {
      const b = boundsById.get(s.id)
      if (!b) return false
      return b.maxX >= vp.minX && b.minX <= vp.maxX && b.maxY >= vp.minY && b.minY <= vp.maxY
    })
  } else if (scope === 'frame' && args.frame_id) {
    filtered = allShapes.filter(
      (s) =>
        s.id === args.frame_id ||
        s.parentId === args.frame_id ||
        inferredFrameById.get(s.id) === args.frame_id
    )
  }

  const frames: CompiledFrameSummary[] = []
  const shapes: CompiledShapeSummary[] = []
  const connections: CompiledConnectionSummary[] = []

  for (const s of filtered) {
    const b = boundsById.get(s.id) || null
    if (s.type === 'frame') {
      const props: any = s.props || {}
      const frameObj: CompiledFrameSummary = {
        id: s.id,
        type: 'frame',
        text: props.name || 'Untitled Frame',
        color: props.color || undefined,
        parentId: s.parentId,
        spatialChildCount: spatialChildCounts.get(s.id) || 0,
      }
      if (includeBounds && b) {
        frameObj.bounds = {
          x: Math.round(b.x),
          y: Math.round(b.y),
          w: Math.round(b.w),
          h: Math.round(b.h),
        }
      }
      const prov = getParchmentMeta(s)
      if (prov) frameObj.provenance = prov
      frames.push(frameObj)
    } else if (s.type === 'arrow') {
      const bindings = editor.getBindingsFromShape(s.id, 'arrow') as any[]
      const startB = bindings.find((binding) => binding.props?.terminal === 'start')
      const endB = bindings.find((binding) => binding.props?.terminal === 'end')
      const p: any = s.props || {}
      connections.push({
        id: s.id,
        from: startB?.toId || 'unattached',
        to: endB?.toId || 'unattached',
        label: extractShapePlainText(p.richText) || p.text || '',
        color: p.color || 'black',
      })
    } else {
      shapes.push(
        serializeShapeSummary(
          editor,
          s,
          b,
          includeBounds,
          inferredFrameById.get(s.id) || null
        )
      )
    }
  }

  const clusters = includeClusters
    ? detectProximityClusters(editor, filtered, boundsById, inferredFrameById, 140)
    : []

  const ghostSummary = getGhostShapeSummary(editor)

  return {
    title: boardTitle,
    scope,
    shapeCount: allShapes.length,
    selectedIds: Array.from(selectedSet),
    viewportBounds: {
      x: Math.round(vp.x),
      y: Math.round(vp.y),
      w: Math.round(vp.w),
      h: Math.round(vp.h),
    },
    frames,
    shapes,
    connections,
    clusters,
    pendingGhostBatches: ghostSummary.batches.map((b) => ({
      batchId: b.batchId,
      source: b.source,
      count: b.count,
    })),
  }
}

/**
 * Produces a concise semantic Markdown outline for MCP resource reads (`parchment://active-board/outline`).
 */
export function compileBoardOutlineMarkdown(
  editor: Editor,
  boardTitle: string,
  selectionOnly = false
): string {
  const state = compileSpatialContext(editor, boardTitle, {
    scope: selectionOnly ? 'selection' : 'all',
    include_bounds: true,
    include_clusters: !selectionOnly,
  })
  const lines: string[] = [
    `# ${selectionOnly ? 'Selected Canvas Items' : 'Active Board'}: ${state.title}`,
    `Total shapes on page: ${state.shapeCount} | Selected: ${state.selectedIds.length}`,
    '',
  ]

  const labelById = new Map<string, string>()
  for (const f of state.frames) labelById.set(f.id, f.text)
  for (const s of state.shapes) {
    if (s.text) labelById.set(s.id, s.text)
  }

  const frameIds = new Set<string>(state.frames.map((f) => f.id))
  for (const f of state.frames) {
    lines.push(`## Frame: ${f.text} (\`${f.id}\`)`)
    const children = state.shapes.filter(
      (s) => (s.inferredFrameId || s.parentId) === f.id
    )
    if (children.length === 0) {
      lines.push('- _(empty)_')
    } else {
      for (const c of children) {
        const tag = c.type === 'note' ? 'Sticky' : c.type
        const ghostTag = c.provenance?.status === 'ghost' ? ' (ghost)' : ''
        lines.push(
          `- **${tag}**${c.color ? ` [${c.color}]` : ''}${ghostTag} (\`${c.id}\`): ${(c.text || c.url || '(empty)').replace(/\n+/g, ' / ')}`
        )
      }
    }
    lines.push('')
  }

  const unframed = state.shapes.filter(
    (s) => !frameIds.has(s.inferredFrameId || s.parentId)
  )
  if (unframed.length > 0) {
    lines.push('## Canvas Shapes')
    for (const s of unframed) {
      const tag = s.type === 'note' ? 'Sticky' : s.type
      const ghostTag = s.provenance?.status === 'ghost' ? ' (ghost)' : ''
      lines.push(
        `- **${tag}**${s.color ? ` [${s.color}]` : ''}${ghostTag} (\`${s.id}\`): ${(s.text || s.url || '(empty)').replace(/\n+/g, ' / ')}`
      )
    }
    lines.push('')
  }

  const unframedClusters = state.clusters.filter((c) => !c.frameId)
  if (unframedClusters.length > 0) {
    lines.push('## Detected Spatial Clusters')
    for (const cl of unframedClusters) {
      const preview = cl.summaryTexts.length > 0 ? `: ${cl.summaryTexts.join(' | ')}` : ''
      lines.push(
        `- **${cl.id}** (${cl.count} items${cl.dominantColor ? `, mostly ${cl.dominantColor}` : ''})${preview}`
      )
    }
    lines.push('')
  }

  if (state.connections.length > 0) {
    lines.push('## Connections')
    for (const c of state.connections) {
      const fromName = (labelById.get(c.from) || c.from).replace(/\n+/g, ' ')
      const toName = (labelById.get(c.to) || c.to).replace(/\n+/g, ' ')
      lines.push(
        c.label
          ? `- \`${fromName}\` --[${c.label}]--> \`${toName}\``
          : `- \`${fromName}\` -> \`${toName}\``
      )
    }
  }

  return lines.join('\n')
}

export interface SemanticGraphFrame {
  id: string
  title: string
}

export interface SemanticGraphNode {
  id: string
  type: string
  frameId?: string
  text?: string
  color?: string
  url?: string
  assetPath?: string
}

export interface SemanticGraphEdge {
  from: string
  to: string
  label?: string
}

export interface BoardSemanticGraph {
  version: number
  title: string
  space: string
  counts: {
    frames: number
    nodes: number
    edges: number
    assets: number
  }
  frames: SemanticGraphFrame[]
  nodes: SemanticGraphNode[]
  edges: SemanticGraphEdge[]
  assets: string[]
}

const LOCAL_API_ASSET_RE = /(?:https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)?\/api\/assets\/([A-Za-z0-9._-]+)$/

function toRelativeAssetPath(val: unknown): string | undefined {
  if (typeof val !== 'string' || !val) return undefined
  if (val.startsWith('.assets/')) return val
  const m = val.match(LOCAL_API_ASSET_RE)
  if (m && m[1]) {
    return `.assets/${m[1]}`
  }
  return undefined
}

/**
 * Builds a deterministic, low-token `semanticGraph` header for `.parchment` files
 * so AI editors reading the top of the file immediately understand frames, text nodes,
 * edges, and relative `.assets/` paths without parsing ProseMirror ASTs or base64 blobs.
 */
export function buildSemanticGraphFromSnapshot(
  title: string,
  space: string,
  snapshot: any,
  thumbnail?: string | null
): BoardSemanticGraph {
  const store: Record<string, any> =
    snapshot?.document?.store ||
    snapshot?.store ||
    {}

  const assetsSet = new Set<string>()
  const thumbAsset = toRelativeAssetPath(thumbnail)
  if (thumbAsset) assetsSet.add(thumbAsset)

  const assetsById = new Map<string, { name: string; assetPath?: string }>()
  const arrowBindings = new Map<string, { from?: string; to?: string }>()

  for (const [key, rec] of Object.entries(store)) {
    if (!rec || typeof rec !== 'object') continue
    if (rec.typeName === 'asset') {
      const aid = String(rec.id || key)
      const props = rec.props || {}
      const assetPath =
        toRelativeAssetPath(props.src) ||
        toRelativeAssetPath(props.image) ||
        toRelativeAssetPath(rec.meta?.originalSrc)
      if (assetPath) assetsSet.add(assetPath)
      assetsById.set(aid, {
        name: typeof props.name === 'string' && props.name.trim() ? props.name.trim() : 'Asset',
        assetPath,
      })
    } else if (rec.typeName === 'binding' && rec.type === 'arrow') {
      const arrowId = typeof rec.fromId === 'string' ? rec.fromId : ''
      const targetId = typeof rec.toId === 'string' ? rec.toId : ''
      const terminal = rec.props?.terminal
      if (arrowId && targetId) {
        const entry = arrowBindings.get(arrowId) || {}
        if (terminal === 'start') entry.from = targetId
        else if (terminal === 'end') entry.to = targetId
        arrowBindings.set(arrowId, entry)
      }
    }
  }

  const rawFrames: Array<{ id: string; title: string; x: number; y: number; w: number; h: number; area: number }> = []
  const frameMap = new Map<string, { x: number; y: number; w: number; h: number; area: number }>()

  for (const [key, rec] of Object.entries(store)) {
    if (!rec || typeof rec !== 'object' || rec.typeName !== 'shape' || rec.type !== 'frame') continue
    const id = String(rec.id || key)
    const x = typeof rec.x === 'number' && isFinite(rec.x) ? rec.x : 0
    const y = typeof rec.y === 'number' && isFinite(rec.y) ? rec.y : 0
    const w = typeof rec.props?.w === 'number' && isFinite(rec.props.w) ? rec.props.w : 800
    const h = typeof rec.props?.h === 'number' && isFinite(rec.props.h) ? rec.props.h : 560
    const frameTitle =
      typeof rec.props?.name === 'string' && rec.props.name.trim()
        ? rec.props.name.trim()
        : typeof rec.props?.title === 'string' && rec.props.title.trim()
          ? rec.props.title.trim()
          : 'Untitled Frame'
    const info = { x, y, w, h, area: Math.max(1, w * h) }
    rawFrames.push({ id, title: frameTitle, ...info })
    frameMap.set(id, info)
  }

  rawFrames.sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id))
  const frames: SemanticGraphFrame[] = rawFrames.map((f) => ({ id: f.id, title: f.title }))

  interface RawNode {
    id: string
    type: string
    frameId?: string
    text?: string
    color?: string
    url?: string
    assetPath?: string
    x: number
    y: number
  }
  const rawNodes: RawNode[] = []
  const edges: SemanticGraphEdge[] = []

  for (const [key, rec] of Object.entries(store)) {
    if (!rec || typeof rec !== 'object' || rec.typeName !== 'shape' || rec.type === 'frame') continue
    const id = String(rec.id || key)
    const props = rec.props || {}
    const meta = rec.meta || {}

    if (rec.type === 'arrow') {
      const b = arrowBindings.get(id)
      const label = extractShapePlainText(props.richText || props.text || props.label)
      if (b?.from || b?.to) {
        edges.push({
          from: b?.from || 'unattached',
          to: b?.to || 'unattached',
          ...(label ? { label } : {}),
        })
      }
      continue
    }

    const x = typeof rec.x === 'number' && isFinite(rec.x) ? rec.x : 0
    const y = typeof rec.y === 'number' && isFinite(rec.y) ? rec.y : 0
    const w = typeof props.w === 'number' && isFinite(props.w) ? props.w : rec.type === 'note' ? 200 : 120
    const h = typeof props.h === 'number' && isFinite(props.h) ? props.h : rec.type === 'note' ? 200 : 80

    let frameId: string | undefined
    if (typeof rec.parentId === 'string' && frameMap.has(rec.parentId)) {
      frameId = rec.parentId
    } else if (frameMap.size > 0) {
      const cx = x + w / 2
      const cy = y + h / 2
      let bestArea = Infinity
      for (const [fid, fb] of frameMap.entries()) {
        if (cx >= fb.x && cx <= fb.x + fb.w && cy >= fb.y && cy <= fb.y + fb.h && fb.area < bestArea) {
          bestArea = fb.area
          frameId = fid
        }
      }
    }

    const assetEntry = typeof props.assetId === 'string' ? assetsById.get(props.assetId) : undefined
    let text =
      extractShapePlainText(props.richText || props.text) ||
      extractShapePlainText(props.label) ||
      (typeof props.altText === 'string' ? props.altText.trim() : '') ||
      (typeof meta.title === 'string' ? meta.title.trim() : '') ||
      (typeof meta.brandName === 'string' ? meta.brandName.trim() : '') ||
      (typeof meta.gifTitle === 'string' ? meta.gifTitle.trim() : '') ||
      ''
    if (!text && assetEntry?.name) {
      text = assetEntry.name
    }

    const assetPath =
      toRelativeAssetPath(props.src) ||
      toRelativeAssetPath(meta.originalSrc) ||
      toRelativeAssetPath(meta.stillSrc) ||
      toRelativeAssetPath(props.audioDataUrl) ||
      assetEntry?.assetPath
    if (assetPath) assetsSet.add(assetPath)

    const rawUrl = typeof props.url === 'string' && props.url.trim() && !props.url.startsWith('data:')
      ? props.url.trim()
      : undefined
    const kind =
      rec.type === 'geo' && typeof props.geo === 'string' && props.geo
        ? props.geo
        : String(rec.type || 'shape')
    const color = typeof props.color === 'string' && props.color ? props.color : undefined

    rawNodes.push({
      id,
      type: kind,
      frameId,
      text: text || undefined,
      color,
      url: rawUrl,
      assetPath,
      x,
      y,
    })
  }

  rawNodes.sort(
    (a, b) =>
      (a.frameId || '').localeCompare(b.frameId || '') ||
      a.y - b.y ||
      a.x - b.x ||
      a.id.localeCompare(b.id)
  )

  const nodes: SemanticGraphNode[] = rawNodes.map((n) => ({
    id: n.id,
    type: n.type,
    ...(n.frameId ? { frameId: n.frameId } : {}),
    ...(n.text ? { text: n.text } : {}),
    ...(n.color ? { color: n.color } : {}),
    ...(n.url ? { url: n.url } : {}),
    ...(n.assetPath ? { assetPath: n.assetPath } : {}),
  }))

  edges.sort(
    (a, b) =>
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to) ||
      (a.label || '').localeCompare(b.label || '')
  )

  const assets = Array.from(assetsSet).sort()

  return {
    version: 1,
    title,
    space,
    counts: {
      frames: frames.length,
      nodes: nodes.length,
      edges: edges.length,
      assets: assets.length,
    },
    frames,
    nodes,
    edges,
    assets,
  }
}
