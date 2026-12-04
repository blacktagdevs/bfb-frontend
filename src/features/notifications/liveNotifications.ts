import { showInfoToast } from '../../components/feedback'
import { useSessionStore } from '../../stores/session'
import { useRealtimeEvent } from '../realtime/realtime'
import { notificationCopy } from './notificationCopy'
import type { Notification, NotificationType } from './notificationsApi'

/** Notifications that ask the business to do something: these also show a toast when they
 * arrive. The rest only update the bell. */
export const ACT_NOW = new Set<NotificationType>([
  'match.created',
  'match.other_accepted',
  'proposal.received',
  'proposal.countered',
  'agreement.ready',
  'agreement.signer_named',
  'agreement.other_signed',
  'milestone.submitted',
  'milestone.reminder_sent',
  'exchange.completion_requested',
  'exchange.cancellation_noticed',
  'dispute.opened',
])

export function toastLine(notification: Notification): string {
  const { title, line } = notificationCopy(notification)
  return `${title}: ${line}`
}

/** A toast for each new notification of the active business that asks it to act. The app
 * shell calls it once. */
export function useNotificationToasts() {
  useRealtimeEvent('notification.created', (notification) => {
    const active = useSessionStore.getState().activeBusiness?.id
    if (notification.business_id === active && ACT_NOW.has(notification.type)) showInfoToast(toastLine(notification))
  })
}
