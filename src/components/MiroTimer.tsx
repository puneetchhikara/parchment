import React, { useState, useEffect, useRef } from 'react'
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Check,
  Music,
  Plus,
  Minus,
} from 'lucide-react'
import {
  timerAudio,
  TIMER_MUSIC_TRACKS,
  type TimerMusicTrackId,
} from '../utils/timerAudioEngine'

interface MiroTimerProps {
  isOpen: boolean
  onClose: () => void
  onRunningChange?: (running: boolean, remainingSeconds: number) => void
}

export function MiroTimerIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="9" cy="13" r="6" />
      <line x1="9" y1="4" x2="9" y2="7" />
      <line x1="7" y1="4" x2="11" y2="4" />
      <line x1="9" y1="13" x2="11" y2="11" />
      <path d="M14 9l3-3m0 0l2 2m-2-2l1-2m-1 2l2-1" />
      <circle cx="19" cy="5" r="0.5" fill="currentColor" />
      <circle cx="16" cy="3" r="0.5" fill="currentColor" />
      <circle cx="21" cy="8" r="0.5" fill="currentColor" />
    </svg>
  )
}

export const MiroTimer: React.FC<MiroTimerProps> = ({
  isOpen,
  onClose,
  onRunningChange,
}) => {
  const [totalSeconds, setTotalSeconds] = useState(300) // Default 5 mins
  const [remainingSeconds, setRemainingSeconds] = useState(300)
  const [isRunning, setIsRunning] = useState(false)
  const [musicTrack, setMusicTrack] = useState<TimerMusicTrackId>('none')
  const [isMusicMenuOpen, setIsMusicMenuOpen] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isCompleted, setIsCompleted] = useState(false)
  const [isEditingTime, setIsEditingTime] = useState(false)
  const [inputMinutes, setInputMinutes] = useState('05')
  const [inputSeconds, setInputSeconds] = useState('00')

  const timerRef = useRef<number | null>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const musicBtnRef = useRef<HTMLButtonElement>(null)

  // Notify parent of running state
  useEffect(() => {
    onRunningChange?.(isRunning, remainingSeconds)
  }, [isRunning, remainingSeconds, onRunningChange])

  // Countdown timer interval
  useEffect(() => {
    if (isRunning) {
      timerRef.current = window.setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            // Timer completed!
            window.clearInterval(timerRef.current!)
            timerRef.current = null
            setIsRunning(false)
            setIsCompleted(true)
            timerAudio.stop()
            timerAudio.playCelebrationChime()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
    }

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isRunning])

  // Handle outside clicks to close music menu
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        isMusicMenuOpen &&
        musicBtnRef.current &&
        !musicBtnRef.current.contains(e.target as Node) &&
        popoverRef.current &&
        !popoverRef.current.querySelector('.timer-music-dropdown')?.contains(e.target as Node)
      ) {
        setIsMusicMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isMusicMenuOpen])

  // Format mm:ss
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return {
      minutes: m.toString().padStart(2, '0'),
      seconds: s.toString().padStart(2, '0'),
    }
  }

  const { minutes, seconds } = formatTime(remainingSeconds)

  const handleStart = () => {
    setIsCompleted(false)
    if (remainingSeconds === 0) {
      setRemainingSeconds(totalSeconds > 0 ? totalSeconds : 300)
    }
    setIsRunning(true)
    if (musicTrack !== 'none') {
      timerAudio.playTrack(musicTrack)
    }
  }

  const handlePause = () => {
    setIsRunning(false)
    timerAudio.stop()
  }

  const handleReset = () => {
    setIsRunning(false)
    setIsCompleted(false)
    setRemainingSeconds(totalSeconds)
    timerAudio.stop()
  }

  const handleAddMinutes = (mins: number) => {
    const addSecs = mins * 60
    setRemainingSeconds((prev) => prev + addSecs)
    setTotalSeconds((prev) => prev + addSecs)
  }

  const handleIncrement = () => {
    if (isRunning) {
      handleAddMinutes(1)
      return
    }
    const next = Math.min(remainingSeconds + 60, 5999)
    setRemainingSeconds(next)
    setTotalSeconds(next)
  }

  const handleDecrement = () => {
    if (isRunning) {
      setRemainingSeconds((prev) => Math.max(prev - 60, 10))
      return
    }
    const next = Math.max(remainingSeconds - 60, 30)
    setRemainingSeconds(next)
    setTotalSeconds(next)
  }

  const handleSelectTrack = (trackId: TimerMusicTrackId) => {
    setMusicTrack(trackId)
    setIsMusicMenuOpen(false)
    if (isRunning) {
      if (trackId === 'none') {
        timerAudio.stop()
      } else {
        timerAudio.playTrack(trackId)
      }
    }
  }

  const handleToggleMute = () => {
    const next = !isMuted
    setIsMuted(next)
    timerAudio.setMuted(next)
  }

  const handleApplyCustomTime = () => {
    setIsEditingTime(false)
    const m = Math.max(0, parseInt(inputMinutes, 10) || 0)
    const s = Math.max(0, Math.min(59, parseInt(inputSeconds, 10) || 0))
    const total = m * 60 + s
    if (total > 0) {
      setTotalSeconds(total)
      setRemainingSeconds(total)
    }
  }

  const currentTrack = TIMER_MUSIC_TRACKS.find((t) => t.id === musicTrack)
  const isAudioActive = isRunning && musicTrack !== 'none' && !isMuted

  // Circular progress ring metrics for hero play button
  const ringRadius = 29
  const ringCircumference = 2 * Math.PI * ringRadius
  const progressRatio = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0
  const ringOffset = ringCircumference * (1 - Math.max(0, Math.min(1, progressRatio)))

  if (!isOpen) return null

  return (
    <div className={`miro-timer-popover ${isCompleted ? 'has-completed' : ''}`} ref={popoverRef}>
      {/* Celebratory golden ripple effect upon completion */}
      {isCompleted && (
        <div className="timer-celebration-ripple" aria-hidden="true">
          <div className="ripple-wave wave-1" />
          <div className="ripple-wave wave-2" />
          <div className="ripple-wave wave-3" />
        </div>
      )}

      {/* Top Header Row with Close button */}
      <div className="timer-header-row">
        <div className="timer-title-tag">
          <MiroTimerIcon size={15} />
          <span className="timer-title-text">Timer</span>
          {isRunning && <span className="timer-live-dot" title="Timer is active" />}
          {isCompleted && <span className="timer-finished-badge">Time’s up! 🎉</span>}
        </div>
        <button
          className="timer-close-btn"
          onClick={onClose}
          title="Minimize timer card (timer keeps running)"
        >
          <X size={14} />
        </button>
      </div>

      {/* Main Body */}
      <div className="timer-main-body">
        {/* Left Column: Time Controls & Music */}
        <div className="timer-left-column">
          {/* Time Dial Row: [ — ]  05 : 00  [ + ] */}
          <div className="timer-digits-row">
            <button
              className="time-adjust-btn"
              onClick={handleDecrement}
              title="Decrease time by 1 minute"
              disabled={remainingSeconds <= 30 && !isRunning}
            >
              <Minus size={14} />
            </button>

            {isEditingTime ? (
              <div className="timer-time-inputs">
                <input
                  type="number"
                  className="time-digit-input"
                  value={inputMinutes}
                  min={0}
                  max={99}
                  autoFocus
                  onChange={(e) => setInputMinutes(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyCustomTime()}
                />
                <span className="time-colon">:</span>
                <input
                  type="number"
                  className="time-digit-input"
                  value={inputSeconds}
                  min={0}
                  max={59}
                  onChange={(e) => setInputSeconds(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyCustomTime()}
                  onBlur={handleApplyCustomTime}
                />
              </div>
            ) : (
              <div
                className={`timer-digits-display ${isCompleted ? 'time-up' : ''}`}
                onClick={() => {
                  if (!isRunning) {
                    setInputMinutes(minutes)
                    setInputSeconds(seconds)
                    setIsEditingTime(true)
                  }
                }}
                title={isRunning ? undefined : 'Click to edit duration'}
              >
                <span className="time-digit-block">{minutes}</span>
                <span className="time-colon">:</span>
                <span className="time-digit-block">{seconds}</span>
              </div>
            )}

            <button
              className="time-adjust-btn"
              onClick={handleIncrement}
              title="Increase time by 1 minute"
            >
              <Plus size={14} />
            </button>
          </div>

          {/* Bottom Sub-row: [Reset]  [♫ Pick music]  [Speaker/Mute] */}
          <div className="timer-sub-controls">
            <button
              className="timer-sub-icon-btn reset-btn"
              onClick={handleReset}
              title="Reset timer to original duration"
            >
              <RotateCcw size={13} />
            </button>

            {/* Music Picker Button */}
            <div className="timer-music-wrapper">
              <button
                ref={musicBtnRef}
                className={`timer-pick-music-btn ${musicTrack !== 'none' ? 'has-track' : ''} ${isAudioActive ? 'audio-playing' : ''}`}
                onClick={() => setIsMusicMenuOpen(!isMusicMenuOpen)}
                title="Select background music or nature sounds"
              >
                <Music size={13} className="music-note-icon" />
                <span className="music-label">
                  {musicTrack === 'none' ? 'Pick music' : currentTrack?.name}
                </span>

                {/* Generative Soundscape Breathing Waveform Animation */}
                {isAudioActive && (
                  <span className="timer-soundscape-waveform" title="Ambient generative music active">
                    <span className="waveform-bar bar-1" />
                    <span className="waveform-bar bar-2" />
                    <span className="waveform-bar bar-3" />
                    <span className="waveform-bar bar-4" />
                  </span>
                )}
              </button>

              {/* Music Dropdown Menu */}
              {isMusicMenuOpen && (
                <div className="timer-music-dropdown">
                  <button
                    className={`music-option-item ${musicTrack === 'none' ? 'active' : ''}`}
                    onClick={() => handleSelectTrack('none')}
                  >
                    <span className="music-opt-check">
                      {musicTrack === 'none' && <Check size={13} />}
                    </span>
                    <span className="music-opt-name">No music</span>
                  </button>

                  <div className="music-menu-divider" />
                  <div className="music-section-title">MUSIC MOODS</div>
                  {TIMER_MUSIC_TRACKS.filter((t) => t.category === 'music').map((t) => (
                    <button
                      key={t.id}
                      className={`music-option-item ${musicTrack === t.id ? 'active' : ''}`}
                      onClick={() => handleSelectTrack(t.id)}
                    >
                      <span className="music-opt-check">
                        {musicTrack === t.id && <Check size={13} />}
                      </span>
                      <span className="music-opt-name">{t.name}</span>
                    </button>
                  ))}

                  <div className="music-menu-divider" />
                  <div className="music-section-title">NATURE SOUNDS</div>
                  {TIMER_MUSIC_TRACKS.filter((t) => t.category === 'nature').map((t) => (
                    <button
                      key={t.id}
                      className={`music-option-item ${musicTrack === t.id ? 'active' : ''}`}
                      onClick={() => handleSelectTrack(t.id)}
                    >
                      <span className="music-opt-check">
                        {musicTrack === t.id && <Check size={13} />}
                      </span>
                      <span className="music-opt-name">{t.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Audio Mute toggle when music is active */}
            {musicTrack !== 'none' && (
              <button
                className={`timer-sub-icon-btn mute-btn ${isMuted ? 'muted' : ''}`}
                onClick={handleToggleMute}
                title={isMuted ? 'Unmute music' : 'Mute music'}
              >
                {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Vertical Divider */}
        <div className="timer-vertical-divider" />

        {/* Right Column: Hero Play/Pause Button with Glowing Progress Ring */}
        <div className="timer-right-column">
          <div className="timer-play-wrapper">
            <svg className="timer-progress-ring" width="66" height="66" viewBox="0 0 66 66">
              {/* Background circular track */}
              <circle
                className="progress-ring-bg"
                cx="33"
                cy="33"
                r={ringRadius}
                fill="none"
                strokeWidth="2.5"
              />
              {/* Active Glowing Progress Ring */}
              <circle
                className="progress-ring-fg"
                cx="33"
                cy="33"
                r={ringRadius}
                fill="none"
                strokeWidth="3"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                transform="rotate(-90 33 33)"
              />
            </svg>

            <button
              className={`timer-play-btn ${isRunning ? 'running' : ''}`}
              onClick={isRunning ? handlePause : handleStart}
              title={isRunning ? 'Pause timer' : 'Start timer'}
            >
              {isRunning ? (
                <Pause size={19} fill="currentColor" />
              ) : (
                <Play size={19} fill="currentColor" style={{ marginLeft: 3 }} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Progress Track when Running */}
      {isRunning && totalSeconds > 0 && (
        <div className="timer-progress-track">
          <div
            className="timer-progress-fill"
            style={{
              width: `${Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100))}%`,
            }}
          />
        </div>
      )}

      {/* Quick Add Time / Presets Row */}
      <div className="timer-quick-add-row">
        {isRunning ? (
          <>
            <span className="quick-add-label">Quick add:</span>
            <button className="quick-add-btn" onClick={() => handleAddMinutes(1)}>
              +1 min
            </button>
            <button className="quick-add-btn" onClick={() => handleAddMinutes(5)}>
              +5 min
            </button>
          </>
        ) : (
          <>
            <span className="quick-add-label">Presets:</span>
            {[1, 5, 15, 25].map((m) => (
              <button
                key={m}
                className={`quick-add-btn ${totalSeconds === m * 60 ? 'selected-preset' : ''}`}
                onClick={() => {
                  setTotalSeconds(m * 60)
                  setRemainingSeconds(m * 60)
                  setIsCompleted(false)
                }}
              >
                {m}m
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

export default MiroTimer
