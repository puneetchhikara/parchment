import React, { useState, useEffect, useRef } from 'react'
import {
  X,
  Search,
  Boxes,
  Sparkles,
  Ruler,
  Mic,
  Video,
  Columns3,
  FileText,
  Check,
  Plus,
} from 'lucide-react'
import { TOOLBOX_CATALOG } from '../types/toolbox'
import type { ToolboxCategory } from '../types/toolbox'
import { getEnabledToolboxIds, toggleToolboxTool, onToolboxChange } from '../utils/toolboxStore'

interface ToolboxModalProps {
  isOpen: boolean
  onClose: () => void
  onSelectTool?: (toolId: string) => void
}

function getToolIcon(iconName: string, size = 16) {
  switch (iconName) {
    case 'Sparkles':
      return <Sparkles size={size} strokeWidth={1.85} />
    case 'Ruler':
      return <Ruler size={size} strokeWidth={1.85} />
    case 'Mic':
      return <Mic size={size} strokeWidth={1.85} />
    case 'Video':
      return <Video size={size} strokeWidth={1.85} />
    case 'Columns3':
      return <Columns3 size={size} strokeWidth={1.85} />
    case 'FileText':
      return <FileText size={size} strokeWidth={1.85} />
    default:
      return <Boxes size={size} strokeWidth={1.85} />
  }
}

export const ToolboxModal: React.FC<ToolboxModalProps> = ({ isOpen, onClose, onSelectTool }) => {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<ToolboxCategory>('all')
  const [enabledIds, setEnabledIds] = useState<string[]>(getEnabledToolboxIds())
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setEnabledIds(getEnabledToolboxIds())
    const unsubscribe = onToolboxChange((ids) => {
      setEnabledIds(ids)
    })
    return unsubscribe
  }, [])

  // Dismiss when clicking outside the panel (e.g. on canvas)
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        // If clicking on toolbar buttons that toggle the panel, ignore here
        if ((e.target as HTMLElement)?.closest('.miro-toolbar-container')) return
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen, onClose])

  // Dismiss on Escape key
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const filteredTools = TOOLBOX_CATALOG.filter((tool) => {
    const matchesCategory = activeCategory === 'all' || tool.category === activeCategory
    const matchesSearch =
      tool.name.toLowerCase().includes(search.toLowerCase()) ||
      tool.description.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  })

  return (
    <div className="miro-toolbox-panel" ref={panelRef}>
      {/* Panel Header matching Stickers & Media Panels */}
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Boxes size={18} className="panel-icon-accent" style={{ color: '#ea580c' }} />
          <span className="panel-title-text">Toolbox</span>
        </div>
        <button className="panel-close-btn" onClick={onClose} title="Close Toolbox (Esc)">
          <X size={17} />
        </button>
      </div>

      {/* Search Input Box */}
      <div className="panel-search-box">
        <Search size={15} className="search-icon" />
        <input
          type="text"
          className="search-input"
          placeholder="Search tools & extensions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        {search && (
          <button
            className="search-clear-btn"
            onClick={() => setSearch('')}
            title="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Category Tabs Row */}
      <div className="toolbox-tabs-row">
        {[
          { id: 'all', label: 'All' },
          { id: 'utilities', label: 'Utilities' },
          { id: 'media', label: 'Media & Voice' },
          { id: 'organization', label: 'Workflow' },
        ].map((tab) => (
          <button
            key={tab.id}
            className={`toolbox-tab-btn ${activeCategory === tab.id ? 'active' : ''}`}
            onClick={() => setActiveCategory(tab.id as ToolboxCategory)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable Tool Cards List */}
      <div className="toolbox-content-scroll">
        {filteredTools.map((tool) => {
          const isEnabled = enabledIds.includes(tool.id)

          return (
            <div
              key={tool.id}
              className={`toolbox-tool-card ${isEnabled ? 'enabled' : ''}`}
            >
              <div className="toolbox-card-header">
                <div className="toolbox-card-title-group">
                  <div className="toolbox-card-icon">
                    {getToolIcon(tool.icon)}
                  </div>
                  <div>
                    <span className="toolbox-card-name">{tool.name}</span>
                  </div>
                </div>

                {tool.badge && (
                  <span className="toolbox-card-badge">{tool.badge}</span>
                )}
              </div>

              <p className="toolbox-card-desc">{tool.description}</p>

              <div className="toolbox-card-footer">
                {tool.shortcut ? (
                  <span className="toolbox-shortcut-tag">Key: {tool.shortcut}</span>
                ) : (
                  <span />
                )}

                {tool.isAvailable ? (
                  <button
                    className={`toolbox-action-btn ${isEnabled ? 'btn-added' : 'btn-add'}`}
                    onClick={() => {
                      const nowOn = toggleToolboxTool(tool.id)
                      if (nowOn && onSelectTool) {
                        onSelectTool(tool.id)
                      }
                    }}
                    title={isEnabled ? 'Remove from toolbar' : 'Add to toolbar'}
                  >
                    {isEnabled ? (
                      <>
                        <Check size={13} strokeWidth={2.4} /> Added
                      </>
                    ) : (
                      <>
                        <Plus size={13} strokeWidth={2.4} /> Add to Toolbar
                      </>
                    )}
                  </button>
                ) : (
                  <span style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
                    Coming in Phase 2
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Clean Bottom Footer */}
      <div className="toolbox-panel-footer">
        <span>Enabled tools appear beside the Toolbox icon.</span>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: '#ea580c',
            fontWeight: 600,
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          Done
        </button>
      </div>
    </div>
  )
}
