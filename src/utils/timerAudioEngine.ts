/**
 * High-Quality Procedural Audio Engine for Miro Timer
 * 100% Offline • Zero Dependencies • Web Audio API
 * Generates continuous generative ambient music & nature soundscapes
 */

export type TimerMusicTrackId =
  | 'none'
  | 'sunshine_jam'
  | 'uptempo_funk'
  | 'smooth_groove'
  | 'calm_flow'
  | 'chill_beats'
  | 'cosmic_vibe'
  | 'gentle_rain'
  | 'forest_birds'
  | 'ocean_waves'
  | 'fire_crackling'
  | 'soft_wind'
  | 'night_crickets'

export interface TimerMusicTrack {
  id: TimerMusicTrackId
  name: string
  category: 'music' | 'nature'
  description: string
}

export const TIMER_MUSIC_TRACKS: TimerMusicTrack[] = [
  { id: 'none', name: 'No music', category: 'music', description: 'Silent focus' },
  { id: 'sunshine_jam', name: 'Sunshine jam', category: 'music', description: 'Bright, uplifting acoustic pop groove' },
  { id: 'uptempo_funk', name: 'Uptempo funk', category: 'music', description: 'Bouncy energetic funky groove' },
  { id: 'smooth_groove', name: 'Smooth groove', category: 'music', description: 'Warm bossa nova lounge jazz' },
  { id: 'calm_flow', name: 'Calm flow', category: 'music', description: 'Peaceful acoustic meditation sound bath' },
  { id: 'chill_beats', name: 'Chill beats', category: 'music', description: 'Relaxing lo-fi hip-hop study chords' },
  { id: 'cosmic_vibe', name: 'Cosmic vibe', category: 'music', description: 'Ethereal ambient space synth pads' },
  { id: 'gentle_rain', name: 'Gentle rain', category: 'nature', description: 'Soothing rainfall and distant rumble' },
  { id: 'forest_birds', name: 'Forest birds', category: 'nature', description: 'Peaceful woodland breeze and birdsong' },
  { id: 'ocean_waves', name: 'Ocean waves', category: 'nature', description: 'Rhythmic rolling ocean surf' },
  { id: 'fire_crackling', name: 'Fireplace', category: 'nature', description: 'Warm hearth embers and gentle crackles' },
  { id: 'soft_wind', name: 'Wind breeze', category: 'nature', description: 'Soft rustling gusts across open fields' },
  { id: 'night_crickets', name: 'Night crickets', category: 'nature', description: 'Calm evening chorus and still air' },
]

class TimerAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private activeTrackId: TimerMusicTrackId = 'none'
  private isPlaying = false
  private volume = 0.65
  private isMuted = false

  // Cleanup references for active generative nodes
  private stopActiveGenerator: (() => void) | null = null

  private initContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime)
      this.masterGain.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val))
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05)
    }
  }

  public getVolume(): number {
    return this.volume
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05)
    }
  }

  public getMuted(): boolean {
    return this.isMuted
  }

  public getActiveTrackId(): TimerMusicTrackId {
    return this.activeTrackId
  }

  public getIsPlaying(): boolean {
    return this.isPlaying
  }

  public playTrack(trackId: TimerMusicTrackId) {
    this.activeTrackId = trackId
    if (trackId === 'none') {
      this.stop()
      return
    }

    this.stop()
    this.isPlaying = true
    const ctx = this.initContext()

    switch (trackId) {
      case 'calm_flow':
        this.stopActiveGenerator = this.startCalmFlow(ctx)
        break
      case 'chill_beats':
        this.stopActiveGenerator = this.startChillBeats(ctx)
        break
      case 'cosmic_vibe':
        this.stopActiveGenerator = this.startCosmicVibe(ctx)
        break
      case 'sunshine_jam':
        this.stopActiveGenerator = this.startSunshineJam(ctx)
        break
      case 'uptempo_funk':
        this.stopActiveGenerator = this.startUptempoFunk(ctx)
        break
      case 'smooth_groove':
        this.stopActiveGenerator = this.startSmoothGroove(ctx)
        break
      case 'gentle_rain':
        this.stopActiveGenerator = this.startGentleRain(ctx)
        break
      case 'forest_birds':
        this.stopActiveGenerator = this.startForestBirds(ctx)
        break
      case 'ocean_waves':
        this.stopActiveGenerator = this.startOceanWaves(ctx)
        break
      case 'fire_crackling':
        this.stopActiveGenerator = this.startFireCrackling(ctx)
        break
      case 'soft_wind':
        this.stopActiveGenerator = this.startSoftWind(ctx)
        break
      case 'night_crickets':
        this.stopActiveGenerator = this.startNightCrickets(ctx)
        break
    }
  }

  public stop() {
    this.isPlaying = false
    if (this.stopActiveGenerator) {
      try {
        this.stopActiveGenerator()
      } catch {}
      this.stopActiveGenerator = null
    }
  }

  public playCelebrationChime() {
    try {
      const ctx = this.initContext()
      const chimeGain = ctx.createGain()
      chimeGain.gain.setValueAtTime(0.4, ctx.currentTime)
      chimeGain.connect(this.masterGain || ctx.destination)

      // Celebratory Major chord fanfare: C5, E5, G5, C6
      const freqs = [523.25, 659.25, 783.99, 1046.5]
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const noteGain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.1)

        noteGain.gain.setValueAtTime(0, ctx.currentTime)
        noteGain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + idx * 0.1 + 0.05)
        noteGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.1 + 3.2)

        osc.connect(noteGain)
        noteGain.connect(chimeGain)

        osc.start(ctx.currentTime + idx * 0.1)
        osc.stop(ctx.currentTime + idx * 0.1 + 3.3)
      })
    } catch {}
  }

  /** Subtle warm wooden/ink thump when stamping reactions onto shapes or the canvas */
  public playStampPop() {
    try {
      const ctx = this.initContext()
      const now = ctx.currentTime

      const popGain = ctx.createGain()
      popGain.gain.setValueAtTime(0.001, now)
      popGain.gain.linearRampToValueAtTime(0.28, now + 0.006)
      popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068)
      popGain.connect(this.masterGain || ctx.destination)

      const thump = ctx.createOscillator()
      thump.type = 'triangle'
      thump.frequency.setValueAtTime(290, now)
      thump.frequency.exponentialRampToValueAtTime(115, now + 0.055)
      thump.connect(popGain)
      thump.start(now)
      thump.stop(now + 0.072)

      const clickOsc = ctx.createOscillator()
      const clickGain = ctx.createGain()
      clickOsc.type = 'sine'
      clickOsc.frequency.setValueAtTime(760, now)
      clickOsc.frequency.exponentialRampToValueAtTime(340, now + 0.025)
      clickGain.gain.setValueAtTime(0.11, now)
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03)
      clickOsc.connect(clickGain)
      clickGain.connect(popGain)
      clickOsc.start(now)
      clickOsc.stop(now + 0.035)
    } catch {}
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
    const bufferSize = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        b0 = 0.99886 * b0 + white * 0.0555179
        b1 = 0.99332 * b1 + white * 0.0750759
        b2 = 0.96900 * b2 + white * 0.1538520
        b3 = 0.86650 * b3 + white * 0.3104856
        b4 = 0.55000 * b4 + white * 0.5329522
        b5 = -0.7616 * b5 - white * 0.0168980
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.075
        b6 = white * 0.115926
      }
      // Smooth 40ms boundary crossfade so multi-second buffer loops cleanly without ticks
      const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.04), Math.floor(bufferSize / 4))
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples
        const endIdx = bufferSize - fadeSamples + i
        data[i] = data[i] * t + data[endIdx] * (1 - t)
      }
    }
    return buffer
  }

  private createBrownNoiseBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
    const bufferSize = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      let lastOut = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        lastOut = (lastOut + 0.024 * white) / 1.024
        data[i] = Math.max(-1, Math.min(1, lastOut * 2.2)) * 0.25
      }
      const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.05), Math.floor(bufferSize / 4))
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples
        const endIdx = bufferSize - fadeSamples + i
        data[i] = data[i] * t + data[endIdx] * (1 - t)
      }
    }
    return buffer
  }

  private connectPanned(ctx: AudioContext, source: AudioNode, dest: AudioNode, pan: number) {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner()
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime)
      source.connect(panner)
      panner.connect(dest)
    } else {
      source.connect(dest)
    }
  }

  // ---------------------------------------------------------------------------
  // GENERATIVE SOUND ENGINES
  // ---------------------------------------------------------------------------

  // 1. CALM FLOW: Warm meditative singing bowls, ambient chords and harmonic breath
  private startCalmFlow(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.3, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    // Chords: D maj9 (D, F#, A, C#, E)
    const chords = [
      [146.83, 220.0, 277.18, 329.63], // D maj7
      [164.81, 246.94, 293.66, 369.99], // E m9
      [185.0, 277.18, 369.99, 440.0], // F# m7
      [196.0, 293.66, 369.99, 440.0], // G maj7
    ]

    let chordIdx = 0
    let isLive = true

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(600, ctx.currentTime)
    filter.connect(trackGain)

    // LFO for gentle breath modulation
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.setValueAtTime(0.12, ctx.currentTime)
    lfoGain.gain.setValueAtTime(250, ctx.currentTime)
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)
    lfo.start()

    const playChordStep = () => {
      if (!isLive) return
      const notes = chords[chordIdx % chords.length]
      chordIdx++

      notes.forEach((freq) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, ctx.currentTime)

        gain.gain.setValueAtTime(0.001, ctx.currentTime)
        gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 1.8)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 6.8)

        osc.connect(gain)
        gain.connect(filter)

        osc.start()
        osc.stop(ctx.currentTime + 7.0)
      })
    }

    playChordStep()
    const interval = window.setInterval(playChordStep, 5000)

    return () => {
      isLive = false
      window.clearInterval(interval)
      try {
        lfo.stop()
      } catch {}
    }
  }

  // 2. CHILL BEATS: Cozy Lo-Fi jazz keys, mellow bass and subtle vinyl groove
  private startChillBeats(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.35, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    // Lo-Fi progression: Dm9 -> G13 -> Cmaj9 -> Am7
    const chords = [
      [146.83, 220.0, 261.63, 329.63],
      [196.0, 246.94, 329.63, 392.0],
      [130.81, 196.0, 246.94, 329.63],
      [220.0, 261.63, 329.63, 392.0],
    ]

    let step = 0
    let isLive = true

    const playBeatStep = () => {
      if (!isLive) return
      const chord = chords[step % chords.length]
      step++

      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.04)

        gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.04)
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + idx * 0.04 + 0.06)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.04 + 2.2)

        osc.connect(gain)
        gain.connect(trackGain)

        osc.start(ctx.currentTime + idx * 0.04)
        osc.stop(ctx.currentTime + idx * 0.04 + 2.4)
      })
    }

    playBeatStep()
    const interval = window.setInterval(playBeatStep, 2400)

    return () => {
      isLive = false
      window.clearInterval(interval)
    }
  }

  // 3. COSMIC VIBE: Ethereal space synth pads and shimmering astral arpeggios
  private startCosmicVibe(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.28, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    // Pentatonic astral scale: A, C, D, E, G
    const arpeggioNotes = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33]
    let isLive = true

    // Warm deep background drone
    const droneOsc = ctx.createOscillator()
    const droneGain = ctx.createGain()
    droneOsc.type = 'sawtooth'
    droneOsc.frequency.setValueAtTime(110.0, ctx.currentTime) // A2

    const droneFilter = ctx.createBiquadFilter()
    droneFilter.type = 'lowpass'
    droneFilter.frequency.setValueAtTime(280, ctx.currentTime)

    droneGain.gain.setValueAtTime(0.12, ctx.currentTime)
    droneOsc.connect(droneFilter)
    droneFilter.connect(droneGain)
    droneGain.connect(trackGain)
    droneOsc.start()

    const playArpNote = () => {
      if (!isLive) return
      const freq = arpeggioNotes[Math.floor(Math.random() * arpeggioNotes.length)]
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, ctx.currentTime)

      gain.gain.setValueAtTime(0.001, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.1)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.6)

      osc.connect(gain)
      gain.connect(trackGain)

      osc.start()
      osc.stop(ctx.currentTime + 2.8)
    }

    playArpNote()
    const interval = window.setInterval(playArpNote, 700)

    return () => {
      isLive = false
      window.clearInterval(interval)
      try {
        droneOsc.stop()
      } catch {}
    }
  }

  // 4. SUNSHINE JAM: Uplifting bright pop acoustic groove
  private startSunshineJam(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.3, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    // Pop chord progression: G -> D -> Em -> C
    const chords = [
      [196.0, 246.94, 293.66, 392.0],
      [146.83, 220.0, 293.66, 369.99],
      [164.81, 246.94, 329.63, 392.0],
      [130.81, 164.81, 261.63, 329.63],
    ]

    let step = 0
    let isLive = true

    const playSunshineChord = () => {
      if (!isLive) return
      const chord = chords[step % chords.length]
      step++

      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.05)

        gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.05)
        gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + idx * 0.05 + 0.05)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.05 + 1.6)

        osc.connect(gain)
        gain.connect(trackGain)

        osc.start(ctx.currentTime + idx * 0.05)
        osc.stop(ctx.currentTime + idx * 0.05 + 1.8)
      })
    }

    playSunshineChord()
    const interval = window.setInterval(playSunshineChord, 1600)

    return () => {
      isLive = false
      window.clearInterval(interval)
    }
  }

  // 5. UPTEMPO FUNK: Bouncy energetic funk bassline and chord stabs
  private startUptempoFunk(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.32, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    // Funky bassline notes (E minor funk)
    const bassNotes = [82.41, 82.41, 98.0, 110.0, 116.54, 123.47, 98.0, 82.41]
    let step = 0
    let isLive = true

    const playFunkStep = () => {
      if (!isLive) return
      const freq = bassNotes[step % bassNotes.length]
      step++

      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(freq, ctx.currentTime)

      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(450, ctx.currentTime)
      filter.Q.setValueAtTime(4.0, ctx.currentTime)

      gain.gain.setValueAtTime(0.22, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(trackGain)

      osc.start()
      osc.stop(ctx.currentTime + 0.5)
    }

    playFunkStep()
    const interval = window.setInterval(playFunkStep, 500)

    return () => {
      isLive = false
      window.clearInterval(interval)
    }
  }

  // 6. SMOOTH GROOVE: Warm Latin lounge / Bossa nova major 7ths
  private startSmoothGroove(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.3, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    // Bossa progression: Fmaj7 -> Gm7 -> Am7 -> Bbmaj7
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 233.08, 293.66, 349.23],
      [220.0, 261.63, 329.63, 392.0],
      [233.08, 293.66, 349.23, 440.0],
    ]

    let step = 0
    let isLive = true

    const playGrooveChord = () => {
      if (!isLive) return
      const chord = chords[step % chords.length]
      step++

      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08)

        gain.gain.setValueAtTime(0, ctx.currentTime + idx * 0.08)
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + idx * 0.08 + 0.1)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 1.8)

        osc.connect(gain)
        gain.connect(trackGain)

        osc.start(ctx.currentTime + idx * 0.08)
        osc.stop(ctx.currentTime + idx * 0.08 + 2.0)
      })
    }

    playGrooveChord()
    const interval = window.setInterval(playGrooveChord, 2000)

    return () => {
      isLive = false
      window.clearInterval(interval)
    }
  }

  // 7. GENTLE RAIN: Warm stereo canopy wash + modulated mist shimmer + gentle spatial raindrops
  private startGentleRain(ctx: AudioContext): () => void {
    const now = ctx.currentTime
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.001, now)
    trackGain.gain.linearRampToValueAtTime(0.32, now + 0.5)
    trackGain.connect(this.masterGain!)

    const noiseBuffer = this.createPinkNoiseBuffer(ctx, 7)

    // Layer A: Warm canopy wash
    const canopySrc = ctx.createBufferSource()
    canopySrc.buffer = noiseBuffer
    canopySrc.loop = true
    const canopyFilter = ctx.createBiquadFilter()
    canopyFilter.type = 'lowpass'
    canopyFilter.frequency.setValueAtTime(480, now)
    const canopyGain = ctx.createGain()
    canopyGain.gain.setValueAtTime(0.65, now)
    canopySrc.connect(canopyFilter)
    canopyFilter.connect(canopyGain)
    canopyGain.connect(trackGain)
    canopySrc.start()

    // Layer B: Modulated soft mist shimmer
    const mistSrc = ctx.createBufferSource()
    mistSrc.buffer = noiseBuffer
    mistSrc.loop = true
    const mistFilter = ctx.createBiquadFilter()
    mistFilter.type = 'bandpass'
    mistFilter.frequency.setValueAtTime(1450, now)
    mistFilter.Q.setValueAtTime(0.7, now)

    const mistLfo = ctx.createOscillator()
    const mistLfoGain = ctx.createGain()
    mistLfo.frequency.setValueAtTime(0.08, now)
    mistLfoGain.gain.setValueAtTime(180, now)
    mistLfo.connect(mistLfoGain)
    mistLfoGain.connect(mistFilter.frequency)

    const mistGain = ctx.createGain()
    mistGain.gain.setValueAtTime(0.28, now)
    mistSrc.connect(mistFilter)
    mistFilter.connect(mistGain)
    mistGain.connect(trackGain)
    mistSrc.start()
    mistLfo.start()

    // Layer C: Soft spatial droplet patter
    let isLive = true
    let dropTimer: number | null = null
    const triggerDrop = () => {
      if (!isLive) return
      const t = ctx.currentTime
      const dropBufLen = Math.floor(ctx.sampleRate * 0.085)
      const dropBuf = ctx.createBuffer(1, dropBufLen, ctx.sampleRate)
      const ch = dropBuf.getChannelData(0)
      for (let i = 0; i < dropBufLen; i++) {
        ch[i] = Math.random() * 2 - 1
      }
      const src = ctx.createBufferSource()
      src.buffer = dropBuf

      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(950 + Math.random() * 700, t)
      bp.Q.setValueAtTime(2.6, t)

      const env = ctx.createGain()
      const peak = 0.04 + Math.random() * 0.03
      env.gain.setValueAtTime(0.0001, t)
      env.gain.linearRampToValueAtTime(peak, t + 0.008)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.068)

      src.connect(bp)
      bp.connect(env)
      this.connectPanned(ctx, env, trackGain, Math.random() * 1.6 - 0.8)
      src.start(t)
      src.stop(t + 0.08)

      dropTimer = window.setTimeout(triggerDrop, 85 + Math.random() * 240)
    }
    dropTimer = window.setTimeout(triggerDrop, 140)

    return () => {
      isLive = false
      if (dropTimer !== null) window.clearTimeout(dropTimer)
      try {
        canopySrc.stop()
        mistSrc.stop()
        mistLfo.stop()
      } catch {}
    }
  }

  // 8. FOREST BIRDS: Stereo woodland breeze + soft multi-note songbirds + warm harmonic sparkle
  private startForestBirds(ctx: AudioContext): () => void {
    const now = ctx.currentTime
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.001, now)
    trackGain.gain.linearRampToValueAtTime(0.32, now + 0.5)
    trackGain.connect(this.masterGain!)

    const pinkBuf = this.createPinkNoiseBuffer(ctx, 6)

    // Left woodland breeze bed (320Hz bandpass)
    const breezeL = ctx.createBufferSource()
    breezeL.buffer = pinkBuf
    breezeL.loop = true
    const filterL = ctx.createBiquadFilter()
    filterL.type = 'bandpass'
    filterL.frequency.setValueAtTime(320, now)
    filterL.Q.setValueAtTime(1.4, now)
    const lfoL = ctx.createOscillator()
    const lfoLGain = ctx.createGain()
    lfoL.frequency.setValueAtTime(0.07, now)
    lfoLGain.gain.setValueAtTime(90, now)
    lfoL.connect(lfoLGain)
    lfoLGain.connect(filterL.frequency)
    const gainL = ctx.createGain()
    gainL.gain.setValueAtTime(0.36, now)
    breezeL.connect(filterL)
    filterL.connect(gainL)
    this.connectPanned(ctx, gainL, trackGain, -0.45)

    // Right woodland breeze bed (480Hz bandpass)
    const breezeR = ctx.createBufferSource()
    breezeR.buffer = pinkBuf
    breezeR.loop = true
    const filterR = ctx.createBiquadFilter()
    filterR.type = 'bandpass'
    filterR.frequency.setValueAtTime(480, now)
    filterR.Q.setValueAtTime(1.4, now)
    const lfoR = ctx.createOscillator()
    const lfoRGain = ctx.createGain()
    lfoR.frequency.setValueAtTime(0.11, now)
    lfoRGain.gain.setValueAtTime(110, now)
    lfoR.connect(lfoRGain)
    lfoRGain.connect(filterR.frequency)
    const gainR = ctx.createGain()
    gainR.gain.setValueAtTime(0.30, now)
    breezeR.connect(filterR)
    filterR.connect(gainR)
    this.connectPanned(ctx, gainR, trackGain, 0.45)

    breezeL.start()
    breezeR.start()
    lfoL.start()
    lfoR.start()

    // Soft bird-call voice filter
    const birdFilter = ctx.createBiquadFilter()
    birdFilter.type = 'lowpass'
    birdFilter.frequency.setValueAtTime(2100, now)
    birdFilter.connect(trackGain)

    let isLive = true
    let birdTimer: number | null = null

    const playBirdNote = (startAt: number, baseFreq: number, endFreq: number, pan: number, peakGain = 0.08) => {
      const sineOsc = ctx.createOscillator()
      const triOsc = ctx.createOscillator()
      sineOsc.type = 'sine'
      triOsc.type = 'triangle'

      sineOsc.frequency.setValueAtTime(baseFreq, startAt)
      sineOsc.frequency.exponentialRampToValueAtTime(endFreq, startAt + 0.14)
      triOsc.frequency.setValueAtTime(baseFreq * 1.003, startAt)
      triOsc.frequency.exponentialRampToValueAtTime(endFreq * 1.003, startAt + 0.14)

      const triTrim = ctx.createGain()
      triTrim.gain.setValueAtTime(0.32, startAt)

      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, startAt)
      env.gain.linearRampToValueAtTime(peakGain, startAt + 0.03)
      env.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.21)

      sineOsc.connect(env)
      triOsc.connect(triTrim)
      triTrim.connect(env)
      this.connectPanned(ctx, env, birdFilter, pan)

      sineOsc.start(startAt)
      triOsc.start(startAt)
      sineOsc.stop(startAt + 0.23)
      triOsc.stop(startAt + 0.23)
    }

    const playChimeAccent = (startAt: number) => {
      const freq = Math.random() > 0.5 ? 528 : 660
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, startAt)
      env.gain.setValueAtTime(0.0001, startAt)
      env.gain.linearRampToValueAtTime(0.032, startAt + 0.08)
      env.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.45)
      osc.connect(env)
      this.connectPanned(ctx, env, trackGain, (Math.random() - 0.5) * 0.6)
      osc.start(startAt)
      osc.stop(startAt + 1.5)
    }

    const scheduleCall = () => {
      if (!isLive) return
      const t = ctx.currentTime
      const pan = Math.random() * 1.4 - 0.7
      const f1 = 1150 + Math.random() * 480
      const count = Math.random() > 0.45 ? 3 : 2

      playBirdNote(t, f1, f1 * 1.18, pan, 0.075)
      playBirdNote(t + 0.24, f1 * 1.08, f1 * 0.94, pan, 0.068)
      if (count === 3) {
        playBirdNote(t + 0.52, f1 * 1.24, f1 * 1.38, pan, 0.062)
      }
      if (Math.random() > 0.68) {
        playChimeAccent(t + 0.85)
      }

      birdTimer = window.setTimeout(scheduleCall, 2400 + Math.random() * 3400)
    }

    birdTimer = window.setTimeout(scheduleCall, 700)

    return () => {
      isLive = false
      if (birdTimer !== null) window.clearTimeout(birdTimer)
      try {
        breezeL.stop()
        breezeR.stop()
        lfoL.stop()
        lfoR.stop()
      } catch {}
    }
  }

  // 9. OCEAN WAVES: Deep brown/pink surf rolling cleanly without LFO negative clipping + trailing foam
  private startOceanWaves(ctx: AudioContext): () => void {
    const now = ctx.currentTime
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.001, now)
    trackGain.gain.linearRampToValueAtTime(0.38, now + 0.6)
    trackGain.connect(this.masterGain!)

    const brownBuf = this.createBrownNoiseBuffer(ctx, 7)
    const pinkBuf = this.createPinkNoiseBuffer(ctx, 7)

    // Deep surf wash (center 460Hz +/- 280Hz => 180Hz..740Hz strictly positive)
    const waveSrc = ctx.createBufferSource()
    waveSrc.buffer = brownBuf
    waveSrc.loop = true

    const waveFilter = ctx.createBiquadFilter()
    waveFilter.type = 'lowpass'
    waveFilter.frequency.setValueAtTime(460, now)
    waveFilter.Q.setValueAtTime(0.8, now)

    const waveSwellGain = ctx.createGain()
    waveSwellGain.gain.setValueAtTime(0.22, now)

    const waveLfo = ctx.createOscillator()
    waveLfo.type = 'sine'
    waveLfo.frequency.setValueAtTime(0.09, now) // ~11s rolling tide

    const freqModGain = ctx.createGain()
    freqModGain.gain.setValueAtTime(280, now)
    waveLfo.connect(freqModGain)
    freqModGain.connect(waveFilter.frequency)

    const ampModGain = ctx.createGain()
    ampModGain.gain.setValueAtTime(0.14, now)
    waveLfo.connect(ampModGain)
    ampModGain.connect(waveSwellGain.gain)

    waveSrc.connect(waveFilter)
    waveFilter.connect(waveSwellGain)
    waveSwellGain.connect(trackGain)

    // Secondary receding foam whisper (850Hz bandpass, slightly slower counter-phase LFO)
    const foamSrc = ctx.createBufferSource()
    foamSrc.buffer = pinkBuf
    foamSrc.loop = true

    const foamFilter = ctx.createBiquadFilter()
    foamFilter.type = 'bandpass'
    foamFilter.frequency.setValueAtTime(850, now)
    foamFilter.Q.setValueAtTime(0.9, now)

    const foamGain = ctx.createGain()
    foamGain.gain.setValueAtTime(0.10, now)

    const foamLfo = ctx.createOscillator()
    foamLfo.type = 'sine'
    foamLfo.frequency.setValueAtTime(0.09, now)
    const foamMod = ctx.createGain()
    foamMod.gain.setValueAtTime(-0.07, now) // Inverted polarity swells slightly off-peak
    foamLfo.connect(foamMod)
    foamMod.connect(foamGain.gain)

    foamSrc.connect(foamFilter)
    foamFilter.connect(foamGain)
    foamGain.connect(trackGain)

    waveSrc.start()
    waveLfo.start()
    foamSrc.start()
    foamLfo.start()

    return () => {
      try {
        waveSrc.stop()
        waveLfo.stop()
        foamSrc.stop()
        foamLfo.stop()
      } catch {}
    }
  }

  // 10. FIRE CRACKLING: Hearth ember rumble + soft flame draft + two-tier stereo snaps & micro-sizzles
  private startFireCrackling(ctx: AudioContext): () => void {
    const now = ctx.currentTime
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.001, now)
    trackGain.gain.linearRampToValueAtTime(0.36, now + 0.45)
    trackGain.connect(this.masterGain!)

    const brownBuf = this.createBrownNoiseBuffer(ctx, 5)
    const pinkBuf = this.createPinkNoiseBuffer(ctx, 5)

    // Low ember bed
    const rumbleSrc = ctx.createBufferSource()
    rumbleSrc.buffer = brownBuf
    rumbleSrc.loop = true
    const rumbleFilter = ctx.createBiquadFilter()
    rumbleFilter.type = 'lowpass'
    rumbleFilter.frequency.setValueAtTime(180, now)
    const rumbleGain = ctx.createGain()
    rumbleGain.gain.setValueAtTime(0.55, now)
    rumbleSrc.connect(rumbleFilter)
    rumbleFilter.connect(rumbleGain)
    rumbleGain.connect(trackGain)

    // Continuous soft flame draft
    const draftSrc = ctx.createBufferSource()
    draftSrc.buffer = pinkBuf
    draftSrc.loop = true
    const draftFilter = ctx.createBiquadFilter()
    draftFilter.type = 'bandpass'
    draftFilter.frequency.setValueAtTime(340, now)
    draftFilter.Q.setValueAtTime(1.2, now)
    const draftGain = ctx.createGain()
    draftGain.gain.setValueAtTime(0.24, now)
    draftSrc.connect(draftFilter)
    draftFilter.connect(draftGain)
    draftGain.connect(trackGain)

    rumbleSrc.start()
    draftSrc.start()

    let isLive = true
    let sizzleTimer: number | null = null
    let snapTimer: number | null = null

    const triggerMicroSizzle = () => {
      if (!isLive) return
      const t = ctx.currentTime
      const len = Math.floor(ctx.sampleRate * 0.02)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3))
      }
      const src = ctx.createBufferSource()
      src.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(2000 + Math.random() * 1200, t)
      bp.Q.setValueAtTime(2.4, t)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.06 + Math.random() * 0.07, t)
      src.connect(bp)
      bp.connect(g)
      this.connectPanned(ctx, g, trackGain, Math.random() * 1.2 - 0.6)
      src.start(t)

      sizzleTimer = window.setTimeout(triggerMicroSizzle, 90 + Math.random() * 340)
    }

    const triggerWoodSnap = () => {
      if (!isLive) return
      const t = ctx.currentTime
      const pan = Math.random() * 1.2 - 0.6
      const len = Math.floor(ctx.sampleRate * 0.042)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22))
      }
      const src = ctx.createBufferSource()
      src.buffer = buf

      const lowSnap = ctx.createBiquadFilter()
      lowSnap.type = 'bandpass'
      lowSnap.frequency.setValueAtTime(700 + Math.random() * 600, t)
      lowSnap.Q.setValueAtTime(2.8, t)

      const highSnap = ctx.createBiquadFilter()
      highSnap.type = 'bandpass'
      highSnap.frequency.setValueAtTime(1800, t)
      highSnap.Q.setValueAtTime(3.2, t)

      const g = ctx.createGain()
      g.gain.setValueAtTime(0.14 + Math.random() * 0.14, t)

      src.connect(lowSnap)
      src.connect(highSnap)
      lowSnap.connect(g)
      highSnap.connect(g)
      this.connectPanned(ctx, g, trackGain, pan)
      src.start(t)

      snapTimer = window.setTimeout(triggerWoodSnap, 480 + Math.random() * 1500)
    }

    sizzleTimer = window.setTimeout(triggerMicroSizzle, 120)
    snapTimer = window.setTimeout(triggerWoodSnap, 380)

    return () => {
      isLive = false
      if (sizzleTimer !== null) window.clearTimeout(sizzleTimer)
      if (snapTimer !== null) window.clearTimeout(snapTimer)
      try {
        rumbleSrc.stop()
        draftSrc.stop()
      } catch {}
    }
  }

  // 11. SOFT WIND: Dual-formant stereo canyon breeze modulated by non-harmonic LFOs
  private startSoftWind(ctx: AudioContext): () => void {
    const now = ctx.currentTime
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.001, now)
    trackGain.gain.linearRampToValueAtTime(0.32, now + 0.5)
    trackGain.connect(this.masterGain!)

    const pinkBuf = this.createPinkNoiseBuffer(ctx, 7)

    // Formant 1 (280Hz, panned left)
    const src1 = ctx.createBufferSource()
    src1.buffer = pinkBuf
    src1.loop = true
    const f1 = ctx.createBiquadFilter()
    f1.type = 'bandpass'
    f1.frequency.setValueAtTime(280, now)
    f1.Q.setValueAtTime(2.2, now)
    const lfo1 = ctx.createOscillator()
    const lfo1Gain = ctx.createGain()
    lfo1.frequency.setValueAtTime(0.065, now)
    lfo1Gain.gain.setValueAtTime(110, now)
    lfo1.connect(lfo1Gain)
    lfo1Gain.connect(f1.frequency)
    const g1 = ctx.createGain()
    g1.gain.setValueAtTime(0.45, now)
    src1.connect(f1)
    f1.connect(g1)
    this.connectPanned(ctx, g1, trackGain, -0.35)

    // Formant 2 (420Hz, panned right)
    const src2 = ctx.createBufferSource()
    src2.buffer = pinkBuf
    src2.loop = true
    const f2 = ctx.createBiquadFilter()
    f2.type = 'bandpass'
    f2.frequency.setValueAtTime(420, now)
    f2.Q.setValueAtTime(2.2, now)
    const lfo2 = ctx.createOscillator()
    const lfo2Gain = ctx.createGain()
    lfo2.frequency.setValueAtTime(0.105, now)
    lfo2Gain.gain.setValueAtTime(150, now)
    lfo2.connect(lfo2Gain)
    lfo2Gain.connect(f2.frequency)
    const g2 = ctx.createGain()
    g2.gain.setValueAtTime(0.38, now)
    src2.connect(f2)
    f2.connect(g2)
    this.connectPanned(ctx, g2, trackGain, 0.35)

    src1.start()
    src2.start()
    lfo1.start()
    lfo2.start()

    return () => {
      try {
        src1.stop()
        src2.stop()
        lfo1.stop()
        lfo2.stop()
      } catch {}
    }
  }

  // 12. NIGHT CRICKETS: Calm evening breeze + detuned 3-voice low-passed cricket chorus + warm nocturnal pad
  private startNightCrickets(ctx: AudioContext): () => void {
    const now = ctx.currentTime
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.001, now)
    trackGain.gain.linearRampToValueAtTime(0.30, now + 0.55)
    trackGain.connect(this.masterGain!)

    // Gentle night air bed (attenuated)
    const airBed = ctx.createGain()
    airBed.gain.setValueAtTime(0.45, now)
    airBed.connect(trackGain)

    const pinkBuf = this.createPinkNoiseBuffer(ctx, 6)
    const airSrc = ctx.createBufferSource()
    airSrc.buffer = pinkBuf
    airSrc.loop = true
    const airFilter = ctx.createBiquadFilter()
    airFilter.type = 'lowpass'
    airFilter.frequency.setValueAtTime(310, now)
    airSrc.connect(airFilter)
    airFilter.connect(airBed)
    airSrc.start()

    // Warm nocturnal harmonic pad (G3 196Hz + D4 293.66Hz, heavily low-passed)
    const padFilter = ctx.createBiquadFilter()
    padFilter.type = 'lowpass'
    padFilter.frequency.setValueAtTime(340, now)
    const padGain = ctx.createGain()
    padGain.gain.setValueAtTime(0.045, now)
    padFilter.connect(padGain)
    padGain.connect(trackGain)

    const padOsc1 = ctx.createOscillator()
    const padOsc2 = ctx.createOscillator()
    padOsc1.type = 'sine'
    padOsc2.type = 'sine'
    padOsc1.frequency.setValueAtTime(196.0, now)
    padOsc2.frequency.setValueAtTime(293.66, now)
    padOsc1.connect(padFilter)
    padOsc2.connect(padFilter)
    padOsc1.start()
    padOsc2.start()

    // Softened 3-voice cricket lowpass bus (removes piercing treble)
    const cricketLowpass = ctx.createBiquadFilter()
    cricketLowpass.type = 'lowpass'
    cricketLowpass.frequency.setValueAtTime(3900, now)
    cricketLowpass.connect(trackGain)

    let isLive = true
    let chirpTimer: number | null = null
    const voices = [3450, 3510, 3580]

    const playChirpTrain = () => {
      if (!isLive) return
      const t = ctx.currentTime
      const pan = Math.random() * 1.4 - 0.7
      const pulses = 4

      for (let i = 0; i < pulses; i++) {
        const startAt = t + i * 0.058
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, startAt)
        env.gain.linearRampToValueAtTime(0.026, startAt + 0.015)
        env.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.046)
        this.connectPanned(ctx, env, cricketLowpass, pan)

        voices.forEach((vFreq) => {
          const osc = ctx.createOscillator()
          osc.type = 'sine'
          osc.frequency.setValueAtTime(vFreq + (Math.random() - 0.5) * 18, startAt)
          osc.connect(env)
          osc.start(startAt)
          osc.stop(startAt + 0.052)
        })
      }

      chirpTimer = window.setTimeout(playChirpTrain, 1250 + Math.random() * 2100)
    }

    chirpTimer = window.setTimeout(playChirpTrain, 450)

    return () => {
      isLive = false
      if (chirpTimer !== null) window.clearTimeout(chirpTimer)
      try {
        airSrc.stop()
        padOsc1.stop()
        padOsc2.stop()
      } catch {}
    }
  }
}

export const timerAudio = new TimerAudioEngine()
