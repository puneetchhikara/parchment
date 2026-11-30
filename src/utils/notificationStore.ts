/**
 * Unified Notification Store & Event Bus
 * Tracks persistent and transient notifications across Canvas & Dashboard
 */

export type NotificationType = 'info' | 'success' | 'warning' | 'error' | 'sync' | 'inbox' | 'update'

export interface ParchmentNotification {
  id: string
  title: string
  message?: string
  type: NotificationType
  timestamp: number
  read: boolean
  actionLabel?: string
  actionUrl?: string
  metadata?: Record<string, any>
}

const STORAGE_KEY = 'parchment_notifications_v1'
const MAX_STORED_NOTIFICATIONS = 50

export function getNotifications(): ParchmentNotification[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return [
    {
      id: 'welcome-init',
      title: 'Welcome to Parchment',
      message: 'Your personal offline-first visual workspace is ready. Boards save automatically to your machine.',
      type: 'info',
      timestamp: Date.now() - 3600000,
      read: true,
    },
  ]
}

export function saveNotifications(items: ParchmentNotification[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_STORED_NOTIFICATIONS)))
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('parchment:notifications-changed', { detail: items }))
  }
}

export function addNotification(item: Omit<ParchmentNotification, 'id' | 'timestamp' | 'read'>): ParchmentNotification {
  const current = getNotifications()
  const notification: ParchmentNotification = {
    ...item,
    id: 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    timestamp: Date.now(),
    read: false,
  }
  const next = [notification, ...current].slice(0, MAX_STORED_NOTIFICATIONS)
  saveNotifications(next)
  return notification
}

export function markNotificationAsRead(id: string): void {
  const current = getNotifications()
  const next = current.map((n) => (n.id === id ? { ...n, read: true } : n))
  saveNotifications(next)
}

export function markAllNotificationsAsRead(): void {
  const current = getNotifications()
  const next = current.map((n) => ({ ...n, read: true }))
  saveNotifications(next)
}

export function clearAllNotifications(): void {
  saveNotifications([])
}

export function getUnreadCount(): number {
  return getNotifications().filter((n) => !n.read).length
}
