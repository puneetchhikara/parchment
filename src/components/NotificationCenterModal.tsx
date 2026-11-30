import React, { useState, useEffect, useRef } from 'react'
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  X,
  Cloud,
  AlertTriangle,
  Info,
  Inbox,
  Clock,
  ArrowUpCircle,
} from 'lucide-react'
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearAllNotifications,
  type ParchmentNotification,
} from '../utils/notificationStore'

interface NotificationCenterModalProps {
  isOpen: boolean
  onClose: () => void
  onOpenInbox?: () => void
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  isOpen,
  onClose,
  onOpenInbox,
}) => {
  const [items, setItems] = useState<ParchmentNotification[]>(() => getNotifications())
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const refresh = () => setItems(getNotifications())
    window.addEventListener('parchment:notifications-changed', refresh)
    return () => window.removeEventListener('parchment:notifications-changed', refresh)
  }, [])

  // Auto-close on click outside
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const unreadCount = items.filter((n) => !n.read).length

  const formatTimestamp = (ts: number) => {
    const diffSec = Math.floor((Date.now() - ts) / 1000)
    if (diffSec < 60) return 'Just now'
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
    const days = Math.floor(diffSec / 86400)
    return `${days}d ago`
  }

  const getIconForType = (type: ParchmentNotification['type']) => {
    switch (type) {
      case 'success':
        return <Check size={14} className="notif-icon-success" />
      case 'warning':
      case 'error':
        return <AlertTriangle size={14} className="notif-icon-warning" />
      case 'sync':
        return <Cloud size={14} className="notif-icon-sync" />
      case 'inbox':
        return <Inbox size={14} className="notif-icon-inbox" />
      case 'update':
        return <ArrowUpCircle size={14} className="notif-icon-update" />
      default:
        return <Info size={14} className="notif-icon-info" />
    }
  }

  return (
    <div className="notif-flyout-backdrop">
      <div className="notif-flyout-panel" ref={panelRef} role="dialog" aria-label="Notification Center">
        {/* Header */}
        <div className="notif-flyout-header">
          <div className="notif-header-title-wrap">
            <Bell size={16} />
            <span className="notif-header-title">Notifications</span>
            {unreadCount > 0 && <span className="notif-unread-count-badge">{unreadCount}</span>}
          </div>
          <div className="notif-header-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="notif-header-btn"
                onClick={() => markAllNotificationsAsRead()}
                title="Mark all as read"
              >
                <CheckCheck size={14} />
                <span>Mark read</span>
              </button>
            )}
            {items.length > 0 && (
              <button
                type="button"
                className="notif-header-btn danger"
                onClick={() => clearAllNotifications()}
                title="Clear all notifications"
              >
                <Trash2 size={13} />
              </button>
            )}
            <button
              type="button"
              className="notif-close-btn"
              onClick={onClose}
              title="Close notifications"
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Content list */}
        <div className="notif-flyout-list">
          {items.length === 0 ? (
            <div className="notif-empty-state">
              <div className="notif-empty-icon">
                <Bell size={28} />
              </div>
              <div className="notif-empty-title">All caught up</div>
              <div className="notif-empty-desc">System events, sync updates, and incoming inbox items will show up here.</div>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={`notif-card-item ${!item.read ? 'unread' : ''}`}
                onClick={() => markNotificationAsRead(item.id)}
              >
                <div className="notif-card-badge">{getIconForType(item.type)}</div>
                <div className="notif-card-body">
                  <div className="notif-card-title-row">
                    <span className="notif-card-title">{item.title}</span>
                    <span className="notif-card-time">
                      <Clock size={11} />
                      {formatTimestamp(item.timestamp)}
                    </span>
                  </div>
                  {item.message && <div className="notif-card-message">{item.message}</div>}
                  {item.type === 'inbox' && onOpenInbox && (
                    <button
                      type="button"
                      className="notif-card-action-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        onClose()
                        onOpenInbox()
                      }}
                    >
                      <Inbox size={12} />
                      <span>Open Inbox Drawer</span>
                    </button>
                  )}
                  {item.type === 'update' && (
                    <button
                      type="button"
                      className="notif-card-action-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        markNotificationAsRead(item.id)
                        onClose()
                        window.dispatchEvent(
                          new CustomEvent('parchment:open-settings-tab', { detail: { tab: 'updates' } })
                        )
                      }}
                    >
                      <ArrowUpCircle size={12} />
                      <span>{item.actionLabel || 'Review Update'}</span>
                    </button>
                  )}
                </div>
                {!item.read && <div className="notif-card-unread-dot" />}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
