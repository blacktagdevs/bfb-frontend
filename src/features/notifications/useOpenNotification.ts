import { useCallback } from 'react'

import { useAppNavigate } from '../../app/router/useAppNavigate'
import { switchBusiness } from '../../lib/businesses/activeBusiness'
import { notificationPath } from './notificationCopy'
import { markNotificationRead, type Notification } from './notificationsApi'
import { refreshUnread } from './unreadNotifications'

/**
 * Open a notification: mark it read and go to its page, as the business it is about. Marking
 * read never holds up the navigation; if it fails the notification just stays unread.
 */
export function useOpenNotification() {
  const go = useAppNavigate()
  return useCallback(
    (notification: Notification) => {
      if (!notification.read_at) {
        markNotificationRead(notification.id)
          .then(() => refreshUnread())
          .catch(() => {})
      }
      const path = notificationPath(notification)
      if (!path) return
      if (notification.business_id) switchBusiness(notification.business_id)
      go(path)
    },
    [go],
  )
}
