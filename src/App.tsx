import { useState, useCallback, useEffect, useRef, useMemo, memo } from 'react'
import {
  Tldraw,
  DefaultColorThemePalette,
  type Editor,
  createShapeId,
  AssetRecordType,
  react,
  useValue,
  useEditor,
  useEditorComponents,
  type TLShapeId,
  type TLShapeIndicatorsProps,
} from 'tldraw'

// Keep Post-it sticky note colors crisp and accurate across both Day (light) and Night (dark) modes.
// Overrides tldraw's built-in darkMode note darkening so sticky notes never turn muddy.
const PARCHMENT_NOTE_PALETTE: Record<string, { fill: string; text: string }> = {
  yellow: { fill: '#FEF08A', text: '#18181B' },
  orange: { fill: '#FED7AA', text: '#18181B' },
  'light-red': { fill: '#FECACA', text: '#18181B' },
  red: { fill: '#FCA5A5', text: '#18181B' },
  'light-violet': { fill: '#E9D5FF', text: '#18181B' },
  violet: { fill: '#DDD6FE', text: '#18181B' },
  'light-blue': { fill: '#BAE6FD', text: '#18181B' },
  blue: { fill: '#93C5FD', text: '#18181B' },
  'light-green': { fill: '#BBF7D0', text: '#18181B' },
  green: { fill: '#86EFAC', text: '#18181B' },
  grey: { fill: '#F1F5F9', text: '#18181B' },
  white: { fill: '#FFFFFF', text: '#18181B' },
  black: { fill: '#1E293B', text: '#FFFFFF' },
}

for (const [colorKey, noteColors] of Object.entries(PARCHMENT_NOTE_PALETTE)) {
  const lightEntry = (DefaultColorThemePalette.lightMode as any)[colorKey]
  const darkEntry = (DefaultColorThemePalette.darkMode as any)[colorKey]
  if (lightEntry?.note) {
    lightEntry.note = { ...lightEntry.note, fill: noteColors.fill, text: noteColors.text }
  }
  if (darkEntry?.note) {
    darkEntry.note = { ...darkEntry.note, fill: noteColors.fill, text: noteColors.text }
  }
}
import { toRichText } from '@tldraw/tlschema'
import { ArrowRight, X } from 'lucide-react'
import './App.css'
import { MiroTopBar } from './components/MiroTopBar'
import { MiroToolbar } from './components/MiroToolbar'
import { MiroZoomBar } from './components/MiroZoomBar'
import { MiroContextToolbar } from './components/MiroContextToolbar'
import { MiroConnectorOverlay } from './components/MiroConnectorOverlay'
import { MiroImporterModal } from './components/MiroImporterModal'
import { BoardShareModal } from './components/BoardShareModal'
import { MiroStickersPanel } from './components/MiroStickersPanel'
import { MiroMediaPanel } from './components/MiroMediaPanel'
import { MiroDiagramShapesPanel } from './components/MiroDiagramShapesPanel'
import { MiroDotGridBackground } from './components/MiroDotGridBackground'
import { MiroGifOverlay } from './components/MiroGifOverlay'
import { ParchmentDashboard } from './components/ParchmentDashboard'
import { WindowControls } from './components/WindowControls'
import { AppSettingsModal } from './components/AppSettingsModal'
import { MiroTimer } from './components/MiroTimer'
import { TemplatePickerModal } from './components/TemplatePickerModal'
import { NotificationCenterModal } from './components/NotificationCenterModal'
import { ToolboxModal } from './components/ToolboxModal'
import { LaserPointerOverlay } from './components/LaserPointerOverlay'
import { MeasureCalipersOverlay } from './components/MeasureCalipersOverlay'
import { AudioMemoRecorderOverlay } from './components/AudioMemoRecorderOverlay'
import { QuickReactionsTray } from './components/QuickReactionsTray'
import { DESIGNER_TEMPLATES } from './utils/designerTemplates'
import {
  scheduleStartupUpdateCheck,
} from './utils/updaterManager'
import {
  saveBoardToLocalStorage,
  loadBoardFromFile,
  sanitizeSnapshot,
  generateBoardThumbnail,
} from './utils/localPersistence'
import { saveBoardToSpace, getUniqueBoardTitle } from './utils/spacesManager'
import { isValidUrl, resolveLinkMetadata } from './utils/linkPreviewEngine'
import {
  resolveMiroExactColor,
  getContrastTextColor,
  mapMiroColorToTldraw,
} from './utils/miroConverter'
import { handleMiroUniversalPaste } from './utils/miroPasteEngine'
import { parchmentCustomShapeUtils } from './shapes/ParchmentCustomShapeUtils'
import {
  ensureEditorAssetsOffline,
  urlToOfflineDataUrl,
  getGifStillFrame,
} from './utils/offlineAssetManager'
import { applyTheme, getResolvedTheme } from './utils/themeManager'
import {
  BOARD_BACKGROUNDS,
  getActiveBoardBackgroundId,
  setBoardBackground,
  type BoardBackgroundId,
} from './utils/boardBackgroundManager'
import { smartCopySelection, triggerParchmentToast } from './utils/parchmentClipboard'
import { isMacPlatform } from './utils/platform'
import { fetchIconifySvgDataUrl } from './utils/iconLibrary'
import { addNotification } from './utils/notificationStore'
import { startMcpBridge } from './utils/mcpBridge'
import {
  getTabClientId,
  acquireBoardLease,
  releaseBoardLease,
  fetchBoardMeta,
} from './utils/boardSyncGuard'
import { copyBoardAsMarkdown } from './utils/boardMarkdown'
import { getGhostShapeSummary } from './utils/spatialContext'
import { acceptGhostBatch, discardGhostBatch } from './utils/canvasActions'

type BoardConflictState =
  | { kind: 'disk_changed'; diskRevision: string | null; hasLocalEdits: boolean }
  | { kind: 'lease_held'; holderId: string }

export function App() {
  const [editor, setEditor] = useState<Editor | null>(null)
  const [title, setTitle] = useState('Untitled Parchment 1')
  const [boardConflict, setBoardConflict] = useState<BoardConflictState | null>(null)
  const [ghostProposalSummary, setGhostProposalSummary] = useState<{
    totalCount: number
    batchCount: number
  }>({ totalCount: 0, batchCount: 0 })
  const ghostSummaryRef = useRef({ totalCount: 0, batchCount: 0 })
  const boardConflictRef = useRef<BoardConflictState | null>(null)
  const boardRevisionRef = useRef<string | null>(null)
  const hasUnsavedLocalEditsRef = useRef(false)
  const activeLeaseBoardRef = useRef<{ space: string; title: string } | null>(null)

  const setConflictSafe = useCallback((next: BoardConflictState | null) => {
    boardConflictRef.current = next
    setBoardConflict(next)
  }, [])

  const releaseActiveLeaseIfAny = useCallback(
    (nextSpace?: string, nextTitle?: string, useBeacon = false) => {
      const prev = activeLeaseBoardRef.current
      if (!prev) return
      if (
        nextSpace !== undefined &&
        nextTitle !== undefined &&
        prev.space === nextSpace &&
        prev.title === nextTitle
      ) {
        return
      }
      activeLeaseBoardRef.current = null
      void releaseBoardLease(prev.space, prev.title, useBeacon)
    },
    []
  )

  useEffect(() => {
    try {
      if (sessionStorage.getItem('parchment_recovered_notice') === '1') {
        sessionStorage.removeItem('parchment_recovered_notice')
        addNotification({
          type: 'success',
          title: 'Board Recovered',
          message: 'Recovered from an unexpected glitch and reopened your board safely.',
        })
        triggerParchmentToast('Recovered from crash and reopened your board', '✨')
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  // Bottom-Center Toast feedback for copy, canvas, save and sync events
  interface CanvasToastState {
    id: number
    text: string
    icon?: string
    type?: 'info' | 'success' | 'warning' | 'error' | 'sync'
    actionLabel?: string
    actionType?: 'notifications' | 'settings' | 'custom'
    duration?: number
    onAction?: () => void
  }
  const [canvasToast, setCanvasToast] = useState<CanvasToastState | null>(null)
  const canvasToastTimerRef = useRef<any>(null)

  useEffect(() => {
    const handleToast = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail && detail.text) {
        if (canvasToastTimerRef.current) clearTimeout(canvasToastTimerRef.current)
        const duration = detail.duration || (detail.actionLabel || detail.actionType ? 5500 : 2500)
        setCanvasToast({
          id: Date.now(),
          text: detail.text,
          icon: detail.icon,
          type: detail.type || 'info',
          actionLabel: detail.actionLabel,
          actionType: detail.actionType,
          duration,
          onAction: detail.onAction,
        })
        canvasToastTimerRef.current = setTimeout(() => {
          setCanvasToast(null)
        }, duration)
      }
    }
    window.addEventListener('parchment:toast', handleToast)
    return () => window.removeEventListener('parchment:toast', handleToast)
  }, [])

  // Default is Dashboard View on Launch as requested
  const [isDashboardView, setIsDashboardView] = useState(true)
  const [activeDashboardFolder, setActiveDashboardFolder] = useState('Personal')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as any).__parchment_setIsDashboardView = setIsDashboardView
      ;(window as any).__parchment_setTitle = setTitle
    }
  }, [setTitle])

  // Board metadata ref for listener/unload auto-save flush
  const boardMetaRef = useRef({ title: 'Untitled Parchment 1', space: 'Personal' })

  useEffect(() => {
    boardMetaRef.current.title = title
  }, [title])

  // Start Blender-style non-invasive Local MCP Bridge whenever canvas editor holds the active write lock
  useEffect(() => {
    if (!editor || isDashboardView || boardConflict?.kind === 'lease_held') return
    return startMcpBridge(editor, {
      getTitle: () => boardMetaRef.current.title || 'Untitled Parchment 1',
      enforceLayerOrder: (ed) => enforceBoardLayerOrder(ed),
    })
  }, [editor, isDashboardView, boardConflict?.kind])

  // Navigation History Stack for Mouse Front / Back button support
  interface NavHistoryItem {
    view: 'dashboard' | 'board'
    space: string
    title?: string
  }
  const navHistoryRef = useRef<NavHistoryItem[]>([
    { view: 'dashboard', space: 'Personal' }
  ])
  const navIndexRef = useRef(0)

  const pushNavState = useCallback((item: NavHistoryItem) => {
    navHistoryRef.current = navHistoryRef.current.slice(0, navIndexRef.current + 1)
    navHistoryRef.current.push(item)
    navIndexRef.current = navHistoryRef.current.length - 1
  }, [])

  // Pending board action to execute once editor mounts
  const pendingBoardActionRef = useRef<{
    type: 'blank' | 'open' | 'template'
    space?: string
    title?: string
    shapes?: any[]
  } | null>(null)

  // Modals and panels state
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false)
  const [isImporterOpen, setIsImporterOpen] = useState(false)
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isStickersOpen, setIsStickersOpen] = useState(false)
  const [isMediaOpen, setIsMediaOpen] = useState(false)
  const [isDiagramShapesOpen, setIsDiagramShapesOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [settingsInitialTab, setSettingsInitialTab] = useState<'general' | 'updates'>('general')
  const [isTimerOpen, setIsTimerOpen] = useState(false)
  const [isTimerRunning, setIsTimerRunning] = useState(false)
  const [timerRemainingSeconds, setTimerRemainingSeconds] = useState(300)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isToolboxOpen, setIsToolboxOpen] = useState(false)
  const [activeToolboxTool, setActiveToolboxTool] = useState<string | null>(null)
  const [isAudioMemoOpen, setIsAudioMemoOpen] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as any).__parchment_setIsStickersOpen = setIsStickersOpen
      ;(window as any).__parchment_setIsMediaOpen = setIsMediaOpen
    }
  }, [])

  // Save debounce timer ref
  const saveTimerRef = useRef<number | null>(null)
  const idleThumbTimerRef = useRef<number | null>(null)
  const hasPendingRemoteAssetsRef = useRef(false)
  const isBoardLoadingRef = useRef(false)
  const isDashboardViewRef = useRef(isDashboardView)
  const boardThumbnailRef = useRef<string | null>(null)
  const lastDropTimeRef = useRef(0)
  const isClosingRef = useRef(false)
  const emitSaveState = useCallback((state: 'saved' | 'dirty' | 'saving' | 'error') => {
    window.dispatchEvent(new CustomEvent('parchment:save-state', { detail: { state } }))
  }, [])
  useEffect(() => {
    isDashboardViewRef.current = isDashboardView
  }, [isDashboardView])

  // Bring app window to front on launch
  useEffect(() => {
    fetch('/focus').catch(() => {})
    scheduleStartupUpdateCheck()
  }, [])

  // Listen for deep-linked Settings tab requests (e.g. "Update Available" pill or Notification Center)
  useEffect(() => {
    const handleOpenTab = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: string }>).detail?.tab
      setSettingsInitialTab(tab === 'updates' ? 'updates' : 'general')
      setIsSettingsOpen(true)
    }
    window.addEventListener('parchment:open-settings-tab', handleOpenTab)
    return () => window.removeEventListener('parchment:open-settings-tab', handleOpenTab)
  }, [])

  // Native spell check support for active text editing surfaces (sticky notes, free text, titles)
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (
        target.classList?.contains('ProseMirror') ||
        target.getAttribute('contenteditable') === 'true' ||
        target.tagName === 'TEXTAREA' ||
        target.classList?.contains('miro-title-input') ||
        target.classList?.contains('tl-text-input')
      ) {
        target.setAttribute('spellcheck', 'true')
        target.spellcheck = true
      }
    }

    const handleFocusOut = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (
        target.classList?.contains('ProseMirror') ||
        target.getAttribute('contenteditable') === 'true'
      ) {
        target.setAttribute('spellcheck', 'false')
        target.spellcheck = false
      }
    }

    document.addEventListener('focusin', handleFocusIn, true)
    document.addEventListener('focusout', handleFocusOut, true)
    return () => {
      document.removeEventListener('focusin', handleFocusIn, true)
      document.removeEventListener('focusout', handleFocusOut, true)
    }
  }, [])

  // Initialize and synchronize theme
  useEffect(() => {
    applyTheme(undefined, editor)
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<{ resolved?: string; boardTheme?: string }>
      const resTheme = customEvent.detail?.resolved || customEvent.detail?.boardTheme
      if (editor && resTheme) {
        editor.user.updateUserPreferences({ colorScheme: resTheme === 'dark' ? 'dark' : 'light' })
      }
    }
    window.addEventListener('parchment_theme_changed', handler)
    return () => window.removeEventListener('parchment_theme_changed', handler)
  }, [editor])

  // Helper to synchronously flush board save with offline asset preservation, lease & revision guard
  const flushSaveBoard = useCallback(
    async (
      ed: Editor,
      space: string,
      boardTitle: string,
      captureThumbnail = false,
      forceOverwrite = false
    ): Promise<boolean> => {
      if (isBoardLoadingRef.current) return false
      if (!boardTitle || !boardTitle.trim()) return false
      if (boardConflictRef.current !== null && !forceOverwrite) return false

      const scheduleIdle = (cb: () => void) => {
        const ric = (window as unknown as { requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
        if (typeof ric === 'function') {
          ric(cb, { timeout: 2500 })
        } else {
          window.setTimeout(cb, 0)
        }
      }

      scheduleIdle(() => {
        try {
          saveBoardToLocalStorage(ed, boardTitle)
        } catch {}
      })

      // Convert remote assets offline only when new/updated asset records exist or on exit
      if (hasPendingRemoteAssetsRef.current || captureThumbnail) {
        hasPendingRemoteAssetsRef.current = false
        ensureEditorAssetsOffline(ed).catch(() => {})
      }

      const shapes = ed.getCurrentPageShapes()
      // Safety guard: never overwrite an existing populated board with 0 shapes if an error or incomplete load occurred
      if (shapes.length === 0 && !/^Untitled (Parchment|Board)( \d+)?$/i.test(boardTitle)) {
        const storeRecords = ed.getSnapshot()?.document?.store || {}
        const shapeCount = Object.keys(storeRecords).filter(k => k.startsWith('shape:')).length
        if (shapeCount === 0) {
          console.warn('Blocked empty board auto-save over populated file for:', boardTitle)
          return false
        }
      }
      const assets = ed.getAssets()
      const snapshot = sanitizeSnapshot(ed.getSnapshot())

      // Capture or reuse live thumbnail of board canvas (only when explicitly requested, e.g. navigating to dashboard)
      let thumb = boardThumbnailRef.current
      if (captureThumbnail) {
        try {
          const generated = await generateBoardThumbnail(ed)
          if (generated) {
            thumb = generated
            boardThumbnailRef.current = generated
          }
        } catch {}
      }

      emitSaveState('saving')
      const saveRes = await saveBoardToSpace(
        space,
        boardTitle,
        {
          title: boardTitle,
          space,
          shapes,
          assets,
          snapshot,
          boardBackground: getActiveBoardBackgroundId(),
          updatedAt: new Date().toISOString(),
          thumbnail: thumb || null,
        },
        thumb || null,
        {
          expectedRevision: boardRevisionRef.current,
          clientId: getTabClientId(),
          force: forceOverwrite,
        }
      )

      if (saveRes.conflict === 'revision_conflict') {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current)
          saveTimerRef.current = null
        }
        setConflictSafe({
          kind: 'disk_changed',
          diskRevision: saveRes.currentRevision ?? null,
          hasLocalEdits: hasUnsavedLocalEditsRef.current,
        })
        emitSaveState('saved')
        return false
      }

      if (saveRes.conflict === 'lease_held') {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current)
          saveTimerRef.current = null
        }
        setConflictSafe({
          kind: 'lease_held',
          holderId: saveRes.holderId || 'another Parchment window',
        })
        emitSaveState('saved')
        return false
      }

      if (saveRes.ok) {
        if (saveRes.revision) {
          boardRevisionRef.current = saveRes.revision
        }
        hasUnsavedLocalEditsRef.current = false
        activeLeaseBoardRef.current = { space, title: boardTitle }
        if (forceOverwrite) {
          setConflictSafe(null)
        }
        emitSaveState('saved')
        return true
      }

      emitSaveState('error')
      return false
    },
    [setConflictSafe, emitSaveState]
  )

  // Parchment Custom Stitched Dot Grid Background + Calm Selection-Only Indicators (No Hover Outlines)
  const ParchmentShapeIndicators = useMemo(
    () =>
      memo(function ParchmentShapeIndicators({ hideAll, showAll }: TLShapeIndicatorsProps) {
        const tlEditor = useEditor()
        const rPrevIds = useRef<Set<TLShapeId>>(new Set())

        const idsToDisplay = useValue(
          'parchment selected indicator ids',
          () => {
            const prev = rPrevIds.current
            const next = new Set<TLShapeId>()
            const instanceState = tlEditor.getInstanceState()
            const isIdleOrEditing = tlEditor.isInAny('select.idle', 'select.editing_shape')
            const isInSelectState = tlEditor.isInAny(
              'select.brushing',
              'select.scribble_brushing',
              'select.pointing_shape',
              'select.pointing_selection',
              'select.pointing_handle'
            )

            if (instanceState.isChangingStyle || !(isIdleOrEditing || isInSelectState)) {
              rPrevIds.current = next
              return next
            }

            for (const id of tlEditor.getSelectedShapeIds()) {
              next.add(id)
            }

            if (prev.size !== next.size) {
              rPrevIds.current = next
              return next
            }
            for (const id of next) {
              if (!prev.has(id)) {
                rPrevIds.current = next
                return next
              }
            }
            return prev
          },
          [tlEditor]
        )

        const renderingShapes = useValue('rendering shapes', () => tlEditor.getRenderingShapes(), [tlEditor])
        const { ShapeIndicator } = useEditorComponents()
        if (!ShapeIndicator) return null

        return (
          <>
            {renderingShapes.map(({ id }) => (
              <ShapeIndicator
                key={`${id}_indicator`}
                shapeId={id}
                hidden={!showAll && (hideAll || !idsToDisplay.has(id))}
              />
            ))}
          </>
        )
      }),
    []
  )

  const ParchmentShapeErrorFallback = useMemo(
    () =>
      function ParchmentShapeErrorFallback() {
        return (
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '12px',
              background: '#fffdf9',
              border: '1px solid rgba(28, 25, 23, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              color: '#78716c',
              padding: '8px',
            }}
          >
            Item could not be displayed
          </div>
        )
      },
    []
  )

  const ParchmentErrorFallback = useMemo(
    () =>
      function ParchmentErrorFallback() {
        const [isAutoRecovering, setIsAutoRecovering] = useState(true)

        useEffect(() => {
          try {
            const now = Date.now()
            const lastTs = Number(sessionStorage.getItem('parchment_crash_recovery_ts') || '0')
            if (now - lastTs > 6000) {
              sessionStorage.setItem('parchment_crash_recovery_ts', String(now))
              sessionStorage.setItem('parchment_recovered_notice', '1')
              const timer = window.setTimeout(() => {
                window.location.reload()
              }, 420)
              return () => window.clearTimeout(timer)
            }
          } catch {
            // Fall through to manual reopen card
          }
          setIsAutoRecovering(false)
        }, [])

        return (
          <div className="parchment-recovery-backdrop">
            <div className="parchment-recovery-card">
              <div className="parchment-recovery-badge">{isAutoRecovering ? '✨' : '📄'}</div>
              <h3 className="parchment-recovery-title">
                {isAutoRecovering ? 'Reopening your board…' : 'Canvas paused safely'}
              </h3>
              <p className="parchment-recovery-desc">
                {isAutoRecovering
                  ? 'We caught an unexpected glitch and are restoring your workspace automatically.'
                  : 'Your local boards are safe. Reopen the canvas to continue working.'}
              </p>
              {!isAutoRecovering && (
                <button
                  type="button"
                  className="parchment-recovery-btn"
                  onClick={() => {
                    sessionStorage.setItem('parchment_recovered_notice', '1')
                    window.location.reload()
                  }}
                >
                  Reopen Board
                </button>
              )}
            </div>
          </div>
        )
      },
    []
  )

  const tldrawComponents = useMemo(
    () => ({
      Background: MiroDotGridBackground,
      Grid: () => null,
      ShapeIndicators: ParchmentShapeIndicators,
      ErrorFallback: ParchmentErrorFallback,
      ShapeErrorFallback: ParchmentShapeErrorFallback,
    }),
    [ParchmentShapeIndicators, ParchmentErrorFallback, ParchmentShapeErrorFallback]
  )

  // Camera options supporting 8x-16x deeper zoom out for massive boards
  const cameraOptions = useMemo(() => ({
    wheelBehavior: (isMacPlatform() ? 'pan' : 'zoom') as any,
    zoomSpeed: 1,
    zoomSteps: [0.003125, 0.00625, 0.0125, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8, 16, 20],
  }), [])

  // Robust mathematical bounding camera calculation to prevent blank screens on board loads
  const computeBoardCameraFromShapes = useCallback((shapes: any[], vw = window.innerWidth, vh = window.innerHeight) => {
    if (!shapes || shapes.length === 0) return null
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    let count = 0
    for (const s of shapes) {
      if (!s) continue
      const x = typeof s.x === 'number' ? s.x : 0
      const y = typeof s.y === 'number' ? s.y : 0
      const w = typeof s.props?.w === 'number' && s.props.w > 0 ? s.props.w : 200
      const h = typeof s.props?.h === 'number' && s.props.h > 0 ? s.props.h : 200
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x + w > maxX) maxX = x + w
      if (y + h > maxY) maxY = y + h
      count++
    }
    if (count === 0 || !isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) {
      return null
    }
    const totalW = Math.max(maxX - minX, 200)
    const totalH = Math.max(maxY - minY, 200)
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const safeVw = Math.max(vw || 1600, 400)
    const safeVh = Math.max(vh || 900, 300)
    const pad = Math.min(100, safeVw * 0.08)
    const targetZoom = Math.min((safeVw - pad) / totalW, (safeVh - pad) / totalH)
    const zoom = Math.max(0.003125, Math.min(1.0, targetZoom))
    const camX = (safeVw / 2) / zoom - cx
    const camY = (safeVh / 2) / zoom - cy
    return { x: camX, y: camY, z: zoom }
  }, [])

  // Helper to load board shapes and assets from disk or sample
  const loadBoardIntoEditor = useCallback(async (ed: Editor, space: string, boardTitle: string) => {
    isBoardLoadingRef.current = true
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    releaseActiveLeaseIfAny(space, boardTitle)
    setConflictSafe(null)
    hasUnsavedLocalEditsRef.current = false
    boardRevisionRef.current = null

    const lease = await acquireBoardLease(space, boardTitle)
    if (lease.granted) {
      activeLeaseBoardRef.current = { space, title: boardTitle }
    } else if (lease.serverAvailable) {
      setConflictSafe({
        kind: 'lease_held',
        holderId: lease.holderId || 'another Parchment window',
      })
    }

    // Always wipe canvas first so shapes from another board never bleed through
    try {
      const existingShapeIds = Array.from(ed.getCurrentPageShapeIds())
      if (existingShapeIds.length > 0) {
        ed.deleteShapes(existingShapeIds)
      }
    } catch {}

    const healEditorAssets = () => {
      try {
        const pageShapes = ed.getCurrentPageShapes()
        const toCreate: any[] = []
        for (const shape of pageShapes) {
          if (shape.type === 'image' && (shape.props as any)?.assetId) {
            const assetId = (shape.props as any).assetId
            const existing = ed.getAsset(assetId)
            if (!existing || !(existing as any).props?.src) {
              const fallbackSrc = (shape.meta as any)?.stillSrc || (shape.meta as any)?.originalSrc || (shape.props as any)?.src
              if (fallbackSrc) {
                toCreate.push({
                  id: assetId,
                  typeName: 'asset',
                  type: 'image',
                  props: {
                    name: 'image',
                    src: fallbackSrc,
                    w: (shape.props as any).w || 200,
                    h: (shape.props as any).h || 200,
                    mimeType: fallbackSrc.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/png',
                    isAnimated: false,
                  },
                  meta: {},
                })
              }
            }
          }
        }
        if (toCreate.length > 0) {
          ed.createAssets(toCreate)
        }
      } catch {}
    }

    try {
      const res = await fetch(`/api/board?space=${encodeURIComponent(space)}&title=${encodeURIComponent(boardTitle)}`, {
        cache: 'no-store',
      })
      if (res.ok) {
        boardRevisionRef.current = res.headers.get('X-Parchment-Revision') || lease.revision || null
        const data = await res.json()

        // Restore per-board background style (defaults to 'warm-paper' / Parchment if board has none saved)
        const rawBg = data.boardBackground || data.snapshot?.boardBackground
        const validBg: BoardBackgroundId = BOARD_BACKGROUNDS.some((b) => b.id === rawBg)
          ? (rawBg as BoardBackgroundId)
          : 'warm-paper'
        setBoardBackground(validBg, true)

        // 1. Restore backing assets first if available
        if (data.assets && Array.isArray(data.assets) && data.assets.length > 0) {
          try {
            ed.createAssets(data.assets)
          } catch {}
        }

        let loadedSuccessfully = false

        // 2. Try loading full snapshot (force overwrite session state so saved camera applies)
        if (data.snapshot && (data.snapshot.document || data.snapshot.store)) {
          try {
            const sanitized = sanitizeSnapshot(data.snapshot)
            ed.loadSnapshot(sanitized, { forceOverwriteSessionState: true } as any)
            loadedSuccessfully = true
          } catch (snapErr) {
            console.warn('loadSnapshot encountered error, falling back to shapes list:', snapErr)
          }
        }

        // 3. Fallback: load shapes & assets directly (supports both Schema v1 data.shapes and Schema v2 snapshot.document.store)
        if (!loadedSuccessfully) {
          const storeValues = data.snapshot?.document?.store
            ? Object.values(data.snapshot.document.store)
            : []
          const fallbackAssets = storeValues.filter((r: any) => r?.typeName === 'asset')
          if (fallbackAssets.length > 0) {
            try {
              ed.createAssets(fallbackAssets as any)
            } catch {}
          }
          const rawShapes =
            data.shapes ||
            data.snapshot?.shapes ||
            (storeValues.length > 0 ? storeValues.filter((r: any) => r?.typeName === 'shape') : null) ||
            (Array.isArray(data) ? data : null)
          if (rawShapes && Array.isArray(rawShapes) && rawShapes.length > 0) {
            // Sanitize shape records to satisfy tldraw schemas
            const dummySnap = sanitizeSnapshot({ store: Object.fromEntries(rawShapes.map((s: any) => [s.id, { ...s, typeName: 'shape' }])) })
            const sanitizedShapes = Object.values(dummySnap.store || dummySnap.document?.store || {})
            try {
              ed.createShapes(sanitizedShapes as any)
              loadedSuccessfully = true
            } catch (createErr) {
              console.warn('createShapes fallback failed:', createErr)
            }
          }
        }

        healEditorAssets()

        // 4. Guarantee immediate camera framing:
        // Prioritize saved camera or mathematically computed bounding camera so the board is NEVER blank at 100% zoom
        const allShapes = data.shapes || (data.snapshot?.document?.store ? Object.values(data.snapshot.document.store).filter((s: any) => (s as any).typeName === 'shape') : [])
        if (allShapes.length > 0 && ed.getCurrentPageShapeIds().size === 0) {
          triggerParchmentToast('Could not render saved board — please try reloading', '⚠️')
        }
        const computedCam = computeBoardCameraFromShapes(allShapes)
        const savedCam = data.snapshot?.session?.pageStates?.[0]?.camera

        const hasValidSavedCam =
          savedCam &&
          isFinite(savedCam.x) &&
          isFinite(savedCam.y) &&
          isFinite(savedCam.z) &&
          (savedCam.x !== 0 || savedCam.y !== 0 || savedCam.z !== 1)

        if (hasValidSavedCam) {
          ed.setCamera({ x: savedCam.x, y: savedCam.y, z: savedCam.z })
        } else if (computedCam) {
          ed.setCamera(computedCam)
        } else {
          try {
            ed.zoomToFit({ animation: { duration: 0 } })
          } catch {}
        }

        const frameContent = () => {
          try {
            if (!hasValidSavedCam && !computedCam) {
              const rawIds = ed.getCurrentPageShapeIds()
              const count = rawIds instanceof Set ? rawIds.size : Array.isArray(rawIds) ? (rawIds as any).length : Array.from(rawIds || []).length
              if (count > 0) {
                ed.zoomToFit({ animation: { duration: 0 } })
              }
            }
          } catch {}
        }

        // Microtask / animation frame fit once geometry resolves (only if no saved camera)
        requestAnimationFrame(() => {
          if (!hasValidSavedCam && !computedCam) {
            frameContent()
          }
          // Clean up any corrupt error shapes if present on canvas
          try {
            const errorIds = ed.getCurrentPageShapes().filter((s: any) => s.type === 'error').map((s: any) => s.id)
            if (errorIds.length > 0) ed.deleteShapes(errorIds)
          } catch {}
        })

        setTimeout(() => {
          isBoardLoadingRef.current = false
        }, 50)

        saveBoardToLocalStorage(ed, boardTitle)
        return
      }
    } catch (err) {
      console.warn('Error loading board into editor:', err)
    } finally {
      setTimeout(() => {
        isBoardLoadingRef.current = false
      }, 350)
    }

    saveBoardToLocalStorage(ed, boardTitle)
  }, [computeBoardCameraFromShapes, releaseActiveLeaseIfAny, setConflictSafe])

  // Single-writer lease heartbeat (8s) and external disk revision detector on focus/visibility
  useEffect(() => {
    if (!editor || isDashboardView) return
    let cancelled = false

    const checkBoardSyncHealth = async () => {
      if (cancelled || isBoardLoadingRef.current || isDashboardViewRef.current) return
      const curSpace = boardMetaRef.current.space || 'Personal'
      const curTitle = boardMetaRef.current.title
      if (!curTitle || !curTitle.trim()) return

      const currentConflict = boardConflictRef.current
      if (currentConflict?.kind === 'lease_held') {
        const meta = await fetchBoardMeta(curSpace, curTitle)
        if (cancelled || isBoardLoadingRef.current || isDashboardViewRef.current) return
        if (meta && (!meta.leaseHolder || meta.isLeaseOwner)) {
          const lease = await acquireBoardLease(curSpace, curTitle)
          if (cancelled || isBoardLoadingRef.current || isDashboardViewRef.current) return
          if (lease.granted) {
            activeLeaseBoardRef.current = { space: curSpace, title: curTitle }
            if (lease.revision && boardRevisionRef.current && lease.revision !== boardRevisionRef.current) {
              if (!hasUnsavedLocalEditsRef.current) {
                await loadBoardIntoEditor(editor, curSpace, curTitle)
                triggerParchmentToast('Board refreshed with latest updates from other window', '🔄')
              } else {
                setConflictSafe({
                  kind: 'disk_changed',
                  diskRevision: lease.revision,
                  hasLocalEdits: true,
                })
              }
            } else {
              setConflictSafe(null)
              triggerParchmentToast('Edit lock acquired — auto-save resumed', '🔓')
            }
          }
        }
        return
      }

      if (currentConflict !== null) return

      const lease = await acquireBoardLease(curSpace, curTitle)
      if (cancelled || isBoardLoadingRef.current || isDashboardViewRef.current || !lease.serverAvailable) return

      if (!lease.granted) {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current)
          saveTimerRef.current = null
        }
        setConflictSafe({
          kind: 'lease_held',
          holderId: lease.holderId || 'another Parchment window',
        })
        return
      }

      activeLeaseBoardRef.current = { space: curSpace, title: curTitle }
      if (boardRevisionRef.current && lease.revision && lease.revision !== boardRevisionRef.current) {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current)
          saveTimerRef.current = null
        }
        if (!hasUnsavedLocalEditsRef.current) {
          await loadBoardIntoEditor(editor, curSpace, curTitle)
          triggerParchmentToast('Board refreshed with latest updates from disk', '🔄')
        } else {
          setConflictSafe({
            kind: 'disk_changed',
            diskRevision: lease.revision,
            hasLocalEdits: true,
          })
        }
      }
    }

    const timer = window.setInterval(() => {
      void checkBoardSyncHealth()
    }, 8000)

    const handleFocus = () => {
      void checkBoardSyncHealth()
    }
    const handleVisibility = () => {
      if (!document.hidden) void checkBoardSyncHealth()
    }

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [editor, isDashboardView, loadBoardIntoEditor, setConflictSafe])

  // Enforces that frames and background zones are sent to the bottom layer
  const enforceBoardLayerOrder = (ed: Editor) => {
    try {
      const allShapes = ed.getCurrentPageShapes()
      const backShapes: any[] = []
      for (const shape of allShapes) {
        if (shape.type === 'frame') {
          backShapes.push(shape.id)
        } else if (
          shape.meta &&
          (shape.meta.templateRole === 'zone' || shape.meta.templateRole === 'side-card')
        ) {
          backShapes.push(shape.id)
        }
      }
      if (backShapes.length > 0) {
        ed.sendToBack(backShapes)
      }
    } catch {
      // ignore
    }
  }

  // Spawns a Post-it sticky note in the previously selected color at a page coordinate
  const spawnStickyNoteAtPoint = (ed: Editor, pagePt: { x: number; y: number }) => {
    let stickyColor = 'yellow'
    let stickyHex = '#fef08a'
    try {
      const mem = (window as any).__parchmentStickyColor
      const saved = mem || JSON.parse(localStorage.getItem('parchment_sticky_color') || 'null')
      if (saved?.tldrawColor) stickyColor = saved.tldrawColor
      if (saved?.hex) stickyHex = saved.hex
    } catch {}
    const exactHex = resolveMiroExactColor(stickyColor) || stickyHex
    const textColor = getContrastTextColor(exactHex)

    const id = createShapeId()
    ed.createShapes([
      {
        id: id as any,
        type: 'note',
        x: pagePt.x - 100,
        y: pagePt.y - 100,
        props: {
          color: stickyColor as any,
          richText: toRichText(''),
          size: 'm',
          font: 'sans',
        },
        meta: {
          fillColor: exactHex,
          textColor,
          fontFamily: "'Inter', sans-serif",
        },
      },
    ])
    ed.bringToFront([id])
    enforceBoardLayerOrder(ed)
    ed.select(id)
    ed.setEditingShape(id)
  }

  // Callback when editor mounts
  const handleMount = useCallback((ed: Editor) => {
    setEditor(ed)
    if (typeof window !== 'undefined') {
      ;(window as any).__parchment_editor = ed
      ;(window as any).__parchment_setTitle = setTitle
    }

    // Override tldraw SelectTool's default canvas double-click (which creates a plain text box)
    // so double-clicking blank canvas always spawns a Post-it in the previously selected color.
    try {
      const selectTool = ed.root?.children?.select as any
      const idleState = selectTool?.children?.idle
      if (idleState && typeof idleState.handleDoubleClickOnCanvas === 'function') {
        idleState.handleDoubleClickOnCanvas = () => {
          if (ed.getIsReadonly()) return
          const pt = ed.inputs.currentPagePoint
          if (ed.getShapeAtPoint(pt, { hitInside: true, margin: 4 })) return
          spawnStickyNoteAtPoint(ed, pt)
        }
      }
    } catch {}

    // 1. Configure mouse wheel to zoom in and out and sync theme preference
    const resolvedTheme = getResolvedTheme()
    ed.user.updateUserPreferences({
      colorScheme: resolvedTheme === 'dark' ? 'dark' : 'light',
    })
    ed.setCameraOptions({
      wheelBehavior: isMacPlatform() ? 'pan' : 'zoom',
      zoomSpeed: 1,
      zoomSteps: [0.003125, 0.00625, 0.0125, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8, 16, 20],
    })

    // 2. Process pending board action from Dashboard or restore saved state
    const pending = pendingBoardActionRef.current
    if (pending) {
      pendingBoardActionRef.current = null
      if (pending.type === 'blank') {
        const blankTitle = pending.title || 'Untitled Parchment 1'
        const targetSpace = pending.space || 'Personal'
        releaseActiveLeaseIfAny(targetSpace, blankTitle)
        setConflictSafe(null)
        hasUnsavedLocalEditsRef.current = false
        boardRevisionRef.current = null
        const currentIds = Array.from(ed.getCurrentPageShapeIds())
        if (currentIds.length) {
          ed.deleteShapes(currentIds)
        }
        ed.setCamera({ x: 0, y: 0, z: 1 })
        setTitle(blankTitle)
        boardMetaRef.current.title = blankTitle
        boardMetaRef.current.space = targetSpace
        saveBoardToLocalStorage(ed, blankTitle)
        saveBoardToSpace(
          targetSpace,
          blankTitle,
          {
            title: blankTitle,
            space: targetSpace,
            shapes: [],
            updatedAt: new Date().toISOString(),
          },
          null,
          { clientId: getTabClientId() }
        ).then((res) => {
          if (res.ok) {
            if (res.revision) boardRevisionRef.current = res.revision
            activeLeaseBoardRef.current = { space: targetSpace, title: blankTitle }
          }
        })
      } else if (pending.type === 'open' && pending.space && pending.title) {
        boardMetaRef.current = { title: pending.title, space: pending.space }
        loadBoardIntoEditor(ed, pending.space, pending.title)
      } else if (pending.type === 'template' && pending.shapes) {
        const tplTitle = pending.title || 'Template Board'
        const templateShapes = pending.shapes
        const targetSpace = pending.space || 'Personal'
        releaseActiveLeaseIfAny(targetSpace, tplTitle)
        setConflictSafe(null)
        hasUnsavedLocalEditsRef.current = false
        boardRevisionRef.current = null
        setTitle(tplTitle)
        boardMetaRef.current.title = tplTitle
        boardMetaRef.current.space = targetSpace
        ed.run(() => {
          const currentIds = Array.from(ed.getCurrentPageShapeIds())
          if (currentIds.length) {
            ed.deleteShapes(currentIds)
          }
          ed.setCamera({ x: 0, y: 0, z: 1 })
          ed.createShapes(templateShapes)
          enforceBoardLayerOrder(ed)
          ed.zoomToFit({ animation: { duration: 0 } })
        })
        saveBoardToLocalStorage(ed, tplTitle)
        flushSaveBoard(ed, targetSpace, tplTitle, true)
      }
    } else {
      // Default blank canvas: zero shapes, reset camera
      const currentIds = Array.from(ed.getCurrentPageShapeIds())
      if (currentIds.length) {
        ed.deleteShapes(currentIds)
      }
      ed.setCamera({ x: 0, y: 0, z: 1 })
      setTitle('Untitled Parchment 1')
      boardMetaRef.current.title = 'Untitled Parchment 1'
      saveBoardToLocalStorage(ed, 'Untitled Parchment 1')
    }

    // Reactively subscribe to TLDraw editor state signals with zero-delay
    const stopReaction = react('track editor state', () => {
      ed.getCurrentToolId()
    })

    // Auto-save listener with debouncing (1500ms) only when user modifies document records
    const unlisten = ed.store.listen((entry) => {
      // Never auto-save while a board is loading or while on the Dashboard
      if (isBoardLoadingRef.current || isDashboardViewRef.current) return

      // Only save when document records were actually mutated by the user
      if (entry.source !== 'user') return

      const addedKeys = Object.keys(entry.changes?.added || {})
      const updatedKeys = Object.keys(entry.changes?.updated || {})
      if (
        addedKeys.some((k) => k.startsWith('asset:')) ||
        updatedKeys.some((k) => k.startsWith('asset:'))
      ) {
        hasPendingRemoteAssetsRef.current = true
      }

      hasUnsavedLocalEditsRef.current = true
      emitSaveState('dirty')
      if (boardConflictRef.current !== null) return

      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current)
      }
      saveTimerRef.current = window.setTimeout(async () => {
        if (isBoardLoadingRef.current || isDashboardViewRef.current) return
        if (boardConflictRef.current !== null) return
        const curTitle = boardMetaRef.current.title
        const curSpace = boardMetaRef.current.space || 'Personal'
        await flushSaveBoard(ed, curSpace, curTitle)
      }, 1500)

      // Refresh live thumbnail only after 20s of idle (off the 1.5s edit hot path)
      if (idleThumbTimerRef.current) {
        window.clearTimeout(idleThumbTimerRef.current)
      }
      idleThumbTimerRef.current = window.setTimeout(() => {
        if (isBoardLoadingRef.current || isDashboardViewRef.current) return
        const ric = (window as unknown as { requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
        const runThumb = async () => {
          if (isBoardLoadingRef.current || isDashboardViewRef.current) return
          try {
            const t = await generateBoardThumbnail(ed)
            if (t) boardThumbnailRef.current = t
          } catch {}
        }
        if (typeof ric === 'function') {
          ric(() => { void runThumb() }, { timeout: 3000 })
        } else {
          void runThumb()
        }
      }, 20000)
    }, { scope: 'document' })

    return () => {
      stopReaction()
      unlisten()
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current)
      }
      if (idleThumbTimerRef.current) {
        window.clearTimeout(idleThumbTimerRef.current)
      }
    }
  }, [loadBoardIntoEditor, flushSaveBoard, releaseActiveLeaseIfAny, setConflictSafe])

  // Persist per-board background changes immediately when user picks a background inside an open board
  useEffect(() => {
    const handleBgChanged = () => {
      if (!editor || isBoardLoadingRef.current || isDashboardViewRef.current) return
      if (boardConflictRef.current !== null) return
      hasUnsavedLocalEditsRef.current = true
      emitSaveState('dirty')
      const curTitle = boardMetaRef.current.title
      const curSpace = boardMetaRef.current.space || 'Personal'
      if (curTitle) {
        void flushSaveBoard(editor, curSpace, curTitle)
      }
    }
    window.addEventListener('parchment_board_background_changed', handleBgChanged)
    return () => window.removeEventListener('parchment_board_background_changed', handleBgChanged)
  }, [editor, flushSaveBoard])

  // Flush save and release board lease when closing browser window or switching pages
  useEffect(() => {
    const handleUnload = () => {
      if (
        editor &&
        !isBoardLoadingRef.current &&
        !isDashboardViewRef.current &&
        boardConflictRef.current === null &&
        hasUnsavedLocalEditsRef.current
      ) {
        const curTitle = boardMetaRef.current.title
        const curSpace = boardMetaRef.current.space || 'Personal'
        void flushSaveBoard(editor, curSpace, curTitle)
      }
      releaseActiveLeaseIfAny(undefined, undefined, true)
    }
    window.addEventListener('beforeunload', handleUnload)
    window.addEventListener('pagehide', handleUnload)
    return () => {
      window.removeEventListener('beforeunload', handleUnload)
      window.removeEventListener('pagehide', handleUnload)
    }
  }, [editor, flushSaveBoard, releaseActiveLeaseIfAny])

  // Graceful native window close handshake + manual retry hook
  useEffect(() => {
    const win = window as unknown as {
      ipc?: { postMessage?: (msg: string) => void }
      __parchmentRetrySave?: () => void
      __parchmentRequestClose?: () => Promise<void>
    }

    win.__parchmentRetrySave = () => {
      if (!editor || isBoardLoadingRef.current || isDashboardViewRef.current) return
      const curTitle = boardMetaRef.current.title
      const curSpace = boardMetaRef.current.space || 'Personal'
      if (curTitle) {
        void flushSaveBoard(editor, curSpace, curTitle)
      }
    }

    win.__parchmentRequestClose = async () => {
      win.ipc?.postMessage?.('close_ack')
      if (isClosingRef.current) return
      isClosingRef.current = true

      try {
        if (!isBoardLoadingRef.current && !isDashboardViewRef.current) {
          const curTitle = boardMetaRef.current.title
          const curSpace = boardMetaRef.current.space || 'Personal'

          if (boardConflictRef.current !== null && hasUnsavedLocalEditsRef.current) {
            const discard = window.confirm(
              'This board has an unresolved disk conflict and unsaved edits. Close anyway and discard unsaved local changes?'
            )
            if (!discard) {
              win.ipc?.postMessage?.('close_aborted')
              isClosingRef.current = false
              return
            }
          } else if (hasUnsavedLocalEditsRef.current && editor && curTitle) {
            if (saveTimerRef.current) {
              window.clearTimeout(saveTimerRef.current)
              saveTimerRef.current = null
            }
            await Promise.race([
              flushSaveBoard(editor, curSpace, curTitle),
              new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 2000)),
            ])
            if (hasUnsavedLocalEditsRef.current) {
              const forceClose = window.confirm(
                'Parchment could not save your latest changes to disk. Close anyway?'
              )
              if (!forceClose) {
                win.ipc?.postMessage?.('close_aborted')
                isClosingRef.current = false
                return
              }
            }
          }
          releaseActiveLeaseIfAny(undefined, undefined, true)
        }
      } catch {}

      if (win.ipc && typeof win.ipc.postMessage === 'function') {
        win.ipc.postMessage('close_confirmed')
      } else {
        fetch('/api/window/close', { method: 'POST' }).catch(() => {})
      }
    }

    return () => {
      delete win.__parchmentRetrySave
      delete win.__parchmentRequestClose
    }
  }, [editor, flushSaveBoard, releaseActiveLeaseIfAny])

  // Flush open board edits before atomic updater snapshots local files
  useEffect(() => {
    const handleFlushBeforeUpdate = () => {
      if (
        editor &&
        !isBoardLoadingRef.current &&
        !isDashboardViewRef.current &&
        boardConflictRef.current === null
      ) {
        const curTitle = boardMetaRef.current.title
        const curSpace = boardMetaRef.current.space || 'Personal'
        void flushSaveBoard(editor, curSpace, curTitle, true)
      }
    }
    window.addEventListener('parchment:flush-before-update', handleFlushBeforeUpdate)
    return () => window.removeEventListener('parchment:flush-before-update', handleFlushBeforeUpdate)
  }, [editor, flushSaveBoard])

  // Custom typography and highlight styling
  useEffect(() => {
    if (!editor) return

    let styleTag = document.getElementById('parchment-custom-styles') as HTMLStyleElement | null
    if (!styleTag) {
      styleTag = document.createElement('style')
      styleTag.id = 'parchment-custom-styles'
      document.head.appendChild(styleTag)
    }

    const updateFontStyles = () => {
      const shapes = editor.getCurrentPageShapes()
      let rules = ''

      for (const shape of shapes) {
        const isGhost = (shape.meta as any)?.parchment?.status === 'ghost'
        // Performance optimization: skip image shapes without font, color, or ghost overrides
        if (shape.type === 'image' && !shape.meta?.textColor && !shape.meta?.fillColor && !isGhost) continue

        const meta = shape.meta as Record<string, any>
        if (!meta) continue

        if (isGhost) {
          rules += `
            [data-shape-id="${shape.id}"] {
              opacity: 0.62 !important;
            }
            [data-shape-id="${shape.id}"] svg path,
            [data-shape-id="${shape.id}"] svg rect,
            [data-shape-id="${shape.id}"] .tl-note__container,
            [data-shape-id="${shape.id}"] .tl-frame__body {
              stroke-dasharray: 6 4 !important;
              outline: 1.5px dashed rgba(99, 102, 241, 0.72) !important;
              outline-offset: 2px !important;
            }
          `
        }

        // Sticky Note 2x Aspect Ratio (Wide Rectangle: 380px * scale) - applies unconditionally
        if (shape.type === 'note' && (meta.aspect === '2x')) {
          const scale = ((shape.props as any)?.scale ?? 1)
          const nw = Math.round(380 * scale)
          rules += `
            [data-shape-id="${shape.id}"] .tl-note__container {
              width: ${nw}px !important;
            }
            [data-shape-id="${shape.id}"] .tl-note__container > div {
              width: 100% !important;
            }
            [data-shape-id="${shape.id}"] .tl-text-label {
              width: 100% !important;
            }
          `
        }

        const hasFontChanges =
          meta.fontFamily ||
          meta.fontSize ||
          meta.bold !== undefined ||
          meta.textColor
        const hasHighlight = meta.highlightColor && meta.highlightColor !== 'transparent'
        const hasFill = meta.fillColor && meta.fillColor !== 'transparent'
        const hasTransparentFill = meta.fillColor === 'transparent'

        if (hasFontChanges || hasHighlight || hasFill || hasTransparentFill) {
          const sel = `[data-shape-id="${shape.id}"]`

          let fontDeclarations = ''
          const ff = meta.fontFamily || "'Inter', sans-serif"
          fontDeclarations += `font-family: ${ff} !important; `

          const effectiveScale = shape.type === 'note' ? ((shape.props as any)?.scale ?? 1) : 1

          if (meta.fontSize) {
            fontDeclarations += `font-size: ${Math.round(meta.fontSize * effectiveScale)}px !important; `
          }
          if (meta.bold !== undefined) {
            fontDeclarations += `font-weight: ${meta.bold ? '700' : '400'} !important; `
          }
          if (meta.textColor) {
            fontDeclarations += `color: ${meta.textColor} !important; `
          }

          if (fontDeclarations) {
            rules += `
              ${sel} .tl-text,
              ${sel} .tl-text-content,
              ${sel} .tl-rich-text,
              ${sel} .tl-rich-text p,
              ${sel} .tl-rich-text span,
              ${sel} .ProseMirror,
              ${sel} .ProseMirror p,
              ${sel} .ProseMirror span,
              ${sel} .tl-text-input,
              ${sel} .tl-text-label,
              ${sel} textarea,
              ${sel} p,
              ${sel} span {
                ${fontDeclarations}
              }
            `
          }

          // Proportional sticky note internal padding scaling
          if (shape.type === 'note') {
            rules += `
              ${sel} .tl-note__container {
                padding: ${Math.max(8, Math.round(16 * effectiveScale))}px !important;
              }
            `
          }

          // Note & Shape Fill Color
          if (hasFill) {
            rules += `
              ${sel} .tl-note__container {
                background-color: ${meta.fillColor} !important;
              }
              ${sel} svg path,
              ${sel} svg rect,
              ${sel} svg ellipse,
              ${sel} svg polygon {
                fill: ${meta.fillColor} !important;
              }
            `
          } else if (hasTransparentFill) {
            rules += `
              ${sel} .tl-note__container {
                background-color: transparent !important;
                box-shadow: none !important;
                border: 1px dashed #cbd5e1 !important;
              }
              ${sel} svg path,
              ${sel} svg rect,
              ${sel} svg ellipse,
              ${sel} svg polygon {
                fill: transparent !important;
              }
            `
          }

          // Highlight text: only target inline text elements, never card containers
          if (hasHighlight) {
            rules += `
              ${sel} .tl-rich-text p,
              ${sel} .tl-rich-text span,
              ${sel} .tl-rich-text mark,
              ${sel} .ProseMirror p,
              ${sel} .ProseMirror span,
              ${sel} .tl-text span,
              ${sel} .tl-text mark,
              ${sel} .tl-text-content span,
              ${sel} p span {
                background-color: ${meta.highlightColor} !important;
                display: inline !important;
                box-decoration-break: clone !important;
                -webkit-box-decoration-break: clone !important;
                padding: 1px 4px !important;
                border-radius: 3px !important;
              }
            `
          }
        }


        // Studio Template Role Typography & Open-Zone Layout Styling
        if (meta.templateRole) {
          const sel = `[data-shape-id="${shape.id}"]`
          if (meta.templateRole === 'zone') {
            rules += `
              ${sel} svg path,
              ${sel} svg rect {
                stroke: rgba(255, 255, 255, 0.05) !important;
                stroke-width: 1px !important;
                fill: rgba(255, 255, 255, 0.025) !important;
                rx: 10px !important;
                ry: 10px !important;
              }
              body:not(.dark-theme):not([data-theme="dark"]) ${sel} svg path,
              body:not(.dark-theme):not([data-theme="dark"]) ${sel} svg rect {
                stroke: rgba(15, 23, 42, 0.06) !important;
                stroke-width: 1px !important;
                fill: rgba(15, 23, 42, 0.02) !important;
              }
              ${sel} .tl-text-label {
                align-items: flex-start !important;
                justify-content: flex-start !important;
                padding: 18px 22px !important;
              }
              ${sel} .tl-rich-text,
              ${sel} .ProseMirror {
                text-align: left !important;
              }
              ${sel} .tl-rich-text p,
              ${sel} .ProseMirror p {
                font-size: 12px !important;
                line-height: 1.4 !important;
                font-weight: 400 !important;
                margin: 0 0 2px 0 !important;
              }
              ${sel} .tl-rich-text strong,
              ${sel} .ProseMirror strong {
                font-size: 14px !important;
                font-weight: 700 !important;
                letter-spacing: -0.01em !important;
                display: inline-block !important;
                margin-bottom: 2px !important;
              }
              ${sel} .tl-rich-text em,
              ${sel} .ProseMirror em {
                font-style: normal !important;
                font-size: 11.5px !important;
                line-height: 1.4 !important;
                opacity: 0.65 !important;
                font-weight: 400 !important;
              }
            `
          } else if (meta.templateRole === 'side-card' || meta.templateRole === 'step-card') {
            // Sits directly on the background with ZERO outlines or box borders
            rules += `
              ${sel} svg path,
              ${sel} svg rect {
                stroke: transparent !important;
                fill: transparent !important;
              }
              ${sel} .tl-text-label {
                align-items: flex-start !important;
                justify-content: flex-start !important;
                padding: 6px 8px !important;
              }
              ${sel} .tl-rich-text,
              ${sel} .ProseMirror {
                text-align: left !important;
              }
              ${sel} .tl-rich-text p,
              ${sel} .ProseMirror p {
                font-size: 11.5px !important;
                line-height: 1.45 !important;
                font-weight: 400 !important;
                margin: 0 0 3px 0 !important;
                opacity: 0.85 !important;
              }
              ${sel} .tl-rich-text strong,
              ${sel} .ProseMirror strong {
                font-size: 13.5px !important;
                font-weight: 700 !important;
                letter-spacing: -0.01em !important;
                display: inline-block !important;
                margin-bottom: 3px !important;
                opacity: 1 !important;
              }
              ${sel} .tl-rich-text em,
              ${sel} .ProseMirror em {
                font-style: normal !important;
                font-size: 11px !important;
                line-height: 1.4 !important;
                opacity: 0.65 !important;
                font-weight: 400 !important;
              }
            `
          } else if (meta.templateRole === 'header-card') {
            rules += `
              ${sel} svg path,
              ${sel} svg rect {
                stroke: rgba(255, 255, 255, 0.06) !important;
                stroke-width: 1px !important;
                fill: rgba(255, 255, 255, 0.04) !important;
                rx: 8px !important;
                ry: 8px !important;
              }
              body:not(.dark-theme):not([data-theme="dark"]) ${sel} svg path,
              body:not(.dark-theme):not([data-theme="dark"]) ${sel} svg rect {
                stroke: rgba(15, 23, 42, 0.06) !important;
                stroke-width: 1px !important;
                fill: rgba(15, 23, 42, 0.03) !important;
              }
              ${sel} .tl-text-label {
                align-items: flex-start !important;
                justify-content: flex-start !important;
                padding: 10px 14px !important;
              }
              ${sel} .tl-rich-text,
              ${sel} .ProseMirror {
                text-align: left !important;
              }
              ${sel} .tl-rich-text p,
              ${sel} .ProseMirror p {
                font-size: 11.5px !important;
                line-height: 1.38 !important;
                font-weight: 400 !important;
                margin: 0 0 2px 0 !important;
              }
              ${sel} .tl-rich-text strong,
              ${sel} .ProseMirror strong {
                font-size: 13px !important;
                font-weight: 700 !important;
                letter-spacing: -0.01em !important;
                display: inline-block !important;
                margin-bottom: 2px !important;
              }
              ${sel} .tl-rich-text em,
              ${sel} .ProseMirror em {
                font-style: normal !important;
                font-size: 11px !important;
                line-height: 1.35 !important;
                opacity: 0.68 !important;
              }
            `
          } else if (meta.templateRole === 'sticky') {
            rules += `
              ${sel} .tl-rich-text p,
              ${sel} .ProseMirror p {
                line-height: 1.35 !important;
                margin: 0 0 2px 0 !important;
                font-size: 12px !important;
              }
              ${sel} .tl-rich-text strong,
              ${sel} .ProseMirror strong {
                font-weight: 700 !important;
                font-size: 0.88em !important;
                letter-spacing: 0.01em !important;
                opacity: 0.8 !important;
                display: inline-block !important;
                margin-bottom: 2px !important;
              }
              ${sel} .tl-rich-text em,
              ${sel} .ProseMirror em {
                font-style: normal !important;
                opacity: 0.65 !important;
              }
            `
          }
        }
      }

      if (styleTag && styleTag.textContent !== rules) {
        styleTag.textContent = rules
      }

      const ghostInfo = getGhostShapeSummary(editor)
      if (
        ghostSummaryRef.current.totalCount !== ghostInfo.totalCount ||
        ghostSummaryRef.current.batchCount !== ghostInfo.batches.length
      ) {
        ghostSummaryRef.current = {
          totalCount: ghostInfo.totalCount,
          batchCount: ghostInfo.batches.length,
        }
        setGhostProposalSummary(ghostSummaryRef.current)
      }
    }

    let fontRafId: number | null = null
    const scheduleFontStyles = () => {
      if (fontRafId) return
      fontRafId = requestAnimationFrame(() => {
        fontRafId = null
        updateFontStyles()
      })
    }

    updateFontStyles()
    const unlisten = editor.store.listen((entry) => {
      const hasShapeModifications =
        Object.keys(entry.changes.added).some(k => k.startsWith('shape:')) ||
        Object.keys(entry.changes.updated).some(k => k.startsWith('shape:')) ||
        Object.keys(entry.changes.removed).some(k => k.startsWith('shape:'))
      if (hasShapeModifications) {
        scheduleFontStyles()
      }
    }, { scope: 'document' })

    return () => {
      if (fontRafId) cancelAnimationFrame(fontRafId)
      unlisten()
    }
  }, [editor])

  // Miro Universal Paste: Intercept pasted images, Miro HTML elements, video URLs, and link previews
  useEffect(() => {
    if (!editor) return

    const handlePaste = async (e: ClipboardEvent) => {
      const activeEl = document.activeElement as HTMLElement
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable)
      ) {
        return
      }

      try {
        await handleMiroUniversalPaste(e, editor)
      } catch (err) {
        console.error('Failed to handle clipboard paste:', err)
      }
    }

    // Smart Copy: Intercept Ctrl+C to write PNG binaries for images, clean text links for URLs,
    // and full tldraw metadata so pasting inside restores exact shapes as is.
    const handleCopy = async (e: ClipboardEvent) => {
      const activeEl = document.activeElement as HTMLElement
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable)
      ) {
        return // Allow normal text copy inside inputs
      }

      if (editor.getEditingShapeId() !== null) {
        return // Allow native text copy during inline shape text editing
      }

      const selectedShapes = editor.getSelectedShapes()
      if (!selectedShapes || selectedShapes.length === 0) {
        return
      }

      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()

      const res = await smartCopySelection(editor, 'auto')
      if (res.success) {
        triggerParchmentToast(res.message, res.icon)
      }
    }

    window.addEventListener('copy', handleCopy, { capture: true })
    window.addEventListener('paste', handlePaste, { capture: true })
    return () => {
      window.removeEventListener('copy', handleCopy, { capture: true })
      window.removeEventListener('paste', handlePaste, { capture: true })
    }
  }, [editor])

  // Smooth wheel zoom around mouse cursor + macOS trackpad pinch-to-zoom & 2D two-finger pan
  // Intercepts globally on window in capture phase so trackpad pinch-to-zoom NEVER zooms the browser UI
  useEffect(() => {
    if (!editor) return

    // Helper to determine if target or any ancestor is a scrollable UI container (e.g. sticker library, media panel, settings modal)
    const isScrollableUI = (target: EventTarget | null): boolean => {
      let el = target as HTMLElement | null
      while (el && el !== document.body && el !== document.documentElement) {
        if (el.classList.contains('parchment-canvas-wrapper') || el.classList.contains('tl-canvas')) {
          return false
        }
        const style = window.getComputedStyle(el)
        const isScrollableY = (style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight
        const isScrollableX = (style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth
        if (isScrollableY || isScrollableX) {
          return true
        }
        el = el.parentElement
      }
      return false
    }

    const zoomAtClientPoint = (clientX: number, clientY: number, newZoom: number) => {
      const vp = editor.getViewportScreenBounds()
      const sx = clientX - vp.x
      const sy = clientY - vp.y
      const { x: cx, y: cy, z: cz } = editor.getCamera()
      const newCameraX = cx + sx / newZoom - sx / cz
      const newCameraY = cy + sy / newZoom - sy / cz
      editor.setCamera({ x: newCameraX, y: newCameraY, z: newZoom })
    }

    const handleWheel = (e: WheelEvent) => {
      const isMac = isMacPlatform()

      // 1. Trackpad pinch-to-zoom (macOS and Windows Precision Touchpad send wheel with ctrlKey=true)
      // ALWAYS prevent browser native page zoom everywhere (even if cursor is over floating toolbar, panels, or buttons)
      if (e.ctrlKey) {
        e.preventDefault()
        if (!editor.getInstanceState().isFocused) {
          editor.focus()
        }
        const currentZoom = editor.getZoomLevel()
        const pinchFactor = Math.exp(-e.deltaY * 0.01)
        const newZoom = Math.min(Math.max(currentZoom * pinchFactor, 0.003125), 20.0)
        zoomAtClientPoint(e.clientX, e.clientY, newZoom)
        return
      }

      // 2. Cmd + Scroll or Alt + Scroll (Zoom around cursor)
      if (e.metaKey || e.altKey) {
        e.preventDefault()
        if (!editor.getInstanceState().isFocused) {
          editor.focus()
        }
        const isMacInverted = localStorage.getItem('parchment_invert_zoom') === 'true'
        const isZoomIn = isMacInverted ? e.deltaY > 0 : e.deltaY < 0
        const zoomDelta = isZoomIn ? 1.15 : 0.87
        const currentZoom = editor.getZoomLevel()
        const newZoom = Math.min(Math.max(currentZoom * zoomDelta, 0.003125), 20.0)
        zoomAtClientPoint(e.clientX, e.clientY, newZoom)
        return
      }

      // If user is scrolling over a genuinely scrollable UI container (e.g. stickers, media, settings modal), let that container scroll!
      if (isScrollableUI(e.target)) {
        return
      }

      // 3. Pan: macOS two-finger scroll OR Windows horizontal/Shift+wheel pan
      if (isMac || e.shiftKey || Math.abs(e.deltaX) > 0) {
        e.preventDefault()
        if (!editor.getInstanceState().isFocused) {
          editor.focus()
        }
        const { x: cx, y: cy, z: cz } = editor.getCamera()
        const panDx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX
        const panDy = e.shiftKey ? 0 : e.deltaY
        editor.setCamera({
          x: cx - panDx / cz,
          y: cy - panDy / cz,
          z: cz,
        })
        return
      }

      // 4. Standard mouse wheel zoom around cursor on Windows (scroll up = zoom in, scroll down = zoom out)
      e.preventDefault()
      if (!editor.getInstanceState().isFocused) {
        editor.focus()
      }

      const isInverted = localStorage.getItem('parchment_invert_zoom') === 'true'
      const isZoomIn = isInverted ? e.deltaY > 0 : e.deltaY < 0
      const zoomDelta = isZoomIn ? 1.15 : 0.87
      const currentZoom = editor.getZoomLevel()
      const newZoom = Math.min(Math.max(currentZoom * zoomDelta, 0.003125), 20.0)
      zoomAtClientPoint(e.clientX, e.clientY, newZoom)
    }

    const preventGesture = (e: Event) => {
      e.preventDefault()
    }

    // Attach to window in CAPTURE phase so it intercepts before any UI element can let it bubble or miss it
    window.addEventListener('wheel', handleWheel, { passive: false, capture: true })
    window.addEventListener('gesturestart', preventGesture, { passive: false, capture: true })
    window.addEventListener('gesturechange', preventGesture, { passive: false, capture: true })
    window.addEventListener('gestureend', preventGesture, { passive: false, capture: true })

    return () => {
      window.removeEventListener('wheel', handleWheel, { capture: true })
      window.removeEventListener('gesturestart', preventGesture, { capture: true })
      window.removeEventListener('gesturechange', preventGesture, { capture: true })
      window.removeEventListener('gestureend', preventGesture, { capture: true })
    }
  }, [editor])

  // Comprehensive Keyboard Shortcuts (Ctrl+Z undo, Ctrl+Y redo, Del, Duplicate, Select All, Tools, Zoom)
  useEffect(() => {
    if (!editor) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // If user is actively typing in a standard HTML input, textarea, or contentEditable element,
      // allow default text typing and let browser handle native typing undo/cut/copy/paste
      const activeEl = document.activeElement as HTMLElement | null
      const isHtmlTextInput = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')
      if (isHtmlTextInput) {
        // Allow native typing, undo, redo, copy, paste, select all inside HTML inputs/textareas (including table cells)
        if (e.key === 'Escape') {
          activeEl.blur()
        }
        return
      }

      const isInput = activeEl && (
        activeEl.getAttribute('contenteditable') === 'true' ||
        activeEl.closest('.ProseMirror') !== null
      )

      const isCtrlOrCmd = e.ctrlKey || e.metaKey

      // 1. UNDO: Ctrl+Z / Cmd+Z (without Shift)
      if (isCtrlOrCmd && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        if (isInput && !activeEl?.closest('.parchment-canvas-wrapper')) {
          return // inside dashboard search or title bar input, allow native input undo
        }
        e.preventDefault()
        e.stopPropagation()
        if (editor.getEditingShapeId()) {
          editor.setEditingShape(null)
        }
        editor.undo()
        return
      }

      // 2. REDO: Ctrl+Y / Cmd+Y or Ctrl+Shift+Z / Cmd+Shift+Z
      if (
        (isCtrlOrCmd && (e.key === 'y' || e.key === 'Y')) ||
        (isCtrlOrCmd && e.shiftKey && (e.key === 'z' || e.key === 'Z'))
      ) {
        if (isInput && !activeEl?.closest('.parchment-canvas-wrapper')) {
          return
        }
        e.preventDefault()
        e.stopPropagation()
        if (editor.getEditingShapeId()) {
          editor.setEditingShape(null)
        }
        editor.redo()
        return
      }

      // 3. DELETE / BACKSPACE: Delete selected shapes
      if ((e.key === 'Delete' || e.key === 'Backspace') && !isInput) {
        const selected = editor.getSelectedShapeIds()
        if (selected.length > 0) {
          e.preventDefault()
          e.stopPropagation()
          editor.markHistoryStoppingPoint('delete')
          editor.deleteShapes(selected)
        }
        return
      }

      // 4. DUPLICATE: Ctrl+D / Cmd+D
      if (isCtrlOrCmd && (e.key === 'd' || e.key === 'D') && !isInput) {
        const selected = editor.getSelectedShapeIds()
        if (selected.length > 0) {
          e.preventDefault()
          e.stopPropagation()
          editor.markHistoryStoppingPoint('duplicate')
          editor.duplicateShapes(selected, { x: 24, y: 24 })
        }
        return
      }

      // 5. COPY: Ctrl+C / Cmd+C (Smart Copy: image as PNG, link as text URL, shapes as editable vector)
      if (isCtrlOrCmd && !e.shiftKey && (e.key === 'c' || e.key === 'C')) {
        if (isInput || editor.getEditingShapeId() !== null) {
          return // Allow native text copy in inputs and inline shape editing
        }
        if (editor.getSelectedShapeIds().length > 0) {
          e.preventDefault()
          e.stopPropagation()
          smartCopySelection(editor, 'auto').then((res) => {
            if (res.success) triggerParchmentToast(res.message, res.icon)
          })
          return
        }
      }

      // 6. COPY AS IMAGE: Ctrl+Shift+C / Cmd+Shift+C
      if (isCtrlOrCmd && e.shiftKey && (e.key === 'c' || e.key === 'C')) {
        if (isInput) return
        if (editor.getSelectedShapeIds().length > 0) {
          e.preventDefault()
          e.stopPropagation()
          smartCopySelection(editor, 'image').then((res) => {
            if (res.success) triggerParchmentToast(res.message, res.icon)
          })
          return
        }
      }

      // 5. SELECT ALL: Ctrl+A / Cmd+A
      if (isCtrlOrCmd && (e.key === 'a' || e.key === 'A') && !isInput) {
        e.preventDefault()
        e.stopPropagation()
        editor.selectAll()
        return
      }

      // 6. GROUP / UNGROUP: Ctrl+G / Ctrl+Shift+G
      if (isCtrlOrCmd && (e.key === 'g' || e.key === 'G') && !isInput) {
        const selected = editor.getSelectedShapeIds()
        if (selected.length > 0) {
          e.preventDefault()
          e.stopPropagation()
          editor.markHistoryStoppingPoint('group')
          if (e.shiftKey) {
            editor.ungroupShapes(selected)
          } else {
            editor.groupShapes(selected)
          }
        }
        return
      }

      // 7. LAYERING: ] (bring forward / front) and [ (send backward / back)
      if ((e.key === ']' || e.key === '[') && !isInput) {
        const selected = editor.getSelectedShapeIds()
        if (selected.length > 0) {
          e.preventDefault()
          e.stopPropagation()
          if (e.key === ']') {
            if (isCtrlOrCmd || e.shiftKey) {
              editor.bringToFront(selected)
            } else {
              editor.bringForward(selected)
            }
          } else {
            if (isCtrlOrCmd || e.shiftKey) {
              editor.sendToBack(selected)
            } else {
              editor.sendBackward(selected)
            }
          }
        }
        return
      }

      // 8. ZOOM SHORTCUTS: Ctrl+=, Ctrl+-, Ctrl+0 (Fit), Ctrl+1 (100%)
      if (isCtrlOrCmd && (e.key === '=' || e.key === '+')) {
        e.preventDefault()
        editor.zoomIn(undefined, { animation: { duration: 150 } })
        return
      }
      if (isCtrlOrCmd && (e.key === '-' || e.key === '_')) {
        e.preventDefault()
        editor.zoomOut(undefined, { animation: { duration: 150 } })
        return
      }
      if (isCtrlOrCmd && (e.key === '0' || (e.shiftKey && e.key === '1'))) {
        e.preventDefault()
        editor.zoomToFit({ animation: { duration: 250 } })
        return
      }
      if (isCtrlOrCmd && e.key === '1') {
        e.preventDefault()
        editor.resetZoom(undefined, { animation: { duration: 200 } })
        return
      }

      // 8b. COPY SELECTION OR BOARD AS MARKDOWN: Cmd+Shift+M / Ctrl+Shift+M
      if (isCtrlOrCmd && e.shiftKey && (e.key === 'm' || e.key === 'M')) {
        if (!isDashboardViewRef.current && editor) {
          e.preventDefault()
          const selectionOnly = editor.getSelectedShapeIds().length > 0
          void copyBoardAsMarkdown(editor, boardMetaRef.current.title || title, { selectionOnly }).then((res) => {
            triggerParchmentToast(
              res.ok
                ? `Copied ${res.scope === 'selection' ? 'selection' : 'board'} as Markdown (${res.itemCount} items)`
                : 'Could not copy Markdown to clipboard',
              res.ok ? '📋' : '⚠️'
            )
          })
          return
        }
      }

      // 9. ESCAPE: Exit toolbox modes (Laser, Calipers), shape editing, close panels, or deselect
      if (e.key === 'Escape') {
        if (activeToolboxTool) {
          setActiveToolboxTool(null)
          editor.setCurrentTool('select')
          return
        }
        if (editor.getEditingShapeId()) {
          editor.setEditingShape(null)
          return
        }
        if (editor.getSelectedShapeIds().length > 0) {
          editor.selectNone()
          editor.setCurrentTool('select')
          return
        }
      }

      // If typing in any input or shape, do not trigger single-key tool switches
      if (isInput || isCtrlOrCmd || e.altKey) {
        return
      }

      // 10. SINGLE-KEY TOOL SWITCHES & CREATION
      if (e.key === 'v' || e.key === 'V') {
        if (activeToolboxTool) setActiveToolboxTool(null)
        editor.setCurrentTool('select')
      } else if (e.key === 'h' || e.key === 'H') {
        if (activeToolboxTool) setActiveToolboxTool(null)
        editor.setCurrentTool('hand')
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'd' || e.key === 'D') {
        if (activeToolboxTool) setActiveToolboxTool(null)
        editor.setCurrentTool('draw')
      } else if (e.key === 'e' || e.key === 'E') {
        if (activeToolboxTool) setActiveToolboxTool(null)
        editor.setCurrentTool('eraser')
      } else if (e.key === 'r' || e.key === 'R') {
        if (activeToolboxTool) setActiveToolboxTool(null)
        editor.setCurrentTool('geo')
      } else if (e.key === 't' || e.key === 'T') {
        if (activeToolboxTool) setActiveToolboxTool(null)
        editor.setCurrentTool('text')
      } else if (e.key === 'l' || e.key === 'L' || e.key === 'a' || e.key === 'A') {
        editor.setCurrentTool('arrow')
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        editor.markHistoryStoppingPoint('create-note')
        const center = editor.getViewportPageBounds().center
        const id = createShapeId()
        editor.createShapes([
          {
            id: id as any,
            type: 'note',
            x: center.x - 80,
            y: center.y - 80,
            props: {
              color: 'yellow',
              richText: toRichText(''),
              size: 'm',
              font: 'sans',
            },
            meta: {
              fontFamily: "'Inter', sans-serif",
            },
          },
        ])
        editor.bringToFront([id])
        editor.setCurrentTool('select')
        editor.select(id)
        editor.setEditingShape(id)
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        editor.markHistoryStoppingPoint('create-frame')
        const center = editor.getViewportPageBounds().center
        const id = createShapeId()
        editor.createShapes([
          {
            id: id as any,
            type: 'frame',
            x: center.x - 250,
            y: center.y - 170,
            props: {
              w: 500,
              h: 340,
              name: 'Section',
            },
          },
        ])
        editor.sendToBack([id])
        editor.setCurrentTool('select')
        editor.select(id)
      }
    }

    window.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true })
  }, [editor, activeToolboxTool])

  // Contextual double-click behavior
  const handleDoubleClick = (e: React.MouseEvent) => {
    if (!editor) return
    const target = e.target as HTMLElement
    if (
      target.closest('.miro-toolbar') ||
      target.closest('.miro-topbar') ||
      target.closest('.miro-context-toolbar') ||
      target.closest('.miro-zoombar-container') ||
      target.closest('.miro-stickers-panel') ||
      target.closest('.parchment-dashboard-container')
    ) {
      return
    }

    if (editor.getEditingShapeId()) return

    const pagePt = editor.screenToPage({ x: e.clientX, y: e.clientY })
    const shapeAtPt = editor.getShapeAtPoint(pagePt, { hitInside: true, margin: 4 })

    if (shapeAtPt) {
      // Shape hit: select and enter text editing mode!
      editor.select(shapeAtPt.id)
      if (editor.getShapeUtil(shapeAtPt).canEdit(shapeAtPt)) {
        editor.setEditingShape(shapeAtPt.id)
      }
      return
    }

    // Only if clicking on blank canvas, spawn sticky note in previously selected color & enter editing mode
    e.stopPropagation()
    spawnStickyNoteAtPoint(editor, pagePt)
  }

  // Unified drop processor for stickers, emojis, photos, GIFs, URLs, and files
  const processDropPayload = async (clientX: number, clientY: number, dataTransfer: DataTransfer) => {
    if (!editor) return

    const now = Date.now()
    if (now - lastDropTimeRef.current < 250) {
      return
    }
    lastDropTimeRef.current = now

    const pagePt = editor.screenToPage({ x: clientX, y: clientY })

    // 1. Tool or Sticker or Emoji or Image dragged from Parchment Panels
    const parchmentData = dataTransfer.getData('application/parchment-tool')
    const plainText = dataTransfer.getData('text/plain')?.trim()
    const rawData = parchmentData || plainText

    if (rawData) {
      try {
        const parsed = JSON.parse(rawData)
        if (parsed && parsed.type) {
          if (parsed.type === 'note') {
            const id = createShapeId()
            const colorName = parsed.color || 'yellow'
            const exactHex = resolveMiroExactColor(colorName)
            const textColor = getContrastTextColor(exactHex)
            const tldrawCol = mapMiroColorToTldraw(exactHex)
            editor.run(() => {
              editor.createShapes([
                {
                  id: id as any,
                  type: 'note',
                  x: pagePt.x - 100,
                  y: pagePt.y - 100,
                  props: {
                    color: tldrawCol as any,
                    richText: toRichText(''),
                    size: 'm',
                    font: 'sans',
                  },
                  meta: {
                    fillColor: exactHex,
                    textColor: textColor,
                    fontFamily: "'Inter', sans-serif",
                  },
                },
              ])
              editor.bringToFront([id])
              enforceBoardLayerOrder(editor)
              editor.setCurrentTool('select')
              editor.select(id)
            })
            return
          } else if (parsed.type === 'geo') {
            const id = createShapeId()
            editor.run(() => {
              editor.createShapes([
                {
                  id: id as any,
                  type: 'geo',
                  x: pagePt.x - 90,
                  y: pagePt.y - 60,
                  props: {
                    geo: parsed.geo || 'rectangle',
                    w: 180,
                    h: 120,
                    richText: toRichText(''),
                    color: 'black',
                    fill: 'semi',
                  },
                },
              ])
              editor.bringToFront([id])
              enforceBoardLayerOrder(editor)
              editor.setCurrentTool('select')
              editor.select(id)
            })
            return
          } else if (parsed.type === 'frame') {
            const id = createShapeId()
            editor.run(() => {
              editor.createShapes([
                {
                  id: id as any,
                  type: 'frame',
                  x: pagePt.x - 200,
                  y: pagePt.y - 150,
                  props: {
                    w: 400,
                    h: 300,
                    name: 'Section',
                  },
                },
              ])
              editor.sendToBack([id])
              editor.setCurrentTool('select')
              editor.select(id)
            })
            return
          } else if (parsed.type === 'sticker') {
            const assetId = AssetRecordType.createId()
            const shapeId = createShapeId()
            editor.run(() => {
              editor.createAssets([
                {
                  id: assetId as any,
                  type: 'image',
                  typeName: 'asset',
                  props: {
                    name: parsed.name || 'Sticker',
                    src: parsed.svg,
                    w: 120,
                    h: 120,
                    mimeType: 'image/svg+xml',
                    isAnimated: false,
                  },
                  meta: {},
                },
              ])
              editor.createShapes([
                {
                  id: shapeId as any,
                  type: 'image',
                  x: pagePt.x - 60,
                  y: pagePt.y - 60,
                  props: {
                    assetId: assetId as any,
                    w: 120,
                    h: 120,
                  },
                  meta: {
                    name: parsed.name || 'Sticker',
                    originalSrc: parsed.svg,
                    stillSrc: parsed.svg,
                    ...(parsed.strokeColor ? { strokeColor: parsed.strokeColor } : {}),
                  },
                },
              ])
              editor.bringToFront([shapeId])
              enforceBoardLayerOrder(editor)
              editor.setCurrentTool('select')
              editor.select(shapeId)
            })
            if (parsed.iconifyId) {
              fetchIconifySvgDataUrl(parsed.iconifyId, parsed.strokeColor || '#1c1917').then((dataUrl) => {
                if (dataUrl && dataUrl.startsWith('data:image/svg+xml') && editor) {
                  editor.updateAssets([
                    {
                      id: assetId as any,
                      type: 'image',
                      props: {
                        ...editor.getAsset(assetId as any)?.props,
                        src: dataUrl,
                      },
                    },
                  ])
                }
              })
            }
            return
          } else if (parsed.type === 'emoji') {
            const emojiSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
              <text x="50" y="74" font-size="70" text-anchor="middle" font-family="'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif">${parsed.emoji}</text>
            </svg>`
            const src = `data:image/svg+xml;utf8,${encodeURIComponent(emojiSvg)}`
            const assetId = AssetRecordType.createId()
            const shapeId = createShapeId()
            editor.run(() => {
              editor.createAssets([
                {
                  id: assetId as any,
                  type: 'image',
                  typeName: 'asset',
                  props: {
                    name: `Emoji ${parsed.emoji}`,
                    src,
                    w: 90,
                    h: 90,
                    mimeType: 'image/svg+xml',
                    isAnimated: false,
                  },
                  meta: {},
                },
              ])
              editor.createShapes([
                {
                  id: shapeId as any,
                  type: 'image',
                  x: pagePt.x - 45,
                  y: pagePt.y - 45,
                  props: {
                    assetId: assetId as any,
                    w: 90,
                    h: 90,
                  },
                  meta: {
                    isEmoji: true,
                    emojiChar: parsed.emoji,
                    originalSrc: src,
                    stillSrc: src,
                  },
                },
              ])
              editor.bringToFront([shapeId])
              enforceBoardLayerOrder(editor)
              editor.setCurrentTool('select')
              editor.select(shapeId)
            })
            return
          } else if (parsed.type === 'image' || parsed.type === 'gif') {
            const assetId = AssetRecordType.createId()
            const shapeId = createShapeId()
            const w = parsed.w || 360
            const h = parsed.h || 260
            const isGif = parsed.type === 'gif' || parsed.isGif === true
            editor.run(() => {
              editor.createAssets([
                {
                  id: assetId as any,
                  type: 'image',
                  typeName: 'asset',
                  props: {
                    name: parsed.name || (isGif ? 'Animated GIF' : 'Photo'),
                    src: parsed.src,
                    w,
                    h,
                    mimeType: isGif ? 'image/gif' : 'image/jpeg',
                    isAnimated: isGif,
                  },
                  meta: {},
                },
              ])
              editor.createShapes([
                {
                  id: shapeId as any,
                  type: 'image',
                  x: pagePt.x - w / 2,
                  y: pagePt.y - h / 2,
                  props: {
                    assetId: assetId as any,
                    w,
                    h,
                  },
                  meta: {
                    isGif,
                    isPlaying: true,
                    originalSrc: parsed.src,
                    stillSrc: parsed.thumbnail || parsed.still || parsed.src,
                    ...(parsed.isEmoji ? { isEmoji: true } : {}),
                    ...(parsed.emojiChar ? { emojiChar: parsed.emojiChar } : {}),
                    ...(parsed.gifSource ? { gifSource: parsed.gifSource } : {}),
                  },
                },
              ])
              editor.bringToFront([shapeId])
              enforceBoardLayerOrder(editor)
              editor.setCurrentTool('select')
              editor.select(shapeId)
            })

            // Convert dropped image/gif to offline Data URL and generate still frame
            urlToOfflineDataUrl(parsed.src).then(async (dataUrl) => {
              if (!editor) return
              const isOfflineGif = dataUrl && dataUrl.startsWith('data:image/gif')
              const srcToUse = isOfflineGif ? dataUrl : parsed.src

              if (isOfflineGif || (!isGif && dataUrl && dataUrl.startsWith('data:'))) {
                editor.updateAssets([
                  {
                    id: assetId as any,
                    type: 'image',
                    props: {
                      ...editor.getAsset(assetId as any)?.props,
                      src: dataUrl,
                    },
                  },
                ])
              }
              if (isGif) {
                const stillSrc = await getGifStillFrame(parsed.src)
                editor.updateShape({
                  id: shapeId as any,
                  type: 'image',
                  meta: {
                    ...editor.getShape(shapeId as any)?.meta,
                    stillSrc: stillSrc || parsed.thumbnail || parsed.src,
                    originalSrc: srcToUse,
                    isGif: true,
                    isPlaying: true,
                  },
                })
              }
            })
            return
          } else if (parsed.type === 'brand') {
            const assetId = AssetRecordType.createId()
            const shapeId = createShapeId()
            const w = parsed.w || 120
            const h = parsed.h || 120
            const src = parsed.src || parsed.brand?.logoUrl || parsed.logoUrl || ''
            const fallbackSrc = parsed.fallbackSrc || ''
            const name = parsed.name || parsed.brand?.name || 'Brand Logo'
            const domain = parsed.domain || parsed.brand?.domain || ''
            const isVector = src.includes('cdn.simpleicons.org') || src.startsWith('data:image/svg+xml')
            editor.createAssets([
              {
                id: assetId as any,
                type: 'image',
                typeName: 'asset',
                props: {
                  name,
                  src,
                  w,
                  h,
                  mimeType: isVector ? 'image/svg+xml' : 'image/png',
                  isAnimated: false,
                },
                meta: {},
              },
            ])
            editor.createShapes([
              {
                id: shapeId as any,
                type: 'image',
                x: pagePt.x - w / 2,
                y: pagePt.y - h / 2,
                props: {
                  assetId: assetId as any,
                  w,
                  h,
                },
                meta: {
                  brandName: name,
                  brandDomain: domain,
                  source: isVector ? 'simpleicons' : 'brandfetch',
                  originalSrc: src,
                  stillSrc: src,
                },
              },
            ])
            editor.bringToFront([shapeId])
            enforceBoardLayerOrder(editor)
            editor.select(shapeId)

            if (src) {
              urlToOfflineDataUrl(src).then(async (dataUrl) => {
                if (!editor) return
                let resolved = dataUrl
                if ((!resolved || !resolved.startsWith('data:')) && fallbackSrc && fallbackSrc !== src) {
                  resolved = await urlToOfflineDataUrl(fallbackSrc)
                }
                if (resolved && resolved.startsWith('data:')) {
                  const mimeType = resolved.startsWith('data:image/svg+xml') ? 'image/svg+xml' : 'image/png'
                  editor.updateAssets([
                    {
                      id: assetId as any,
                      type: 'image',
                      props: {
                        ...editor.getAsset(assetId as any)?.props,
                        src: resolved,
                        mimeType,
                      },
                    },
                  ])
                }
              })
            }
            return
          }
        }
      } catch {}
    }

    // 1b. Check if plainText is a standalone Emoji character
    if (plainText && plainText.length <= 8 && /\p{Extended_Pictographic}/u.test(plainText)) {
      const emoji = plainText.trim()
      const emojiSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
        <text x="50" y="74" font-size="70" text-anchor="middle" font-family="'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif">${emoji}</text>
      </svg>`
      const src = `data:image/svg+xml;utf8,${encodeURIComponent(emojiSvg)}`
      const assetId = AssetRecordType.createId()
      const shapeId = createShapeId()
      editor.createAssets([
        {
          id: assetId as any,
          type: 'image',
          typeName: 'asset',
          props: {
            name: `Emoji ${emoji}`,
            src,
            w: 90,
            h: 90,
            mimeType: 'image/svg+xml',
            isAnimated: false,
          },
          meta: {},
        },
      ])
      editor.createShapes([
        {
          id: shapeId as any,
          type: 'image',
          x: pagePt.x - 45,
          y: pagePt.y - 45,
          props: {
            assetId: assetId as any,
            w: 90,
            h: 90,
          },
        },
      ])
      editor.bringToFront([shapeId])
      enforceBoardLayerOrder(editor)
      editor.select(shapeId)
      return
    }

    // 2. URL dropped onto canvas (Direct Image / GIF URL vs Webpage bookmark)
    const droppedUrl = dataTransfer.getData('text/uri-list') || plainText
    if (droppedUrl && isValidUrl(droppedUrl)) {
      const isDirectImg =
        /\.(jpe?g|png|gif|webp|svg)($|\?)/i.test(droppedUrl) ||
        droppedUrl.includes('giphy.com') ||
        droppedUrl.includes('wikimedia.org/wikipedia/commons') ||
        droppedUrl.includes('images.unsplash.com') ||
        droppedUrl.includes('live.staticflickr.com') ||
        droppedUrl.includes('api.openverse.org')

      if (isDirectImg) {
        const isGif =
          droppedUrl.toLowerCase().includes('.gif') ||
          droppedUrl.includes('giphy.com') ||
          droppedUrl.includes('tenor.com')
        const assetId = AssetRecordType.createId()
        const shapeId = createShapeId()
        const w = isGif ? 320 : 400
        const h = isGif ? 240 : 280
        editor.createAssets([
          {
            id: assetId as any,
            type: 'image',
            typeName: 'asset',
            props: {
              name: isGif ? 'Animated GIF' : 'Photo',
              src: droppedUrl,
              w,
              h,
              mimeType: isGif ? 'image/gif' : 'image/jpeg',
              isAnimated: isGif,
            },
            meta: {},
          },
        ])
        editor.createShapes([
          {
            id: shapeId as any,
            type: 'image',
            x: pagePt.x - w / 2,
            y: pagePt.y - h / 2,
            props: {
              assetId: assetId as any,
              w,
              h,
            },
            meta: {
              isGif,
              isPlaying: true,
              originalSrc: droppedUrl,
            },
          },
        ])
        editor.bringToFront([shapeId])
        enforceBoardLayerOrder(editor)
        editor.select(shapeId)

        // Convert dropped URL to offline Data URL and generate still frame
        urlToOfflineDataUrl(droppedUrl).then(async (dataUrl) => {
          if (!editor) return
          const isOfflineGif = dataUrl && dataUrl.startsWith('data:image/gif')
          const srcToUse = isOfflineGif ? dataUrl : droppedUrl

          if (isOfflineGif || (!isGif && dataUrl && dataUrl.startsWith('data:'))) {
            editor.updateAssets([
              {
                id: assetId as any,
                type: 'image',
                props: {
                  ...editor.getAsset(assetId as any)?.props,
                  src: dataUrl,
                },
              },
            ])
          }
          if (isGif) {
            const stillSrc = await getGifStillFrame(droppedUrl)
            editor.updateShape({
              id: shapeId as any,
              type: 'image',
              meta: {
                ...editor.getShape(shapeId as any)?.meta,
                stillSrc: stillSrc || droppedUrl,
                originalSrc: srcToUse,
                isGif: true,
                isPlaying: true,
              },
            })
          }
        })
        return
      }

      // Non-image URL: create bookmark card
      try {
        const meta = await resolveLinkMetadata(droppedUrl)
        const assetId = AssetRecordType.createId()
        editor.createAssets([
          {
            id: assetId as any,
            type: 'bookmark',
            typeName: 'asset',
            props: {
              title: meta.title,
              description: meta.description,
              image: meta.image,
              favicon: meta.favicon,
              src: meta.url,
            },
            meta: {
              domain: meta.domain,
            },
          },
        ])

        const shapeId = createShapeId()
        editor.createShapes([
          {
            id: shapeId as any,
            type: 'bookmark',
            x: pagePt.x - 170,
            y: pagePt.y - 175,
            props: {
              assetId: assetId as any,
              url: meta.url,
              w: 340,
              h: 300,
            },
            meta: meta.isVideo ? { isVideo: true } : {},
          },
        ])
        editor.bringToFront([shapeId])
        enforceBoardLayerOrder(editor)
        editor.select(shapeId)
        return
      } catch (err) {
        console.warn('Failed resolving dropped URL:', err)
      }
    }

    // 3. Local files dragged from Windows Explorer
    if (dataTransfer.files && dataTransfer.files.length > 0) {
      const file = dataTransfer.files[0]
      if (file.name.endsWith('.parchment') || file.name.endsWith('.json')) {
        const curSpace = boardMetaRef.current.space || 'Personal'
        const loadedTitle = await loadBoardFromFile(file, editor, curSpace)
        setTitle(loadedTitle)
        boardMetaRef.current = { title: loadedTitle, space: curSpace }
        hasUnsavedLocalEditsRef.current = false
        emitSaveState('saved')
      } else if (file.type.startsWith('image/')) {
        const reader = new FileReader()
        reader.onload = () => {
          const src = reader.result as string
          const img = new window.Image()
          img.onload = () => {
            const assetId = AssetRecordType.createId()
            const shapeId = createShapeId()
            const maxDim = 600
            let w = img.width || 400
            let h = img.height || 300
            if (w > maxDim || h > maxDim) {
              if (w > h) {
                h = Math.round((h / w) * maxDim)
                w = maxDim
              } else {
                w = Math.round((w / h) * maxDim)
                h = maxDim
              }
            }

            editor.createAssets([
              {
                id: assetId as any,
                type: 'image',
                typeName: 'asset',
                props: {
                  name: file.name,
                  src,
                  w,
                  h,
                  mimeType: file.type,
                  isAnimated: false,
                },
                meta: {},
              },
            ])

            editor.createShapes([
              {
                id: shapeId as any,
                type: 'image',
                x: pagePt.x - w / 2,
                y: pagePt.y - h / 2,
                props: {
                  assetId: assetId as any,
                  w,
                  h,
                },
              },
            ])
            editor.bringToFront([shapeId])
            enforceBoardLayerOrder(editor)
            editor.select(shapeId)
          }
          img.src = src
        }
        reader.readAsDataURL(file)
      }
    }
  }

  // Window-level capture listeners so drops on any element of canvas work reliably
  useEffect(() => {
    if (!editor) return

    const handleWindowDragOver = (e: DragEvent) => {
      const wrapper = document.querySelector('.parchment-canvas-wrapper')
      if (wrapper && (wrapper === e.target || wrapper.contains(e.target as Node))) {
        e.preventDefault()
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = 'copy'
        }
      }
    }

    const handleWindowDrop = (e: DragEvent) => {
      const wrapper = document.querySelector('.parchment-canvas-wrapper')
      if (wrapper && (wrapper === e.target || wrapper.contains(e.target as Node))) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        if (e.dataTransfer) {
          processDropPayload(e.clientX, e.clientY, e.dataTransfer)
        }
      }
    }

    window.addEventListener('dragover', handleWindowDragOver, { capture: true })
    window.addEventListener('drop', handleWindowDrop, { capture: true })
    return () => {
      window.removeEventListener('dragover', handleWindowDragOver, { capture: true })
      window.removeEventListener('drop', handleWindowDrop, { capture: true })
    }
  }, [editor])

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  // Dashboard board selection handler
  const handleOpenBoardFromDashboard = useCallback(async (space: string, boardTitle: string) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    boardThumbnailRef.current = null
    isBoardLoadingRef.current = true
    setTitle(boardTitle)
    boardMetaRef.current = { title: boardTitle, space }
    pushNavState({ view: 'board', space, title: boardTitle })
    setIsDashboardView(false)

    if (editor) {
      await loadBoardIntoEditor(editor, space, boardTitle)
    } else {
      pendingBoardActionRef.current = { type: 'open', space, title: boardTitle }
    }
  }, [editor, loadBoardIntoEditor, pushNavState])

  // Support Multi-Window Board Launching & Explorer .parchment double-click handoff
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const urlSpace = params.get('space') || 'Personal'
      const urlTitle = params.get('title') || params.get('board')
      if (urlTitle) {
        handleOpenBoardFromDashboard(urlSpace, urlTitle)
      }
    } catch {}
  }, [handleOpenBoardFromDashboard])

  useEffect(() => {
    let busy = false
    const checkPendingExternalOpen = async () => {
      if (busy || document.visibilityState === 'hidden') return
      busy = true
      try {
        const res = await fetch('/api/system/pending-open', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          const nextSpace = data?.pending?.space || 'Personal'
          const nextTitle = data?.pending?.title
          if (nextTitle) {
            if (
              editor &&
              !isBoardLoadingRef.current &&
              !isDashboardViewRef.current &&
              boardConflictRef.current === null &&
              hasUnsavedLocalEditsRef.current
            ) {
              const curTitle = boardMetaRef.current.title
              const curSpace = boardMetaRef.current.space || 'Personal'
              if (curTitle) {
                await flushSaveBoard(editor, curSpace, curTitle)
              }
            }
            await handleOpenBoardFromDashboard(nextSpace, nextTitle)
          }
        }
      } catch {
        // Offline / browser-only mode without backend endpoint
      } finally {
        busy = false
      }
    }

    const onWindowFocus = () => {
      void checkPendingExternalOpen()
    }
    window.addEventListener('focus', onWindowFocus)
    const timer = window.setInterval(() => {
      void checkPendingExternalOpen()
    }, 2500)
    return () => {
      window.removeEventListener('focus', onWindowFocus)
      window.clearInterval(timer)
    }
  }, [editor, flushSaveBoard, handleOpenBoardFromDashboard])

  // Dashboard "+ Blank board" creation handler with unique naming protection
  const handleCreateBlankBoardFromDashboard = useCallback(async (_space: string) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    boardThumbnailRef.current = null
    isBoardLoadingRef.current = true
    const uniqueTitle = await getUniqueBoardTitle(_space, 'Untitled Parchment')
    releaseActiveLeaseIfAny(_space, uniqueTitle)
    boardRevisionRef.current = null
    hasUnsavedLocalEditsRef.current = false
    setConflictSafe(null)
    setTitle(uniqueTitle)
    boardMetaRef.current = { title: uniqueTitle, space: _space }
    setBoardBackground('warm-paper', true)
    pushNavState({ view: 'board', space: _space, title: uniqueTitle })
    setIsDashboardView(false)

    if (editor) {
      const currentIds = Array.from(editor.getCurrentPageShapeIds())
      if (currentIds.length) {
        editor.deleteShapes(currentIds)
      }
      editor.setCamera({ x: 0, y: 0, z: 1 })
      isBoardLoadingRef.current = false
      void flushSaveBoard(editor, _space, uniqueTitle)
    } else {
      pendingBoardActionRef.current = { type: 'blank', space: _space, title: uniqueTitle }
    }
  }, [editor, flushSaveBoard, pushNavState, releaseActiveLeaseIfAny, setConflictSafe])

  // Dashboard "Create Board from Template" handler
  const handleCreateBoardFromTemplate = useCallback(async (space: string, templateId: string) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    boardThumbnailRef.current = null
    isBoardLoadingRef.current = true

    const tpl = DESIGNER_TEMPLATES.find((t) => t.id === templateId) || DESIGNER_TEMPLATES[0]
    const baseTitle = tpl.defaultBoardTitle || 'Template Board'
    const uniqueTitle = await getUniqueBoardTitle(space, baseTitle)
    releaseActiveLeaseIfAny(space, uniqueTitle)
    boardRevisionRef.current = null
    hasUnsavedLocalEditsRef.current = false
    setConflictSafe(null)

    setTitle(uniqueTitle)
    boardMetaRef.current = { title: uniqueTitle, space }
    setBoardBackground('warm-paper', true)
    pushNavState({ view: 'board', space, title: uniqueTitle })
    setIsDashboardView(false)

    const shapes = tpl.generateShapes(0, 0)

    if (editor) {
      editor.run(() => {
        const currentIds = Array.from(editor.getCurrentPageShapeIds())
        if (currentIds.length) {
          editor.deleteShapes(currentIds)
        }
        editor.setCamera({ x: 0, y: 0, z: 1 })
        editor.createShapes(shapes)
        enforceBoardLayerOrder(editor)
        editor.zoomToFit({ animation: { duration: 0 } })
      })
      isBoardLoadingRef.current = false
      void flushSaveBoard(editor, space, uniqueTitle, true)
    } else {
      pendingBoardActionRef.current = {
        type: 'template',
        space,
        title: uniqueTitle,
        shapes,
      }
    }
  }, [editor, flushSaveBoard, pushNavState, releaseActiveLeaseIfAny, setConflictSafe])

  // Go to dashboard handler with instant UI navigation and background flush save
  const handleGoToDashboard = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const curTitle = boardMetaRef.current.title
    const curSpace = boardMetaRef.current.space || 'Personal'
    const curEditor = editor
    const canSave =
      curEditor &&
      !isBoardLoadingRef.current &&
      curTitle &&
      boardConflictRef.current === null &&
      (curEditor.getCurrentPageShapes().length > 0 || !/^Untitled (Parchment|Board)( \d+)?$/i.test(curTitle))

    if (canSave && curEditor) {
      let freshThumb = boardThumbnailRef.current
      try {
        if (!freshThumb) {
          freshThumb = await generateBoardThumbnail(curEditor)
          if (freshThumb) boardThumbnailRef.current = freshThumb
        }
      } catch {}

      flushSaveBoard(curEditor, curSpace, curTitle, true)
        .catch(() => false)
        .finally(() => {
          releaseActiveLeaseIfAny()
          boardRevisionRef.current = null
          hasUnsavedLocalEditsRef.current = false
          setConflictSafe(null)
        })

      // Dispatch live thumbnail update event to dashboard immediately
      if (freshThumb) {
        window.dispatchEvent(
          new CustomEvent('parchment:board-thumbnail-updated', {
            detail: { space: curSpace, title: curTitle, thumbnail: freshThumb },
          })
        )
      }

      // Show feedback on returning to dashboard
      window.dispatchEvent(
        new CustomEvent('parchment:toast', {
          detail: { text: `Saved "${curTitle}" safely`, icon: '✔' },
        })
      )
    } else {
      releaseActiveLeaseIfAny()
      boardRevisionRef.current = null
      hasUnsavedLocalEditsRef.current = false
      setConflictSafe(null)
      emitSaveState('saved')
    }

    pushNavState({ view: 'dashboard', space: curSpace })
    setIsDashboardView(true)
  }, [editor, flushSaveBoard, pushNavState, releaseActiveLeaseIfAny, setConflictSafe])

  // Navigation handlers for mouse Back (button 3) and Forward (button 4)
  const navigateBack = useCallback(() => {
    if (!isDashboardViewRef.current) {
      handleGoToDashboard()
      return
    }
    if (navIndexRef.current > 0) {
      navIndexRef.current--
      const prev = navHistoryRef.current[navIndexRef.current]
      if (prev) {
        if (prev.view === 'dashboard') {
          setActiveDashboardFolder(prev.space)
        } else if (prev.view === 'board' && prev.title) {
          handleOpenBoardFromDashboard(prev.space, prev.title)
        }
      }
    }
  }, [handleGoToDashboard, handleOpenBoardFromDashboard])

  const navigateForward = useCallback(() => {
    if (navIndexRef.current < navHistoryRef.current.length - 1) {
      navIndexRef.current++
      const next = navHistoryRef.current[navIndexRef.current]
      if (next) {
        if (next.view === 'board' && next.title) {
          handleOpenBoardFromDashboard(next.space, next.title)
        } else if (next.view === 'dashboard') {
          setIsDashboardView(true)
          setActiveDashboardFolder(next.space)
        }
      }
    }
  }, [handleOpenBoardFromDashboard])

  useEffect(() => {
    let lastNavTime = 0
    const handleMouseAux = (e: MouseEvent | PointerEvent) => {
      // 3: Browser Back button (XBUTTON1), 4: Browser Forward button (XBUTTON2)
      if (e.button === 3 || e.button === 4) {
        e.preventDefault()
        e.stopPropagation()
        const now = Date.now()
        if (now - lastNavTime < 250) return
        lastNavTime = now

        if (e.button === 3) {
          navigateBack()
        } else if (e.button === 4) {
          navigateForward()
        }
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      // macOS Cmd+, opens Settings natively
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault()
        setIsSettingsOpen(true)
        return
      }
      if ((e.altKey && e.key === 'ArrowLeft') || (e.metaKey && (e.key === '[' || e.key === 'ArrowLeft'))) {
        e.preventDefault()
        navigateBack()
      } else if ((e.altKey && e.key === 'ArrowRight') || (e.metaKey && (e.key === ']' || e.key === 'ArrowRight'))) {
        e.preventDefault()
        navigateForward()
      }
    }

    const handlePopState = (e: PopStateEvent) => {
      e.preventDefault()
      navigateBack()
    }

    window.addEventListener('pointerup', handleMouseAux, { capture: true })
    window.addEventListener('mouseup', handleMouseAux, { capture: true })
    window.addEventListener('auxclick', handleMouseAux, { capture: true })
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('pointerup', handleMouseAux, { capture: true })
      window.removeEventListener('mouseup', handleMouseAux, { capture: true })
      window.removeEventListener('auxclick', handleMouseAux, { capture: true })
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [navigateBack, navigateForward])

  // Title change handler with atomic rename (prevents duplicate files) and lease/revision transfer
  const handleTitleChange = (newTitle: string) => {
    const curSpace = boardMetaRef.current.space || 'Personal'
    const prevSavedTitle = activeLeaseBoardRef.current?.title || boardMetaRef.current.title
    setTitle(newTitle)
    document.title = newTitle ? `${newTitle} • Parchment` : 'Parchment'
    boardMetaRef.current.title = newTitle
    hasUnsavedLocalEditsRef.current = true
    if (editor && newTitle.trim()) {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = window.setTimeout(async () => {
        const trimmedTitle = newTitle.trim()
        if (!trimmedTitle) return
        if (prevSavedTitle && prevSavedTitle !== trimmedTitle) {
          try {
            const renameRes = await fetch('/api/boards/rename', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ space: curSpace, oldTitle: prevSavedTitle, newTitle: trimmedTitle }),
            })
            if (renameRes.ok) {
              const rData = await renameRes.json().catch(() => ({}))
              if (rData.revision) boardRevisionRef.current = rData.revision
              if (activeLeaseBoardRef.current) {
                activeLeaseBoardRef.current = { space: curSpace, title: trimmedTitle }
              }
            }
          } catch {}
        }
        if (activeLeaseBoardRef.current?.title !== trimmedTitle) {
          releaseActiveLeaseIfAny(curSpace, trimmedTitle)
          boardRevisionRef.current = null
          setConflictSafe(null)
          const lease = await acquireBoardLease(curSpace, trimmedTitle)
          if (lease.serverAvailable && !lease.granted) {
            setConflictSafe({
              kind: 'lease_held',
              holderId: lease.holderId || 'another Parchment window',
            })
            return
          }
          if (lease.granted) {
            activeLeaseBoardRef.current = { space: curSpace, title: trimmedTitle }
          }
        }
        await flushSaveBoard(editor, curSpace, trimmedTitle)
      }, 500)
    }
  }

  return (
    <div className="parchment-container">
      <WindowControls
        mode={isDashboardView ? 'dashboard' : 'canvas'}
        editor={editor}
        title={title}
        onTitleChange={handleTitleChange}
        onGoToDashboard={handleGoToDashboard}
      />
      {/* 1. Dashboard View Overlay (Active by default on launch) */}
      {isDashboardView && (
        <ParchmentDashboard
          onOpenBoard={handleOpenBoardFromDashboard}
          onCreateBlankBoard={handleCreateBlankBoardFromDashboard}
          onCreateBoardFromTemplate={handleCreateBoardFromTemplate}
          initialFolder={activeDashboardFolder}
          onFolderChange={(f) => {
            setActiveDashboardFolder(f)
            pushNavState({ view: 'dashboard', space: f })
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      )}

      {/* Main Canvas Engine */}
      <div
        className="parchment-canvas-wrapper"
        onDragOver={handleDragOver}
        onDoubleClick={handleDoubleClick}
        style={{
          visibility: isDashboardView ? 'hidden' : 'visible',
          pointerEvents: isDashboardView ? 'none' : 'all',
          position: isDashboardView ? 'absolute' : undefined,
          inset: isDashboardView ? 0 : undefined,
          zIndex: isDashboardView ? -1 : undefined,
        }}
      >
        <Tldraw
          hideUi={true}
          shapeUtils={parchmentCustomShapeUtils}
          onMount={handleMount}
          autoFocus={!isDashboardView}
          components={tldrawComponents}
          cameraOptions={cameraOptions}
        />
      </div>

      {!isDashboardView && (
        <>
          {/* Top Bar with Parchment Brand & Navigation */}
          <MiroTopBar
            editor={editor}
            title={title}
            onTitleChange={handleTitleChange}
            onOpenImporter={() => setIsImporterOpen(true)}
            onGoToDashboard={handleGoToDashboard}
            onOpenSettings={() => setIsSettingsOpen(true)}
            isTimerOpen={isTimerOpen}
            onToggleTimer={() => setIsTimerOpen(!isTimerOpen)}
            isTimerRunning={isTimerRunning}
            timerRemainingSeconds={timerRemainingSeconds}
          />

          {/* Miro Timer & Music Widget */}
          <MiroTimer
            editor={editor}
            isOpen={isTimerOpen}
            onClose={() => setIsTimerOpen(false)}
            onRunningChange={(running, remainingSecs) => {
              setIsTimerRunning(running)
              setTimerRemainingSeconds(remainingSecs)
            }}
          />

          {/* Vertical Floating Creation Toolbar with Pen Settings flyout */}
          <MiroToolbar
            editor={editor}
            onOpenTemplates={() => {
              const next = !isTemplatePickerOpen
              setIsTemplatePickerOpen(next)
              if (next) {
                setIsMediaOpen(false)
                setIsStickersOpen(false)
                setIsDiagramShapesOpen(false)
                setIsToolboxOpen(false)
                if (activeToolboxTool === 'quick_reactions') setActiveToolboxTool(null)
              }
            }}
            onToggleMedia={() => {
              setIsMediaOpen(!isMediaOpen)
              setIsStickersOpen(false)
              setIsDiagramShapesOpen(false)
              setIsToolboxOpen(false)
              setIsTemplatePickerOpen(false)
              if (activeToolboxTool === 'quick_reactions') setActiveToolboxTool(null)
            }}
            isMediaOpen={isMediaOpen}
            onToggleStickers={() => {
              setIsStickersOpen(!isStickersOpen)
              setIsMediaOpen(false)
              setIsDiagramShapesOpen(false)
              setIsToolboxOpen(false)
              setIsTemplatePickerOpen(false)
              if (activeToolboxTool === 'quick_reactions') setActiveToolboxTool(null)
            }}
            isStickersOpen={isStickersOpen}
            onToggleDiagramShapes={() => {
              setIsDiagramShapesOpen(!isDiagramShapesOpen)
              setIsMediaOpen(false)
              setIsStickersOpen(false)
              setIsToolboxOpen(false)
              setIsTemplatePickerOpen(false)
              if (activeToolboxTool === 'quick_reactions') setActiveToolboxTool(null)
            }}
            isDiagramShapesOpen={isDiagramShapesOpen}
            onCloseSidePanels={() => {
              setIsMediaOpen(false)
              setIsStickersOpen(false)
              setIsDiagramShapesOpen(false)
              setIsToolboxOpen(false)
              setIsTemplatePickerOpen(false)
              if (activeToolboxTool === 'quick_reactions') setActiveToolboxTool(null)
            }}
            isToolboxOpen={isToolboxOpen}
            onToggleToolbox={() => {
              setIsToolboxOpen(!isToolboxOpen)
              setIsMediaOpen(false)
              setIsStickersOpen(false)
              setIsDiagramShapesOpen(false)
              setIsTemplatePickerOpen(false)
              if (activeToolboxTool === 'quick_reactions') setActiveToolboxTool(null)
            }}
            onOpenToolbox={() => {
              setIsToolboxOpen(true)
              setIsMediaOpen(false)
              setIsStickersOpen(false)
              setIsDiagramShapesOpen(false)
              setIsTemplatePickerOpen(false)
              if (activeToolboxTool === 'quick_reactions') setActiveToolboxTool(null)
            }}
            activeToolboxTool={activeToolboxTool}
            onSelectToolboxTool={(id) => {
              setActiveToolboxTool(id || null)
              if (id === 'quick_reactions') {
                setIsMediaOpen(false)
                setIsStickersOpen(false)
                setIsDiagramShapesOpen(false)
                setIsToolboxOpen(false)
                setIsTemplatePickerOpen(false)
              }
              if (id) {
                editor?.setCurrentTool('select')
                editor?.selectNone()
              }
              if (id === 'audio_memo') {
                setIsAudioMemoOpen(true)
              }
            }}
          />

          {/* Photos & GIFs Panel */}
          <MiroMediaPanel
            editor={editor}
            isOpen={isMediaOpen}
            onClose={() => setIsMediaOpen(false)}
          />

          {/* Logos, Emojis & Stickers Panel */}
          <MiroStickersPanel
            editor={editor}
            isOpen={isStickersOpen}
            onClose={() => setIsStickersOpen(false)}
          />

          {/* Shapes & Diagramming Panel */}
          <MiroDiagramShapesPanel
            editor={editor}
            isOpen={isDiagramShapesOpen}
            onClose={() => setIsDiagramShapesOpen(false)}
          />

          {/* Floating Context Selection Toolbar */}
          <MiroContextToolbar editor={editor} />

          {/* Miro GIF Play/Pause Indicator Overlay */}
          <MiroGifOverlay editor={editor} />

          {/* Miro Connector Handles & Quick Spawn Element Overlay */}
          <MiroConnectorOverlay editor={editor} />

          {/* Bottom-Right Navigation & Zoom Bar */}
          <MiroZoomBar
            editor={editor}
            zoomPercentage={100}
          />
        </>
      )}

      {/* File Importer Modal */}
      <MiroImporterModal
        editor={editor}
        isOpen={isImporterOpen}
        onClose={() => setIsImporterOpen(false)}
        onBoardImported={(newTitle) => setTitle(newTitle)}
      />

      {/* Share Modal */}
      <BoardShareModal
        editor={editor}
        title={title}
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
      />

      {/* App Settings Modal */}
      <AppSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => {
          setIsSettingsOpen(false)
          setSettingsInitialTab('general')
        }}
        editor={editor}
        initialCategory={settingsInitialTab}
      />

      {/* Designer Templates Modal (Insert into active board) */}
      <TemplatePickerModal
        editor={editor}
        isOpen={isTemplatePickerOpen}
        onClose={() => setIsTemplatePickerOpen(false)}
        mode="insert"
      />

      {/* Unified Notification Center Modal */}
      <NotificationCenterModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
      />

      {/* Laser Pointer Presentation Overlay */}
      <LaserPointerOverlay
        editor={editor}
        isActive={activeToolboxTool === 'laser'}
        onDeactivate={() => {
          setActiveToolboxTool(null)
          editor?.setCurrentTool('select')
        }}
      />

      {/* Measure & Calipers Overlay */}
      <MeasureCalipersOverlay
        editor={editor}
        isActive={activeToolboxTool === 'ruler'}
        onDeactivate={() => {
          setActiveToolboxTool(null)
          editor?.setCurrentTool('select')
        }}
      />

      {/* Quick Reactions Bottom Tray (opened from Studio Toolbox) */}
      <QuickReactionsTray
        editor={editor}
        isOpen={activeToolboxTool === 'quick_reactions'}
        onClose={() => setActiveToolboxTool(null)}
      />

      {/* Audio Voice Memo Recorder Modal */}
      <AudioMemoRecorderOverlay
        editor={editor}
        isOpen={isAudioMemoOpen}
        onClose={() => {
          setIsAudioMemoOpen(false)
          if (activeToolboxTool === 'audio_memo') {
            setActiveToolboxTool(null)
          }
        }}
      />

      {/* Toolbox Modal (Local App Store) */}
      <ToolboxModal
        isOpen={isToolboxOpen}
        onClose={() => setIsToolboxOpen(false)}
        onSelectTool={(id) => {
          setActiveToolboxTool(id || null)
          if (id) {
            editor?.setCurrentTool('select')
            editor?.selectNone()
          }
          if (id === 'audio_memo') {
            setIsAudioMemoOpen(true)
          }
        }}
      />

      {/* AI Proposal Ghost Preview Accept / Discard Bar */}
      {!isDashboardView && editor && ghostProposalSummary.totalCount > 0 && (
        <div className="parchment-ghost-bar" role="region" aria-label="AI canvas proposal">
          <span className="parchment-ghost-badge">
            ✨ {ghostProposalSummary.totalCount} proposed item
            {ghostProposalSummary.totalCount === 1 ? '' : 's'}
          </span>
          <div className="parchment-ghost-actions">
            <button
              type="button"
              className="parchment-ghost-btn primary"
              onClick={() => {
                const res = acceptGhostBatch(editor, undefined, enforceBoardLayerOrder)
                triggerParchmentToast(
                  `Accepted ${res.accepted_count} proposed item${res.accepted_count === 1 ? '' : 's'}`,
                  '✔'
                )
              }}
            >
              Accept
            </button>
            <button
              type="button"
              className="parchment-ghost-btn"
              onClick={() => {
                const res = discardGhostBatch(editor)
                triggerParchmentToast(
                  `Discarded ${res.discarded_count} proposed item${res.discarded_count === 1 ? '' : 's'}`,
                  '↩'
                )
              }}
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Single-Writer Lease & External Disk Revision Conflict Banner */}
      {!isDashboardView && boardConflict && (
        <div
          className={`parchment-conflict-banner ${
            boardConflict.kind === 'lease_held' ? 'lease-mode' : 'revision-mode'
          }`}
          role="alert"
        >
          <span className="parchment-conflict-icon">
            {boardConflict.kind === 'lease_held' ? '🔒' : '⚠️'}
          </span>
          <div className="parchment-conflict-text">
            <strong>
              {boardConflict.kind === 'lease_held'
                ? 'Open for editing in another window'
                : 'Board changed on disk'}
            </strong>
            <span>
              {boardConflict.kind === 'lease_held'
                ? 'Auto-save and live MCP writes are paused here so windows stay in sync.'
                : boardConflict.hasLocalEdits
                  ? 'Updated externally while you also have unsaved edits. Auto-save is paused.'
                  : 'Updated by another window or synced folder. Auto-save is paused.'}
            </span>
          </div>
          <div className="parchment-conflict-actions">
            {boardConflict.kind === 'disk_changed' ? (
              <>
                <button
                  type="button"
                  className="parchment-conflict-btn primary"
                  onClick={async () => {
                    if (!editor) return
                    const curSpace = boardMetaRef.current.space || 'Personal'
                    const curTitle = boardMetaRef.current.title || title
                    await loadBoardIntoEditor(editor, curSpace, curTitle)
                    triggerParchmentToast('Reloaded latest board from disk', '🔄')
                  }}
                >
                  Reload from Disk
                </button>
                <button
                  type="button"
                  className="parchment-conflict-btn"
                  onClick={async () => {
                    if (!editor) return
                    const curSpace = boardMetaRef.current.space || 'Personal'
                    const curTitle = boardMetaRef.current.title || title
                    const ok = await flushSaveBoard(editor, curSpace, curTitle, false, true)
                    if (ok) {
                      triggerParchmentToast('Kept your version and saved to disk', '✔')
                    }
                  }}
                >
                  Keep Mine
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="parchment-conflict-btn primary"
                  onClick={async () => {
                    if (!editor) return
                    const curSpace = boardMetaRef.current.space || 'Personal'
                    const curTitle = boardMetaRef.current.title || title
                    const lease = await acquireBoardLease(curSpace, curTitle, true)
                    if (lease.granted) {
                      activeLeaseBoardRef.current = { space: curSpace, title: curTitle }
                      if (hasUnsavedLocalEditsRef.current) {
                        const ok = await flushSaveBoard(editor, curSpace, curTitle, false, true)
                        if (ok) {
                          triggerParchmentToast('Took edit control and saved your changes', '🔓')
                        }
                      } else if (lease.revision && lease.revision !== boardRevisionRef.current) {
                        await loadBoardIntoEditor(editor, curSpace, curTitle)
                        triggerParchmentToast('Took edit control and loaded latest version', '🔓')
                      } else {
                        setConflictSafe(null)
                        triggerParchmentToast('Took edit control in this window', '🔓')
                      }
                    }
                  }}
                >
                  Take Control Here
                </button>
                <button
                  type="button"
                  className="parchment-conflict-btn"
                  onClick={() => handleGoToDashboard()}
                >
                  Back to Dashboard
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bottom Center Toast Feedback for Copy, Canvas, Save and Sync Actions */}
      {canvasToast && (
        <div
          className={`dashboard-toast-pill ${canvasToast.type ? `toast-${canvasToast.type}` : ''} ${
            canvasToast.actionLabel || canvasToast.actionType ? 'has-action' : ''
          }`}
          key={canvasToast.id}
          role="status"
          aria-live="polite"
        >
          {canvasToast.icon && <span className="toast-pill-icon">{canvasToast.icon}</span>}
          <span className="toast-pill-text">{canvasToast.text}</span>
          {(canvasToast.actionLabel || canvasToast.actionType) && (
            <button
              type="button"
              className="toast-action-btn"
              onClick={() => {
                if (canvasToast.actionType === 'notifications') {
                  if (!isDashboardView) {
                    handleGoToDashboard()
                  }
                  setTimeout(() => {
                    window.dispatchEvent(
                      new CustomEvent('parchment:navigate-tab', {
                        detail: { tab: 'notifications' },
                      })
                    )
                  }, 50)
                } else if (canvasToast.actionType === 'settings') {
                  setIsSettingsOpen(true)
                } else if (canvasToast.onAction) {
                  canvasToast.onAction()
                }
                setCanvasToast(null)
              }}
            >
              <span>{canvasToast.actionLabel || 'View details'}</span>
              <ArrowRight size={13} className="toast-action-arrow" />
            </button>
          )}
          {(canvasToast.actionLabel || canvasToast.actionType) && (
            <button
              type="button"
              className="toast-dismiss-btn"
              onClick={() => setCanvasToast(null)}
              aria-label="Dismiss toast"
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default App
