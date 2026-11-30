export type ToolboxCategory = 'all' | 'utilities' | 'media' | 'organization'

export interface ToolboxTool {
  id: string
  name: string
  category: 'utilities' | 'media' | 'organization'
  icon: string
  badge?: string
  description: string
  shortcut?: string
  isAvailable: boolean
}

export const TOOLBOX_CATALOG: ToolboxTool[] = [
  {
    id: 'laser',
    name: 'Laser Pointer',
    category: 'utilities',
    icon: 'Sparkles',
    badge: 'Presentation',
    description: 'Draw temporary glowing laser trails that vanish after 1.5 seconds. Ideal for walkthroughs and screen sharing.',
    shortcut: 'L',
    isAvailable: true,
  },
  {
    id: 'ruler',
    name: 'Measure & Calipers',
    category: 'utilities',
    icon: 'Ruler',
    badge: 'Precision',
    description: 'Click and drag to measure exact pixel distances, coordinate deltas, and angles between elements.',
    shortcut: 'M',
    isAvailable: true,
  },
  {
    id: 'audio_memo',
    name: 'Voice Memo & Audio',
    category: 'media',
    badge: 'Audio',
    description: 'Record audio notes with interactive waveforms and automatic speech transcription saved directly to your board.',
    icon: 'Mic',
    isAvailable: true,
  },
  {
    id: 'quick_reactions',
    name: 'Quick Reactions',
    category: 'utilities',
    icon: 'Heart',
    badge: 'Reactions',
    description: '12 tactile reaction stamps (+1, heart, rocket, idea, blocker) to drag onto the canvas or badge cards.',
    shortcut: 'R',
    isAvailable: true,
  },
  {
    id: 'video_memo',
    name: 'Video & Screen Note',
    category: 'media',
    badge: 'Capture',
    description: 'Record quick video walkthroughs, screen recordings, or webcam reaction notes directly onto the canvas.',
    icon: 'Video',
    isAvailable: false,
  },
  {
    id: 'kanban',
    name: 'Kanban Task Board',
    category: 'organization',
    badge: 'Workflow',
    description: 'Manage tasks with flexible drag-and-drop columns (To Do, Doing, Done) right on the infinite canvas.',
    icon: 'Columns3',
    isAvailable: false,
  },
  {
    id: 'pdf_exploder',
    name: 'PDF Page Exploder',
    category: 'media',
    badge: 'Documents',
    description: 'Drop multi-page PDFs and burst all pages into individual side-by-side cards for spatial markup.',
    icon: 'FileText',
    isAvailable: false,
  },
]
