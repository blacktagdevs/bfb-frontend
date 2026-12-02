import { Bell, FileSignature, Handshake, MessageCircle, ScrollText, Sparkles, Star, type LucideIcon } from 'lucide-react'

import { notificationCopy, relativeTime } from './notificationCopy'
import type { Notification, NotificationCategory } from './notificationsApi'
import './Notifications.css'

const ICONS: Record<NotificationCategory, LucideIcon> = {
  matches: Sparkles,
  proposals: FileSignature,
  agreements: ScrollText,
  exchanges: Handshake,
  messages: MessageCircle,
  reviews: Star,
}

/** One notification, as a button that opens it. `businessName` says which business it is for. */
export function NotificationRow({ notification, businessName, onOpen }: { notification: Notification; businessName?: string; onOpen: (notification: Notification) => void }) {
  const Icon = ICONS[notification.category] ?? Bell
  const { title, line } = notificationCopy(notification)
  const unread = !notification.read_at
  return (
    <li>
      <button type="button" className={`notification-row ${unread ? 'notification-unread' : ''}`} onClick={() => onOpen(notification)}>
        <span className="notification-icon" aria-hidden="true"><Icon size={16} /></span>
        <span className="notification-text">
          <strong>{title}</strong>
          <span>{line}</span>
          <small>
            <time dateTime={notification.created_at}>{relativeTime(notification.created_at)}</time>
            {businessName ? ` · ${businessName}` : ''}
          </small>
        </span>
        {unread && <span className="notification-unread-mark"><span className="visually-hidden">Unread</span></span>}
      </button>
    </li>
  )
}
