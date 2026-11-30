import React, { useState } from 'react'
import { AlertTriangle, Trash2, ShieldCheck, X, Loader2 } from 'lucide-react'
import { isMacPlatform } from '../utils/platform'

interface ResetUninstallModalProps {
  isOpen: boolean
  onClose: () => void
}

export const ResetUninstallModal: React.FC<ResetUninstallModalProps> = ({ isOpen, onClose }) => {
  const [isWiping, setIsWiping] = useState(false)
  const [confirmStep, setConfirmStep] = useState<'options' | 'confirm_wipe'>('options')
  const isMac = isMacPlatform()
  const defaultBoardsPath = isMac ? '~/Parchment' : '%USERPROFILE%\\Documents\\Parchment'
  const appLabel = isMac ? 'Parchment.app' : 'Parchment.exe'

  if (!isOpen) return null

  const handleUninstall = async (wipeDocuments: boolean) => {
    setIsWiping(true)
    try {
      await fetch('/api/system/uninstall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wipeDocuments }),
      })
      // Clear localStorage
      localStorage.clear()
      // Wait for process shutdown
      setTimeout(() => {
        window.close()
      }, 1000)
    } catch (err) {
      console.error('Uninstall failed:', err)
      setIsWiping(false)
    }
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(26, 24, 21, 0.7)',
      backdropFilter: 'blur(6px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 999999,
      fontFamily: 'var(--font-sans, system-ui, -apple-system, sans-serif)',
    }}>
      <div style={{
        width: '500px',
        maxWidth: '90vw',
        backgroundColor: '#faf8f5',
        border: '1px solid #e5dfd0',
        borderRadius: '16px',
        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #eee8dc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Trash2 size={20} color="#dc2626" />
            <span style={{ fontWeight: 700, fontSize: '1.05rem', color: '#1a1815' }}>
              Reset or Uninstall Parchment
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isWiping}
            style={{ background: 'none', border: 'none', color: '#8a857b', cursor: 'pointer', padding: '4px' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isWiping ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '32px 0' }}>
              <Loader2 size={32} className="animate-spin" color="#c2410c" />
              <div style={{ fontWeight: 600, fontSize: '1rem', color: '#1a1815' }}>Cleaning up Parchment...</div>
              <div style={{ fontSize: '0.82rem', color: '#66615b' }}>Application will close momentarily.</div>
            </div>
          ) : confirmStep === 'options' ? (
            <>
              <p style={{ fontSize: '0.88rem', color: '#66615b', margin: 0, lineHeight: 1.5 }}>
                Choose how you would like to handle your data and application:
              </p>

              {/* Option A: Keep My Boards */}
              <div
                onClick={() => handleUninstall(false)}
                style={{
                  padding: '16px',
                  borderRadius: '10px',
                  border: '1px solid #dcd6c7',
                  backgroundColor: '#ffffff',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  transition: 'border-color 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.94rem', color: '#1a1815' }}>
                  <ShieldCheck size={18} color="#047857" />
                  <span>Uninstall App (Preserve My Boards)</span>
                </div>
                <div style={{ fontSize: '0.8rem', color: '#66615b', lineHeight: 1.45, paddingLeft: '26px' }}>
                  Removes application caches, preferences, and Google Drive tokens. {isMac ? <>Moves <code>{appLabel}</code> to Trash.</> : <>Removes <code>{appLabel}</code> and shortcuts.</>} Your boards in <code>{defaultBoardsPath}</code> will remain 100% safe.
                </div>
              </div>

              {/* Option B: Complete Clean Wipe */}
              <div
                onClick={() => setConfirmStep('confirm_wipe')}
                style={{
                  padding: '16px',
                  borderRadius: '10px',
                  border: '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  transition: 'border-color 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.94rem', color: '#b91c1c' }}>
                  <AlertTriangle size={18} color="#dc2626" />
                  <span>Complete Clean Wipe (Remove Everything)</span>
                </div>
                <div style={{ fontSize: '0.8rem', color: '#7f1d1d', lineHeight: 1.45, paddingLeft: '26px' }}>
                  Permanently deletes all boards in <code>{defaultBoardsPath}</code>, wipes settings, revokes cloud tokens, and removes the application.
                </div>
              </div>
            </>
          ) : (
            <>
              <div style={{
                padding: '14px 16px',
                borderRadius: '8px',
                backgroundColor: '#fef2f2',
                border: '1px solid #f87171',
                display: 'flex',
                gap: '12px',
              }}>
                <AlertTriangle size={24} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#991b1b', marginBottom: '4px' }}>
                    Are you absolutely sure?
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#7f1d1d', lineHeight: 1.45 }}>
                    This action cannot be undone. All diagrams, stickies, and folders in your <code>{defaultBoardsPath}</code> folder will be permanently deleted.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setConfirmStep('options')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: '1px solid #dcd6c7',
                    background: '#ffffff',
                    color: '#66615b',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleUninstall(true)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  Yes, Wipe Everything
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
