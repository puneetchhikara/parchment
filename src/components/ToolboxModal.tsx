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
  Pin,
  Heart,
  Maximize2,
  Minimize2,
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
    case 'Heart':
      return <Heart size={size} strokeWidth={1.85} />
    default:
      return <Boxes size={size} strokeWidth={1.85} />
  }
}

export const ToolboxModal: React.FC<ToolboxModalProps> = ({ isOpen, onClose, onSelectTool }) => {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<ToolboxCategory>('all')
  const [isExpanded, setIsExpanded] = useState(false)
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
        const el = e.target as HTMLElement | null
        if (el?.closest('.miro-toolbar-container') || el?.closest('.studio-bottom-tray')) return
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
    <div
      className={`studio-bottom-tray toolbox-bottom-tray ${isExpanded ? 'is-expanded' : ''}`}
      ref={panelRef}
    >
      <div className="tray-header-row">
        <div className="tray-segmented-pills" role="tablist" aria-label="Toolbox Categories">
          {[
            { id: 'all', label: 'All' },
            { id: 'utilities', label: 'Utilities' },
            { id: 'media', label: 'Media & Voice' },
            { id: 'organization', label: 'Workflow' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tray-pill-btn ${activeCategory === tab.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(tab.id as ToolboxCategory)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tray-header-right">
          <div className="tray-search-box">
            <Search size={14} className="tray-search-icon" />
            <input
              type="text"
              className="tray-search-input"
              placeholder="Search tools..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
            {search && (
              <button
                type="button"
                className="tray-search-clear"
                onClick={() => setSearch('')}
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`tray-filter-btn tray-expand-btn ${isExpanded ? 'active' : ''}`}
            onClick={() => setIsExpanded((v) => !v)}
            title={isExpanded ? 'Collapse tray' : 'Expand tray'}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button type="button" className="tray-close-btn" onClick={onClose} title="Close Toolbox (Esc)">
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
        <div className="tray-toolbox-hgrid">
          {filteredTools.map((tool) => {
            const isEnabled = enabledIds.includes(tool.id)
            return (
              <div
                key={tool.id}
                className={`tray-toolbox-mini-card ${isEnabled ? 'enabled' : ''} ${!tool.isAvailable ? 'coming-soon' : ''}`}
                onClick={() => {
                  if (!tool.isAvailable) return
                  if (onSelectTool) onSelectTool(tool.id)
                  onClose()
                }}
                title={tool.description}
              >
                <div className="tray-toolbox-icon">{getToolIcon(tool.icon, 16)}</div>
                <div className="tray-toolbox-meta">
                  <span className="tray-toolbox-name">{tool.name}</span>
                  <span className="tray-toolbox-shortcut">
                    {!tool.isAvailable
                      ? 'Soon'
                      : tool.shortcut
                        ? `Key ${tool.shortcut}`
                        : tool.badge || 'Ready'}
                  </span>
                </div>
                {tool.isAvailable && (
                  <button
                    type="button"
                    className={`tray-toolbox-pin-mini ${isEnabled ? 'pinned' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleToolboxTool(tool.id)
                    }}
                    title={isEnabled ? 'Pinned — click to unpin' : 'Pin tool'}
                  >
                    {isEnabled ? <Check size={12} strokeWidth={2.5} /> : <Pin size={12} />}
                  </button>
                )}
              </div>
            )
          })}
        </div>
        {filteredTools.length === 0 && (
          <div className="panel-empty-state">No tools found matching &ldquo;{search}&rdquo;</div>
        )}
      </div>
    </div>
  )
}
