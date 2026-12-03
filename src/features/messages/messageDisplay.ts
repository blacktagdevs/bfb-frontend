import { paths } from '../../app/router/paths'
import { formatMatchDate } from '../matching/matchInboxDisplay'
import type { ClosedReason, ContextKind, Conversation, Message } from './messagesApi'
import { systemLine, type Viewpoint } from './systemMessages'

export const CONTEXT_LABELS: Record<ContextKind, string> = { match: 'Match', proposal: 'Proposal', exchange: 'Exchange' }

export function contextPath({ kind, id }: Conversation['context']): string {
  return paths[kind](id)
}

/** Why nobody can write in a conversation any more. */
export const CLOSED_TEXT: Record<ClosedReason, string> = {
  match_closed: 'This conversation is closed because the match is no longer active. You can still read it.',
  exchange_ended: 'This conversation closed 90 days after the exchange ended. You can still read it.',
}

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

export function messageTime(value: string): string {
  return time.format(new Date(value))
}

function daysAgo(value: string, now: Date): number {
  const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  return Math.round((midnight(now) - midnight(new Date(value))) / 86_400_000)
}

/** "Today", "Yesterday" or the date, in the reader's time zone. */
export function dayLabel(value: string, now = new Date()): string {
  const days = daysAgo(value, now)
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : formatMatchDate(value, now)
}

/** The list's time: today's messages by the clock, older ones by the day. */
export function listTime(value: string, now = new Date()): string {
  return daysAgo(value, now) === 0 ? messageTime(value) : dayLabel(value, now)
}

/** The list's line: what was said last, with "You:" for the user's own, or the step. */
export function previewText(message: Message | null, userId: string | null, viewpoint: Viewpoint): string {
  if (!message) return 'No messages yet'
  if (message.system) return systemLine(message.system, viewpoint)
  const files = message.attachments.length
  const text = message.body || (files === 1 ? 'Sent a file' : `Sent ${files} files`)
  return message.sender_user_id !== null && message.sender_user_id === userId ? `You: ${text}` : text
}
