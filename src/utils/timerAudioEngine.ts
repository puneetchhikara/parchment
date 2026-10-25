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

  // 7. GENTLE RAIN: Pink noise rain with droplet patter
  private startGentleRain(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.25, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    // Generate 4 seconds of looping noise buffer
    const bufferSize = ctx.sampleRate * 4
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.969 * b2 + white * 0.153852
      b3 = 0.8665 * b3 + white * 0.3104856
      b4 = 0.55 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.016898
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08
      b6 = white * 0.115926
    }

    const noiseSource = ctx.createBufferSource()
    noiseSource.buffer = buffer
    noiseSource.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1000, ctx.currentTime)

    noiseSource.connect(filter)
    filter.connect(trackGain)
    noiseSource.start()

    return () => {
      try {
        noiseSource.stop()
      } catch {}
    }
  }

  // 8. FOREST BIRDS: Soft rustling breeze & natural bird chirps
  private startForestBirds(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.3, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    let isLive = true

    // Background breeze
    const stopBreeze = this.startGentleRain(ctx)

    const playBirdChirp = () => {
      if (!isLive) return
      const baseFreq = 2200 + Math.random() * 800
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'

      // Frequency sweep for natural birdsong
      osc.frequency.setValueAtTime(baseFreq, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(baseFreq + 600, ctx.currentTime + 0.08)
      osc.frequency.exponentialRampToValueAtTime(baseFreq - 300, ctx.currentTime + 0.18)

      gain.gain.setValueAtTime(0.001, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22)

      osc.connect(gain)
      gain.connect(trackGain)

      osc.start()
      osc.stop(ctx.currentTime + 0.25)
    }

    const scheduleNext = () => {
      if (!isLive) return
      playBirdChirp()
      if (Math.random() > 0.4) {
        window.setTimeout(playBirdChirp, 180)
      }
      const delay = 1800 + Math.random() * 3200
      timerRef = window.setTimeout(scheduleNext, delay)
    }

    let timerRef = window.setTimeout(scheduleNext, 800)

    return () => {
      isLive = false
      window.clearTimeout(timerRef)
      stopBreeze()
    }
  }

  // 9. OCEAN WAVES: Rhythmic wave swells washing in and receding
  private startOceanWaves(ctx: AudioContext): () => void {
    const trackGain = ctx.createGain()
    trackGain.gain.setValueAtTime(0.35, ctx.currentTime)
    trackGain.connect(this.masterGain!)

    const bufferSize = ctx.sampleRate * 4
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.15
    }

    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    noise.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(300, ctx.currentTime)

    // LFO for wave swelling
    const waveLfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    waveLfo.frequency.setValueAtTime(0.1, ctx.currentTime) // 10 second wave cycle
    lfoGain.gain.setValueAtTime(500, ctx.currentTime)

    waveLfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)

    noise.connect(filter)
    filter.connect(trackGain)

    noise.start()
    waveLfo.start()

    return () => {
      try {
        noise.stop()
        waveLfo.stop()
      } catch {}
    }
  }
}

export const timerAudio = new TimerAudioEngine()
