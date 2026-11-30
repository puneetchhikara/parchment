import React, { useState, useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import {
  X,
  Search,
  LayoutTemplate,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import {
  DESIGNER_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type DesignerTemplate,
  type TemplateCategory,
} from '../utils/designerTemplates'
import { TemplateGuideModal } from './TemplateGuideModal'

export interface TemplatePickerModalProps {
  editor?: Editor | null
  isOpen: boolean
  onClose: () => void
  mode?: 'insert' | 'create'
  onSelectTemplate?: (templateId: string) => void
  onBoardTitleChange?: (title: string) => void
}

export const TemplatePickerModal: React.FC<TemplatePickerModalProps> = ({
  editor,
  isOpen,
  onClose,
  mode = 'insert',
  onSelectTemplate,
  onBoardTitleChange,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [isExpanded, setIsExpanded] = useState(false)
  const [guideTemplate, setGuideTemplate] = useState<DesignerTemplate | null>(null)
  const trayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen || guideTemplate) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const handleOutside = (e: MouseEvent) => {
      if (mode !== 'insert') return
      const target = e.target as HTMLElement | null
      if (!target) return
      if (trayRef.current && trayRef.current.contains(target)) return
      if (target.closest('.miro-toolbar-container') || target.closest('.studio-bottom-tray')) return
      onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleOutside)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleOutside)
    }
  }, [isOpen, guideTemplate, mode, onClose])

  if (!isOpen) return null

  const filteredTemplates = DESIGNER_TEMPLATES.filter((tpl) => {
    const matchesCategory =
      selectedCategory === 'All' || tpl.category === selectedCategory
    const q = searchQuery.toLowerCase().trim()
    const matchesQuery =
      !q ||
      tpl.title.toLowerCase().includes(q) ||
      tpl.description.toLowerCase().includes(q) ||
      tpl.category.toLowerCase().includes(q) ||
      (tpl.badge && tpl.badge.toLowerCase().includes(q))
    return matchesCategory && matchesQuery
  })

  const handleApplyTemplate = (tpl: DesignerTemplate) => {
    if (mode === 'insert' && editor) {
      const center = editor.getViewportPageBounds().center
      const shapes = tpl.generateShapes(center.x, center.y)
      editor.createShapes(shapes)
      setTimeout(() => {
        editor.zoomToFit({ animation: { duration: 300 } })
      }, 80)
    }

    if (onSelectTemplate) {
      onSelectTemplate(tpl.id)
    }

    if (onBoardTitleChange && tpl.defaultBoardTitle) {
      onBoardTitleChange(tpl.defaultBoardTitle)
    }

    onClose()
  }

  if (mode === 'insert') {
    return (
      <div
        className={`studio-bottom-tray templates-bottom-tray ${isExpanded ? 'is-expanded' : ''}`}
        ref={trayRef}
        role="region"
        aria-label="Design Templates"
      >
        <div className="tray-header-row">
          <div className="tray-segmented-pills" role="tablist" aria-label="Design Thinking Stages">
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`tray-pill-btn ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="tray-header-right">
            <div className="tray-search-box">
              <Search size={14} className="tray-search-icon" />
              <input
                type="text"
                className="tray-search-input"
                placeholder="Search templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  className="tray-search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              className={`tray-filter-btn tray-expand-btn ${isExpanded ? 'active' : ''}`}
              onClick={() => setIsExpanded((v) => !v)}
              title={isExpanded ? 'Collapse tray' : 'Expand tray to browse more'}
            >
              {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>

            <button
              type="button"
              className="tray-close-btn"
              onClick={onClose}
              title="Close Templates (Esc)"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div
          className="tray-hscroll-strip"
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              e.currentTarget.scrollLeft += e.deltaY
            }
          }}
        >
          {filteredTemplates.length > 0 ? (
            <div className="tray-templates-hgrid">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="tray-template-mini-card"
                  onClick={() => handleApplyTemplate(tpl)}
                  title={`${tpl.title} — ${tpl.description}`}
                >
                  <div
                    className="tray-template-thumb"
                    dangerouslySetInnerHTML={{ __html: tpl.thumbnailSvg }}
                  />
                  <div className="tray-template-info">
                    <span className="tray-template-stage">{tpl.category}</span>
                    <span className="tray-template-name">{tpl.title}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="panel-empty-state">
              No templates found matching &ldquo;{searchQuery}&rdquo;
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="miro-modal-backdrop" onClick={onClose}>
      <div
        className="miro-modal template-modal-designer"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-title-with-icon">
              <div className="template-modal-icon-badge">
                <LayoutTemplate size={20} />
              </div>
              <div>
                <h3>Templates for Designers</h3>
                <span className="modal-subtitle">
                  Start a fresh parchment from a curated design framework
                </span>
              </div>
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        {/* Toolbar: Search and Filter Tabs */}
        <div className="template-modal-toolbar">
          <div className="template-search-box">
            <Search size={16} className="template-search-icon" />
            <input
              type="text"
              className="template-search-input"
              placeholder="Search templates (e.g. Crazy Eights, Persona, Wireframe)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {searchQuery && (
              <button
                className="template-search-clear"
                onClick={() => setSearchQuery('')}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="template-category-tabs">
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`template-category-tab ${
                  selectedCategory === cat ? 'active' : ''
                }`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Templates Grid */}
        <div className="template-modal-body">
          {filteredTemplates.length === 0 ? (
            <div className="template-empty-state">
              <LayoutTemplate size={40} className="empty-icon" />
              <p>No templates found matching "{searchQuery}"</p>
              <button
                className="empty-reset-btn"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory('All')
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="designer-templates-grid">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="designer-template-card"
                  onClick={() => handleApplyTemplate(tpl)}
                >
                  <div className="template-card-preview-wrapper">
                    <div
                      className="template-card-preview"
                      dangerouslySetInnerHTML={{ __html: tpl.thumbnailSvg }}
                    />
                    {/* Miro-style Hover Overlay */}
                    <div className="template-card-hover-overlay">
                      <p className="template-hover-desc">{tpl.description}</p>
                      <div className="template-hover-actions">
                        <button
                          type="button"
                          className="template-hover-use-btn template-card-btn"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleApplyTemplate(tpl)
                          }}
                        >
                          Use Template
                        </button>
                        <button
                          type="button"
                          className="template-hover-preview-btn template-card-learn-btn"
                          onClick={(e) => {
                            e.stopPropagation()
                            setGuideTemplate(tpl)
                          }}
                          title="Preview template overview"
                        >
                          Preview
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="template-card-details">
                    <div className="template-card-meta-row">
                      <span className="template-card-cat-chip">{tpl.category}</span>
                      {tpl.badge && (
                        <span className="template-card-badge-chip">{tpl.badge}</span>
                      )}
                    </div>
                    <h4 className="template-card-title">{tpl.title}</h4>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Methodology & Learning Guide Modal */}
      <TemplateGuideModal
        template={guideTemplate}
        isOpen={!!guideTemplate}
        onClose={() => setGuideTemplate(null)}
        onUseTemplate={(tpl) => {
          setGuideTemplate(null)
          handleApplyTemplate(tpl)
        }}
        mode={mode}
      />
    </div>
  )
}

export default TemplatePickerModal
