import React, { useState, useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import { createShapeId } from 'tldraw'
import { Mic, Square, X, Sparkles } from 'lucide-react'

interface AudioMemoRecorderOverlayProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
}

export const AudioMemoRecorderOverlay: React.FC<AudioMemoRecorderOverlayProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [isRecording, setIsRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const recognitionRef = useRef<any>(null)
  const timerRef = useRef<any>(null)

  useEffect(() => {
    if (!isOpen) {
      if (isRecording) {
        stopRecording()
      }
      setRecordSeconds(0)
      setTranscript('')
      setAudioUrl(null)
    }
  }, [isOpen])

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder
      audioChunksRef.current = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data)
        }
      }

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        const url = URL.createObjectURL(audioBlob)
        setAudioUrl(url)
        stream.getTracks().forEach((track) => track.stop())
      }

      recorder.start(100)
      setIsRecording(true)
      setRecordSeconds(0)

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1)
      }, 1000)

      // Start local speech recognition if available
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition()
        recognition.continuous = true
        recognition.interimResults = true
        recognition.lang = 'en-US'

        recognition.onresult = (event: any) => {
          let full = ''
          for (let i = 0; i < event.results.length; i++) {
            full += event.results[i][0].transcript + ' '
          }
          setTranscript(full.trim())
        }

        recognition.onerror = () => {}
        recognition.start()
        recognitionRef.current = recognition
      }
    } catch (err: any) {
      alert('Microphone access denied or unavailable: ' + (err?.message || err))
      onClose()
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {}
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
    }
    setIsRecording(false)
  }

  const handlePlaceOnCanvas = () => {
    if (!editor) return

    const center = editor.getViewportPageBounds().center
    const id = createShapeId()
    const finalTranscript = transcript || 'Voice memo recorded on board'
    const durationFormatted = `${Math.floor(recordSeconds / 60)}:${(recordSeconds % 60).toString().padStart(2, '0')}`

    // Create a rich formatted voice memo note shape on canvas
    editor.createShapes([
      {
        id: id as any,
        type: 'note',
        x: center.x - 120,
        y: center.y - 120,
        props: {
          color: 'orange',
          size: 'm',
          text: `🎙️ Voice Memo (${durationFormatted})\n\n"${finalTranscript}"`,
        },
      } as any,
    ])

    editor.select(id)
    editor.setCurrentTool('select')
    onClose()
  }

  if (!isOpen) return null

  const minutes = Math.floor(recordSeconds / 60)
  const seconds = (recordSeconds % 60).toString().padStart(2, '0')

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(26, 24, 21, 0.4)',
        backdropFilter: 'blur(3px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '420px',
          maxWidth: '90vw',
          backgroundColor: '#faf8f5',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
          border: '1px solid #e8e2d4',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          animation: 'toolboxScaleIn 0.18s ease-out',
        }}
      >
        {/* Header */}
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Mic size={18} color="#c2410c" />
            <span style={{ fontSize: '15px', fontWeight: 650, color: '#1a1815' }}>Audio Voice Memo</span>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#736c62' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Big Mic Button / Timer */}
        <div style={{ margin: '24px 0 16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div
            style={{
              width: '76px',
              height: '76px',
              borderRadius: '50%',
              backgroundColor: isRecording ? '#dc2626' : '#c2410c',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: isRecording
                ? '0 0 0 8px rgba(220, 38, 38, 0.2), 0 8px 24px rgba(220, 38, 38, 0.3)'
                : '0 8px 24px rgba(194, 65, 12, 0.25)',
              transition: 'all 0.25s ease',
              cursor: 'pointer',
            }}
            onClick={isRecording ? stopRecording : startRecording}
          >
            {isRecording ? <Square size={28} fill="#ffffff" /> : <Mic size={32} strokeWidth={2} />}
          </div>

          <div style={{ marginTop: '14px', fontSize: '24px', fontWeight: 700, fontFamily: 'monospace', color: '#1a1815' }}>
            {minutes}:{seconds}
          </div>

          <span style={{ fontSize: '12px', color: '#736c62', marginTop: '4px' }}>
            {isRecording ? 'Listening & transcribing...' : 'Click to start voice recording'}
          </span>
        </div>

        {/* Live Transcription Box */}
        {(isRecording || transcript) && (
          <div
            style={{
              width: '100%',
              backgroundColor: '#ffffff',
              borderRadius: '10px',
              border: '1px solid #e8e2d4',
              padding: '12px',
              margin: '12px 0 20px',
              textAlign: 'left',
              maxHeight: '110px',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#c2410c', fontWeight: 600, marginBottom: '4px' }}>
              <Sparkles size={13} />
              <span>LIVE TRANSCRIPT</span>
            </div>
            <p style={{ margin: 0, fontSize: '13px', color: '#1a1815', lineHeight: 1.45 }}>
              {transcript || 'Speaking will appear here...'}
            </p>
          </div>
        )}

        {/* Actions */}
        <div style={{ width: '100%', display: 'flex', gap: '10px', justifyContent: 'center' }}>
          {isRecording ? (
            <button
              onClick={stopRecording}
              style={{
                backgroundColor: '#dc2626',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 20px',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Stop Recording
            </button>
          ) : audioUrl ? (
            <button
              onClick={handlePlaceOnCanvas}
              style={{
                backgroundColor: '#c2410c',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 24px',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(194, 65, 12, 0.25)',
              }}
            >
              Place on Canvas
            </button>
          ) : (
            <button
              onClick={startRecording}
              style={{
                backgroundColor: '#1a1815',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 20px',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Start Recording
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
