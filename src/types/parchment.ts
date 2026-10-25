import type { TLEditorSnapshot } from 'tldraw'

export interface ParchmentBoardData {
  version: string
  title: string
  updatedAt: string
  createdAt: string
  snapshot: TLEditorSnapshot
  metadata?: {
    author?: string
    description?: string
    isOffline: boolean
    miroSourceId?: string
  }
}

export interface MiroWidgetData {
  id: string
  type: string
  data?: {
    content?: string
    text?: string
    title?: string
    shape?: string
    format?: {
      fillColor?: string
      borderColor?: string
      textAlign?: string
      fontSize?: number
    }
  }
  position?: {
    x: number
    y: number
  }
  geometry?: {
    width: number
    height: number
  }
  style?: {
    fillColor?: string
    fillOpacity?: number
    borderColor?: string
    borderWidth?: number
    borderStyle?: string
    textAlign?: string
    textAlignVertical?: string
    color?: string
  }
  parent?: {
    id: string
  }
  startItem?: {
    id: string
  }
  endItem?: {
    id: string
  }
}

export type MiroStickyColor = 
  | 'gray'
  | 'light_yellow'
  | 'yellow'
  | 'orange'
  | 'light_green'
  | 'green'
  | 'dark_green'
  | 'cyan'
  | 'light_pink'
  | 'pink'
  | 'violet'
  | 'red'
  | 'light_blue'
  | 'blue'
  | 'dark_blue'
  | 'black'

export interface AIActionRequest {
  type: 'brainstorm' | 'mindmap' | 'swot' | 'flowchart' | 'kanban' | 'summary' | 'custom'
  prompt: string
  color?: string
  nodeCount?: number
}
