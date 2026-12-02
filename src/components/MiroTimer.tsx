import React, { useState, useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Plus,
  Minus,
} from 'lucide-react'
import {
  timerAudio,
  TIMER_MUSIC_TRACKS,
  type TimerMusicTrackId,
} from '../utils/timerAudioEngine'

interface MiroTimerProps {
  editor?: Editor | null
  isOpen: boolean
  onClose: () => void
  onRunningChange?: (running: boolean, remainingSeconds: number) => void
}

type TimerMode = 'pomodoro' | 'timer'
type PomoPhase = 'focus' | 'short_break' | 'long_break'
type StudioPodKind = 'timer' | 'music'

const POMO_DURATIONS: Record<PomoPhase, { label: string; seconds: number; badge: string }> = {
  focus: { label: 'Focus', seconds: 1500, badge: '25m' },
  short_break: { label: 'Break', seconds: 300, badge: '5m' },
  long_break: { label: 'Long', seconds: 900, badge: '15m' },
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

export interface SoundPadDef {
  id: TimerMusicTrackId
  label: string
  renderIcon: () => React.ReactNode
}

export const FOCUS_SOUND_PADS: SoundPadDef[] = [
  {
    id: 'gentle_rain',
    label: 'Rain',
    renderIcon: () => (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="amb-rain-cloud" x1="8" y1="6" x2="24" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="55%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          <linearGradient id="amb-rain-drop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
        </defs>
        <path
          d="M9.5 18.5h13.2a4.3 4.3 0 0 0 .5-8.57A6.2 6.2 0 0 0 11.2 8.2a4.3 4.3 0 0 0-1.7 10.3Z"
          fill="url(#amb-rain-cloud)"
          stroke="#94A3B8"
          strokeOpacity="0.45"
          strokeWidth="0.75"
        />
        <path
          d="M11 11.5c1.3-1.4 3.4-1.8 5.2-1.1"
          stroke="#FFFFFF"
          strokeOpacity="0.7"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M11 21.5c-.6 1.5-1.2 2.8-1.2 3.4a1.2 1.2 0 0 0 2.4 0c0-.6-.6-1.9-1.2-3.4Z"
          fill="url(#amb-rain-drop)"
        />
        <path
          d="M16.5 22c-.6 1.6-1.2 3-1.2 3.7a1.2 1.2 0 0 0 2.4 0c0-.7-.6-2.1-1.2-3.7Z"
          fill="url(#amb-rain-drop)"
        />
        <path
          d="M21.8 21.2c-.55 1.4-1.1 2.6-1.1 3.2a1.1 1.1 0 0 0 2.2 0c0-.6-.55-1.8-1.1-3.2Z"
          fill="url(#amb-rain-drop)"
          opacity="0.85"
        />
      </svg>
    ),
  },
  {
    id: 'forest_birds',
    label: 'Forest',
    renderIcon: () => (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="amb-forest-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </radialGradient>
          <linearGradient id="amb-forest-pine1" x1="12" y1="6" x2="12" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="100%" stopColor="#15803D" />
          </linearGradient>
          <linearGradient id="amb-forest-pine2" x1="21" y1="10" x2="21" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
        </defs>
        <circle cx="22.5" cy="8.5" r="3.4" fill="url(#amb-forest-sun)" />
        <circle cx="22.5" cy="8.5" r="5" fill="#FDE047" opacity="0.22" />
        <rect x="11" y="22.5" width="2.4" height="4.5" rx="1" fill="#78350F" />
        <rect x="20" y="22.5" width="2.2" height="4.5" rx="1" fill="#713F12" />
        <path d="M12.2 6.5 6.5 16.5h11.4L12.2 6.5Z" fill="url(#amb-forest-pine1)" />
        <path d="M12.2 11.5 5 23h14.4L12.2 11.5Z" fill="url(#amb-forest-pine1)" />
        <path d="M21.1 11 16 23h10.2L21.1 11Z" fill="url(#amb-forest-pine2)" />
        <path d="M8.8 19.5c2.2-.8 4.6-.8 6.8 0" stroke="#BBF7D0" strokeOpacity="0.45" strokeWidth="0.9" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'ocean_waves',
    label: 'Waves',
    renderIcon: () => (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="amb-wave-deep" x1="4" y1="8" x2="28" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
          <linearGradient id="amb-wave-foam" x1="4" y1="18" x2="28" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
        </defs>
        <path
          d="M4 20.5C6.8 12.5 13 8.5 19.2 10.6c3.3 1.1 4.4 4.3 2 5.9-2.2 1.4-5.2-.3-4.6-2.8-2.4.7-4.5 2.9-5.8 6.8H28v4.8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.8Z"
          fill="url(#amb-wave-deep)"
        />
        <path
          d="M4.5 22.8c3.6-1.9 6.9 1.6 10.6 0 3.7-1.6 7.1 1.6 12.4-.2"
          stroke="url(#amb-wave-foam)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M17.2 12.2c1.2-.5 2.6-.2 3.1.8"
          stroke="#E0F2FE"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'fire_crackling',
    label: 'Fire',
    renderIcon: () => (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="amb-fire-halo" cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#FB923C" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="amb-fire-outer" x1="16" y1="4" x2="16" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB923C" />
            <stop offset="60%" stopColor="#EA580C" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id="amb-fire-inner" x1="16" y1="11" x2="16" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="17" r="12" fill="url(#amb-fire-halo)" />
        <rect x="6.5" y="23.2" width="19" height="3.4" rx="1.7" transform="rotate(-9 16 24.9)" fill="#78350F" />
        <rect x="6.5" y="23.2" width="19" height="3.4" rx="1.7" transform="rotate(9 16 24.9)" fill="#92400E" />
        <path
          d="M16 5c3.5 4 7.6 7.8 7.6 13.4a7.6 7.6 0 0 1-15.2 0C8.4 13 12.4 9.1 16 5Z"
          fill="url(#amb-fire-outer)"
        />
        <path
          d="M16 11.4c2.1 2.4 4.3 4.8 4.3 7.9a4.3 4.3 0 0 1-8.6 0c0-3.1 2.2-5.5 4.3-7.9Z"
          fill="url(#amb-fire-inner)"
        />
        <circle cx="11.5" cy="7.5" r="0.9" fill="#FDBA74" />
        <circle cx="21.5" cy="9" r="0.8" fill="#FDE047" />
      </svg>
    ),
  },
  {
    id: 'soft_wind',
    label: 'Wind',
    renderIcon: () => (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="amb-wind-1" x1="4" y1="10" x2="26" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#0891B2" />
          </linearGradient>
          <linearGradient id="amb-wind-2" x1="3" y1="17" x2="28" y2="17" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="100%" stopColor="#0D9488" />
          </linearGradient>
        </defs>
        <path
          d="M5 12h14.5a3.1 3.1 0 1 0-2.9-4.2"
          stroke="url(#amb-wind-1)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M3.5 17.5h21a2.9 2.9 0 1 1-2.5 4.4"
          stroke="url(#amb-wind-2)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M8 23h8.5a2.4 2.4 0 1 1-2.2 3.3"
          stroke="#38BDF8"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M24 8.2c1.2-.5 2.4.2 2.4 1.3-1.1.4-2.1-.1-2.4-1.3Z"
          fill="#2DD4BF"
        />
      </svg>
    ),
  },
  {
    id: 'night_crickets',
    label: 'Night',
    renderIcon: () => (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="amb-night-sky" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#4338CA" />
            <stop offset="60%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
          <linearGradient id="amb-night-moon" x1="12" y1="8" x2="22" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="12" fill="url(#amb-night-sky)" />
        <path
          d="M19.2 8.8a7.1 7.1 0 1 0 4.2 12.2 5.9 5.9 0 0 1-4.2-12.2Z"
          fill="url(#amb-night-moon)"
        />
        <path d="M22.5 9.5v2.4M21.3 10.7h2.4" stroke="#FEF9C3" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="11.5" cy="9.8" r="0.9" fill="#E0E7FF" />
        <circle cx="23.5" cy="16" r="0.8" fill="#FEF08A" />
        <circle cx="13" cy="23" r="0.7" fill="#C7D2FE" />
      </svg>
    ),
  },
]

export const MiroTimer: React.FC<MiroTimerProps> = ({
  isOpen,
  onClose,
  onRunningChange,
}) => {
  const [activePod, setActivePod] = useState<StudioPodKind | null>(null)
  const [timerMode, setTimerMode] = useState<TimerMode>('pomodoro')
  const [pomoPhase, setPomoPhase] = useState<PomoPhase>('focus')
  const [completedPomos, setCompletedPomos] = useState(0)

  const [totalSeconds, setTotalSeconds] = useState(POMO_DURATIONS.focus.seconds)
  const [remainingSeconds, setRemainingSeconds] = useState(POMO_DURATIONS.focus.seconds)
  const [isRunning, setIsRunning] = useState(false)

  const [activeSound, setActiveSound] = useState<TimerMusicTrackId>('none')
  const [isSoundPlaying, setIsSoundPlaying] = useState(false)
  const [isSoundPaused, setIsSoundPaused] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [volume, setVolume] = useState<number>(() => timerAudio.getVolume())

  const [isCompleted, setIsCompleted] = useState(false)
  const [isEditingTime, setIsEditingTime] = useState(false)
  const [inputMinutes, setInputMinutes] = useState('25')
  const [inputSeconds, setInputSeconds] = useState('00')

  const timerRef = useRef<number | null>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const prevIsOpenRef = useRef(isOpen)

  // Listen to separate Timer / Music / Quick Reactions toggles in top-right capsule
  useEffect(() => {
    const handleTogglePod = (e: Event) => {
      const pod = (e as CustomEvent<{ pod?: StudioPodKind }>).detail?.pod
      if (!pod) return
      setActivePod((prev) => (prev === pod ? null : pod))
    }
    window.addEventListener('parchment:toggle-top-pod', handleTogglePod)
    return () => window.removeEventListener('parchment:toggle-top-pod', handleTogglePod)
  }, [])

  // Support external isOpen prop changes cleanly
  useEffect(() => {
    if (prevIsOpenRef.current !== isOpen) {
      prevIsOpenRef.current = isOpen
      if (isOpen) {
        setActivePod((prev) => prev || 'timer')
      } else {
        setActivePod(null)
      }
    }
  }, [isOpen])

  // Broadcast active pod / audio indicators to top-right capsule & Dynamic Island
  useEffect(() => {
    const padInfo = FOCUS_SOUND_PADS.find((p) => p.id === activeSound)
    window.dispatchEvent(
      new CustomEvent('parchment:top-pod-state', {
        detail: {
          activePod,
          activeSound,
          activeSoundLabel: padInfo?.label || '',
          isSoundPlaying,
          isSoundPaused,
          isMuted,
        },
      })
    )
  }, [activePod, activeSound, isSoundPlaying, isSoundPaused, isMuted])

  // Listen to 1-click mute toggle from the top-right Dynamic Island bar
  useEffect(() => {
    const onMuteToggle = () => {
      setIsMuted((prev) => {
        const next = !prev
        timerAudio.setMuted(next)
        return next
      })
    }
    window.addEventListener('parchment:toggle-sound-mute', onMuteToggle)
    return () => window.removeEventListener('parchment:toggle-sound-mute', onMuteToggle)
  }, [])

  // Listen to 1-click pause/resume toggle from the top-right Dynamic Island bar
  useEffect(() => {
    const onPlayPauseToggle = () => {
      if (activeSound === 'none') return
      if (isSoundPlaying) {
        timerAudio.playTrack('none')
        setIsSoundPlaying(false)
        setIsSoundPaused(true)
      } else {
        timerAudio.playTrack(activeSound)
        setIsSoundPlaying(true)
        setIsSoundPaused(false)
        if (isMuted) {
          setIsMuted(false)
          timerAudio.setMuted(false)
        }
      }
    }
    window.addEventListener('parchment:toggle-sound-playpause', onPlayPauseToggle)
    return () => window.removeEventListener('parchment:toggle-sound-playpause', onPlayPauseToggle)
  }, [activeSound, isSoundPlaying, isMuted])

  const handleStopSound = () => {
    timerAudio.stop()
    timerAudio.setMuted(false)
    setActiveSound('none')
    setIsSoundPlaying(false)
    setIsSoundPaused(false)
    setIsMuted(false)
  }

  useEffect(() => {
    const onStopSound = () => {
      handleStopSound()
    }
    window.addEventListener('parchment:stop-sound', onStopSound)
    return () => window.removeEventListener('parchment:stop-sound', onStopSound)
  }, [])

  // Dismiss active pod on outside click or Escape
  useEffect(() => {
    if (!activePod) return
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (
        target.closest('.studio-focus-pod') ||
        target.closest('.topbar-studio-capsule') ||
        target.closest('.topbar-ambience-island')
      ) {
        return
      }
      setActivePod(null)
      onClose()
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setActivePod(null)
      onClose()
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activePod, onClose])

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
            window.clearInterval(timerRef.current!)
            timerRef.current = null
            setIsRunning(false)
            setIsCompleted(true)
            setIsSoundPlaying(false)
            timerAudio.stop()
            timerAudio.playCelebrationChime()

            if (timerMode === 'pomodoro' && pomoPhase === 'focus') {
              setCompletedPomos((c) => Math.min(4, c + 1))
            }
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isRunning, timerMode, pomoPhase])

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return {
      minutes: m.toString().padStart(2, '0'),
      seconds: s.toString().padStart(2, '0'),
    }
  }

  const { minutes, seconds } = formatTime(remainingSeconds)

  const handleSelectMode = (mode: TimerMode) => {
    setTimerMode(mode)
    setIsRunning(false)
    setIsCompleted(false)
    if (mode === 'pomodoro') {
      const dur = POMO_DURATIONS[pomoPhase].seconds
      setTotalSeconds(dur)
      setRemainingSeconds(dur)
    }
  }

  const handleSelectPomoPhase = (phase: PomoPhase) => {
    setTimerMode('pomodoro')
    setPomoPhase(phase)
    setIsRunning(false)
    setIsCompleted(false)
    const dur = POMO_DURATIONS[phase].seconds
    setTotalSeconds(dur)
    setRemainingSeconds(dur)
  }

  const handleStart = () => {
    setIsCompleted(false)
    if (remainingSeconds === 0) {
      setRemainingSeconds(totalSeconds > 0 ? totalSeconds : 1500)
    }
    setIsRunning(true)
  }

  const handlePause = () => {
    setIsRunning(false)
  }

  const handleReset = () => {
    setIsRunning(false)
    setIsCompleted(false)
    setRemainingSeconds(totalSeconds)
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
      setRemainingSeconds((prev) => Math.max(prev - 60, 30))
      return
    }
    const next = Math.max(remainingSeconds - 60, 60)
    setRemainingSeconds(next)
    setTotalSeconds(next)
  }

  const handleToggleSoundPad = (trackId: TimerMusicTrackId) => {
    if (activeSound === trackId && isSoundPlaying) {
      timerAudio.playTrack('none')
      setIsSoundPlaying(false)
      setIsSoundPaused(true)
    } else {
      setActiveSound(trackId)
      timerAudio.playTrack(trackId)
      setIsSoundPlaying(true)
      setIsSoundPaused(false)
      if (isMuted) {
        setIsMuted(false)
        timerAudio.setMuted(false)
      }
    }
  }

  const handleToggleSoundPlayPause = () => {
    if (activeSound === 'none') return
    if (isSoundPlaying) {
      timerAudio.playTrack('none')
      setIsSoundPlaying(false)
      setIsSoundPaused(true)
    } else {
      timerAudio.playTrack(activeSound)
      setIsSoundPlaying(true)
      setIsSoundPaused(false)
      if (isMuted) {
        setIsMuted(false)
        timerAudio.setMuted(false)
      }
    }
  }

  const handleVolumeChange = (val: number) => {
    setVolume(val)
    timerAudio.setVolume(val)
    if (val > 0 && isMuted) {
      setIsMuted(false)
      timerAudio.setMuted(false)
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

  // Compact 114px ring metrics
  const ringSize = 114
  const ringRadius = 48
  const ringCircumference = 2 * Math.PI * ringRadius
  const progressRatio = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0
  const ringOffset = ringCircumference * (1 - Math.max(0, Math.min(1, progressRatio)))

  const activeTrackInfo = TIMER_MUSIC_TRACKS.find((t) => t.id === activeSound)

  const closeCurrentPod = () => {
    setActivePod(null)
    onClose()
  }

  if (!activePod) return null

  const musicVibeClass =
    activePod === 'music'
      ? `vibe-${(isSoundPlaying || isSoundPaused) && activeSound !== 'none' ? activeSound : 'none'}`
      : ''

  return (
    <div
      className={`miro-timer-popover studio-focus-pod pod-${activePod} ${musicVibeClass} ${isCompleted && activePod === 'timer' ? 'has-completed' : ''}`}
      ref={popoverRef}
      role="region"
      aria-label={activePod === 'timer' ? 'Pomodoro and Session Timer' : 'Nature Ambience Soundscapes'}
    >
      {isCompleted && activePod === 'timer' && (
        <div className="timer-celebration-ripple" aria-hidden="true">
          <div className="ripple-wave wave-1" />
          <div className="ripple-wave wave-2" />
          <div className="ripple-wave wave-3" />
        </div>
      )}

      {/* ---------------- 1. TIMER & POMODORO POPOVER ---------------- */}
      {activePod === 'timer' && (
        <>
          <div className="focus-pod-header">
            <div className="focus-pod-title-group">
              <span className="focus-pod-title">Focus Timer</span>
              {isRunning && <span className="focus-pod-live-dot" title="Timer running" />}
            </div>

            <div className="pomo-mode-switch" role="tablist" aria-label="Timer Mode">
              <button
                type="button"
                className={`pomo-mode-pill ${timerMode === 'pomodoro' ? 'active' : ''}`}
                onClick={() => handleSelectMode('pomodoro')}
              >
                Pomodoro
              </button>
              <button
                type="button"
                className={`pomo-mode-pill ${timerMode === 'timer' ? 'active' : ''}`}
                onClick={() => handleSelectMode('timer')}
              >
                Timer
              </button>
            </div>

            <button
              type="button"
              className="focus-pod-icon-btn"
              onClick={closeCurrentPod}
              title="Minimize Timer (countdown continues)"
            >
              <X size={14} />
            </button>
          </div>

          {timerMode === 'pomodoro' && (
            <div className="pomo-phase-row">
              <div className="pomo-phase-pills">
                {(Object.keys(POMO_DURATIONS) as PomoPhase[]).map((phaseKey) => (
                  <button
                    key={phaseKey}
                    type="button"
                    className={`pomo-phase-btn ${pomoPhase === phaseKey ? 'active' : ''}`}
                    onClick={() => handleSelectPomoPhase(phaseKey)}
                  >
                    {POMO_DURATIONS[phaseKey].label}
                  </button>
                ))}
              </div>
              <div className="pomo-cycle-dots" title={`${completedPomos} of 4 focus cycles completed`}>
                {[0, 1, 2, 3].map((idx) => (
                  <span
                    key={idx}
                    className={`pomo-cycle-dot ${idx < completedPomos ? 'done' : idx === completedPomos && isRunning && pomoPhase === 'focus' ? 'current' : ''}`}
                  />
                ))}
              </div>
            </div>
          )}

          <div className={`focus-ring-stage compact ${isEditingTime ? 'is-editing' : ''}`}>
            {!isEditingTime && (
              <svg
                className="focus-ring-svg"
                width={ringSize}
                height={ringSize}
                viewBox={`0 0 ${ringSize} ${ringSize}`}
              >
                <circle
                  className="focus-ring-track"
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  strokeWidth="5.5"
                />
                <circle
                  className="focus-ring-progress"
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  strokeWidth="5.5"
                  stroke={timerMode === 'pomodoro' && pomoPhase !== 'focus' ? '#10B981' : '#D97706'}
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                />
              </svg>
            )}

            <div className="focus-ring-center">
              {isEditingTime ? (
                <div className="focus-time-edit-wrap">
                  <div className="focus-time-inputs">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      className="focus-digit-input"
                      aria-label="Minutes"
                      value={inputMinutes}
                      autoFocus
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setInputMinutes(e.target.value.replace(/\D/g, '').slice(0, 2))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleApplyCustomTime()
                        if (e.key === 'Escape') setIsEditingTime(false)
                      }}
                    />
                    <span className="focus-time-colon">:</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      className="focus-digit-input"
                      aria-label="Seconds"
                      value={inputSeconds}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setInputSeconds(e.target.value.replace(/\D/g, '').slice(0, 2))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleApplyCustomTime()
                        if (e.key === 'Escape') setIsEditingTime(false)
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="focus-time-apply-btn"
                    onClick={handleApplyCustomTime}
                  >
                    Set Time
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={`focus-countdown-readout compact ${isCompleted ? 'completed' : ''}`}
                  onClick={() => {
                    if (!isRunning) {
                      setInputMinutes(minutes)
                      setInputSeconds(seconds)
                      setIsEditingTime(true)
                    }
                  }}
                  title={isRunning ? 'Focus countdown' : 'Click to edit duration'}
                >
                  {minutes}:{seconds}
                </button>
              )}
              <span className="focus-countdown-caption">
                {isCompleted
                  ? timerMode === 'pomodoro' && pomoPhase === 'focus'
                    ? 'Take a break'
                    : 'Session done'
                  : isRunning
                    ? timerMode === 'pomodoro' && pomoPhase !== 'focus'
                      ? 'Resting'
                      : 'Focusing'
                    : timerMode === 'pomodoro'
                      ? POMO_DURATIONS[pomoPhase].label
                      : 'Ready'}
              </span>
            </div>
          </div>

          <div className="focus-transport-row">
            <button
              type="button"
              className="focus-transport-btn"
              onClick={handleDecrement}
              title="-1 minute"
              disabled={remainingSeconds <= 60 && !isRunning}
            >
              <Minus size={13} />
            </button>

            <button
              type="button"
              className={`focus-play-pill ${isRunning ? 'running' : ''}`}
              onClick={isRunning ? handlePause : handleStart}
              title={isRunning ? 'Pause timer' : 'Start timer'}
            >
              {isRunning ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
              <span>{isRunning ? 'Pause' : 'Start'}</span>
            </button>

            <button
              type="button"
              className="focus-transport-btn"
              onClick={handleIncrement}
              title="+1 minute"
            >
              <Plus size={13} />
            </button>

            <button
              type="button"
              className="focus-transport-btn"
              onClick={handleReset}
              title="Reset timer"
            >
              <RotateCcw size={13} />
            </button>
          </div>

          {timerMode === 'timer' && (
            <div className="focus-presets-strip">
              {[5, 10, 15, 25, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`focus-preset-chip ${totalSeconds === m * 60 ? 'active' : ''}`}
                  onClick={() => {
                    setIsRunning(false)
                    setIsCompleted(false)
                    setTotalSeconds(m * 60)
                    setRemainingSeconds(m * 60)
                  }}
                >
                  {m}m
                </button>
              ))}
            </div>
          )}

          {isCompleted && timerMode === 'pomodoro' && (
            <button
              type="button"
              className="pomo-next-phase-btn"
              onClick={() =>
                handleSelectPomoPhase(
                  pomoPhase === 'focus'
                    ? completedPomos >= 4
                      ? 'long_break'
                      : 'short_break'
                    : 'focus'
                )
              }
            >
              {pomoPhase === 'focus'
                ? completedPomos >= 4
                  ? 'Switch to 15m Long Break'
                  : 'Switch to 5m Break'
                : 'Next: 25m Focus Sprint'}
            </button>
          )}
        </>
      )}

      {/* ---------------- 2. NATURE AMBIENCE / MUSIC POPOVER (Atmospheric Card + 1-Row 6 Icons) ---------------- */}
      {activePod === 'music' && (
        <div className="ambience-card-body">
          {/* Atmospheric Scenery SVG Backdrop */}
          {(isSoundPlaying || isSoundPaused) && activeSound !== 'none' && (
            <div className="ambience-card-scenery" aria-hidden="true">
              {activeSound === 'forest_birds' && (
                <svg viewBox="0 0 320 140" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="scenery-forest-1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0.04" />
                    </linearGradient>
                  </defs>
                  <path d="M0 140V84Q52 54 114 82T234 74T320 86V140Z" fill="url(#scenery-forest-1)" />
                  <path d="M0 140V104Q80 82 162 104T320 96V140Z" fill="currentColor" opacity="0.16" />
                  <circle cx="268" cy="28" r="18" fill="currentColor" opacity="0.09" />
                </svg>
              )}
              {activeSound === 'ocean_waves' && (
                <svg viewBox="0 0 320 140" preserveAspectRatio="none">
                  <path d="M0 96Q42 74 84 96T168 96T252 96T320 92V140H0Z" fill="currentColor" opacity="0.14" />
                  <path d="M0 112Q48 94 96 112T192 112T288 108T320 110V140H0Z" fill="currentColor" opacity="0.22" />
                  <path d="M0 96Q42 74 84 96T168 96T252 96T320 92" stroke="currentColor" strokeWidth="1.5" fill="none" opacity="0.22" />
                </svg>
              )}
              {activeSound === 'gentle_rain' && (
                <svg viewBox="0 0 320 140" preserveAspectRatio="none">
                  <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.22">
                    <line x1="36" y1="14" x2="20" y2="52" />
                    <line x1="88" y1="24" x2="72" y2="66" />
                    <line x1="148" y1="10" x2="130" y2="54" />
                    <line x1="208" y1="28" x2="192" y2="68" />
                    <line x1="264" y1="16" x2="248" y2="56" />
                    <line x1="302" y1="32" x2="288" y2="70" />
                  </g>
                </svg>
              )}
              {activeSound === 'fire_crackling' && (
                <svg viewBox="0 0 320 140" preserveAspectRatio="none">
                  <defs>
                    <radialGradient id="scenery-fire-glow" cx="50%" cy="100%" r="75%">
                      <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="320" height="140" fill="url(#scenery-fire-glow)" />
                  <circle cx="96" cy="46" r="1.8" fill="currentColor" opacity="0.28" />
                  <circle cx="194" cy="34" r="1.4" fill="currentColor" opacity="0.24" />
                  <circle cx="242" cy="58" r="2" fill="currentColor" opacity="0.2" />
                </svg>
              )}
              {activeSound === 'soft_wind' && (
                <svg viewBox="0 0 320 140" preserveAspectRatio="none">
                  <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.18">
                    <path d="M-10 46Q75 28 150 44T295 36" />
                    <path d="M20 74Q110 58 195 74T330 66" />
                    <path d="M-20 102Q65 88 145 104T285 96" />
                  </g>
                </svg>
              )}
              {activeSound === 'night_crickets' && (
                <svg viewBox="0 0 320 140" preserveAspectRatio="none">
                  <circle cx="46" cy="28" r="1.6" fill="currentColor" opacity="0.5" />
                  <circle cx="122" cy="18" r="1.3" fill="currentColor" opacity="0.4" />
                  <circle cx="226" cy="30" r="2" fill="currentColor" opacity="0.55" />
                  <circle cx="176" cy="48" r="1.1" fill="currentColor" opacity="0.38" />
                  <circle cx="278" cy="44" r="1.4" fill="currentColor" opacity="0.42" />
                </svg>
              )}
            </div>
          )}

          <div className="focus-pod-header">
            <div className="focus-pod-title-group">
              <span className="focus-pod-title">
                {(isSoundPlaying || isSoundPaused) && activeTrackInfo ? activeTrackInfo.name : 'Nature Ambience'}
              </span>
            </div>

            <button
              type="button"
              className="focus-pod-icon-btn"
              onClick={closeCurrentPod}
              title="Close Music Panel (ambience keeps playing)"
              aria-label="Close Music Panel"
            >
              <X size={14} />
            </button>
          </div>

          <div className="soundscape-deck-header">
            <span className="soundscape-subhint">
              {isSoundPlaying
                ? isMuted
                  ? 'Muted · Tap speaker to unmute'
                  : 'Ambient Soundscape · Playing'
                : isSoundPaused && activeSound !== 'none'
                  ? 'Paused · Tap play to resume'
                  : 'Tap an ambience to begin'}
            </span>
            <div className="soundscape-volume-wrap">
              {activeSound !== 'none' && (
                <>
                  <button
                    type="button"
                    className={`focus-pod-icon-btn ${isSoundPaused ? 'is-paused' : ''}`}
                    onClick={handleToggleSoundPlayPause}
                    title={isSoundPlaying ? 'Pause soundscape' : 'Resume soundscape'}
                    aria-label={isSoundPlaying ? 'Pause soundscape' : 'Resume soundscape'}
                  >
                    {isSoundPlaying ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button
                    type="button"
                    className="focus-pod-icon-btn"
                    onClick={handleStopSound}
                    title="Turn off sound"
                    aria-label="Turn off sound"
                  >
                    <X size={13} />
                  </button>
                </>
              )}
              <button
                type="button"
                className={`focus-pod-icon-btn ${isMuted ? 'muted' : ''}`}
                onClick={handleToggleMute}
                title={isMuted ? 'Unmute soundscape' : 'Mute soundscape'}
                aria-label={isMuted ? 'Unmute soundscape' : 'Mute soundscape'}
              >
                {isMuted || volume === 0 ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                className="focus-volume-slider"
                aria-label="Ambience volume"
              />
            </div>
          </div>

          <div className="focus-sound-row-6" role="group" aria-label="Ambient Soundscapes">
            {FOCUS_SOUND_PADS.map((pad) => {
              const isPadSelected = activeSound === pad.id && (isSoundPlaying || isSoundPaused)
              const isPadPlaying = activeSound === pad.id && isSoundPlaying
              return (
                <button
                  key={pad.id}
                  type="button"
                  className={`focus-sound-tile-mini ${isPadSelected ? 'active' : ''} ${isPadSelected && isSoundPaused ? 'is-paused' : ''}`}
                  onClick={() => handleToggleSoundPad(pad.id)}
                  title={`${isPadPlaying ? 'Pause' : isPadSelected ? 'Resume' : 'Play'} ${pad.label}`}
                  aria-label={pad.label}
                >
                  <span className="sound-pad-icon">{pad.renderIcon()}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default MiroTimer
