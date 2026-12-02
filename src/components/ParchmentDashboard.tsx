import React, { useState, useEffect, useRef } from 'react'
import {
  Search,
  Plus,
  Home,
  Clock,
  Star,
  Folder,
  MoreVertical,
  ChevronDown,
  Check,
  FolderOpen,
  Edit2,
  Copy,
  Trash2,
  LayoutGrid,
  List,
  Info,
  Download,
  FolderInput,
  ExternalLink,
  X,
  FileText,
  Globe,
  MapPin,
  RotateCcw,
  Settings,
  Keyboard,
  Zap,
  StickyNote,
  Image,
  Timer,
  Compass,
  LayoutTemplate,
  Cloud,
  RefreshCw,
  History,
  Loader2,
  Bell,
  CheckCheck,
  AlertCircle,
  AlertTriangle,
  Inbox,
  ArrowRight,
  ArrowUpCircle,
} from 'lucide-react'
import {
  getCachedUpdateState,
  subscribeUpdater,
  isActionableUpdate,
  type UpdateCheckResult,
} from '../utils/updaterManager'
import {
  getNotifications,
  saveNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearAllNotifications,
  type ParchmentNotification,
} from '../utils/notificationStore'
import { NotificationCenterModal } from './NotificationCenterModal'
import {
  DESIGNER_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type DesignerTemplate,
  type TemplateCategory,
} from '../utils/designerTemplates'
import { TemplateGuideModal } from './TemplateGuideModal'
import { OnboardingModal } from './OnboardingModal'
import {
  getUserName,
  hasCompletedOnboarding,
  syncUserProfileFromBackend,
} from '../utils/userProfile'
import {
  fetchSpacesAndBoards,
  createSpace,
  saveBoardToSpace,
  loadBoardFromSpace,
  toggleStarBoard,
  setBoardStarred,
  getBoardDetails,
  moveBoard,
  moveToTrash,
  fetchTrashBoards,
  restoreBoard,
  permanentlyDeleteBoard,
  emptyTrash,
  getDaysRemainingInTrash,
  extractSearchableContentFromBoard,
  type SearchableContentItem,
  type BoardSummary,
  type TrashedBoardSummary,
  type BoardDetails,
} from '../utils/spacesManager'
import {
  getResolvedTheme,
  getDashboardAtmosphere,
  type ThemeMode,
  type ResolvedTheme,
  type DashboardAtmosphere,
} from '../utils/themeManager'
import { generateSvgThumbnailFromShapes } from '../utils/localPersistence'
import { inlineLocalAssetsForExport } from '../utils/assetStorage'
import { AppSettingsModal } from './AppSettingsModal'
import { BoardVersionHistoryModal } from './BoardVersionHistoryModal'
import {
  checkForRemoteUpdates,
  executeDriveSync,
  getDriveSyncSettings,
  type SyncDetectionResult,
} from '../utils/driveSyncManager'
import { getModKeyLabel, isMacPlatform } from '../utils/platform'

interface ParchmentDashboardProps {
  onOpenBoard: (folder: string, title: string) => void
  onCreateBlankBoard: (folder: string) => void
  onCreateBoardFromTemplate?: (folder: string, templateId: string) => void
  initialFolder?: string
  onFolderChange?: (folder: string) => void
  onOpenSettings?: () => void
}

type SortOption = 'last_opened' | 'last_modified' | 'alphabetical_asc' | 'alphabetical_desc' | 'created_date'

const SORT_LABELS: Record<SortOption, string> = {
  last_opened: 'Last opened',
  last_modified: 'Last modified',
  alphabetical_asc: 'Alphabetical (A to Z)',
  alphabetical_desc: 'Alphabetical (Z to A)',
  created_date: 'Date created',
}

export const ParchmentDashboard: React.FC<ParchmentDashboardProps> = ({
  onOpenBoard,
  onCreateBlankBoard,
  onCreateBoardFromTemplate,
  initialFolder,
  onFolderChange,
  onOpenSettings,
}) => {
  const [folders, setFolders] = useState<string[]>([])
  const [activeFolder, setActiveFolder] = useState<string>(initialFolder || 'Personal')
  const [boards, setBoards] = useState<BoardSummary[]>([])
  const [trashBoards, setTrashBoards] = useState<TrashedBoardSummary[]>([])
  const [navTab, setNavTab] = useState<'home' | 'templates' | 'folder' | 'recent' | 'starred' | 'trash' | 'notifications'>('home')
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'sync' | 'system'>('all')
  const [notificationsList, setNotificationsList] = useState<ParchmentNotification[]>([])
  const [templateCategory, setTemplateCategory] = useState<TemplateCategory>('All')
  const [dashboardGuideTemplate, setDashboardGuideTemplate] = useState<DesignerTemplate | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFolderFilter, setSearchFolderFilter] = useState<string>('all')
  const [searchTypeFilter, setSearchTypeFilter] = useState<'all' | 'notes' | 'text' | 'starred'>('all')
  const [isFolderFilterOpen, setIsFolderFilterOpen] = useState(false)
  const [isTypeFilterOpen, setIsTypeFilterOpen] = useState(false)
  const [boardContentIndex, setBoardContentIndex] = useState<Map<string, SearchableContentItem[]>>(new Map())
  const [isCreatingFolder, setIsCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  
  // Modals for keyboard shortcuts and features guide
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false)
  const [isFeaturesModalOpen, setIsFeaturesModalOpen] = useState(false)

  // User profile and first-run onboarding state
  const [userName, setLocalUserName] = useState<string>(() => getUserName())
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => !hasCompletedOnboarding())

  useEffect(() => {
    syncUserProfileFromBackend().then(() => {
      const current = getUserName()
      if (current) setLocalUserName(current)
      if (hasCompletedOnboarding()) setIsOnboardingOpen(false)
    })
  }, [])

  const getGreetingText = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }
  
  // View mode: 'card' (Grid) or 'line' (List)
  const [viewMode, setViewMode] = useState<'card' | 'line'>(() => {
    return (localStorage.getItem('parchment_board_view_mode') as 'card' | 'line') || 'card'
  })

  // Sort menu state
  const [sortBy, setSortBy] = useState<SortOption>('last_opened')
  const [sortMenuOpen, setSortMenuOpen] = useState(false)

  // Context menu state (shared between 3-dots button and right-click)
  const [contextBoard, setContextBoard] = useState<BoardSummary | null>(null)
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null)

  // Board details modal state
  const [boardDetails, setBoardDetails] = useState<BoardDetails | null>(null)

  // Move to folder modal state
  const [movingBoard, setMovingBoard] = useState<BoardSummary | null>(null)
  const [targetFolder, setTargetFolder] = useState<string>('')

  // Google Drive multi-device sync detection alert state
  const [syncAlert, setSyncAlert] = useState<SyncDetectionResult | null>(null)
  const [isSyncingNow, setIsSyncingNow] = useState(false)
  const [versionHistoryTarget, setVersionHistoryTarget] = useState<{ space: string; title: string } | null>(null)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [unreadNotifCount, setUnreadNotifCount] = useState(0)
  const [atmosphere, setAtmosphere] = useState<DashboardAtmosphere>(() => getDashboardAtmosphere())

  useEffect(() => {
    const onAtmos = (e: Event) => {
      const mode = (e as CustomEvent)?.detail?.mode as DashboardAtmosphere | undefined
      setAtmosphere(mode || getDashboardAtmosphere())
    }
    window.addEventListener('parchment_atmosphere_changed', onAtmos)
    return () => window.removeEventListener('parchment_atmosphere_changed', onAtmos)
  }, [])

  useEffect(() => {
    setUnreadNotifCount(getUnreadCount())
    setNotificationsList(getNotifications())
    const handleNotifs = () => {
      setUnreadNotifCount(getUnreadCount())
      setNotificationsList(getNotifications())
    }
    window.addEventListener('parchment:notifications-changed', handleNotifs)
    return () => window.removeEventListener('parchment:notifications-changed', handleNotifs)
  }, [])

  useEffect(() => {
    const handleNavTab = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail && detail.tab) {
        setNavTab(detail.tab)
      }
    }
    window.addEventListener('parchment:navigate-tab', handleNavTab)
    return () => window.removeEventListener('parchment:navigate-tab', handleNavTab)
  }, [])

  // Drag and drop boards state
  const [draggedBoard, setDraggedBoard] = useState<BoardSummary | null>(null)
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null)
  const isDraggingRef = useRef(false)
  const processedThumbsRef = useRef<Set<string>>(new Set())
  const indexedBoardsRef = useRef<Set<string>>(new Set())
  const [toastMessage, setToastMessage] = useState<{ id: number; text: string; icon?: React.ReactNode } | null>(null)
  const toastTimerRef = useRef<any>(null)

  const showToast = (text: string, icon?: React.ReactNode) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToastMessage({ id: Date.now(), text, icon })
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null)
    }, 2800)
  }

  const handleDragStart = (e: React.DragEvent, board: BoardSummary) => {
    isDraggingRef.current = true
    setDraggedBoard(board)
    e.dataTransfer.setData(
      'application/parchment-board',
      JSON.stringify({
        id: board.id,
        space: board.space,
        title: board.title,
        isStarred: board.isStarred,
      })
    )
    e.dataTransfer.setData('text/plain', `${board.space}__${board.title}`)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragEnd = () => {
    setDraggedBoard(null)
    setDragOverTarget(null)
    setTimeout(() => {
      isDraggingRef.current = false
    }, 120)
  }

  const handleDropOnStarred = async (e: React.DragEvent) => {
    e.preventDefault()
    setDragOverTarget(null)

    let target: { space: string; title: string; id?: string } | null = draggedBoard
    if (!target) {
      try {
        const raw = e.dataTransfer.getData('application/parchment-board')
        if (raw) target = JSON.parse(raw)
      } catch {}
    }
    if (!target) return

    setBoards((prev) =>
      prev.map((b) =>
        b.id === target!.id || (b.space === target!.space && b.title === target!.title)
          ? { ...b, isStarred: true }
          : b
      )
    )

    await setBoardStarred(target.space, target.title, true)
    showToast(`Starred "${target.title}"`, <Star size={16} fill="#f59e0b" color="#f59e0b" />)
    setDraggedBoard(null)
  }

  const handleDropOnTrash = async (e: React.DragEvent) => {
    e.preventDefault()
    setDragOverTarget(null)

    let target: { space: string; title: string; id?: string } | null = draggedBoard
    if (!target) {
      try {
        const raw = e.dataTransfer.getData('application/parchment-board')
        if (raw) target = JSON.parse(raw)
      } catch {}
    }
    if (!target) return

    await moveToTrash(target.space, target.title)
    await loadData()
    showToast(`Moved "${target.title}" to Trash`, <Trash2 size={16} color="#ef4444" />)
    setDraggedBoard(null)
  }

  const handleDropOnFolder = async (e: React.DragEvent, targetFolder: string) => {
    e.preventDefault()
    setDragOverTarget(null)

    let target: { space: string; title: string; id?: string } | null = draggedBoard
    if (!target) {
      try {
        const raw = e.dataTransfer.getData('application/parchment-board')
        if (raw) target = JSON.parse(raw)
      } catch {}
    }
    if (!target) return

    if (target.space === targetFolder) {
      setDraggedBoard(null)
      return
    }

    await moveBoard(target.space, targetFolder, target.title)
    await loadData()
    showToast(`Moved "${target.title}" to ${targetFolder}`, <FolderOpen size={16} color="#da7756" />)
    setDraggedBoard(null)
  }

  // Theme state for SVG thumbnail generator
  const [theme, setTheme] = useState<ResolvedTheme>(() => getResolvedTheme())
  const [isInternalSettingsOpen, setIsInternalSettingsOpen] = useState(false)
  const [internalSettingsTab, setInternalSettingsTab] = useState<'general' | 'updates'>('general')
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(() => getCachedUpdateState())

  useEffect(() => {
    return subscribeUpdater((info) => setUpdateInfo(info))
  }, [])

  const hasActionableUpdate = isActionableUpdate(updateInfo)

  const handleOpenSettings = (tab?: 'general' | 'updates' | React.MouseEvent) => {
    const resolvedTab: 'general' | 'updates' = tab === 'updates' ? 'updates' : 'general'
    if (onOpenSettings) {
      if (resolvedTab === 'updates') {
        window.dispatchEvent(
          new CustomEvent('parchment:open-settings-tab', { detail: { tab: 'updates' } })
        )
      }
      onOpenSettings()
    } else {
      setInternalSettingsTab(resolvedTab)
      setIsInternalSettingsOpen(true)
    }
  }

  const handleMarkAllRead = () => {
    markAllNotificationsAsRead()
    setNotificationsList(getNotifications())
    setUnreadNotifCount(0)
    showToast('All notifications marked as read', <Check size={14} />)
  }

  const handleClearAllNotifs = () => {
    clearAllNotifications()
    setNotificationsList([])
    setUnreadNotifCount(0)
    showToast('Notifications cleared')
  }

  const handleMarkSingleRead = (id: string) => {
    markNotificationAsRead(id)
    setNotificationsList(getNotifications())
    setUnreadNotifCount(getUnreadCount())
  }

  const handleDeleteSingleNotif = (id: string) => {
    const next = getNotifications().filter((n) => n.id !== id)
    saveNotifications(next)
    setNotificationsList(next)
    setUnreadNotifCount(next.filter((n) => !n.read).length)
  }

  const formatNotifTime = (ts: number): string => {
    const diffSec = Math.floor((Date.now() - ts) / 1000)
    if (diffSec < 60) return 'Just now'
    const diffMin = Math.floor(diffSec / 60)
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    const date = new Date(ts)
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const filteredNotifications = notificationsList.filter((n) => {
    if (notifFilter === 'unread') return !n.read
    if (notifFilter === 'sync') return n.type === 'sync'
    if (notifFilter === 'system') return n.type === 'info' || n.type === 'warning' || n.type === 'error'
    return true
  })

  const sortMenuRef = useRef<HTMLDivElement>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode?: ThemeMode; resolved?: ResolvedTheme; appTheme?: ResolvedTheme }>
      if (customEvent.detail) {
        const nextResolved = customEvent.detail.resolved || customEvent.detail.appTheme
        if (nextResolved) setTheme(nextResolved)
      }
    }
    window.addEventListener('parchment_theme_changed', handler)
    return () => window.removeEventListener('parchment_theme_changed', handler)
  }, [])

  useEffect(() => {
    if (initialFolder) {
      setActiveFolder(initialFolder)
    }
  }, [initialFolder])

  useEffect(() => {
    loadData()
    const handleStorageRootChange = () => {
      loadData()
    }
    window.addEventListener('parchment_storage_root_changed', handleStorageRootChange)
    return () => window.removeEventListener('parchment_storage_root_changed', handleStorageRootChange)
  }, [])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false)
      }
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextBoard(null)
        setContextMenuPos(null)
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSortMenuOpen(false)
        setContextBoard(null)
        setContextMenuPos(null)
        setBoardDetails(null)
        setMovingBoard(null)
        setIsShortcutsModalOpen(false)
        setIsFeaturesModalOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    if (typeof window !== 'undefined') {
      ;(window as any).__parchment_setNavTab = setNavTab
      ;(window as any).__parchment_loadData = loadData
      ;(window as any).__parchment_setIsOnboardingOpen = setIsOnboardingOpen
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const loadData = async () => {
    const { spaces: flds, boards: b } = await fetchSpacesAndBoards()
    setFolders(flds)
    if (flds.length > 0 && !flds.includes(activeFolder)) {
      setActiveFolder(flds[0])
    }
    setBoards(b)
    const tb = await fetchTrashBoards()
    setTrashBoards(tb)
  }

  // Helper to detect missing or microscopic/blank legacy SVG thumbnails
  const isThumbnailInvalid = (t?: string | null): boolean => {
    if (!t) return true
    if (t.startsWith('/api/assets/')) return false
    if (t.length < 50) return true
    // If viewBox spans > 120000px, it was generated with an extreme out-of-bounds error
    if (t.includes('viewBox%3D') || t.includes('viewBox=')) {
      const match = t.match(/viewBox(?:%3D%22|=")(?:[^%"]+)(?:%20|\s+)(?:[^%"]+)(?:%20|\s+)([^%"]+)/)
      if (match && parseFloat(match[1]) > 120000) {
        return true
      }
    }
    return false
  }

  // Listen for real-time live thumbnail updates dispatched when returning from a board
  useEffect(() => {
    const handleThumbUpdate = (e: any) => {
      const { space, title, thumbnail } = e.detail || {}
      if (space && title && thumbnail) {
        setBoards((prev) =>
          prev.map((b) => (b.space === space && b.title === title ? { ...b, thumbnail } : b))
        )
      }
    }
    window.addEventListener('parchment:board-thumbnail-updated', handleThumbUpdate)
    return () => {
      window.removeEventListener('parchment:board-thumbnail-updated', handleThumbUpdate)
    }
  }, [])

  // Self-heal: Automatically generate thumbnails for any existing boards missing one or having an invalid/microscopic one
  useEffect(() => {
    const missing = boards.filter((b) => isThumbnailInvalid(b.thumbnail) && !processedThumbsRef.current.has(b.id))
    if (missing.length === 0) return

    let cancelled = false
    const backfill = async () => {
      for (const b of missing) {
        if (cancelled) break
        processedThumbsRef.current.add(b.id)
        try {
          const res = await fetch(
            `/api/board?space=${encodeURIComponent(b.space)}&title=${encodeURIComponent(b.title)}`
          )
          if (res.ok) {
            const data = await res.json()
            let shapes = data.shapes
            let assetsMap: Record<string, any> = {}
            if (!shapes && data.snapshot?.document?.store) {
              shapes = Object.values(data.snapshot.document.store).filter((r: any) => r.typeName === 'shape')
              const assetRecs = Object.values(data.snapshot.document.store).filter((r: any) => r.typeName === 'asset')
              for (const a of assetRecs as any[]) {
                if (a.id) assetsMap[a.id] = a
              }
            }
            if (!shapes && data.snapshot?.shapes) {
              shapes = data.snapshot.shapes
            }
            if (!shapes && Array.isArray(data)) {
              shapes = data
            }

            if (shapes && shapes.length > 0) {
              let camera = data.snapshot?.session?.pageStates?.[0]?.camera
              if (!camera && data.snapshot?.document?.store) {
                const recs = Object.values(data.snapshot.document.store)
                const camRec: any = recs.find((r: any) => r.typeName === 'camera')
                if (camRec?.props) camera = camRec.props
                const instRec: any = recs.find((r: any) => r.typeName === 'instance_page_state')
                if (instRec?.camera) camera = instRec.camera
              }
              const isDarkBg = b.boardBackground === 'pure-black' || b.boardBackground === 'blueprint' || b.boardBackground === 'warm-charcoal'
              const thumb = generateSvgThumbnailFromShapes(shapes, isDarkBg, camera, undefined, assetsMap)
              if (thumb && !cancelled) {
                setBoards((prev) =>
                  prev.map((item) => (item.id === b.id ? { ...item, thumbnail: thumb } : item))
                )
                saveBoardToSpace(b.space, b.title, data, thumb).catch(() => {})
              }
            }
          }
        } catch {}
      }
    }
    backfill()
    return () => {
      cancelled = true
    }
  }, [boards.length, theme])

  // Deep Content Indexer: Background-indexes shapes (sticky notes, text, labels, frames) for deep search
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      const indexBoards = async () => {
        const nextIndex = new Map(boardContentIndex)
        let updated = false

        // 1. Prefer bulk Rust disk search index (1 request for all boards, cached by mtime/size)
        try {
          const idxRes = await fetch('/api/search/index')
          if (idxRes.ok) {
            const idxData = await idxRes.json()
            if (idxData?.ok && idxData.index && typeof idxData.index === 'object') {
              for (const b of boards) {
                if (cancelled) break
                const serverItems = idxData.index[b.id]
                if (Array.isArray(serverItems)) {
                  nextIndex.set(b.id, serverItems)
                  indexedBoardsRef.current.add(b.id)
                  updated = true
                }
              }
              if (updated && !cancelled) {
                setBoardContentIndex(nextIndex)
              }
              return
            }
          }
        } catch {}

        for (const b of boards) {
          if (cancelled) break
          if (nextIndex.has(b.id) || indexedBoardsRef.current.has(b.id)) continue
          indexedBoardsRef.current.add(b.id)

          // 1. Try fast local storage backup
          const raw = localStorage.getItem(`parchment_board_data__${b.id}`)
          if (raw) {
            try {
              const parsed = JSON.parse(raw)
              const items = extractSearchableContentFromBoard(parsed)
              nextIndex.set(b.id, items)
              updated = true
              continue
            } catch {}
          }

          // 2. Fallback fetch from disk API
          try {
            const res = await fetch(
              `/api/board?space=${encodeURIComponent(b.space)}&title=${encodeURIComponent(b.title)}`
            )
            if (res.ok) {
              const data = await res.json()
              const items = extractSearchableContentFromBoard(data)
              nextIndex.set(b.id, items)
              updated = true
            }
          } catch {}
        }

        if (updated && !cancelled) {
          setBoardContentIndex(nextIndex)
        }
      }

      if (boards.length > 0) {
        indexBoards()
      }
    }, 1500)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [boards.length])

  // Google Drive Sync Check & Notification Listener
  useEffect(() => {
    const checkSync = async () => {
      const settings = getDriveSyncSettings()
      if (!settings.enabled) return
      if (settings.autoSyncOnStartup && !settings.askBeforeSync) {
        await executeDriveSync()
        await loadData()
        return
      }
      const res = await checkForRemoteUpdates()
      if (res.hasUpdates) {
        setSyncAlert(res)
      }
    }

    checkSync()

    const handleSyncCompleted = () => {
      setSyncAlert(null)
      loadData()
    }
    const handleSyncManifestUpdated = () => {
      checkSync()
    }
    window.addEventListener('parchment_sync_completed', handleSyncCompleted)
    window.addEventListener('parchment_sync_manifest_updated', handleSyncManifestUpdated)
    window.addEventListener('focus', checkSync)

    return () => {
      window.removeEventListener('parchment_sync_completed', handleSyncCompleted)
      window.removeEventListener('parchment_sync_manifest_updated', handleSyncManifestUpdated)
      window.removeEventListener('focus', checkSync)
    }
  }, [])

  const handleConfirmSyncNow = async () => {
    setIsSyncingNow(true)
    try {
      const res = await executeDriveSync()
      if (res.success) {
        setSyncAlert(null)
        await loadData()
      }
    } finally {
      setIsSyncingNow(false)
    }
  }

  const handleViewModeChange = (mode: 'card' | 'line') => {
    setViewMode(mode)
    localStorage.setItem('parchment_board_view_mode', mode)
  }

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFolderName.trim()) return
    await createSpace(newFolderName.trim())
    setNewFolderName('')
    setIsCreatingFolder(false)
    await loadData()
    setActiveFolder(newFolderName.trim())
    if (onFolderChange) onFolderChange(newFolderName.trim())
  }

  const handleToggleStar = async (e: React.MouseEvent, board: BoardSummary) => {
    e.stopPropagation()
    const newStatus = await toggleStarBoard(board.space, board.title)
    setBoards((prev) =>
      prev.map((b) => (b.id === board.id ? { ...b, isStarred: newStatus } : b))
    )
  }

  const handleOpenContextMenu = (e: React.MouseEvent, board: BoardSummary) => {
    e.preventDefault()
    e.stopPropagation()
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    // If triggered by button click, align right below button; if right click, use mouse coordinates
    if (e.type === 'contextmenu') {
      setContextMenuPos({ x: Math.min(e.clientX, window.innerWidth - 220), y: Math.min(e.clientY, window.innerHeight - 320) })
    } else {
      setContextMenuPos({ x: Math.min(rect.right - 180, window.innerWidth - 220), y: rect.bottom + 4 })
    }
    setContextBoard(board)
  }

  const handleOpenInNewWindow = (space: string, boardTitle: string) => {
    window.open(`/?space=${encodeURIComponent(space)}&title=${encodeURIComponent(boardTitle)}`, '_blank')
  }

  const handleRenameBoard = async (board: BoardSummary) => {
    setContextBoard(null)
    setContextMenuPos(null)
    const newTitle = window.prompt('Rename board to:', board.title)
    if (!newTitle || !newTitle.trim() || newTitle.trim() === board.title) return
    const cleanTitle = newTitle.trim()
    try {
      const existing = await loadBoardFromSpace(board.space, board.title)
      if (existing) {
        await saveBoardToSpace(board.space, cleanTitle, existing)
      }
      await loadData()
    } catch (err) {
      console.warn('Rename error:', err)
    }
  }

  const handleDuplicateBoard = async (board: BoardSummary) => {
    setContextBoard(null)
    setContextMenuPos(null)
    const newTitle = `${board.title} (Copy)`
    try {
      const existing = await loadBoardFromSpace(board.space, board.title)
      if (existing) {
        await saveBoardToSpace(board.space, newTitle, existing)
        await loadData()
      }
    } catch (err) {
      console.warn('Duplicate error:', err)
    }
  }

  const handleDeleteBoard = async (board: BoardSummary) => {
    setContextBoard(null)
    setContextMenuPos(null)
    if (!window.confirm(`Move "${board.title}" to Trash? It will be kept for 30 days before permanent deletion.`)) return
    try {
      await moveToTrash(board.space, board.title)
      await loadData()
    } catch (err) {
      console.warn('Delete error:', err)
    }
  }

  const handleRestoreBoard = async (board: TrashedBoardSummary) => {
    try {
      await restoreBoard(board.originalSpace || board.space, board.title)
      await loadData()
    } catch (err) {
      console.warn('Restore error:', err)
    }
  }

  const handlePermanentDeleteBoard = async (board: TrashedBoardSummary) => {
    if (!window.confirm(`Delete "${board.title}" permanently? This cannot be undone.`)) return
    try {
      await permanentlyDeleteBoard(board.originalSpace || board.space, board.title)
      await loadData()
    } catch (err) {
      console.warn('Permanent delete error:', err)
    }
  }

  const handleEmptyTrash = async () => {
    if (!trashBoards.length) return
    if (!window.confirm(`Empty Trash? All ${trashBoards.length} boards will be permanently deleted. This cannot be undone.`)) return
    try {
      await emptyTrash()
      await loadData()
    } catch (err) {
      console.warn('Empty trash error:', err)
    }
  }

  const handleShowDetails = async (board: BoardSummary) => {
    setContextBoard(null)
    setContextMenuPos(null)
    try {
      const details = await getBoardDetails(board.space, board.title)
      setBoardDetails(details)
    } catch (err) {
      console.warn('Error fetching details:', err)
    }
  }

  const handleDownloadBackup = async (board: BoardSummary) => {
    setContextBoard(null)
    setContextMenuPos(null)
    try {
      const data = await loadBoardFromSpace(board.space, board.title)
      if (!data) return
      const portable = await inlineLocalAssetsForExport(data)
      const blob = new Blob([JSON.stringify(portable, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${board.title}.parchment`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.warn('Download error:', err)
    }
  }

  const handleStartMoveBoard = (board: BoardSummary) => {
    setContextBoard(null)
    setContextMenuPos(null)
    setMovingBoard(board)
    setTargetFolder(board.space)
  }

  const handleConfirmMoveBoard = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!movingBoard || !targetFolder.trim()) return
    await moveBoard(movingBoard.space, targetFolder.trim(), movingBoard.title)
    setMovingBoard(null)
    await loadData()
  }

  // Deep Content Filter boards
  const filteredBoards = boards
    .map((b) => {
      // 1. Folder / Space filter
      if (searchFolderFilter !== 'all' && b.space !== searchFolderFilter) {
        return null
      }

      // 2. Type filter (Starred)
      if (searchTypeFilter === 'starred' && !b.isStarred) {
        return null
      }

      // 3. Tab filter when no search query
      if (!searchQuery.trim()) {
        if (navTab === 'home' || navTab === 'recent') return b
        if (navTab === 'starred') return b.isStarred ? b : null
        if (navTab === 'folder') return b.space === activeFolder ? b : null
        return b
      }

      // 4. Search query
      const q = searchQuery.toLowerCase().trim()
      const titleMatch = b.title.toLowerCase().includes(q)
      const spaceMatch = b.space.toLowerCase().includes(q)

      // 5. Deep content search from cached shapes (sticky notes, text, labels, frames)
      const contentItems = boardContentIndex.get(b.id) || []
      let matchedItem: SearchableContentItem | undefined

      if (searchTypeFilter === 'notes') {
        matchedItem = contentItems.find(
          (it) => it.type === 'Sticky note' && it.text.toLowerCase().includes(q)
        )
      } else if (searchTypeFilter === 'text') {
        matchedItem = contentItems.find(
          (it) =>
            (it.type === 'Text' || it.type === 'Sticky note' || it.type === 'Shape label') &&
            it.text.toLowerCase().includes(q)
        )
      } else {
        matchedItem = contentItems.find((it) => it.text.toLowerCase().includes(q))
      }

      if (titleMatch || spaceMatch || matchedItem) {
        let snippet: string | undefined
        if (matchedItem) {
          const rawText = matchedItem.text
          const idx = rawText.toLowerCase().indexOf(q)
          const start = Math.max(0, idx - 18)
          const end = Math.min(rawText.length, idx + q.length + 30)
          const excerpt = (start > 0 ? '...' : '') + rawText.slice(start, end) + (end < rawText.length ? '...' : '')
          snippet = `${matchedItem.type}: "${excerpt}"`
        } else if (titleMatch) {
          snippet = `Title match`
        } else if (spaceMatch) {
          snippet = `Folder: ${b.space}`
        }

        return {
          ...b,
          matchedSnippet: snippet,
        }
      }

      return null
    })
    .filter((b): b is (BoardSummary & { matchedSnippet?: string }) => b !== null)

  // Filter trashed boards
  const filteredTrashBoards = trashBoards.filter((b) => {
    if (searchQuery.trim()) {
      return (
        b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.space.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.originalSpace.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }
    return true
  })

  // Sort boards
  const displayBoards = [...filteredBoards].sort((a, b) => {
    if (sortBy === 'alphabetical_asc') {
      return a.title.localeCompare(b.title)
    }
    if (sortBy === 'alphabetical_desc') {
      return b.title.localeCompare(a.title)
    }
    if (sortBy === 'created_date') {
      return new Date(b.createdAt || b.updatedAt).getTime() - new Date(a.createdAt || a.updatedAt).getTime()
    }
    // 'last_opened' and 'last_modified' sort by updatedAt descending
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  })

  // Sort trashed boards
  const displayTrashBoards = [...filteredTrashBoards].sort((a, b) => {
    if (sortBy === 'alphabetical_asc') {
      return a.title.localeCompare(b.title)
    }
    if (sortBy === 'alphabetical_desc') {
      return b.title.localeCompare(a.title)
    }
    // Default: most recently deleted first
    return new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime()
  })

  // Format relative date for subtitles
  const formatRelativeDate = (iso: string) => {
    try {
      const d = new Date(iso)
      const diff = Date.now() - d.getTime()
      if (diff < 86400000) return 'Today'
      if (diff < 86400000 * 2) return 'Yesterday'
      const days = Math.round(diff / 86400000)
      if (days < 30) return `${days} days ago`
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return 'Recently'
    }
  }

  // Format date for list table "Last opened" column
  const formatTableDate = (iso: string) => {
    try {
      const d = new Date(iso)
      const diff = Date.now() - d.getTime()
      if (diff < 86400000) return 'Today'
      if (diff < 86400000 * 2) return 'Yesterday'
      const days = Math.round(diff / 86400000)
      if (days < 14) return `${days} days ago`
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    } catch {
      return 'Recently'
    }
  }

  // Format full date for modal
  const formatFullDate = (iso: string) => {
    try {
      const d = new Date(iso)
      return d.toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    } catch {
      return iso
    }
  }

  // Helper to sanitize board thumbnails on the dashboard:
  // If board did not explicitly choose a dark preset, default to standard paper white background
  const getSanitizedThumbnail = (board: BoardSummary) => {
    if (!board.thumbnail) return null
    if (board.thumbnail.startsWith('/api/assets/')) return board.thumbnail
    const isDarkBg =
      board.boardBackground === 'pure-black' ||
      board.boardBackground === 'blueprint' ||
      board.boardBackground === 'warm-charcoal'
    if (isDarkBg) {
      return board.thumbnail
    }
    // Clean out legacy black background and cool gray backgrounds in SVG thumbnails to render on warm paper white
    if (typeof board.thumbnail === 'string') {
      return board.thumbnail
        .replace(/fill=%22(%23141416|%23121215|%2318181b|%23f8fafc|%23f7f4ec)%22/g, 'fill=%22%23faf9f6%22')
        .replace(/fill="(#141416|#121215|#18181b|#f8fafc|#f7f4ec)"/g, 'fill="#faf9f6"')
        .replace(/fill=%22(%23f1f5f9)%22/g, 'fill=%22%23f4f2ee%22')
        .replace(/fill="(#f1f5f9)"/g, 'fill="#f4f2ee"')
        .replace(/fill=%22(%23e2e8f0)%22/g, 'fill=%22%23e8e6e1%22')
        .replace(/fill="(#e2e8f0)"/g, 'fill="#e8e6e1"')
        .replace(/fill=%22(%23cbd5e1)%22/g, 'fill=%22%23d2cec4%22')
        .replace(/fill="(#cbd5e1)"/g, 'fill="#d2cec4"')
        .replace(/fill=%22%2327272a%22/g, 'fill=%22%23ffffff%22')
        .replace(/fill="(#27272a)"/g, 'fill="#ffffff"')
        .replace(/stroke=%22(%2394a3b8|%23cbd5e1)%22/g, 'stroke=%22%23c9c1ab%22')
        .replace(/stroke="(#94a3b8|#cbd5e1)"/g, 'stroke="#c9c1ab"')
        .replace(/stroke=%22%23e2e8f0%22/g, 'stroke=%22%23e5dfd0%22')
        .replace(/stroke="(#e2e8f0)"/g, 'stroke="#e5dfd0"')
    }
    return board.thumbnail
  }

  // Helper to render card thumbnails (inline SVG or raster image)
  const renderCardThumbnail = (board: BoardSummary, isTrash = false) => {
    const rawThumb = isTrash ? board.thumbnail : (getSanitizedThumbnail(board) || board.thumbnail)
    if (!rawThumb) return null

    if (rawThumb.startsWith('data:image/svg+xml')) {
      let svgHtml = ''
      try {
        svgHtml = decodeURIComponent(rawThumb.replace(/^data:image\/svg\+xml(?:;utf8)?,/, ''))
      } catch {
        svgHtml = ''
      }
      return (
        <div className="board-card-thumb-live-wrap board-card-thumb-svg-wrap">
          <div
            className="board-card-thumb-svg-inner"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
          <img
            src={rawThumb}
            alt={board.title}
            className={`board-card-thumb-img ${isTrash ? 'trashed-thumb-img' : ''}`}
            style={{ display: 'none' }}
            loading="lazy"
            draggable={false}
          />
          {isTrash && (
            <div className="thumb-trash-watermark trash-thumb-watermark">
              <Trash2 size={40} />
            </div>
          )}
        </div>
      )
    }

    return (
      <div className="board-card-thumb-live-wrap">
        <img
          src={rawThumb}
          alt={board.title}
          className={`board-card-thumb-img ${isTrash ? 'trashed-thumb-img' : ''}`}
          loading="lazy"
          draggable={false}
        />
        {isTrash && (
          <div className="thumb-trash-watermark trash-thumb-watermark">
            <Trash2 size={40} />
          </div>
        )}
      </div>
    )
  }

  // Helper to render line view thumbnails
  const renderLineThumbnail = (board: BoardSummary, isTrash = false) => {
    const rawThumb = isTrash ? board.thumbnail : (getSanitizedThumbnail(board) || board.thumbnail)
    if (!rawThumb) return null

    if (rawThumb.startsWith('data:image/svg+xml')) {
      let svgHtml = ''
      try {
        svgHtml = decodeURIComponent(rawThumb.replace(/^data:image\/svg\+xml(?:;utf8)?,/, ''))
      } catch {
        svgHtml = ''
      }
      return (
        <div className="line-board-thumb-preview line-board-thumb-svg-preview">
          <div
            className="line-board-thumb-svg-inner"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
          <img
            src={rawThumb}
            alt=""
            className={`line-board-thumb-img ${isTrash ? 'trashed-thumb-img' : ''}`}
            style={{ display: 'none' }}
            loading="lazy"
            draggable={false}
          />
        </div>
      )
    }

    return (
      <div className="line-board-thumb-preview">
        <img
          src={rawThumb}
          alt=""
          className={`line-board-thumb-img ${isTrash ? 'trashed-thumb-img' : ''}`}
          loading="lazy"
          draggable={false}
        />
      </div>
    )
  }

  // Icon badge for list row
  const getRowIcon = (idx: number) => {
    const icons = [
      { bg: '#fed7aa', color: '#ea580c', icon: <MapPin size={16} /> },
      { bg: '#bae6fd', color: '#0284c7', icon: <Globe size={16} /> },
      { bg: '#e9d5ff', color: '#7c3aed', icon: <FileText size={16} /> },
      { bg: '#bbf7d0', color: '#16a34a', icon: <FolderOpen size={16} /> },
    ]
    return icons[idx % icons.length]
  }

  return (
    <div className="parchment-dashboard-container">
      {/* LEFT SIDEBAR */}
      <aside className="dashboard-sidebar">
        {/* Workspace Brand Box */}
        <button
          type="button"
          className="sidebar-brand-box"
          onClick={() => setNavTab('home')}
          title="Parchment Home"
        >
          <div className="brand-avatar">
            <img src="/parchment_icon.png" alt="Parchment" className="brand-logo-img" />
          </div>
          <span className="brand-name">Parchment</span>
        </button>

        {/* Search Row */}
        <div className="sidebar-search-container">
          <div className="sidebar-search-row">
            <div className="sidebar-search-input-wrap">
              <Search size={15} className="sidebar-search-icon" />
              <input
                type="text"
                className="sidebar-search-input"
                placeholder="Search by title or topic..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="sidebar-search-clear"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Filter Pills Dropdowns (Folder & Filter) */}
          {searchQuery.trim() && (
            <div className="sidebar-search-filters-row">
              <div className="filter-pill-dropdown-wrap">
                <button
                  type="button"
                  className={`search-filter-pill ${searchFolderFilter !== 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setIsFolderFilterOpen(!isFolderFilterOpen)
                    setIsTypeFilterOpen(false)
                  }}
                  title="Filter by folder"
                >
                  <span>{searchFolderFilter === 'all' ? 'Folder' : searchFolderFilter}</span>
                  <ChevronDown size={11} />
                </button>
                {isFolderFilterOpen && (
                  <div className="filter-pill-menu">
                    <button
                      type="button"
                      className={`filter-pill-item ${searchFolderFilter === 'all' ? 'active' : ''}`}
                      onClick={() => {
                        setSearchFolderFilter('all')
                        setIsFolderFilterOpen(false)
                      }}
                    >
                      All Folders
                    </button>
                    {folders.map((fld) => (
                      <button
                        key={fld}
                        type="button"
                        className={`filter-pill-item ${searchFolderFilter === fld ? 'active' : ''}`}
                        onClick={() => {
                          setSearchFolderFilter(fld)
                          setIsFolderFilterOpen(false)
                        }}
                      >
                        {fld}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="filter-pill-dropdown-wrap">
                <button
                  type="button"
                  className={`search-filter-pill ${searchTypeFilter !== 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setIsTypeFilterOpen(!isTypeFilterOpen)
                    setIsFolderFilterOpen(false)
                  }}
                  title="Filter content type"
                >
                  <span>
                    {searchTypeFilter === 'all'
                      ? 'Filter'
                      : searchTypeFilter === 'notes'
                      ? 'Sticky notes'
                      : searchTypeFilter === 'text'
                      ? 'Text / Shapes'
                      : 'Starred'}
                  </span>
                  <ChevronDown size={11} />
                </button>
                {isTypeFilterOpen && (
                  <div className="filter-pill-menu">
                    <button
                      type="button"
                      className={`filter-pill-item ${searchTypeFilter === 'all' ? 'active' : ''}`}
                      onClick={() => {
                        setSearchTypeFilter('all')
                        setIsTypeFilterOpen(false)
                      }}
                    >
                      All Content
                    </button>
                    <button
                      type="button"
                      className={`filter-pill-item ${searchTypeFilter === 'notes' ? 'active' : ''}`}
                      onClick={() => {
                        setSearchTypeFilter('notes')
                        setIsTypeFilterOpen(false)
                      }}
                    >
                      Sticky notes
                    </button>
                    <button
                      type="button"
                      className={`filter-pill-item ${searchTypeFilter === 'text' ? 'active' : ''}`}
                      onClick={() => {
                        setSearchTypeFilter('text')
                        setIsTypeFilterOpen(false)
                      }}
                    >
                      Text / Shapes
                    </button>
                    <button
                      type="button"
                      className={`filter-pill-item ${searchTypeFilter === 'starred' ? 'active' : ''}`}
                      onClick={() => {
                        setSearchTypeFilter('starred')
                        setIsTypeFilterOpen(false)
                      }}
                    >
                      Starred only
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Middle Navigation & Folders */}
        <div className="sidebar-middle-scroll">
          {/* If searching, show Quick Board Results in Sidebar (Miro Style) */}
          {searchQuery.trim() ? (
            <div className="sidebar-search-results-section">
              <div className="sidebar-search-results-header">
                <span className="sidebar-search-results-title">
                  <ChevronDown size={13} /> Boards
                </span>
                <span className="sidebar-search-count">{displayBoards.length}</span>
              </div>
              <div className="sidebar-search-results-list">
                {displayBoards.length === 0 ? (
                  <div className="sidebar-search-empty">No matching boards</div>
                ) : (
                  displayBoards.slice(0, 8).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="sidebar-search-result-item"
                      onClick={() => onOpenBoard(b.space, b.title)}
                      title={`Open ${b.title} (${b.space})`}
                    >
                      <div className="search-result-icon">
                        <FileText size={15} />
                      </div>
                      <div className="search-result-meta">
                        <span className="search-result-title">{b.title}</span>
                        {b.matchedSnippet && (
                          <span className="search-result-snippet">{b.matchedSnippet}</span>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Main Navigation Links */}
              <nav className="sidebar-nav">
                <button
                  className={`nav-item ${navTab === 'home' ? 'active' : ''}`}
                  onClick={() => setNavTab('home')}
                >
                  <Home size={18} />
                  <span>Home</span>
                </button>
                <button
                  className={`nav-item ${navTab === 'templates' ? 'active' : ''}`}
                  onClick={() => setNavTab('templates')}
                >
                  <LayoutTemplate size={18} />
                  <span>Templates</span>
                </button>
                <button
                  className={`nav-item ${navTab === 'recent' ? 'active' : ''}`}
                  onClick={() => setNavTab('recent')}
                >
                  <Clock size={18} />
                  <span>Recent</span>
                </button>
                <button
                  className={`nav-item ${navTab === 'starred' ? 'active' : ''} ${
                    dragOverTarget === 'starred' ? 'drop-target-active drop-target-starred' : ''
                  } ${draggedBoard ? 'drop-zone-ready' : ''}`}
                  onClick={() => setNavTab('starred')}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (dragOverTarget !== 'starred') setDragOverTarget('starred')
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node)) return
                    if (dragOverTarget === 'starred') setDragOverTarget(null)
                  }}
                  onDrop={handleDropOnStarred}
                  title={draggedBoard ? "Drop to add to Starred" : "Starred boards"}
                >
                  <Star size={18} className={dragOverTarget === 'starred' ? 'drop-icon-star' : ''} />
                  <span>Starred</span>
                </button>
                <button
                  className={`nav-item ${navTab === 'trash' ? 'active' : ''} ${
                    dragOverTarget === 'trash' ? 'drop-target-active drop-target-trash' : ''
                  } ${draggedBoard ? 'drop-zone-ready' : ''}`}
                  onClick={() => setNavTab('trash')}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (dragOverTarget !== 'trash') setDragOverTarget('trash')
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node)) return
                    if (dragOverTarget === 'trash') setDragOverTarget(null)
                  }}
                  onDrop={handleDropOnTrash}
                  title={draggedBoard ? "Drop to move to Trash" : "Trash"}
                >
                  <Trash2 size={18} className={dragOverTarget === 'trash' ? 'drop-icon-trash' : ''} />
                  <span>Trash</span>
                  {trashBoards.length > 0 && (
                    <span className="sidebar-trash-badge">{trashBoards.length}</span>
                  )}
                </button>
              </nav>

              <div className="sidebar-divider" />

              {/* Folders Section (renamed from Spaces) */}
              <div className="spaces-section">
                <div className="spaces-header">
                  <span className="spaces-title">FOLDERS</span>
                  <button
                    className="add-space-btn"
                    title="Create new Folder in Documents"
                    onClick={() => setIsCreatingFolder(true)}
                  >
                    <Plus size={16} />
                  </button>
                </div>

                {/* New folder input form */}
                {isCreatingFolder && (
                  <form onSubmit={handleCreateFolderSubmit} className="new-space-form">
                    <input
                      type="text"
                      className="new-space-input"
                      placeholder="Folder name..."
                      autoFocus
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      onBlur={() => !newFolderName.trim() && setIsCreatingFolder(false)}
                    />
                  </form>
                )}

                {/* Folders List */}
                <div className="spaces-list">
                  {folders.map((fld) => {
                    const isOverThis = dragOverTarget === `folder:${fld}`
                    const isCurrentFolderOfDragged = draggedBoard?.space === fld
                    const folderCount = boards.filter((b) => b.space === fld).length
                    return (
                      <button
                        key={fld}
                        className={`space-item ${activeFolder === fld && navTab === 'folder' ? 'active' : ''} ${
                          isOverThis ? 'drop-target-active drop-target-folder' : ''
                        } ${draggedBoard && !isCurrentFolderOfDragged ? 'drop-zone-ready' : ''}`}
                        onClick={() => {
                          setActiveFolder(fld)
                          setNavTab('folder')
                          if (onFolderChange) onFolderChange(fld)
                        }}
                        onDragOver={(e) => {
                          if (draggedBoard && draggedBoard.space === fld) return
                          e.preventDefault()
                          e.dataTransfer.dropEffect = 'move'
                          if (dragOverTarget !== `folder:${fld}`) {
                            setDragOverTarget(`folder:${fld}`)
                          }
                        }}
                        onDragLeave={(e) => {
                          if (e.currentTarget.contains(e.relatedTarget as Node)) return
                          if (dragOverTarget === `folder:${fld}`) {
                            setDragOverTarget(null)
                          }
                        }}
                        onDrop={(e) => handleDropOnFolder(e, fld)}
                        title={draggedBoard ? (isCurrentFolderOfDragged ? `Current folder (${fld})` : `Drop to move to ${fld}`) : fld}
                      >
                        <Folder size={16} className={`space-folder-icon ${isOverThis ? 'drop-icon-folder' : ''}`} />
                        <span className="space-name">{fld}</span>
                        {folderCount > 0 && <span className="sidebar-count-pill">{folderCount}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Pinned / Starred Quick Access */}
              {boards.some((b) => b.isStarred) && (
                <div className="sidebar-starred-section">
                  <div className="spaces-header">
                    <span className="spaces-title">PINNED</span>
                  </div>
                  <div className="spaces-list">
                    {boards
                      .filter((b) => b.isStarred)
                      .slice(0, 4)
                      .map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          className="space-item sidebar-pinned-item"
                          onClick={() => onOpenBoard(b.space, b.title)}
                          title={`${b.title} (${b.space})`}
                        >
                          <Star size={13} className="sidebar-pinned-star" fill="currentColor" />
                          <span className="space-name">{b.title}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Pinned Bottom Navigation: Notifications & Settings */}
        <div className="sidebar-footer">
          {hasActionableUpdate && (
            <button
              type="button"
              className="update-available-pill sidebar-update-pill"
              onClick={() => handleOpenSettings('updates')}
              title={`Update available: Parchment v${updateInfo?.latestVersion}`}
            >
              <ArrowUpCircle size={15} />
              <span>Update Available · v{updateInfo?.latestVersion}</span>
            </button>
          )}
          <button
            type="button"
            className={`nav-item sidebar-notifications-btn ${navTab === 'notifications' ? 'active' : ''}`}
            onClick={() => setNavTab('notifications')}
            title="Notifications"
            aria-label="Notifications"
          >
            <div className="sidebar-nav-icon-wrapper">
              <Bell size={18} />
              {unreadNotifCount > 0 && (
                <span className="sidebar-notif-badge">{unreadNotifCount}</span>
              )}
            </div>
            <span>Notifications</span>
          </button>
          <button
            type="button"
            className="nav-item btn-dashboard-settings sidebar-settings-btn"
            onClick={() => handleOpenSettings('general')}
            title={hasActionableUpdate ? `Settings (Update v${updateInfo?.latestVersion} available)` : 'Settings'}
            aria-label="Settings"
          >
            <div className="sidebar-nav-icon-wrapper">
              <Settings size={18} />
              {hasActionableUpdate && <span className="settings-update-dot" aria-hidden="true" />}
            </div>
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* MAIN DASHBOARD CONTENT */}
      <main className={`dashboard-main ${navTab === 'home' ? 'dashboard-main-home' : ''}`}>
        {navTab === 'home' && atmosphere === 'horizon' && (
          <div className="home-atmosphere-banner" aria-hidden="true" />
        )}
        {/* Top Header (only on non-home tabs) */}
        {navTab !== 'home' && (
          <header className="dashboard-topbar">
            <div className="topbar-title-row">
              <div className="topbar-heading-group">
                <h1 className="dashboard-heading">
                  {navTab === 'templates'
                    ? 'Templates for Designers'
                    : navTab === 'recent'
                    ? 'Recent Boards'
                    : navTab === 'starred'
                    ? 'Starred Boards'
                    : navTab === 'trash'
                    ? 'Trash'
                    : navTab === 'notifications'
                    ? 'Notifications'
                    : `Boards in ${activeFolder}`}
                </h1>
                {navTab === 'trash' && (
                  <p className="topbar-sub-notice">
                    Boards in Trash are kept for 30 days before permanent deletion.
                  </p>
                )}
                {navTab === 'templates' && (
                  <p className="topbar-sub-notice">
                    Pre-built frameworks for ideation, user research, wireframing, and sprints.
                  </p>
                )}
                {navTab === 'notifications' && (
                  <p className="topbar-sub-notice">
                    Activity history, cloud sync updates, and system feedback.
                  </p>
                )}
              </div>
              <div className="topbar-actions">
                {navTab === 'notifications' ? (
                  <div className="notif-view-top-actions">
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        className="btn-notif-action"
                        onClick={handleMarkAllRead}
                        title="Mark all notifications as read"
                      >
                        <CheckCheck size={15} />
                        <span>Mark all read</span>
                      </button>
                    )}
                    {notificationsList.length > 0 && (
                      <button
                        type="button"
                        className="btn-notif-action btn-notif-clear"
                        onClick={handleClearAllNotifs}
                        title="Clear all notifications"
                      >
                        <Trash2 size={15} />
                        <span>Clear all</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {(navTab === 'folder' || navTab === 'recent') && (
                      <button
                        type="button"
                        className="home-new-board-btn"
                        onClick={() => onCreateBlankBoard(navTab === 'folder' ? activeFolder : (folders[0] || 'Personal'))}
                        title="Create a new board"
                      >
                        <Plus size={15} />
                        <span>New Board</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="topbar-notif-btn"
                      onClick={() => setNavTab('notifications')}
                      title={unreadNotifCount > 0 ? `${unreadNotifCount} unread notifications` : 'Notifications'}
                      aria-label="Notifications"
                    >
                      <Bell size={16} />
                      {unreadNotifCount > 0 && <span className="topbar-notif-dot" />}
                    </button>
                    {hasActionableUpdate && (
                      <button
                        type="button"
                        className="update-available-pill"
                        onClick={() => handleOpenSettings('updates')}
                        title={`Update to Parchment v${updateInfo?.latestVersion}`}
                      >
                        <ArrowUpCircle size={14} />
                        <span>Update Available</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="topbar-notif-btn"
                      onClick={() => handleOpenSettings('general')}
                      title="Settings"
                      aria-label="Settings"
                      style={{ position: 'relative' }}
                    >
                      <Settings size={16} />
                      {hasActionableUpdate && <span className="settings-update-dot" aria-hidden="true" />}
                    </button>
                    {navTab === 'trash' && trashBoards.length > 0 && (
                      <button
                        className="btn-empty-trash"
                        onClick={handleEmptyTrash}
                        title="Permanently remove all boards from Trash"
                      >
                        <Trash2 size={15} />
                        <span>Empty Trash</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </header>
        )}

        {/* HOME TOP SECTION: HERO & DESIGNER TEMPLATES */}
        {navTab === 'home' && !searchQuery.trim() && (
          <div className="home-top-split-section">
            {/* Crisp Studio Home Header */}
            <section className="home-welcome-hero">
              <div className="home-hero-card">
                <div className="home-hero-left">
                  <h2 className="home-hero-title">
                    {userName && userName.trim().toLowerCase() !== 'there' ? (
                      <>
                        {getGreetingText()}, <span className="home-hero-name-accent">{userName}</span>
                      </>
                    ) : (
                      getGreetingText()
                    )}
                  </h2>
                  <p className="home-hero-subtitle">
                    {boards.length} {boards.length === 1 ? 'board' : 'boards'} · {folders.length}{' '}
                    {folders.length === 1 ? 'folder' : 'folders'} ·{' '}
                    {isMacPlatform() ? '~/Parchment' : 'Documents\\Parchment'}
                  </p>
                </div>

                <div className="home-hero-stats">
                  <button
                    type="button"
                    className="home-new-board-btn"
                    onClick={() => onCreateBlankBoard(folders[0] || activeFolder || 'Personal')}
                    title="Create a new board"
                  >
                    <Plus size={15} />
                    <span>New Board</span>
                  </button>
                  {hasActionableUpdate && (
                    <button
                      type="button"
                      className="update-available-pill"
                      onClick={() => handleOpenSettings('updates')}
                      title={`Update to Parchment v${updateInfo?.latestVersion}`}
                    >
                      <ArrowUpCircle size={14} />
                      <span>Update Available</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Google Drive Multi-Device Sync Notification Card */}
              {syncAlert && syncAlert.hasUpdates && (
                <div className="home-sync-notification-card">
                  <div className="sync-notification-icon-wrap">
                    <Cloud size={18} className="sync-cloud-icon" />
                  </div>
                  <div className="sync-notification-content">
                    <div className="sync-notification-title">
                      We detected updated content from your other system (<strong>{syncAlert.updatedByDeviceName || 'MacBook'}</strong>). Would you like to sync it?
                    </div>
                    <div className="sync-notification-sub">
                      {syncAlert.incomingCount} {syncAlert.incomingCount === 1 ? 'board' : 'boards'} updated: {syncAlert.incomingBoards.slice(0, 3).map((b) => `"${b.title}"`).join(', ')}{syncAlert.incomingCount > 3 ? '...' : ''} · Pre-sync safety snapshot will be preserved automatically.
                    </div>
                  </div>
                  <div className="sync-notification-actions">
                    <button
                      type="button"
                      className="btn-sync-now"
                      onClick={handleConfirmSyncNow}
                      disabled={isSyncingNow}
                    >
                      {isSyncingNow ? <Loader2 size={13} className="btn-spinner" /> : <RefreshCw size={13} />}
                      <span>{isSyncingNow ? 'Syncing...' : 'Sync Now'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-sync-dismiss"
                      onClick={() => setSyncAlert(null)}
                      title="Dismiss notification"
                      aria-label="Dismiss"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Right Column: Templates for Design Quick Shelf */}
            <section className="templates-quick-shelf">
              <div className="shelf-header">
                <div className="shelf-title-wrap">
                  <h3 className="shelf-title">Templates for Design</h3>
                  <span className="shelf-sub">Curated frameworks to quickly jumpstart your next design sprint</span>
                </div>
                <button
                  type="button"
                  className="shelf-see-all-btn"
                  onClick={() => setNavTab('templates')}
                >
                  <span>Explore all</span>
                  <LayoutTemplate size={13} />
                </button>
              </div>

              <div className="shelf-grid">
                {/* 6 compact designer templates: clean name only, subtle hover elevation, direct click-to-use */}
                {DESIGNER_TEMPLATES.slice(0, 6).map((tpl) => (
                  <div
                    key={tpl.id}
                    className="shelf-card"
                    onClick={() => {
                      if (onCreateBoardFromTemplate) {
                        onCreateBoardFromTemplate(folders[0] || activeFolder || 'Personal', tpl.id)
                      }
                    }}
                    title={`Start with ${tpl.title}`}
                  >
                    <div className="shelf-card-preview-wrap">
                      <div
                        className="shelf-card-canvas"
                        dangerouslySetInnerHTML={{ __html: tpl.thumbnailSvg }}
                      />
                    </div>
                    <div className="shelf-card-info">
                      <span className="shelf-card-title">{tpl.title}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* CONTENT SWITCH: TEMPLATES VIEW OR BOARDS VIEW */}
        {navTab === 'templates' ? (
          <div className="dashboard-templates-view">
            {/* Category tabs */}
            <div className="template-gallery-toolbar">
              <div className="template-gallery-tabs">
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`template-category-tab ${
                      templateCategory === cat ? 'active' : ''
                    }`}
                    onClick={() => setTemplateCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <span className="template-gallery-count">
                {
                  DESIGNER_TEMPLATES.filter((tpl) => {
                    const matchesCategory =
                      templateCategory === 'All' || tpl.category === templateCategory
                    const q = searchQuery.toLowerCase().trim()
                    return (
                      matchesCategory &&
                      (!q ||
                        tpl.title.toLowerCase().includes(q) ||
                        tpl.description.toLowerCase().includes(q) ||
                        tpl.category.toLowerCase().includes(q) ||
                        (tpl.badge && tpl.badge.toLowerCase().includes(q)))
                    )
                  }).length
                }{' '}
                templates
              </span>
            </div>

            {/* Template Gallery Cards Grid */}
            <div className="template-gallery-grid">
              {DESIGNER_TEMPLATES.filter((tpl) => {
                const matchesCategory =
                  templateCategory === 'All' || tpl.category === templateCategory
                const q = searchQuery.toLowerCase().trim()
                const matchesQuery =
                  !q ||
                  tpl.title.toLowerCase().includes(q) ||
                  tpl.description.toLowerCase().includes(q) ||
                  tpl.category.toLowerCase().includes(q) ||
                  (tpl.badge && tpl.badge.toLowerCase().includes(q))
                return matchesCategory && matchesQuery
              }).map((tpl) => (
                <div
                  key={tpl.id}
                  className="template-gallery-card"
                  onClick={() => {
                    if (onCreateBoardFromTemplate) {
                      onCreateBoardFromTemplate(
                        folders[0] || activeFolder || 'Personal',
                        tpl.id
                      )
                    }
                  }}
                >
                  <div className="template-gallery-preview-wrapper">
                    <div
                      className="template-gallery-preview"
                      dangerouslySetInnerHTML={{ __html: tpl.thumbnailSvg }}
                    />
                  </div>
                  <div className="template-gallery-body">
                    <div className="template-gallery-meta-row">
                      <span className="template-gallery-cat-chip">{tpl.category}</span>
                      {tpl.badge && (
                        <span className="template-gallery-badge-chip">{tpl.badge}</span>
                      )}
                    </div>
                    <h3 className="template-gallery-title">{tpl.title}</h3>
                    <p className="template-gallery-desc">{tpl.description}</p>
                    <div className="template-gallery-actions">
                      <button
                        type="button"
                        className="template-action-btn template-action-use-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (onCreateBoardFromTemplate) {
                            onCreateBoardFromTemplate(
                              folders[0] || activeFolder || 'Personal',
                              tpl.id
                            )
                          }
                        }}
                      >
                        Use
                      </button>
                      <button
                        type="button"
                        className="template-action-btn template-action-preview-btn template-gallery-learn-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          setDashboardGuideTemplate(tpl)
                        }}
                        title="Preview template overview"
                      >
                        Preview
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : navTab === 'notifications' ? (
          <div className="dashboard-notifications-view">
            {/* Filter toolbar */}
            <div className="notif-view-toolbar">
              <div className="notif-filter-tabs">
                {(['all', 'unread', 'sync', 'system'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={`notif-filter-tab ${notifFilter === filter ? 'active' : ''}`}
                    onClick={() => setNotifFilter(filter)}
                  >
                    <span>{filter.charAt(0).toUpperCase() + filter.slice(1)}</span>
                    {filter === 'unread' && unreadNotifCount > 0 && (
                      <span className="filter-badge">{unreadNotifCount}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Notifications List */}
            <div className="notif-view-list">
              {filteredNotifications.length === 0 ? (
                <div className="notif-view-empty">
                  <div className="notif-empty-icon-wrap">
                    <Bell size={32} />
                  </div>
                  <h3>No notifications</h3>
                  <p>
                    {notifFilter === 'unread'
                      ? "You're all caught up! No unread notifications."
                      : 'Activity log and sync updates will appear here.'}
                  </p>
                </div>
              ) : (
                filteredNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`notif-view-card notif-${notif.type} ${notif.read ? 'is-read' : 'is-unread'}`}
                  >
                    <div className="notif-card-icon-col">
                      <div className={`notif-icon-circle type-${notif.type}`}>
                        {notif.type === 'sync' && <RefreshCw size={15} />}
                        {notif.type === 'success' && <Check size={15} />}
                        {notif.type === 'warning' && <AlertCircle size={15} />}
                        {notif.type === 'error' && <AlertTriangle size={15} />}
                        {notif.type === 'inbox' && <Inbox size={15} />}
                        {notif.type === 'info' && <Info size={15} />}
                      </div>
                    </div>
                    <div className="notif-card-main-col">
                      <div className="notif-card-header">
                        <h4 className="notif-card-title">{notif.title}</h4>
                        {!notif.read && <span className="notif-unread-dot" />}
                        <span className="notif-card-timestamp">{formatNotifTime(notif.timestamp)}</span>
                      </div>
                      {notif.message && (
                        <p className="notif-card-message">{notif.message}</p>
                      )}
                      {notif.actionLabel && (
                        <div className="notif-card-action-row">
                          <button
                            type="button"
                            className="notif-card-action-btn"
                            onClick={() => {
                              if (notif.actionUrl === 'settings' || notif.type === 'sync') {
                                handleOpenSettings()
                              }
                            }}
                          >
                            <span>{notif.actionLabel}</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="notif-card-actions-col">
                      {!notif.read && (
                        <button
                          type="button"
                          className="btn-card-mark-read"
                          onClick={() => handleMarkSingleRead(notif.id)}
                          title="Mark as read"
                        >
                          <Check size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-card-delete"
                        onClick={() => handleDeleteSingleNotif(notif.id)}
                        title="Remove notification"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Recent Boards Section Heading - only render on home tab; other tabs already have topbar heading */}
            {navTab === 'home' && (
              <div className="recent-boards-section-header">
                <h3 className="recent-boards-heading">
                  Recently opened pages
                </h3>
              </div>
            )}

            {/* Boards Section Header & Interactive Sort Filters & View Mode Switcher */}
            <div className="boards-filter-bar">
          <div className="filter-left-group">
            <span className="filter-prefix sort-prefix">Sort by</span>
            <div className="filter-controls" ref={sortMenuRef}>
              <button
                className="filter-sort-btn"
                onClick={() => setSortMenuOpen(!sortMenuOpen)}
                title="Change sort order"
              >
                <span className="filter-label">{SORT_LABELS[sortBy]}</span>
                <ChevronDown size={14} className={`sort-chevron ${sortMenuOpen ? 'open' : ''}`} />
              </button>

              {sortMenuOpen && (
                <div className="sort-dropdown-menu">
                  <button
                    className={`sort-menu-item ${sortBy === 'last_opened' ? 'active' : ''}`}
                    onClick={() => {
                      setSortBy('last_opened')
                      setSortMenuOpen(false)
                    }}
                  >
                    <span>Last opened</span>
                    {sortBy === 'last_opened' && <Check size={14} className="sort-check-icon" />}
                  </button>
                  <button
                    className={`sort-menu-item ${sortBy === 'last_modified' ? 'active' : ''}`}
                    onClick={() => {
                      setSortBy('last_modified')
                      setSortMenuOpen(false)
                    }}
                  >
                    <span>Last modified</span>
                    {sortBy === 'last_modified' && <Check size={14} className="sort-check-icon" />}
                  </button>
                  <button
                    className={`sort-menu-item ${sortBy === 'alphabetical_asc' ? 'active' : ''}`}
                    onClick={() => {
                      setSortBy('alphabetical_asc')
                      setSortMenuOpen(false)
                    }}
                  >
                    <span>Alphabetical (A to Z)</span>
                    {sortBy === 'alphabetical_asc' && <Check size={14} className="sort-check-icon" />}
                  </button>
                  <button
                    className={`sort-menu-item ${sortBy === 'alphabetical_desc' ? 'active' : ''}`}
                    onClick={() => {
                      setSortBy('alphabetical_desc')
                      setSortMenuOpen(false)
                    }}
                  >
                    <span>Alphabetical (Z to A)</span>
                    {sortBy === 'alphabetical_desc' && <Check size={14} className="sort-check-icon" />}
                  </button>
                  <button
                    className={`sort-menu-item ${sortBy === 'created_date' ? 'active' : ''}`}
                    onClick={() => {
                      setSortBy('created_date')
                      setSortMenuOpen(false)
                    }}
                  >
                    <span>Date created</span>
                    {sortBy === 'created_date' && <Check size={14} className="sort-check-icon" />}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="filter-right-group">
            <span className="filter-count">
              {navTab === 'trash'
                ? `${displayTrashBoards.length} item${displayTrashBoards.length === 1 ? '' : 's'}`
                : navTab === 'home'
                ? `${displayBoards.length} board${displayBoards.length === 1 ? '' : 's'} across ${folders.length} folder${folders.length === 1 ? '' : 's'}`
                : `${displayBoards.length} board${displayBoards.length === 1 ? '' : 's'}`}
            </span>

            {/* View Mode Toggle: Grid [ ⊞ ] vs Line [ ☰ ] */}
            <div className="view-mode-toggle">
              <button
                className={`view-toggle-btn ${viewMode === 'card' ? 'active' : ''}`}
                onClick={() => handleViewModeChange('card')}
                title="Grid view"
                aria-label="Grid view"
              >
                <LayoutGrid size={16} />
              </button>
              <button
                className={`view-toggle-btn ${viewMode === 'line' ? 'active' : ''}`}
                onClick={() => handleViewModeChange('line')}
                title="Line view"
                aria-label="Line view"
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* BOARDS CONTENT: TRASH VIEW OR ACTIVE BOARDS VIEW */}
        {navTab === 'trash' ? (
          displayTrashBoards.length === 0 ? (
            <div className="no-boards-empty trash-empty-state">
              <div className="trash-empty-icon-wrap">
                <Trash2 size={40} className="empty-trash-icon" />
              </div>
              <h3>Trash is empty</h3>
              <p>Boards you delete will be kept here for 30 days before being permanently removed.</p>
            </div>
          ) : viewMode === 'card' ? (
            /* Trash Card View (Grid) */
            <div className="boards-grid">
              {displayTrashBoards.map((board) => {
                const daysLeft = getDaysRemainingInTrash(board.deletedAt)
                return (
                  <div
                    key={board.id}
                    className="board-card trash-board-card"
                  >
                    {/* Card Thumbnail Art with Trash Accent */}
                    <div className={`board-card-thumb trash-card-thumb ${board.thumbnail ? 'has-live-thumb' : ''}`}>
                      {board.thumbnail ? (
                        renderCardThumbnail(board, true)
                      ) : (
                        <div className="thumb-art-canvas">
                          <div className="thumb-art-grid" />
                          <div className="thumb-trash-watermark">
                            <Trash2 size={44} />
                          </div>
                        </div>
                      )}

                      <div className="card-top-actions">
                        <span className={`trash-days-badge ${daysLeft <= 5 ? 'expiring-soon' : ''}`}>
                          {daysLeft} day{daysLeft === 1 ? '' : 's'} left
                        </span>
                      </div>
                    </div>

                    {/* Card Info */}
                    <div className="board-card-info">
                      <div className="card-title-row">
                        <h3 className="card-board-title" title={board.title}>
                          {board.title}
                        </h3>
                      </div>
                      <div className="card-inline-meta">
                        <span className="card-inline-folder">
                          <Folder size={12} />
                          <span>{board.originalSpace || board.space}</span>
                        </span>
                        <span>·</span>
                        <span>Deleted {formatRelativeDate(board.deletedAt)}</span>
                      </div>

                      {/* Trash action buttons */}
                      <div className="trash-card-btn-row">
                        <button
                          className="btn-trash-restore"
                          onClick={() => handleRestoreBoard(board)}
                          title="Restore to original folder"
                        >
                          <RotateCcw size={13} />
                          <span>Restore</span>
                        </button>
                        <button
                          className="btn-trash-delete-forever"
                          onClick={() => handlePermanentDeleteBoard(board)}
                          title="Delete permanently from disk"
                        >
                          <Trash2 size={13} />
                          <span>Delete forever</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            /* Trash Line View (Table) */
            <div className="boards-line-table">
              <div className="line-table-header">
                <div className="line-col col-name">Name</div>
                <div className="line-col col-space">Original Folder</div>
                <div className="line-col col-opened">Retention</div>
                <div className="line-col col-actions" />
              </div>

              <div className="line-table-body">
                {displayTrashBoards.map((board) => {
                  const daysLeft = getDaysRemainingInTrash(board.deletedAt)
                  return (
                    <div key={board.id} className="line-table-row trash-table-row">
                      <div className="line-col col-name">
                        {board.thumbnail ? (
                          renderLineThumbnail(board, true)
                        ) : (
                          <div className="line-board-badge trash-badge">
                            <Trash2 size={15} />
                          </div>
                        )}
                        <div className="line-board-meta">
                          <span className="line-board-title" title={board.title}>
                            {board.title}
                          </span>
                          <span className="line-board-subtitle">
                            Deleted {formatTableDate(board.deletedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="line-col col-space">
                        <span className="line-folder-pill">{board.originalSpace || board.space}</span>
                      </div>

                      <div className="line-col col-opened">
                        <span className={`trash-table-days ${daysLeft <= 5 ? 'expiring-soon' : ''}`}>
                          {daysLeft} day{daysLeft === 1 ? '' : 's'} left
                        </span>
                      </div>

                      <div className="line-col col-actions trash-row-actions">
                        <button
                          className="btn-trash-restore"
                          onClick={() => handleRestoreBoard(board)}
                          title="Restore"
                        >
                          <RotateCcw size={13} />
                          <span>Restore</span>
                        </button>
                        <button
                          className="btn-trash-delete-forever"
                          onClick={() => handlePermanentDeleteBoard(board)}
                          title="Delete permanently"
                        >
                          <Trash2 size={13} />
                          <span>Delete forever</span>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        ) : (
          /* Active Boards Rendering */
          <>
            {viewMode === 'card' ? (
              /* Card View (Grid) */
              <div className="boards-grid">
                {displayBoards.map((board) => (
                  <div
                    key={board.id}
                    className={`board-card ${draggedBoard?.id === board.id ? 'is-dragging' : ''}`}
                    draggable={true}
                    onDragStart={(e) => handleDragStart(e, board)}
                    onDragEnd={handleDragEnd}
                    onClick={(e) => {
                      if (isDraggingRef.current) return
                      if (e.ctrlKey || e.metaKey) {
                        handleOpenInNewWindow(board.space, board.title)
                      } else {
                        onOpenBoard(board.space, board.title)
                      }
                    }}
                    onAuxClick={(e) => {
                      if (e.button === 1) {
                        e.preventDefault()
                        handleOpenInNewWindow(board.space, board.title)
                      }
                    }}
                    onContextMenu={(e) => handleOpenContextMenu(e, board)}
                  >
                    {/* Card Thumbnail Art */}
                    <div
                      className={`board-card-thumb ${board.thumbnail ? 'has-live-thumb' : ''}`}
                    >
                      {board.thumbnail ? (
                        renderCardThumbnail(board, false)
                      ) : (
                        <div className="thumb-art-canvas">
                          <div className="thumb-art-grid" />
                          <div className="thumb-art-card tac-1" />
                          <div className="thumb-art-card tac-2" />
                        </div>
                      )}

                      {/* Star Button overlay top-right */}
                      <div className="card-top-actions" onClick={(e) => e.stopPropagation()} onDragStart={(e) => e.stopPropagation()}>
                        <button
                          className={`board-star-btn ${board.isStarred ? 'starred' : ''}`}
                          onClick={(e) => handleToggleStar(e, board)}
                          title={board.isStarred ? 'Unstar board' : 'Star board'}
                          draggable={false}
                        >
                          <Star
                            size={16}
                            fill={board.isStarred ? '#f59e0b' : 'none'}
                            color={board.isStarred ? '#f59e0b' : '#64748b'}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Card Info */}
                    <div className="board-card-info">
                      <div className="card-title-row">
                        <h3 className="card-board-title" title={board.title}>
                          {board.title}
                        </h3>
                        <div className="card-menu-wrapper" onClick={(e) => e.stopPropagation()} onDragStart={(e) => e.stopPropagation()}>
                          <button
                            className={`card-menu-btn ${contextBoard?.id === board.id ? 'active' : ''}`}
                            onClick={(e) => handleOpenContextMenu(e, board)}
                            title="Options"
                            draggable={false}
                          >
                            <MoreVertical size={16} />
                          </button>
                        </div>
                      </div>
                      {board.matchedSnippet && (
                        <div className="card-deep-match-row">
                          <span className="card-deep-match-chip" title={board.matchedSnippet}>
                            <FileText size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                            {board.matchedSnippet}
                          </span>
                        </div>
                      )}
                      <div className="card-inline-meta">
                        {navTab !== 'folder' && (
                          <>
                            <button
                              type="button"
                              className="card-inline-folder"
                              onClick={(e) => {
                                e.stopPropagation()
                                setActiveFolder(board.space)
                                setNavTab('folder')
                                if (onFolderChange) onFolderChange(board.space)
                              }}
                              onDragStart={(e) => e.stopPropagation()}
                              draggable={false}
                              title={`View ${board.space} folder`}
                            >
                              <Folder size={12} />
                              <span>{board.space}</span>
                            </button>
                            <span>·</span>
                          </>
                        )}
                        <span className="card-updated-text">{formatRelativeDate(board.updatedAt)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Line View (List Table) */
              <div className="boards-line-table">
                <div className="line-table-header">
                  <div className="line-col col-name">Name</div>
                  <div className="line-col col-space">Folder</div>
                  <div className="line-col col-opened">Last opened</div>
                  <div className="line-col col-actions" />
                </div>

                <div className="line-table-body">
                  {displayBoards.map((board, idx) => {
                    const badge = getRowIcon(idx)
                    return (
                      <div
                        key={board.id}
                        className={`line-table-row ${draggedBoard?.id === board.id ? 'is-dragging' : ''}`}
                        draggable={true}
                        onDragStart={(e) => handleDragStart(e, board)}
                        onDragEnd={handleDragEnd}
                        onClick={(e) => {
                          if (isDraggingRef.current) return
                          if (e.ctrlKey || e.metaKey) {
                            handleOpenInNewWindow(board.space, board.title)
                          } else {
                            onOpenBoard(board.space, board.title)
                          }
                        }}
                        onAuxClick={(e) => {
                          if (e.button === 1) {
                            e.preventDefault()
                            handleOpenInNewWindow(board.space, board.title)
                          }
                        }}
                        onContextMenu={(e) => handleOpenContextMenu(e, board)}
                      >
                        {/* Name Column */}
                        <div className="line-col col-name">
                          {board.thumbnail ? (
                            renderLineThumbnail(board, false)
                          ) : (
                            <div
                              className="line-board-badge"
                              style={{ backgroundColor: badge.bg, color: badge.color }}
                            >
                              {badge.icon}
                            </div>
                          )}
                          <div className="line-board-meta">
                            <span className="line-board-title" title={board.title}>
                              {board.title}
                            </span>
                            {board.matchedSnippet ? (
                              <span className="line-matched-snippet" title={board.matchedSnippet}>
                                📝 {board.matchedSnippet}
                              </span>
                            ) : (
                              <span className="line-board-subtitle">
                                Modified {formatTableDate(board.updatedAt)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Space / Folder Column */}
                        <div className="line-col col-space">
                          {navTab !== 'folder' ? (
                            <span
                              className="line-folder-pill card-space-badge-interactive"
                              onClick={(e) => {
                                e.stopPropagation()
                                setActiveFolder(board.space)
                                setNavTab('folder')
                                if (onFolderChange) onFolderChange(board.space)
                              }}
                              onDragStart={(e) => e.stopPropagation()}
                              draggable={false}
                              title={`View ${board.space} folder`}
                            >
                              {board.space}
                            </span>
                          ) : (
                            <span className="line-folder-pill-muted" style={{ color: 'var(--ink-mute, #a1a1aa)', fontSize: 13 }}>—</span>
                          )}
                        </div>

                        {/* Last Opened Column */}
                        <div className="line-col col-opened">
                          <span className="line-opened-text">{formatTableDate(board.updatedAt)}</span>
                        </div>

                        {/* Actions Column (Star & 3-dots) */}
                        <div className="line-col col-actions" onClick={(e) => e.stopPropagation()} onDragStart={(e) => e.stopPropagation()}>
                          <button
                            className={`board-star-btn ${board.isStarred ? 'starred' : ''}`}
                            onClick={(e) => handleToggleStar(e, board)}
                            title={board.isStarred ? 'Unstar board' : 'Star board'}
                            draggable={false}
                          >
                            <Star
                              size={16}
                              fill={board.isStarred ? '#f59e0b' : 'none'}
                              color={board.isStarred ? '#f59e0b' : '#94a3b8'}
                            />
                          </button>

                          <button
                            className={`card-menu-btn ${contextBoard?.id === board.id ? 'active' : ''}`}
                            onClick={(e) => handleOpenContextMenu(e, board)}
                            title="Options"
                            draggable={false}
                          >
                            <MoreVertical size={16} />
                          </button>
                        </div>
                      </div>
                    )
                  })}

                  {/* Blank Board Row at the end on active tabs */}
                  {navTab !== 'starred' && !searchQuery.trim() && (
                    <div
                      className="line-table-row line-table-new-board-row"
                      onClick={() => onCreateBlankBoard(navTab === 'folder' ? activeFolder : (folders[0] || 'Personal'))}
                      title="Create blank board"
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onCreateBlankBoard(navTab === 'folder' ? activeFolder : (folders[0] || 'Personal'))
                        }
                      }}
                    >
                      <div className="line-col col-name">
                        <div className="line-board-badge line-new-board-badge">
                          <Plus size={16} />
                        </div>
                        <div className="line-board-meta">
                          <span className="line-board-title new-board-row-title">+ Blank board</span>
                          <span className="line-board-subtitle">Create a new board in {navTab === 'folder' ? activeFolder : (folders[0] || 'Personal')}</span>
                        </div>
                      </div>
                      <div className="line-col col-space">
                        <span className="line-folder-pill">{navTab === 'folder' ? activeFolder : (folders[0] || 'Personal')}</span>
                      </div>
                      <div className="line-col col-opened">
                        <span className="line-opened-text">—</span>
                      </div>
                      <div className="line-col col-owner">
                        <span className="line-owner-text">—</span>
                      </div>
                      <div className="line-col col-actions" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Empty state when searching or on Starred tab with no boards */}
            {displayBoards.length === 0 && (searchQuery.trim() || navTab === 'starred') && (
              <div className="no-boards-empty">
                {searchQuery.trim() ? (
                  <>
                    <Search size={36} className="empty-folder-icon" />
                    <h3>No boards found</h3>
                    <p>No boards match &ldquo;{searchQuery}&rdquo;. Try another search term.</p>
                  </>
                ) : (
                  <>
                    <Star size={36} className="empty-folder-icon" />
                    <h3>No starred boards</h3>
                    <p>You have not starred any boards yet. Click the star icon on any board to keep it here.</p>
                  </>
                )}
              </div>
            )}
          </>
        )}
          </>
        )}
      </main>

      {/* REUSABLE CONTEXT MENU (Options & Right Click) */}
      {contextBoard && contextMenuPos && (
        <div
          ref={contextMenuRef}
          className="board-context-menu card-dropdown-menu"
          style={{ top: contextMenuPos.y, left: contextMenuPos.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="context-menu-item"
            onClick={() => {
              const b = contextBoard
              setContextBoard(null)
              setContextMenuPos(null)
              onOpenBoard(b.space, b.title)
            }}
          >
            <FolderOpen size={15} />
            <span>Open board</span>
          </button>

          <button
            className="context-menu-item"
            onClick={() => {
              const b = contextBoard
              setContextBoard(null)
              setContextMenuPos(null)
              handleOpenInNewWindow(b.space, b.title)
            }}
          >
            <ExternalLink size={15} />
            <span>Open in new window</span>
          </button>

          <button
            className="context-menu-item"
            onClick={async () => {
              const b = contextBoard
              setContextBoard(null)
              setContextMenuPos(null)
              const newStatus = await toggleStarBoard(b.space, b.title)
              setBoards((prev) =>
                prev.map((item) => (item.id === b.id ? { ...item, isStarred: newStatus } : item))
              )
            }}
          >
            <Star
              size={15}
              fill={contextBoard.isStarred ? '#f59e0b' : 'none'}
              color={contextBoard.isStarred ? '#f59e0b' : '#334155'}
            />
            <span>{contextBoard.isStarred ? 'Unstar this board' : 'Star this board'}</span>
          </button>

          <button
            className="context-menu-item"
            onClick={() => handleRenameBoard(contextBoard)}
          >
            <Edit2 size={15} />
            <span>Rename</span>
          </button>

          <button
            className="context-menu-item"
            onClick={() => handleDuplicateBoard(contextBoard)}
          >
            <Copy size={15} />
            <span>Duplicate</span>
          </button>

          <button
            className="context-menu-item"
            onClick={() => handleShowDetails(contextBoard)}
          >
            <Info size={15} />
            <span>Board details</span>
          </button>

          <button
            className="context-menu-item"
            onClick={() => handleDownloadBackup(contextBoard)}
          >
            <Download size={15} />
            <span>Download board backup</span>
          </button>

          <button
            className="context-menu-item"
            onClick={() => handleStartMoveBoard(contextBoard)}
          >
            <FolderInput size={15} />
            <span>Move to Folder...</span>
          </button>

          <button
            className="context-menu-item"
            onClick={() => {
              const b = contextBoard
              setContextBoard(null)
              setContextMenuPos(null)
              setVersionHistoryTarget({ space: b.space, title: b.title })
            }}
          >
            <History size={15} />
            <span>Version history & revert</span>
          </button>

          <div className="context-menu-divider" />

          <button
            className="context-menu-item danger"
            onClick={() => handleDeleteBoard(contextBoard)}
          >
            <Trash2 size={15} />
            <span>Move to Trash</span>
          </button>
        </div>
      )}

      {/* BOARD DETAILS MODAL */}
      {boardDetails && (
        <div className="modal-backdrop" onClick={() => setBoardDetails(null)}>
          <div className="board-details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <Info size={20} className="modal-header-icon" />
                <h3>Board details</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setBoardDetails(null)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div className="details-header-card">
                <div className="details-badge">
                  <FileText size={24} color="#0284c7" />
                </div>
                <div className="details-main-info">
                  <h4 className="details-board-name">{boardDetails.title}</h4>
                  <span className="details-file-path">{boardDetails.filePath}</span>
                </div>
              </div>

              <div className="details-stats-grid">
                <div className="stat-card">
                  <span className="stat-label">File Size</span>
                  <span className="stat-value">{boardDetails.fileSizeStr}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Total Elements</span>
                  <span className="stat-value">{boardDetails.elementCounts.total}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Sticky Notes</span>
                  <span className="stat-value">{boardDetails.elementCounts.stickies}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Shapes</span>
                  <span className="stat-value">{boardDetails.elementCounts.shapes}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Connectors</span>
                  <span className="stat-value">{boardDetails.elementCounts.connectors}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Photos & GIFs</span>
                  <span className="stat-value">{boardDetails.elementCounts.media}</span>
                </div>
              </div>

              <div className="details-meta-list">
                <div className="meta-list-row">
                  <span className="meta-key">Folder</span>
                  <span className="meta-val font-semibold">{boardDetails.space}</span>
                </div>
                <div className="meta-list-row">
                  <span className="meta-key">Created</span>
                  <span className="meta-val">{formatFullDate(boardDetails.createdAt)}</span>
                </div>
                <div className="meta-list-row">
                  <span className="meta-key">Last opened / modified</span>
                  <span className="meta-val">{formatFullDate(boardDetails.updatedAt)}</span>
                </div>
                <div className="meta-list-row">
                  <span className="meta-key">Owner / Author</span>
                  <span className="meta-val">{boardDetails.author}</span>
                </div>
                <div className="meta-list-row">
                  <span className="meta-key">Starred</span>
                  <span className="meta-val">{boardDetails.isStarred ? 'Yes (Starred)' : 'No'}</span>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-modal-primary" onClick={() => setBoardDetails(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOVE TO FOLDER MODAL */}
      {movingBoard && (
        <div className="modal-backdrop" onClick={() => setMovingBoard(null)}>
          <div className="move-folder-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <FolderInput size={20} className="modal-header-icon" />
                <h3>Move &ldquo;{movingBoard.title}&rdquo;</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setMovingBoard(null)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmMoveBoard}>
              <div className="modal-body">
                <p className="modal-desc">
                  Select a destination folder in Documents\Parchment:
                </p>

                <div className="folder-selection-list">
                  {folders.map((fld) => (
                    <label
                      key={fld}
                      className={`folder-select-item ${targetFolder === fld ? 'selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="folderSelect"
                        value={fld}
                        checked={targetFolder === fld}
                        onChange={() => setTargetFolder(fld)}
                      />
                      <Folder size={18} className="fld-icon" />
                      <span className="fld-label">{fld}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setMovingBoard(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-modal-primary"
                  disabled={!targetFolder || targetFolder === movingBoard.space}
                >
                  Move board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KEYBOARD SHORTCUTS MODAL */}
      {isShortcutsModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsShortcutsModalOpen(false)}>
          <div
            className="modal-dialog shortcuts-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-modal-title"
          >
            <div className="modal-header">
              <div className="modal-title-with-icon">
                <Keyboard size={20} className="modal-header-icon" />
                <h3 id="shortcuts-modal-title">Keyboard Shortcuts</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setIsShortcutsModalOpen(false)}
                title="Close (Esc)"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body shortcuts-modal-body">
              <div className="shortcuts-category">
                <div className="shortcuts-cat-title">Navigation & View</div>
                <div className="shortcuts-list">
                  <div className="shortcut-row">
                    <span className="shortcut-label">Pan canvas</span>
                    <span className="shortcut-keys"><kbd>Space</kbd>+Drag / Middle click</span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Zoom in / out</span>
                    <span className="shortcut-keys"><kbd>{isMacPlatform() ? 'Pinch / Wheel' : 'Mouse Wheel'}</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Reset zoom 100%</span>
                    <span className="shortcut-keys"><kbd>{getModKeyLabel()}</kbd>+<kbd>0</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Fit view to content</span>
                    <span className="shortcut-keys"><kbd>Shift</kbd>+<kbd>1</kbd></span>
                  </div>
                </div>
              </div>

              <div className="shortcuts-category">
                <div className="shortcuts-cat-title">Creation Tools</div>
                <div className="shortcuts-list">
                  <div className="shortcut-row">
                    <span className="shortcut-label">Select / Pointer</span>
                    <span className="shortcut-keys"><kbd>V</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Sticky note</span>
                    <span className="shortcut-keys"><kbd>S</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Text note</span>
                    <span className="shortcut-keys"><kbd>T</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Shape / Rectangle</span>
                    <span className="shortcut-keys"><kbd>R</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Arrow / Connector</span>
                    <span className="shortcut-keys"><kbd>A</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Draw pen</span>
                    <span className="shortcut-keys"><kbd>P</kbd></span>
                  </div>
                </div>
              </div>

              <div className="shortcuts-category">
                <div className="shortcuts-cat-title">Editing & Operations</div>
                <div className="shortcuts-list">
                  <div className="shortcut-row">
                    <span className="shortcut-label">Undo action</span>
                    <span className="shortcut-keys"><kbd>{getModKeyLabel()}</kbd>+<kbd>Z</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Redo action</span>
                    <span className="shortcut-keys"><kbd>{getModKeyLabel()}</kbd>+<kbd>{isMacPlatform() ? 'Shift+Z' : 'Y'}</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Duplicate selection</span>
                    <span className="shortcut-keys"><kbd>{getModKeyLabel()}</kbd>+<kbd>D</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Delete selection</span>
                    <span className="shortcut-keys"><kbd>Del</kbd> / <kbd>Backspace</kbd></span>
                  </div>
                  <div className="shortcut-row">
                    <span className="shortcut-label">Copy / Paste</span>
                    <span className="shortcut-keys"><kbd>{getModKeyLabel()}</kbd>+<kbd>C</kbd> / <kbd>V</kbd></span>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-modal-primary"
                onClick={() => setIsShortcutsModalOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FEATURE GUIDE MODAL */}
      {isFeaturesModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsFeaturesModalOpen(false)}>
          <div
            className="modal-dialog features-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="features-modal-title"
          >
            <div className="modal-header">
              <div className="modal-title-with-icon">
                <Compass size={20} className="modal-header-icon" />
                <h3 id="features-modal-title">Feature Guide</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setIsFeaturesModalOpen(false)}
                title="Close (Esc)"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body features-modal-body">
              <div className="home-feature-card">
                <div className="feature-icon-wrap feature-icon-connector">
                  <Zap size={20} />
                </div>
                <div className="feature-card-content">
                  <h4 className="feature-card-title">Smart Miro Connectors</h4>
                  <p className="feature-card-desc">
                    Orthogonal 90° elbow routes and midpoint snaps automatically connect stickies & diagram shapes.
                  </p>
                  <span className="feature-shortcut-pill">Shortcut: <kbd>A</kbd></span>
                </div>
              </div>

              <div className="home-feature-card">
                <div className="feature-icon-wrap feature-icon-sticky">
                  <StickyNote size={20} />
                </div>
                <div className="feature-card-content">
                  <h4 className="feature-card-title">Stickies & Diagram Shapes</h4>
                  <p className="feature-card-desc">
                    10 Miro pastel colors, frames, flowcharts, tables, and scalable custom vector geometry.
                  </p>
                  <span className="feature-shortcut-pill">Shortcuts: <kbd>S</kbd> Sticky &nbsp; <kbd>R</kbd> Rect</span>
                </div>
              </div>

              <div className="home-feature-card">
                <div className="feature-icon-wrap feature-icon-media">
                  <Image size={20} />
                </div>
                <div className="feature-card-content">
                  <h4 className="feature-card-title">Animated GIFs & Brand Logos</h4>
                  <p className="feature-card-desc">
                    Live canvas GIF animation playback, drag-and-drop local images, and vector company logos.
                  </p>
                  <span className="feature-shortcut-pill">Drop or Paste: <kbd>Ctrl</kbd>+<kbd>V</kbd></span>
                </div>
              </div>

              <div className="home-feature-card">
                <div className="feature-icon-wrap feature-icon-timer">
                  <Timer size={20} />
                </div>
                <div className="feature-card-content">
                  <h4 className="feature-card-title">Focus Timer & Soundscapes</h4>
                  <p className="feature-card-desc">
                    Built-in sprint timer with generative nature soundscapes.
                  </p>
                  <span className="feature-shortcut-pill">Top bar timer clock</span>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-modal-primary"
                onClick={() => setIsFeaturesModalOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Template Methodology & Learning Guide Modal */}
      <TemplateGuideModal
        template={dashboardGuideTemplate}
        isOpen={!!dashboardGuideTemplate}
        onClose={() => setDashboardGuideTemplate(null)}
        onUseTemplate={(tpl) => {
          setDashboardGuideTemplate(null)
          if (onCreateBoardFromTemplate) {
            onCreateBoardFromTemplate(
              folders[0] || activeFolder || 'Personal',
              tpl.id
            )
          }
        }}
        mode="create"
      />

      {/* Fallback settings modal if opened standalone */}
      <AppSettingsModal
        isOpen={isInternalSettingsOpen}
        onClose={() => {
          setIsInternalSettingsOpen(false)
          setInternalSettingsTab('general')
        }}
        initialCategory={internalSettingsTab}
      />

      {/* Board Version History & Safe Revert Modal */}
      {versionHistoryTarget && (
        <BoardVersionHistoryModal
          isOpen={!!versionHistoryTarget}
          onClose={() => setVersionHistoryTarget(null)}
          space={versionHistoryTarget.space}
          title={versionHistoryTarget.title}
          onReverted={loadData}
        />
      )}

      {/* Unified Notification Center Modal */}
      <NotificationCenterModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
      />

      {/* First-Run Welcome & Setup Onboarding Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onComplete={(name) => {
          setLocalUserName(name)
          setIsOnboardingOpen(false)
          loadData()
        }}
      />

      {/* Toast Feedback for Drag-and-Drop and Board Actions */}
      {toastMessage && (
        <div className="dashboard-toast-pill" key={toastMessage.id}>
          <div className="toast-pill-icon">{toastMessage.icon}</div>
          <span className="toast-pill-text">{toastMessage.text}</span>
        </div>
      )}
    </div>
  )
}

export default ParchmentDashboard
