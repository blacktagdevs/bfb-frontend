import { paths } from '../../app/router/paths'
import { formatMatchDate } from '../matching/matchInboxDisplay'
import type { Notification, NotificationType } from './notificationsApi'

export interface NotificationCopy {
  title: string
  line: string
}

/** The `data` of a notification of type `T`. */
type DataOf<T extends NotificationType, N = Notification> = N extends { type: infer Types; data: infer Data } ? (T extends Types ? Data : never) : never

/** One entry per type the API lists: adding a type to the schema fails the build until it has copy. */
const COPY: { [T in NotificationType]: (data: DataOf<T>) => NotificationCopy } = {
  'system.test': () => ({ title: 'Test notification', line: 'Notifications are working.' }),

  'match.created': (d) => ({ title: 'New match', line: `BFB matched you with ${d.other_business_name}. See why, and accept or decline.` }),
  'match.other_accepted': (d) => ({ title: 'Match waiting on you', line: `${d.other_business_name} accepted the match. It needs your answer.` }),
  'match.accepted': (d) => ({ title: 'Match accepted', line: `You and ${d.other_business_name} both accepted. You can start a proposal.` }),

  'proposal.received': (d) => ({ title: 'New proposal', line: `${d.other_business_name} sent you a proposal to review.` }),
  'proposal.countered': (d) => ({ title: 'Counteroffer', line: `${d.other_business_name} sent a counteroffer to review.` }),
  'proposal.accepted': (d) => ({ title: 'Proposal accepted', line: `${d.other_business_name} accepted version ${d.version_number}.` }),
  'proposal.declined': (d) => ({ title: 'Proposal declined', line: `${d.other_business_name} declined version ${d.version_number}.` }),
  'proposal.withdrawn': (d) => ({ title: 'Proposal withdrawn', line: `${d.other_business_name} withdrew the proposal.` }),
  'proposal.expired': (d) => ({ title: 'Proposal expired', line: `The proposal with ${d.other_business_name} expired.` }),

  'agreement.ready': (d) => ({ title: 'Agreement ready to sign', line: `Name who signs the agreement with ${d.other_business_name}.` }),
  'agreement.signer_named': (d) => ({ title: 'You were named as signer', line: `Confirm your details to sign the agreement with ${d.other_business_name}.` }),
  'agreement.other_signed': (d) => ({ title: 'The other business signed', line: `${d.other_business_name} signed. Your business still needs to.` }),
  'exchange.activated': (d) => ({ title: 'Exchange active', line: `Both businesses signed. Your exchange with ${d.other_business_name} has started.` }),

  'milestone.submitted': (d) => ({ title: 'Delivery to review', line: `${d.other_business_name} delivered “${d.milestone_title}”. Review it by ${formatMatchDate(d.review_due_at)}.` }),
  'milestone.changes_requested': (d) => ({ title: 'Changes requested', line: `${d.other_business_name} asked for changes to “${d.milestone_title}”.` }),
  'milestone.accepted': (d) => ({ title: 'Milestone accepted', line: `${d.other_business_name} accepted “${d.milestone_title}”.` }),
  'milestone.reminder_sent': (d) => ({
    title: 'Reminder to review',
    line: `Review “${d.milestone_title}” from ${d.other_business_name}, or it is treated as accepted on ${formatMatchDate(d.deemed_acceptance_at)}.`,
  }),
  'milestone.deemed_accepted': (d) => ({ title: 'Treated as accepted', line: `The time to review “${d.milestone_title}” ended, in your exchange with ${d.other_business_name}.` }),
  'exchange.completion_requested': (d) => ({ title: 'Confirm completion', line: `${d.other_business_name} marked the exchange complete.` }),
  'exchange.completed': (d) => ({ title: 'Exchange completed', line: `${d.other_business_name} confirmed that the exchange is complete.` }),
  'exchange.cancellation_noticed': (d) => ({ title: 'Notice to cancel', line: `${d.other_business_name} gave notice. The exchange is cancelled on ${formatMatchDate(d.effective_at)}.` }),
  'exchange.cancellation_withdrawn': (d) => ({ title: 'Notice withdrawn', line: `${d.other_business_name} withdrew its notice to cancel. The exchange carries on.` }),
  'exchange.cancelled': (d) => ({ title: 'Exchange cancelled', line: `Your exchange with ${d.other_business_name} is cancelled.` }),
  'dispute.opened': (d) => ({ title: 'Dispute opened', line: `${d.other_business_name} opened a dispute. You can respond.` }),
  'dispute.responded': (d) => ({ title: 'Dispute response', line: `${d.other_business_name} responded to your dispute.` }),
  'dispute.withdrawn': (d) => ({ title: 'Dispute withdrawn', line: `${d.other_business_name} withdrew its dispute.` }),
  'messages.received': (d) => ({ title: 'New message', line: `${d.other_business_name} sent you a message.` }),
  'dispute.closed': (d) => ({ title: 'Dispute closed', line: `BFB staff closed the dispute with ${d.other_business_name}.` }),
}

/** A newer API can send types this version doesn't know. */
const UNKNOWN: NotificationCopy = { title: 'New activity', line: 'Something changed in your business. Open it to see more.' }

export function notificationCopy(notification: Notification): NotificationCopy {
  const write = COPY[notification.type] as ((data: Notification['data']) => NotificationCopy) | undefined
  return write ? write(notification.data) : UNKNOWN
}

/** Where a notification leads, or `null` if it has no page here. */
export function notificationPath(notification: Notification): string | null {
  const { link } = notification
  if (!link) return null
  switch (link.kind) {
    case 'match':
      return paths.match(link.id)
    case 'proposal':
      return paths.proposal(link.id)
    case 'agreement':
      return paths.agreement(link.id)
    case 'exchange':
      return paths.exchange(link.id)
    case 'conversation':
      return paths.conversation(link.id)
    default:
      return null
  }
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** "Just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function relativeTime(value: string, now = new Date()): string {
  const age = now.getTime() - new Date(value).getTime()
  if (age < MINUTE) return 'Just now'
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`
  if (age < DAY) return `${Math.floor(age / HOUR)} h ago`
  const days = Math.floor(age / DAY)
  if (days < 7) return days === 1 ? '1 day ago' : `${days} days ago`
  return formatMatchDate(value)
}
