import React, { useState } from 'react'
import type { Editor } from 'tldraw'
import {
  X,
  Search,
  LayoutTemplate,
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
  const [guideTemplate, setGuideTemplate] = useState<DesignerTemplate | null>(null)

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
                  {mode === 'insert'
                    ? 'Add pre-built design thinking frames and structures to your current board'
                    : 'Start a new board with pre-built design thinking frameworks'}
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
                          {mode === 'insert' ? 'Add to Board' : 'Use Template'}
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
