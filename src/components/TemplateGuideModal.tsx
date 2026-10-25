import React from 'react'
import {
  X,
  ArrowRight,
  Layers,
  Sparkles,
  CheckCircle2,
} from 'lucide-react'
import type { DesignerTemplate } from '../utils/designerTemplates'
import { TemplateInteractivePreview } from './TemplateInteractivePreview'

export interface TemplateGuideModalProps {
  template: DesignerTemplate | null
  isOpen: boolean
  onClose: () => void
  onUseTemplate: (template: DesignerTemplate) => void
  mode?: 'insert' | 'create'
}

export const TemplateGuideModal: React.FC<TemplateGuideModalProps> = ({
  template,
  isOpen,
  onClose,
  onUseTemplate,
  mode = 'insert',
}) => {
  if (!isOpen || !template) return null

  const meth = template.methodology

  return (
    <div className="miro-modal-backdrop guide-modal-backdrop" onClick={onClose}>
      <div
        className="miro-modal template-guide-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-modal-title"
      >
        {/* Header */}
        <div className="guide-modal-header">
          <div className="guide-header-title-wrap">
            <div className="guide-meta-row">
              <span className="guide-cat-pill">
                <Layers size={11} style={{ marginRight: 4 }} />
                {template.category}
              </span>
              {template.badge && (
                <span className="guide-sub-pill">{template.badge}</span>
              )}
            </div>
            <h3 id="guide-modal-title" className="guide-title">
              {template.title}
            </h3>
          </div>
          <div className="guide-header-actions">
            <button
              type="button"
              className="guide-header-use-btn"
              onClick={() => onUseTemplate(template)}
            >
              <span>{mode === 'insert' ? 'Add to Board' : 'Use Template'}</span>
              <ArrowRight size={14} />
            </button>
            <button className="modal-close-btn" onClick={onClose} title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Guide Content */}
        <div className="guide-modal-body">
          {/* Actual Interactive Template Canvas with Zoom & Pan */}
          <div className="guide-hero-preview">
            <div className="guide-preview-canvas interactive-canvas-container">
              <TemplateInteractivePreview template={template} />
            </div>
            <div className="guide-preview-caption">
              <span>Interactive Canvas • Scroll or pinch to zoom in/out • Drag to pan and explore</span>
            </div>
          </div>

          {/* Simple Human "About this template" Section */}
          <div className="guide-section guide-about-section">
            <h4 className="guide-section-title">About this template</h4>
            <p className="guide-text">
              {meth?.overview || template.description}
            </p>
            {meth?.whenToUse && (
              <p className="guide-text guide-text-secondary">
                {meth.whenToUse}
              </p>
            )}
          </div>

          {/* Facilitation & Step-by-Step Process */}
          {meth?.steps && meth.steps.length > 0 && (
            <div className="guide-section guide-process-section">
              <h5 className="guide-subheading">Step-by-Step Facilitation Process</h5>
              <div className="guide-steps-simple-list">
                {meth.steps.map((st) => (
                  <div key={st.step} className="guide-step-card guide-step-simple">
                    <span className="guide-step-index">{st.step}</span>
                    <div className="guide-step-content">
                      <strong className="guide-step-title">{st.title}</strong>
                      <p className="guide-step-desc">{st.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pro Facilitator Tips */}
          {meth?.tips && meth.tips.length > 0 && (
            <div className="guide-section guide-tips-simple">
              <h5 className="guide-subheading">
                <Sparkles size={14} style={{ marginRight: 6, color: '#3b82f6' }} />
                Pro Facilitator Tips
              </h5>
              <div className="guide-tips-pills">
                {meth.tips.map((tip, idx) => (
                  <div key={idx} className="guide-tip-pill-item">
                    <CheckCircle2 size={13} className="guide-tip-icon" />
                    <span>{tip}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Clean Footer */}
        <div className="guide-modal-footer">
          <button type="button" className="btn-modal-cancel" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="guide-use-template-btn"
            onClick={() => onUseTemplate(template)}
          >
            <span>{mode === 'insert' ? 'Add Template to Board' : 'Start with this Template'}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default TemplateGuideModal
