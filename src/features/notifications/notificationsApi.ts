import { apiGet, apiPost, apiPut } from '../../lib/api/requests'
import type { components } from '../../lib/api/schema'

type Schemas = components['schemas']

// Notifications (bfb-api docs/NOTIFICATIONS.md): the logged-in user's own, across the
// businesses they belong to. The copy is written here, from each one's `type` and `data`.

export type Notification = Schemas['NotificationListResponse']['items'][number]
export type NotificationType = Notification['type']
export type NotificationCategory = Schemas['NotificationCategory']
export type UnreadCount = Schemas['UnreadCountResponse']
export type NotificationPreferences = Schemas['NotificationPreferences']
export type EmailPreferences = Schemas['EmailPreferences']

export const PANEL_SIZE = 20
export const NOTIFICATIONS_PAGE_SIZE = 20

export interface NotificationFilters {
  businessId?: string | null
  unread?: boolean
  cursor?: string | null
  limit?: number
}

/** Newest first. */
export function listNotifications({ businessId, unread, cursor, limit = NOTIFICATIONS_PAGE_SIZE }: NotificationFilters = {}) {
  return apiGet('/notifications', {
    query: { limit, ...(businessId ? { business_id: businessId } : {}), ...(unread ? { unread: true } : {}), ...(cursor ? { cursor } : {}) },
  })
}

export function getUnreadCount() {
  return apiGet('/notifications/unread-count')
}

export function markNotificationRead(id: string) {
  return apiPost('/notifications/{notification_id}/read', undefined, { path: { notification_id: id } })
}

/** Every notification, or one business's. */
export function markAllNotificationsRead(businessId?: string | null) {
  return apiPost('/notifications/read-all', undefined, businessId ? { query: { business_id: businessId } } : {})
}

export function getNotificationPreferences() {
  return apiGet('/account/notification-preferences')
}

/** Replaces every switch at once. */
export function saveNotificationPreferences(preferences: NotificationPreferences) {
  return apiPut('/account/notification-preferences', preferences)
}
