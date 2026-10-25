import React, { useState } from 'react'
import type { Editor } from 'tldraw'
import {
  X,
  Upload,
  FileText,
  Link2,
  CheckCircle2,
  AlertCircle,
  FileJson,
  ArrowRight
} from 'lucide-react'
import { convertMiroItemsToTldraw, importShapesIntoEditor } from '../utils/miroConverter'
import { createSampleMiroBoardShapes, SAMPLE_BOARD_TITLE } from '../utils/sampleBoardData'
import { saveBoardToLocalStorage } from '../utils/localPersistence'

interface MiroImporterModalProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
  onBoardImported: (title: string) => void
}

const DEFAULT_MIRO_TOKEN = 'eyJtaXJvLm9yaWdpbiI6ImV1MDEifQ_3P_f30zw8nP9LQyRY5XzB4mKZi8'

export const MiroImporterModal: React.FC<MiroImporterModalProps> = ({
  editor,
  isOpen,
  onClose,
  onBoardImported,
}) => {
  const [activeTab, setActiveTab] = useState<'api' | 'json' | 'sample'>('api')
  const [boardIdInput, setBoardIdInput] = useState('')
  const [tokenInput, setTokenInput] = useState(DEFAULT_MIRO_TOKEN)
  const [jsonText, setJsonText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  if (!isOpen) return null

  // Extract Board ID from URL if user pastes full URL
  const parseBoardId = (input: string) => {
    const trimmed = input.trim()
    const urlMatch = trimmed.match(/board\/([a-zA-Z0-9_\-=]+)/)
    if (urlMatch) return urlMatch[1]
    return trimmed
  }

  const handleFetchFromMiroApi = async () => {
    if (!editor) return
    const boardId = parseBoardId(boardIdInput)
    if (!boardId) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid Miro Board ID or Board URL.' })
      return
    }

    setIsLoading(true)
    setStatusMessage(null)

    try {
      // Try via Vite proxy first, fallback to direct Miro API
      const endpoints = [
        `/api/miro/v2/boards/${boardId}/items?limit=50`,
        `https://api.miro.com/v2/boards/${boardId}/items?limit=50`,
      ]

      let data: any = null
      let lastErr = ''

      for (const endpoint of endpoints) {
        try {
          const res = await fetch(endpoint, {
            headers: {
              Authorization: `Bearer ${tokenInput.trim()}`,
              Accept: 'application/json',
            },
          })
          if (res.ok) {
            data = await res.json()
            break
          } else {
            const errJson = await res.json().catch(() => ({}))
            lastErr = errJson.message || `HTTP ${res.status}`
          }
        } catch (e: any) {
          lastErr = e.message || 'Network request failed'
        }
      }

      if (!data || !data.data) {
        throw new Error(lastErr || 'Could not fetch items from Miro board. Check your board permissions or ID.')
      }

      const items = data.data
      const shapes = convertMiroItemsToTldraw(items)

      if (shapes.length === 0) {
        setStatusMessage({ type: 'error', text: 'Board found, but no supported items (stickies, shapes, frames) could be parsed.' })
        setIsLoading(false)
        return
      }

      importShapesIntoEditor(editor, shapes)
      const importedTitle = `Miro Import: ${boardId}`
      onBoardImported(importedTitle)
      saveBoardToLocalStorage(editor, importedTitle)

      setStatusMessage({ type: 'success', text: `Successfully converted and imported ${shapes.length} Miro shapes!` })
      setTimeout(() => {
        onClose()
      }, 1200)
    } catch (err: any) {
      console.error('Miro API error:', err)
      setStatusMessage({
        type: 'error',
        text: err.message || 'Failed to fetch from Miro. You can also paste board JSON or load the sample board.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleParseJson = () => {
    if (!editor) return
    if (!jsonText.trim()) {
      setStatusMessage({ type: 'error', text: 'Please paste valid Miro board JSON data.' })
      return
    }

    try {
      const parsed = JSON.parse(jsonText.trim())
      const items = Array.isArray(parsed) ? parsed : parsed.data || parsed.items || parsed.widgets || []
      const shapes = convertMiroItemsToTldraw(items)

      if (shapes.length === 0) {
        setStatusMessage({ type: 'error', text: 'No convertible Miro items found in the provided JSON.' })
        return
      }

      importShapesIntoEditor(editor, shapes)
      const title = 'Imported Miro JSON'
      onBoardImported(title)
      saveBoardToLocalStorage(editor, title)

      setStatusMessage({ type: 'success', text: `Imported ${shapes.length} elements from JSON!` })
      setTimeout(() => {
        onClose()
      }, 1000)
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: 'Invalid JSON format: ' + err.message })
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result as string
      setJsonText(content)
      setActiveTab('json')
    }
    reader.readAsText(file)
  }

  const handleLoadSampleBoard = () => {
    if (!editor) return
    const currentIds = Array.from(editor.getCurrentPageShapeIds())
    if (currentIds.length) {
      editor.deleteShapes(currentIds)
    }
    const sampleShapes = createSampleMiroBoardShapes()
    editor.createShapes(sampleShapes as any)
    onBoardImported(SAMPLE_BOARD_TITLE)
    saveBoardToLocalStorage(editor, SAMPLE_BOARD_TITLE)
    setTimeout(() => {
      editor.zoomToFit({ animation: { duration: 400 } })
    }, 100)
    setStatusMessage({ type: 'success', text: 'Sample Interaction Design board loaded!' })
    setTimeout(() => {
      onClose()
    }, 800)
  }

  return (
    <div className="miro-modal-backdrop" onClick={onClose}>
      <div className="miro-modal importer-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <h3>📥 Miro Board Importer</h3>
            <span className="modal-subtitle">Convert live boards or JSON dumps into offline Parchment shapes</span>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="modal-tabs">
          <button
            className={`tab-btn ${activeTab === 'api' ? 'active' : ''}`}
            onClick={() => setActiveTab('api')}
          >
            <Link2 size={15} />
            <span>Miro Cloud API</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'json' ? 'active' : ''}`}
            onClick={() => setActiveTab('json')}
          >
            <FileJson size={15} />
            <span>Paste / Upload JSON</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'sample' ? 'active' : ''}`}
            onClick={() => setActiveTab('sample')}
          >
            <FileText size={15} />
            <span>1-Click Sample Board</span>
          </button>
        </div>

        <div className="modal-body">
          {/* Status Message */}
          {statusMessage && (
            <div className={`status-banner ${statusMessage.type}`}>
              {statusMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* TAB 1: Miro API */}
          {activeTab === 'api' && (
            <div className="tab-pane">
              <div className="form-group">
                <label className="form-label">Miro Board ID or URL</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. uXjVO123456= or https://miro.com/app/board/..."
                  value={boardIdInput}
                  onChange={(e) => setBoardIdInput(e.target.value)}
                />
                <span className="form-hint">
                  Paste the board URL or board ID from your Miro workspace.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Miro OAuth Bearer Token</label>
                <input
                  type="password"
                  className="form-input"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Bearer token"
                />
                <span className="form-hint">
                  Auto-populated from local <code>mcp_config.json</code>.
                </span>
              </div>

              <div className="modal-actions">
                <button
                  className="primary-action-btn"
                  disabled={isLoading || !boardIdInput.trim()}
                  onClick={handleFetchFromMiroApi}
                >
                  {isLoading ? 'Fetching & Converting...' : 'Import from Miro Cloud'}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: JSON Paste or Upload */}
          {activeTab === 'json' && (
            <div className="tab-pane">
              <div className="upload-dropzone">
                <input
                  type="file"
                  id="miro-json-upload"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={handleFileUpload}
                />
                <label htmlFor="miro-json-upload" className="dropzone-label">
                  <Upload size={24} />
                  <span>Upload Miro items JSON export file</span>
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Or Paste Miro Board JSON</label>
                <textarea
                  className="form-textarea"
                  rows={6}
                  placeholder='Paste JSON here: [{"type": "sticky_note", "data": {"content": "Idea"}, "position": {"x": 100, "y": 100}}, ...]'
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  className="primary-action-btn"
                  disabled={!jsonText.trim()}
                  onClick={handleParseJson}
                >
                  Convert JSON to Canvas Shapes
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Sample Board */}
          {activeTab === 'sample' && (
            <div className="tab-pane">
              <div className="sample-promo-card">
                <div className="sample-promo-header">
                  <h4>🎨 Recreate "Interaction Design | Monsoon 2025"</h4>
                  <span className="badge">1-Click Full Replica</span>
                </div>
                <p>
                  Instantly load the exact board from your project screenshot:
                  organized frames for <strong>References</strong>, <strong>Team Moodboards</strong>, 
                  <strong>Readings</strong>, <strong>Numbered Project Ideas (1-5)</strong>, 
                  <strong>Brief Cards</strong>, <strong>Mobile UI Screen Replications</strong>, and 
                  <strong>UX Canvas Matrices</strong> with authentic Miro colored stickies.
                </p>

                <button className="sample-load-btn" onClick={handleLoadSampleBoard}>
                  <FileText size={18} />
                  <span>Load Sample Board onto Canvas</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
