import React, { useState, useEffect } from 'react'
import {
  Sparkles,
  Folder,
  Cloud,
  ArrowRight,
  ShieldCheck,
  Laptop,
  CheckCircle2,
  Layers,
} from 'lucide-react'
import { setUserName, setOnboardingCompleted, setSyncPreference } from '../utils/userProfile'
import { initiateGoogleOAuth } from '../utils/driveSyncManager'
import { isMacPlatform } from '../utils/platform'

interface OnboardingModalProps {
  isOpen: boolean
  onComplete: (name: string) => void
}

interface FtuxStatus {
  storageRoot: string
  existingBoardsCount: number
  existingSpaces: string[]
  onboardingCompleted: boolean
  userName?: string
  hasExistingData: boolean
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ isOpen, onComplete }) => {
  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(1)
  const [nameInput, setNameInput] = useState('')
  const [syncOption, setSyncOption] = useState<'none' | 'google-drive' | 'icloud'>('none')
  const [startOption, setStartOption] = useState<'blank' | 'starter'>('blank')
  const [ftuxStatus, setFtuxStatus] = useState<FtuxStatus | null>(null)
  const [existingChoice, setExistingChoice] = useState<'continue' | 'fresh'>('continue')
  const [isApplyingChoice, setIsApplyingChoice] = useState(false)
  const [isPickingFolder, setIsPickingFolder] = useState(false)

  const handleChangeStorageFolder = async () => {
    setIsPickingFolder(true)
    try {
      const res = await fetch('/api/pick-folder', { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        const chosen = data?.path
        if (chosen) {
          const saveRes = await fetch('/api/settings/storage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ storageRoot: chosen }),
          })
          if (saveRes.ok) {
            const ftuxRes = await fetch('/api/system/ftux-status')
            if (ftuxRes.ok) {
              const updated: FtuxStatus = await ftuxRes.json()
              setFtuxStatus(updated)
              if (updated.hasExistingData && updated.existingBoardsCount > 0) {
                setStep(0)
              }
            }
          }
        }
      }
    } catch {} finally {
      setIsPickingFolder(false)
    }
  }

  const defaultStorage = ftuxStatus?.storageRoot || (isMacPlatform()
    ? '~/Parchment'
    : '%USERPROFILE%\\Documents\\Parchment')

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setStep(1)
    fetch('/api/system/ftux-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: FtuxStatus | null) => {
        if (cancelled || !data) return
        setFtuxStatus(data)
        if (data.userName && !nameInput) {
          setNameInput(data.userName)
        }
        if (data.hasExistingData && data.existingBoardsCount > 0) {
          setStep(0)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleNext = async () => {
    if (step === 0) {
      if (existingChoice === 'continue') {
        await handleFinish()
        return
      }
      // Safely archive old boards before starting fresh
      setIsApplyingChoice(true)
      try {
        await fetch('/api/system/fresh-start', { method: 'POST' })
      } catch {}
      setIsApplyingChoice(false)
      setStep(1)
      return
    }
    if (step === 1) {
      const finalName = nameInput.trim() || 'Creator'
      setNameInput(finalName)
      setStep(2)
    } else if (step === 2) {
      setStep(3)
    } else if (step === 3) {
      setStep(4)
    } else if (step === 4) {
      await handleFinish()
    }
  }

  const handleFinish = async () => {
    const finalName = nameInput.trim() || 'Creator'
    setUserName(finalName)
    setSyncPreference(syncOption)
    setOnboardingCompleted(true)

    if (syncOption === 'google-drive') {
      initiateGoogleOAuth()
    }

    onComplete(finalName)
  }

  return (
    <div className="onboarding-overlay" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(26, 24, 21, 0.65)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99999,
      fontFamily: 'var(--font-sans, system-ui, -apple-system, sans-serif)',
    }}>
      <div className="onboarding-card" style={{
        width: '560px',
        maxWidth: '92vw',
        backgroundColor: '#faf8f5',
        border: '1px solid #e5dfd0',
        borderRadius: '16px',
        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.22)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* Header / Stepper */}
        <div style={{
          padding: '24px 28px 16px',
          borderBottom: '1px solid #eee8dc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src="/parchment_icon.png" width="28" height="28" alt="Parchment" style={{ borderRadius: '6px' }} />
            <span style={{ fontWeight: 700, fontSize: '1.05rem', color: '#1a1815', letterSpacing: '-0.01em' }}>
              Parchment
            </span>
          </div>

          <div style={{ display: 'flex', gap: '6px' }}>
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                style={{
                  width: '24px',
                  height: '4px',
                  borderRadius: '2px',
                  backgroundColor: step >= s ? '#c2410c' : '#e5dfd0',
                  transition: 'background-color 0.2s ease',
                }}
              />
            ))}
          </div>
        </div>

        {/* Content Body */}
        <div style={{ padding: '28px 32px', minHeight: '320px', display: 'flex', flexDirection: 'column' }}>
          {/* STEP 0: Existing Folder Detection */}
          {step === 0 && ftuxStatus && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#c2410c', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                <Folder size={14} />
                <span>Existing Parchment Folder Detected</span>
              </div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#1a1815', margin: 0, lineHeight: 1.25 }}>
                Welcome back — we found {ftuxStatus.existingBoardsCount} board{ftuxStatus.existingBoardsCount === 1 ? '' : 's'}
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#66615b', margin: 0, lineHeight: 1.5 }}>
                Parchment detected existing boards in <code style={{ fontSize: '0.8rem' }}>{ftuxStatus.storageRoot}</code>
                {ftuxStatus.existingSpaces.length > 0 ? ` (${ftuxStatus.existingSpaces.join(', ')})` : ''}. Would you like to continue with them or start fresh?
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                <div
                  onClick={() => setExistingChoice('continue')}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '10px',
                    border: `1.5px solid ${existingChoice === 'continue' ? '#c2410c' : '#e5dfd0'}`,
                    backgroundColor: existingChoice === 'continue' ? '#fffaf8' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#1a1815' }}>Continue with Existing Boards</div>
                    <div style={{ fontSize: '0.76rem', color: '#66615b', marginTop: '2px' }}>
                      Recognize your existing folders and open right where you left off.
                    </div>
                  </div>
                  {existingChoice === 'continue' && <CheckCircle2 size={18} color="#c2410c" />}
                </div>

                <div
                  onClick={() => setExistingChoice('fresh')}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '10px',
                    border: `1.5px solid ${existingChoice === 'fresh' ? '#c2410c' : '#e5dfd0'}`,
                    backgroundColor: existingChoice === 'fresh' ? '#fffaf8' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#1a1815' }}>Start Fresh</div>
                    <div style={{ fontSize: '0.76rem', color: '#66615b', marginTop: '2px' }}>
                      Safely archive your existing boards into <code>.backups/</code> and begin with a clean workspace.
                    </div>
                  </div>
                  {existingChoice === 'fresh' && <CheckCircle2 size={18} color="#c2410c" />}
                </div>
              </div>
            </div>
          )}

          {/* STEP 1: Name & Persona */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#c2410c', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                <Sparkles size={14} />
                <span>Welcome to Parchment</span>
              </div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#1a1815', margin: 0, lineHeight: 1.25 }}>
                What should we call you?
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#66615b', margin: 0, lineHeight: 1.5 }}>
                Parchment is your private visual thinking studio. Your name is used exclusively for your local dashboard greeting and local board metadata.
              </p>

              <div style={{ marginTop: '12px' }}>
                <input
                  type="text"
                  placeholder="e.g. Puneet, Alex, Sarah"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleNext()}
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    fontSize: '1.05rem',
                    backgroundColor: '#ffffff',
                    border: '1.5px solid #dcd6c7',
                    borderRadius: '9px',
                    color: '#1a1815',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#8a857b' }}>
                <ShieldCheck size={14} color="#047857" />
                <span>100% offline & private. Never shared with any third party.</span>
              </div>
            </div>
          )}

          {/* STEP 2: Storage & Data Sovereignty */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#c2410c', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                <Folder size={14} />
                <span>True Data Ownership</span>
              </div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#1a1815', margin: 0, lineHeight: 1.25 }}>
                Where your thoughts live
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#66615b', margin: 0, lineHeight: 1.5 }}>
                Every board lives directly on your computer as a standard, human-readable <code>.parchment</code> JSON file. No proprietary database or cloud vault lock-in.
              </p>

              <div style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e5dfd0',
                borderRadius: '10px',
                padding: '14px 16px',
                marginTop: '8px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.72rem', color: '#8a857b', fontWeight: 600, marginBottom: '4px' }}>
                      STORAGE DIRECTORY
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.86rem', color: '#1a1815', fontWeight: 600, wordBreak: 'break-all' }}>
                      {defaultStorage}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleChangeStorageFolder}
                    disabled={isPickingFolder}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '8px',
                      border: '1px solid #dcd6c7',
                      backgroundColor: '#faf8f5',
                      color: '#1a1815',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: isPickingFolder ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isPickingFolder ? 'Choosing...' : 'Change Folder...'}
                  </button>
                </div>
                <div style={{ marginTop: '10px', display: 'flex', gap: '6px' }}>
                  <span style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: '999px', background: '#ecfdf5', color: '#047857', fontWeight: 600 }}>
                    LOCAL JSON
                  </span>
                  <span style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: '999px', background: '#f4f1ea', color: '#66615b', fontWeight: 600 }}>
                    TIME MACHINE READY
                  </span>
                  <span style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: '999px', background: '#f4f1ea', color: '#66615b', fontWeight: 600 }}>
                    GIT FRIENDLY
                  </span>
                </div>
              </div>

              <div style={{ fontSize: '0.8rem', color: '#66615b' }}>
                You can change this anytime from <strong>Settings → Storage & Files</strong>.
              </div>
            </div>
          )}

          {/* STEP 3: Multi-Device Cloud Sync */}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#c2410c', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                <Cloud size={14} />
                <span>Multi-Device Freedom</span>
              </div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#1a1815', margin: 0, lineHeight: 1.25 }}>
                Sync across your devices
              </h2>
              <p style={{ fontSize: '0.85rem', color: '#66615b', margin: 0, lineHeight: 1.45 }}>
                Parchment lets you sync boards between your Mac and other computers via your personal cloud. We never operate intermediary servers.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                {/* Option 1: Google Drive */}
                <div
                  onClick={() => setSyncOption('google-drive')}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '9px',
                    border: `1.5px solid ${syncOption === 'google-drive' ? '#c2410c' : '#e5dfd0'}`,
                    backgroundColor: syncOption === 'google-drive' ? '#fffaf8' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '1.2rem' }}>☁️</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1a1815' }}>Google Drive Sync</div>
                      <div style={{ fontSize: '0.74rem', color: '#66615b' }}>Connect directly to your private /Parchment folder</div>
                    </div>
                  </div>
                  {syncOption === 'google-drive' && <CheckCircle2 size={18} color="#c2410c" />}
                </div>

                {/* Option 2: iCloud (macOS) */}
                {isMacPlatform() && (
                  <div
                    onClick={() => setSyncOption('icloud')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '9px',
                      border: `1.5px solid ${syncOption === 'icloud' ? '#c2410c' : '#e5dfd0'}`,
                      backgroundColor: syncOption === 'icloud' ? '#fffaf8' : '#ffffff',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '1.2rem' }}>🍎</span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1a1815' }}>Apple iCloud Drive</div>
                        <div style={{ fontSize: '0.74rem', color: '#66615b' }}>Native Mac iCloud sync with zero logins</div>
                      </div>
                    </div>
                    {syncOption === 'icloud' && <CheckCircle2 size={18} color="#c2410c" />}
                  </div>
                )}

                {/* Option 3: Local Only */}
                <div
                  onClick={() => setSyncOption('none')}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '9px',
                    border: `1.5px solid ${syncOption === 'none' ? '#c2410c' : '#e5dfd0'}`,
                    backgroundColor: syncOption === 'none' ? '#fffaf8' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Laptop size={18} color="#66615b" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1a1815' }}>Keep Local Only</div>
                      <div style={{ fontSize: '0.74rem', color: '#66615b' }}>100% air-gapped, zero network calls</div>
                    </div>
                  </div>
                  {syncOption === 'none' && <CheckCircle2 size={18} color="#c2410c" />}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Starting Canvas */}
          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#c2410c', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                <Layers size={14} />
                <span>Choose Your Starting Workspace</span>
              </div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#1a1815', margin: 0, lineHeight: 1.25 }}>
                Ready to begin, {nameInput || 'Creator'}?
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#66615b', margin: 0, lineHeight: 1.5 }}>
                Pick how your dashboard should be initialized:
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '4px' }}>
                <div
                  onClick={() => setStartOption('blank')}
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    border: `1.5px solid ${startOption === 'blank' ? '#c2410c' : '#e5dfd0'}`,
                    backgroundColor: startOption === 'blank' ? '#fffaf8' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '1.3rem' }}>📄</span>
                    {startOption === 'blank' && <CheckCircle2 size={16} color="#c2410c" />}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1a1815' }}>Clean Slate</div>
                  <div style={{ fontSize: '0.76rem', color: '#66615b', lineHeight: 1.4 }}>
                    Start with a 100% blank workspace ready for your own new boards and ideas.
                  </div>
                </div>

                <div
                  onClick={() => setStartOption('starter')}
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    border: `1.5px solid ${startOption === 'starter' ? '#c2410c' : '#e5dfd0'}`,
                    backgroundColor: startOption === 'starter' ? '#fffaf8' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '1.3rem' }}>🎨</span>
                    {startOption === 'starter' && <CheckCircle2 size={16} color="#c2410c" />}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1a1815' }}>Starter Guides</div>
                  <div style={{ fontSize: '0.76rem', color: '#66615b', lineHeight: 1.4 }}>
                    Includes 2 production framework boards (Customer Journey Map & Double Diamond).
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div style={{
          padding: '16px 28px',
          borderTop: '1px solid #eee8dc',
          backgroundColor: '#f5f1e8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as any)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#66615b',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '6px 12px',
                }}
              >
                ← Back
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleNext}
            disabled={isApplyingChoice}
            style={{
              backgroundColor: '#c2410c',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 20px',
              fontSize: '0.92rem',
              fontWeight: 600,
              cursor: isApplyingChoice ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 8px rgba(194, 65, 12, 0.28)',
            }}
          >
            <span>
              {isApplyingChoice
                ? 'Archiving...'
                : step === 0
                ? existingChoice === 'continue'
                  ? 'Continue with Existing Boards'
                  : 'Archive & Start Fresh'
                : step === 4
                ? 'Launch Parchment'
                : 'Continue'}
            </span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
