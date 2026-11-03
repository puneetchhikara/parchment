import React, { useState, useEffect } from 'react'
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

function getToolIcon(iconName: string, size = 18) {
  switch (iconName) {
    case 'Sparkles':
      return <Sparkles size={size} strokeWidth={1.75} />
    case 'Ruler':
      return <Ruler size={size} strokeWidth={1.75} />
    case 'Mic':
      return <Mic size={size} strokeWidth={1.75} />
    case 'Video':
      return <Video size={size} strokeWidth={1.75} />
    case 'Columns3':
      return <Columns3 size={size} strokeWidth={1.75} />
    case 'FileText':
      return <FileText size={size} strokeWidth={1.75} />
    default:
      return <Boxes size={size} strokeWidth={1.75} />
  }
}

export const ToolboxModal: React.FC<ToolboxModalProps> = ({ isOpen, onClose, onSelectTool }) => {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<ToolboxCategory>('all')
  const [enabledIds, setEnabledIds] = useState<string[]>(getEnabledToolboxIds())

  useEffect(() => {
    setEnabledIds(getEnabledToolboxIds())
    const unsubscribe = onToolboxChange((ids) => {
      setEnabledIds(ids)
    })
    return unsubscribe
  }, [])

  if (!isOpen) return null

  const filteredTools = TOOLBOX_CATALOG.filter((tool) => {
    const matchesCategory = activeCategory === 'all' || tool.category === activeCategory
    const matchesSearch =
      tool.name.toLowerCase().includes(search.toLowerCase()) ||
      tool.description.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  })

  return (
    <div className="parchment-modal-backdrop" onClick={onClose}>
      <div
        className="toolbox-modal-container"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '640px',
          maxWidth: '92vw',
          maxHeight: '85vh',
          backgroundColor: 'var(--bg-panel, #faf8f5)',
          borderRadius: '16px',
          boxShadow: '0 24px 60px rgba(26, 24, 21, 0.2), 0 4px 16px rgba(26, 24, 21, 0.08)',
          border: '1px solid var(--border-subtle, #e8e2d4)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          fontFamily: 'inherit',
          animation: 'toolboxScaleIn 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px 16px',
            borderBottom: '1px solid var(--border-subtle, #eae4d8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: 'rgba(194, 65, 12, 0.08)',
                color: 'var(--accent-red, #c2410c)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Boxes size={22} strokeWidth={1.8} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '17px',
                  fontWeight: 650,
                  color: 'var(--ink, #1a1815)',
                  letterSpacing: '-0.01em',
                }}
              >
                Toolbox
              </h2>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '12.5px',
                  color: 'var(--ink-secondary, #736c62)',
                }}
              >
                Add specialized tools to your workspace, or remove what you don't need.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--ink-secondary, #736c62)',
              padding: '6px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Close Toolbox (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search & Category Filter */}
        <div
          style={{
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            borderBottom: '1px solid var(--border-subtle, #f0ebd9)',
            backgroundColor: 'rgba(255, 255, 255, 0.5)',
          }}
        >
          <div
            style={{
              flex: 1,
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: '10px',
                color: 'var(--ink-secondary, #8c8273)',
              }}
            />
            <input
              type="text"
              placeholder="Search tools..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px 7px 32px',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle, #dfd8c8)',
                backgroundColor: '#ffffff',
                fontSize: '13px',
                color: 'var(--ink, #1a1815)',
                outline: 'none',
              }}
            />
          </div>

          {/* Filter Pills */}
          <div style={{ display: 'flex', gap: '6px' }}>
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'utilities', label: 'Utilities' },
                { id: 'media', label: 'Media' },
                { id: 'organization', label: 'Workflow' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                style={{
                  background: activeCategory === cat.id ? 'var(--ink, #1a1815)' : 'transparent',
                  color: activeCategory === cat.id ? '#ffffff' : 'var(--ink-secondary, #736c62)',
                  border: activeCategory === cat.id ? 'none' : '1px solid var(--border-subtle, #dfd8c8)',
                  padding: '5px 12px',
                  borderRadius: '20px',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tools Grid */}
        <div
          style={{
            padding: '16px 24px',
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '14px',
            maxHeight: '52vh',
          }}
        >
          {filteredTools.map((tool) => {
            const isEnabled = enabledIds.includes(tool.id)

            return (
              <div
                key={tool.id}
                style={{
                  backgroundColor: '#ffffff',
                  border: isEnabled
                    ? '1.5px solid rgba(194, 65, 12, 0.4)'
                    : '1px solid var(--border-subtle, #e8e2d4)',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: isEnabled
                    ? '0 4px 14px rgba(194, 65, 12, 0.08)'
                    : '0 2px 6px rgba(26, 24, 21, 0.03)',
                  transition: 'all 0.15s ease',
                  position: 'relative',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '10px',
                    }}
                  >
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '8px',
                        backgroundColor: isEnabled
                          ? 'rgba(194, 65, 12, 0.1)'
                          : 'rgba(26, 24, 21, 0.05)',
                        color: isEnabled
                          ? 'var(--accent-red, #c2410c)'
                          : 'var(--ink, #1a1815)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {getToolIcon(tool.icon)}
                    </div>

                    {tool.badge && (
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: '10px',
                          backgroundColor: isEnabled
                            ? 'rgba(194, 65, 12, 0.08)'
                            : 'rgba(26, 24, 21, 0.05)',
                          color: isEnabled
                            ? 'var(--accent-red, #c2410c)'
                            : 'var(--ink-secondary, #736c62)',
                          letterSpacing: '0.02em',
                        }}
                      >
                        {tool.badge}
                      </span>
                    )}
                  </div>

                  <h3
                    style={{
                      margin: '0 0 4px',
                      fontSize: '14.5px',
                      fontWeight: 650,
                      color: 'var(--ink, #1a1815)',
                    }}
                  >
                    {tool.name}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '12px',
                      lineHeight: '1.45',
                      color: 'var(--ink-secondary, #736c62)',
                    }}
                  >
                    {tool.description}
                  </p>
                </div>

                <div
                  style={{
                    marginTop: '14px',
                    paddingTop: '12px',
                    borderTop: '1px solid var(--border-subtle, #f2ece0)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  {tool.shortcut ? (
                    <span
                      style={{
                        fontSize: '11px',
                        color: 'var(--ink-secondary, #8c8273)',
                        fontFamily: 'monospace',
                        backgroundColor: '#f5f1e8',
                        padding: '2px 6px',
                        borderRadius: '4px',
                      }}
                    >
                      Key: {tool.shortcut}
                    </span>
                  ) : (
                    <span />
                  )}

                  {tool.isAvailable ? (
                    <button
                      onClick={() => {
                        const nowOn = toggleToolboxTool(tool.id)
                        if (nowOn && onSelectTool) {
                          onSelectTool(tool.id)
                        }
                      }}
                      style={{
                        backgroundColor: isEnabled ? 'rgba(194, 65, 12, 0.08)' : 'var(--ink, #1a1815)',
                        color: isEnabled ? 'var(--accent-red, #c2410c)' : '#ffffff',
                        border: isEnabled ? '1px solid rgba(194, 65, 12, 0.25)' : 'none',
                        borderRadius: '6px',
                        padding: '6px 12px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        transition: 'all 0.15s ease',
                      }}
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
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 500,
                        color: '#94a3b8',
                        fontStyle: 'italic',
                      }}
                    >
                      Coming in Phase 2+
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 24px',
            backgroundColor: '#ffffff',
            borderTop: '1px solid var(--border-subtle, #eae4d8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: 'var(--ink-secondary, #8c8273)',
          }}
        >
          <span>Tools added here stay pinned to your toolbar for quick access.</span>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent-red, #c2410c)',
              fontWeight: 600,
              fontSize: '12.5px',
              cursor: 'pointer',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
