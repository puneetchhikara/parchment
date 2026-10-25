import React, { useState } from 'react'
import type { Editor } from 'tldraw'
import {
  X,
  Sparkles,
  Lightbulb,
  GitFork,
  BarChart2,
  Compass,
  Kanban,
  Wand2,
  CheckCircle2
} from 'lucide-react'
import {
  generateBrainstormCluster,
  generateMindMap,
  generateSwotMatrix,
  generateUserJourney
} from '../utils/aiGenerators'
import { createShapeId } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'

interface AgyCopilotModalProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
}

export const AgyCopilotModal: React.FC<AgyCopilotModalProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [promptText, setPromptText] = useState('')
  const [selectedColor, setSelectedColor] = useState('yellow')
  const [successNotice, setSuccessNotice] = useState<string | null>(null)

  if (!isOpen) return null

  const showSuccess = (msg: string) => {
    setSuccessNotice(msg)
    setTimeout(() => {
      setSuccessNotice(null)
      onClose()
    }, 1200)
  }

  const handleBrainstorm = () => {
    if (!editor) return
    const topic = promptText.trim() || 'Offline-First App Architecture'
    generateBrainstormCluster(editor, topic, selectedColor)
    showSuccess(`Generated sticky brainstorm for: "${topic}"`)
  }

  const handleMindMap = () => {
    if (!editor) return
    const topic = promptText.trim() || 'Parchment Whiteboard Engine'
    generateMindMap(editor, topic)
    showSuccess(`Generated interactive mind map for: "${topic}"`)
  }

  const handleSwot = () => {
    if (!editor) return
    const topic = promptText.trim() || 'Personal Offline Miro'
    generateSwotMatrix(editor, topic)
    showSuccess(`Generated SWOT Matrix for: "${topic}"`)
  }

  const handleJourney = () => {
    if (!editor) return
    const persona = promptText.trim() || 'Product Designer & Visual Thinker'
    generateUserJourney(editor, persona)
    showSuccess(`Generated User Journey flow for: "${persona}"`)
  }

  const handleKanban = () => {
    if (!editor) return
    const center = editor.getViewportPageBounds().center
    const topic = promptText.trim() || 'Sprint Backlog'

    const frameId = createShapeId('frame_kanban')
    const colW = 220
    const colH = 440
    const gap = 20
    const startX = center.x - 360
    const startY = center.y - 220

    const shapes: any[] = [
      {
        id: frameId,
        type: 'frame',
        x: startX - 20,
        y: startY - 40,
        props: { w: colW * 3 + gap * 2 + 40, h: colH + 60, name: `📋 Kanban: ${topic}` },
      },
    ]

    const cols = [
      { name: 'To Do', color: 'yellow', items: ['Design canvas chrome', 'Setup local persistence', 'Miro item parser'] },
      { name: 'In Progress', color: 'light-blue', items: ['AI co-pilot bridge', 'Test dot-grid rendering'] },
      { name: 'Done', color: 'light-green', items: ['Init Vite React-TS scaffolding', 'Install tldraw & lucide-react'] },
    ]

    cols.forEach((col, i) => {
      const cx = startX + i * (colW + gap)
      shapes.push({
        id: createShapeId(`kanban_col_${i}`),
        type: 'geo',
        x: cx,
        y: startY,
        props: { geo: 'rectangle', w: colW, h: 40, richText: toRichText(col.name), color: 'black', fill: 'solid' },
      })

      col.items.forEach((item, j) => {
        shapes.push({
          id: createShapeId(`kanban_card_${i}_${j}`),
          type: 'note',
          x: cx + 15,
          y: startY + 55 + j * 125,
          props: { color: col.color, richText: toRichText(item), size: 's' },
        })
      })
    })

    editor.createShapes(shapes)
    editor.zoomToFit({ animation: { duration: 300 } })
    showSuccess('Spawned Kanban Sprint Board onto canvas!')
  }

  const handleCustomAi = () => {
    if (!editor || !promptText.trim()) return
    const p = promptText.toLowerCase()

    if (p.includes('mindmap') || p.includes('mind map') || p.includes('tree')) {
      handleMindMap()
    } else if (p.includes('swot') || p.includes('matrix')) {
      handleSwot()
    } else if (p.includes('journey') || p.includes('flow') || p.includes('funnel')) {
      handleJourney()
    } else if (p.includes('kanban') || p.includes('sprint') || p.includes('todo')) {
      handleKanban()
    } else {
      // Default to smart brainstorm cluster
      handleBrainstorm()
    }
  }

  return (
    <div className="miro-modal-backdrop" onClick={onClose}>
      <div className="miro-modal copilot-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header copilot-header">
          <div className="modal-title-group">
            <div className="copilot-badge">
              <Sparkles size={16} />
              <span>AGY AI Co-pilot</span>
            </div>
            <span className="modal-subtitle">Instant visual ideation, diagrams & sticky clusters</span>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {successNotice && (
            <div className="status-banner success">
              <CheckCircle2 size={16} />
              <span>{successNotice}</span>
            </div>
          )}

          {/* Prompt input */}
          <div className="form-group">
            <label className="form-label">What would you like AGY to generate?</label>
            <div className="ai-input-row">
              <input
                type="text"
                className="form-input ai-input"
                placeholder="e.g. 5 App ideas for local craft discovery, or SWOT for offline tool..."
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCustomAi()}
                autoFocus
              />
              <button
                className="ai-generate-btn"
                onClick={handleCustomAi}
                title="Generate with AGY AI"
              >
                <Wand2 size={16} />
                <span>Generate</span>
              </button>
            </div>
          </div>

          {/* Quick Action Cards */}
          <div className="quick-generators-header">QUICK GENERATORS</div>
          <div className="ai-quick-grid">
            <button className="ai-quick-card" onClick={handleBrainstorm}>
              <div className="quick-icon-wrapper yellow">
                <Lightbulb size={20} />
              </div>
              <div className="quick-info">
                <strong>Sticky Brainstorm</strong>
                <span>Cluster of 6 structured sticky notes</span>
              </div>
            </button>

            <button className="ai-quick-card" onClick={handleMindMap}>
              <div className="quick-icon-wrapper purple">
                <GitFork size={20} />
              </div>
              <div className="quick-info">
                <strong>Mind Map</strong>
                <span>Central node with connected radiating branches</span>
              </div>
            </button>

            <button className="ai-quick-card" onClick={handleSwot}>
              <div className="quick-icon-wrapper green">
                <BarChart2 size={20} />
              </div>
              <div className="quick-info">
                <strong>SWOT Matrix</strong>
                <span>Strengths, Weaknesses, Opportunities, Threats</span>
              </div>
            </button>

            <button className="ai-quick-card" onClick={handleJourney}>
              <div className="quick-icon-wrapper blue">
                <Compass size={20} />
              </div>
              <div className="quick-info">
                <strong>User Journey Map</strong>
                <span>Sequential 5-stage customer experience flow</span>
              </div>
            </button>

            <button className="ai-quick-card" onClick={handleKanban}>
              <div className="quick-icon-wrapper orange">
                <Kanban size={20} />
              </div>
              <div className="quick-info">
                <strong>Kanban Sprint Board</strong>
                <span>To Do, In Progress, Done structured columns</span>
              </div>
            </button>
          </div>

          {/* Color Selector */}
          <div className="form-group color-select-group">
            <label className="form-label">Default Sticky Color:</label>
            <div className="ai-color-pills">
              {[
                { name: 'yellow', hex: '#fff9b1' },
                { name: 'light-green', hex: '#d5f692' },
                { name: 'light-blue', hex: '#c0ebf9' },
                { name: 'light-red', hex: '#ffd2df' },
                { name: 'orange', hex: '#ffdfa0' },
                { name: 'light-violet', hex: '#e5c0e6' },
              ].map((c) => (
                <button
                  key={c.name}
                  className={`color-pill ${selectedColor === c.name ? 'active' : ''}`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => setSelectedColor(c.name)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
