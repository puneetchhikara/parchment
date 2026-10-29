import React, { useState, useEffect } from 'react'
import {
  History,
  X,
  RotateCcw,
  Cloud,
  Clock,
  ShieldCheck,
  FileText,
  Loader2,
  Check,
} from 'lucide-react'
import { fetchBoardVersions, revertBoardVersion, type BoardVersionItem } from '../utils/driveSyncManager'

interface BoardVersionHistoryModalProps {
  isOpen: boolean
  onClose: () => void
  space: string
  title: string
  onReverted?: () => void
}

export const BoardVersionHistoryModal: React.FC<BoardVersionHistoryModalProps> = ({
  isOpen,
  onClose,
  space,
  title,
  onReverted,
}) => {
  const [versions, setVersions] = useState<BoardVersionItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [revertingId, setRevertingId] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setIsLoading(true)
    setSuccessMessage(null)
    fetchBoardVersions(space, title)
      .then((items) => {
        setVersions(items)
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [isOpen, space, title])

  if (!isOpen) return null

  const handleRevert = async (v: BoardVersionItem) => {
    const confirm = window.confirm(
      `Revert "${title}" to the version from ${new Date(v.timestamp * 1000).toLocaleString()}?\n\nYour current state will be safely snapshotted before reverting so nothing is lost.`
    )
    if (!confirm) return

    setRevertingId(v.id)
    try {
      const ok = await revertBoardVersion(space, title, v.id)
      if (ok) {
        setSuccessMessage('Successfully reverted board!')
        setTimeout(() => {
          onReverted?.()
          onClose()
        }, 1200)
      }
    } finally {
      setRevertingId(null)
    }
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1048576).toFixed(2)} MB`
  }

  return (
    <div className="miro-modal-backdrop" onClick={onClose}>
      <div
        className="modal-dialog version-history-modal-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div className="modal-title-with-icon">
            <History size={18} className="modal-header-icon" />
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>Version History & Backups</h3>
              <span style={{ fontSize: '12px', color: 'var(--miro-text-secondary, #71717a)' }}>
                {space} / {title}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            title="Close"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body version-history-modal-body" style={{ maxHeight: '420px', overflowY: 'auto', padding: '16px' }}>
          <div className="version-safety-notice" style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 14px',
            marginBottom: '16px',
            borderRadius: '8px',
            background: 'rgba(59, 130, 246, 0.08)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
            fontSize: '12.5px',
            color: 'var(--miro-text-primary, #18181b)'
          }}>
            <ShieldCheck size={18} style={{ color: '#2563eb', flexShrink: 0 }} />
            <span>
              Pre-sync snapshots are automatically archived here before any Google Drive sync or multi-device update. You can revert at any time without data loss.
            </span>
          </div>

          {successMessage && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px',
              marginBottom: '14px',
              borderRadius: '6px',
              background: '#ecfdf5',
              color: '#059669',
              fontSize: '13px',
              fontWeight: 500,
            }}>
              <Check size={16} />
              <span>{successMessage}</span>
            </div>
          )}

          {isLoading ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#71717a' }}>
              <Loader2 size={24} className="btn-spinner" style={{ margin: '0 auto 10px' }} />
              <div>Reading backup snapshots...</div>
            </div>
          ) : versions.length === 0 ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#71717a' }}>
              <FileText size={28} style={{ opacity: 0.4, margin: '0 auto 8px' }} />
              <div>No prior snapshots found for this board yet.</div>
              <div style={{ fontSize: '12px', marginTop: '4px' }}>
                Snapshots are automatically created during editing sessions and cloud syncs.
              </div>
            </div>
          ) : (
            <div className="version-list-stack" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {versions.map((v, index) => {
                const date = new Date(v.timestamp * 1000)
                const isRevertingThis = revertingId === v.id
                return (
                  <div
                    key={v.id}
                    className="version-item-card"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--miro-card-border, rgba(0,0,0,0.08))',
                      background: v.isPreSync ? 'rgba(245, 158, 11, 0.04)' : 'var(--miro-card-bg, #ffffff)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {v.isPreSync ? (
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '6px',
                          background: 'rgba(245, 158, 11, 0.15)',
                          color: '#d97706',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }} title="Pre-Sync Cloud Backup">
                          <Cloud size={16} />
                        </div>
                      ) : (
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '6px',
                          background: 'rgba(100, 116, 139, 0.1)',
                          color: '#64748b',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          <Clock size={16} />
                        </div>
                      )}

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '13.5px', fontWeight: 600 }}>
                            {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} at {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {index === 0 && (
                            <span style={{
                              fontSize: '10px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              background: '#f1f5f9',
                              color: '#475569',
                              fontWeight: 600
                            }}>
                              Latest Snapshot
                            </span>
                          )}
                          {v.isPreSync && (
                            <span style={{
                              fontSize: '10px',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              background: 'rgba(245, 158, 11, 0.15)',
                              color: '#b45309',
                              fontWeight: 600
                            }}>
                              Pre-Sync Safe Snapshot
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#71717a', marginTop: '2px' }}>
                          Size: {formatSize(v.size)} · File: {v.filename}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="settings-action-btn secondary"
                      onClick={() => handleRevert(v)}
                      disabled={isRevertingThis}
                      style={{ padding: '6px 12px', fontSize: '12px' }}
                      title="Revert board to this state"
                    >
                      {isRevertingThis ? (
                        <Loader2 size={13} className="btn-spinner" />
                      ) : (
                        <RotateCcw size={13} />
                      )}
                      <span>Revert</span>
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 16px', borderTop: '1px solid var(--miro-card-border, rgba(0,0,0,0.08))' }}>
          <button type="button" className="btn-modal-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
export default BoardVersionHistoryModal
