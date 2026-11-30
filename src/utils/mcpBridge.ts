import { type Editor, type TLShapeId } from 'tldraw'
import { DESIGNER_TEMPLATES } from './designerTemplates'
import { triggerParchmentToast } from './parchmentClipboard'
import { compileBoardOutlineMarkdown, compileSpatialContext } from './spatialContext'
import {
  acceptGhostBatch,
  actionAddDiagram,
  actionAddStickies,
  actionClusterShapes,
  actionCreateFrame,
  actionDeleteShapes,
  actionInsertTemplate,
  actionUpdateShapes,
  discardGhostBatch,
  type CanvasActionContext,
} from './canvasActions'

export interface McpBridgeOptions {
  getTitle: () => string
  enforceLayerOrder: (ed: Editor) => void
}

function notifyAgentAction(editor: Editor, summary: string) {
  triggerParchmentToast({
    text: summary,
    icon: '✨',
    type: 'info',
    actionLabel: 'Undo',
    actionType: 'custom',
    duration: 5500,
    onAction: () => editor.undo(),
  })
}

async function blobToRawBase64(blob: Blob): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '')
      const comma = dataUrl.indexOf(',')
      resolve(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl)
    }
    reader.onerror = () => reject(new Error('Failed to encode screenshot PNG'))
    reader.readAsDataURL(blob)
  })
}

async function executeMcpTool(
  editor: Editor,
  opts: McpBridgeOptions,
  tool: string,
  args: any
): Promise<any> {
  const boardTitle = opts.getTitle() || 'Untitled Board'
  const ctx: CanvasActionContext = {
    source: 'mcp',
    ghost: Boolean(args?.preview_as_ghost),
    enforceLayerOrder: opts.enforceLayerOrder,
    notify: (summary) => notifyAgentAction(editor, summary),
  }

  if (tool === '_resource_outline') {
    return compileBoardOutlineMarkdown(editor, boardTitle, false)
  }
  if (tool === '_resource_selection') {
    return JSON.stringify(
      compileSpatialContext(editor, boardTitle, { scope: 'selection', include_bounds: true }),
      null,
      2
    )
  }

  if (tool === 'list_templates') {
    const catQ = String(args?.category || '').trim().toLowerCase()
    const textQ = String(args?.query || '').trim().toLowerCase()
    return DESIGNER_TEMPLATES.filter((t) => {
      if (catQ && t.category.toLowerCase() !== catQ) return false
      if (textQ) {
        return (
          t.title.toLowerCase().includes(textQ) ||
          t.description.toLowerCase().includes(textQ) ||
          t.id.toLowerCase().includes(textQ)
        )
      }
      return true
    }).map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      description: t.description,
      badge: t.badge || undefined,
    }))
  }

  if (tool === 'get_board_state') {
    return compileSpatialContext(editor, boardTitle, args || {})
  }

  if (tool === 'get_board_screenshot') {
    const scope = args?.scope || 'viewport'
    const allShapes = editor.getCurrentPageShapes()
    if (allShapes.length === 0) {
      throw new Error('The active board is empty — add at least one shape before taking a screenshot.')
    }
    let targetIds: TLShapeId[] = []
    if (scope === 'selection') {
      targetIds = editor.getSelectedShapeIds()
      if (targetIds.length === 0) targetIds = allShapes.map((s) => s.id)
    } else if (scope === 'frame' && args?.frame_id) {
      const ctxState = compileSpatialContext(editor, boardTitle, {
        scope: 'frame',
        frame_id: args.frame_id,
        include_bounds: false,
        include_clusters: false,
      })
      const idSet = new Set<string>([
        ...ctxState.frames.map((f) => f.id),
        ...ctxState.shapes.map((s) => s.id),
      ])
      targetIds = allShapes.filter((s) => idSet.has(s.id)).map((s) => s.id)
      if (targetIds.length === 0) throw new Error(`Frame not found: ${args.frame_id}`)
    } else if (scope === 'viewport') {
      const vp = editor.getViewportPageBounds()
      targetIds = allShapes
        .filter((s) => {
          const b = editor.getShapePageBounds(s.id)
          return b && b.maxX >= vp.minX && b.minX <= vp.maxX && b.maxY >= vp.minY && b.minY <= vp.maxY
        })
        .map((s) => s.id)
      if (targetIds.length === 0) targetIds = allShapes.map((s) => s.id)
    } else {
      targetIds = allShapes.map((s) => s.id)
    }

    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const id of targetIds) {
      const b = editor.getShapePageBounds(id)
      if (!b) continue
      if (b.minX < minX) minX = b.minX
      if (b.minY < minY) minY = b.minY
      if (b.maxX > maxX) maxX = b.maxX
      if (b.maxY > maxY) maxY = b.maxY
    }
    const maxWidth = Math.min(2048, Math.max(320, Number(args?.max_width) || 1280))
    const spanW = Math.max(100, isFinite(maxX - minX) ? maxX - minX : 800)
    const scale = Math.min(2, Math.max(0.15, maxWidth / spanW))

    const imgRes = await editor.toImage(targetIds, {
      format: 'png',
      scale,
      background: true,
      padding: 24,
    })
    if (!imgRes?.blob) {
      throw new Error('Failed to render PNG screenshot from canvas.')
    }
    const rawBase64 = await blobToRawBase64(imgRes.blob)
    return {
      _mcpImage: true,
      mimeType: 'image/png',
      data: rawBase64,
      width: imgRes.width,
      height: imgRes.height,
      shapeCount: targetIds.length,
    }
  }

  if (tool === 'create_frame') {
    return actionCreateFrame(editor, args || {}, ctx)
  }

  if (tool === 'add_stickies') {
    return actionAddStickies(editor, args || {}, ctx)
  }

  if (tool === 'add_shapes_and_connectors') {
    return actionAddDiagram(editor, args || {}, ctx)
  }

  if (tool === 'cluster_shapes') {
    return actionClusterShapes(editor, args || {}, ctx)
  }

  if (tool === 'insert_template') {
    return actionInsertTemplate(editor, args || {}, ctx)
  }

  if (tool === 'update_shapes') {
    return actionUpdateShapes(editor, args || {}, ctx)
  }

  if (tool === 'delete_shapes') {
    return actionDeleteShapes(editor, args || {}, ctx)
  }

  if (tool === 'resolve_ghost_proposal') {
    const decision = String(args?.decision || '').toLowerCase()
    const batchId = typeof args?.batch_id === 'string' && args.batch_id.trim() ? args.batch_id.trim() : undefined
    if (decision === 'accept') {
      const res = acceptGhostBatch(editor, batchId, opts.enforceLayerOrder)
      notifyAgentAction(editor, `Accepted ${res.accepted_count} proposed canvas item${res.accepted_count === 1 ? '' : 's'}`)
      return res
    }
    if (decision === 'discard') {
      const res = discardGhostBatch(editor, batchId)
      notifyAgentAction(editor, `Discarded ${res.discarded_count} proposed canvas item${res.discarded_count === 1 ? '' : 's'}`)
      return res
    }
    throw new Error("resolve_ghost_proposal requires decision: 'accept' or 'discard'")
  }

  throw new Error(`Unsupported live MCP tool: ${tool}`)
}

/**
 * Starts the non-invasive Blender-style MCP poll bridge while an editor canvas is active.
 */
export function startMcpBridge(editor: Editor, opts: McpBridgeOptions): () => void {
  const controller = new AbortController()
  let stopped = false

  const loop = async () => {
    let failCount = 0
    while (!stopped && !controller.signal.aborted) {
      try {
        const res = await fetch('/api/mcp/poll', {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store',
        })
        if (stopped || controller.signal.aborted) break

        if (res.status === 204) {
          failCount = 0
          continue
        }
        if (res.status === 200) {
          failCount = 0
          const cmd = await res.json()
          const reqId = cmd?.reqId
          if (typeof reqId === 'number') {
            try {
              const result = await executeMcpTool(editor, opts, cmd.tool, cmd.args || {})
              await fetch('/api/mcp/result', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reqId, ok: true, result }),
                signal: controller.signal,
              })
            } catch (err: any) {
              await fetch('/api/mcp/result', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  reqId,
                  ok: false,
                  error: err?.message || String(err || 'Execution failed'),
                }),
                signal: controller.signal,
              }).catch(() => {})
            }
          }
          continue
        }

        // Plain Vite dev server (no Rust backend) returns 404/5xx -> calm backoff
        failCount += 1
        await new Promise((r) => setTimeout(r, failCount > 2 ? 4000 : 1500))
      } catch {
        if (stopped || controller.signal.aborted) break
        failCount += 1
        await new Promise((r) => setTimeout(r, failCount > 2 ? 4000 : 1500))
      }
    }
  }

  void loop()

  return () => {
    stopped = true
    controller.abort()
  }
}
