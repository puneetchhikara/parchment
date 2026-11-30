import React, { useState } from 'react'
import type { Editor } from 'tldraw'
import {
  X,
  Download,
  Image,
  Copy,
  Check,
  ShieldCheck,
  FileCode,
  FileText,
  HardDrive
} from 'lucide-react'
import { exportBoardAsFile, exportBoardAsImage } from '../utils/localPersistence'
import { copyBoardAsMarkdown } from '../utils/boardMarkdown'

interface BoardShareModalProps {
  editor: Editor | null
  title: string
  isOpen: boolean
  onClose: () => void
}

export const BoardShareModal: React.FC<BoardShareModalProps> = ({
  editor,
  title,
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = useState(false)
  const [mdCopied, setMdCopied] = useState(false)

  if (!isOpen) return null

  const handleCopyJson = () => {
    if (!editor) return
    const snapshot = editor.getSnapshot()
    const data = {
      title,
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      snapshot,
    }
    navigator.clipboard.writeText(JSON.stringify(data, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCopyMarkdown = async () => {
    if (!editor) return
    const selectionOnly = editor.getSelectedShapeIds().length > 0
    const res = await copyBoardAsMarkdown(editor, title, { selectionOnly })
    if (res.ok) {
      setMdCopied(true)
      setTimeout(() => setMdCopied(false), 2000)
    }
  }

  return (
    <div className="miro-modal-backdrop" onClick={onClose}>
      <div className="miro-modal share-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <h3>🔗 Export & Local Share</h3>
            <span className="modal-subtitle">Parchment is 100% offline — share files directly without servers</span>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="share-cards-grid">
            {/* 1. Parchment file */}
            <div className="share-option-card">
              <div className="option-icon purple">
                <HardDrive size={22} />
              </div>
              <div className="option-content">
                <strong>Export .parchment Board</strong>
                <p>Complete offline workspace file. Open and resume editing on any computer.</p>
              </div>
              <button
                className="option-action-btn primary"
                onClick={() => {
                  if (editor) exportBoardAsFile(editor, title)
                }}
              >
                <Download size={15} />
                <span>Download .parchment</span>
              </button>
            </div>

            {/* 2. PNG Image */}
            <div className="share-option-card">
              <div className="option-icon blue">
                <Image size={22} />
              </div>
              <div className="option-content">
                <strong>High-Res Image (PNG)</strong>
                <p>Crisp image export of all board elements, stickies, and diagrams.</p>
              </div>
              <button
                className="option-action-btn"
                onClick={() => {
                  if (editor) exportBoardAsImage(editor, 'png')
                }}
              >
                <Download size={15} />
                <span>Export PNG</span>
              </button>
            </div>

            {/* 3. Vector SVG */}
            <div className="share-option-card">
              <div className="option-icon green">
                <FileCode size={22} />
              </div>
              <div className="option-content">
                <strong>Vector Graphic (SVG)</strong>
                <p>Infinite resolution vector graphic for Figma, Illustrator, or web.</p>
              </div>
              <button
                className="option-action-btn"
                onClick={() => {
                  if (editor) exportBoardAsImage(editor, 'svg')
                }}
              >
                <Download size={15} />
                <span>Export SVG</span>
              </button>
            </div>

            {/* 4. Copy Markdown */}
            <div className="share-option-card">
              <div className="option-icon orange">
                <FileText size={22} />
              </div>
              <div className="option-content">
                <strong>Copy as Markdown</strong>
                <p>Clean outline with frames, stickies, tables, links, and arrow flows for LLMs or Notion.</p>
              </div>
              <button className="option-action-btn" onClick={handleCopyMarkdown}>
                {mdCopied ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
                <span>{mdCopied ? 'Copied Markdown!' : 'Copy Markdown'}</span>
              </button>
            </div>

            {/* 5. Copy JSON */}
            <div className="share-option-card">
              <div className="option-icon orange">
                <Copy size={22} />
              </div>
              <div className="option-content">
                <strong>Copy Raw JSON Snapshot</strong>
                <p>Copy board schema to clipboard for scripts, LLMs, or backups.</p>
              </div>
              <button className="option-action-btn" onClick={handleCopyJson}>
                {copied ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
                <span>{copied ? 'Copied to Clipboard!' : 'Copy JSON'}</span>
              </button>
            </div>
          </div>

          <div className="local-guarantee-box">
            <ShieldCheck size={20} className="shield-icon" />
            <div>
              <strong>Zero Cloud Dependency</strong>
              <p>
                Your visual thoughts never touch external servers or third-party cloud infrastructure. All data resides solely in your browser storage and on your local disk.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
