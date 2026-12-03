import { BadgeCheck, CalendarX, CircleCheck, CircleX, FileText, Flag, Handshake, Info, PackageCheck, Repeat2, RotateCcw, Scale, ShieldAlert, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { paths } from '../../app/router/paths'
import { formatMatchDate } from '../matching/matchInboxDisplay'
import { messageTime } from './messageDisplay'
import type { Message, SystemMessageType } from './messagesApi'

/** Who a system message is about, from where the reader stands. */
export interface Viewpoint {
  businessId: string
  otherName: string
}

type System = NonNullable<Message['system']>
type Copy = { icon: LucideIcon; line: (who: string, data: Record<string, unknown>) => string }

const text = (value: unknown, fallback: string) => (typeof value === 'string' && value.trim() ? value : fallback)
const version = (data: Record<string, unknown>) => (typeof data.version_number === 'number' ? ` (version ${data.version_number})` : '')
const milestone = (data: Record<string, unknown>) => `“${text(data.milestone_title, 'a milestone')}”`
const date = (value: unknown) => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? formatMatchDate(value) : null)

/**
 * One line per step (bfb-api docs/MESSAGING.md). `who` is "You", the other business or
 * "BFB". A type missing here fails the build; one the API adds later gets `FALLBACK`.
 */
export const SYSTEM_COPY: Record<SystemMessageType, Copy> = {
  'proposal.received': { icon: FileText, line: (who, d) => `${who} sent a proposal${version(d)}.` },
  'proposal.countered': { icon: Repeat2, line: (who, d) => `${who} sent a counteroffer${version(d)}.` },
  'proposal.accepted': { icon: CircleCheck, line: (who, d) => `${who} accepted the proposal${version(d)}.` },
  'exchange.activated': { icon: Handshake, line: () => 'Both businesses signed the agreement. The exchange is active.' },
  'milestone.submitted': { icon: PackageCheck, line: (who, d) => `${who} submitted a delivery for ${milestone(d)}.` },
  'milestone.changes_requested': { icon: RotateCcw, line: (who, d) => `${who} asked for changes to ${milestone(d)}.` },
  'milestone.accepted': { icon: CircleCheck, line: (who, d) => `${who} accepted ${milestone(d)}.` },
  'exchange.completion_requested': { icon: Flag, line: (who) => `${who} marked the exchange complete.` },
  'exchange.completed': { icon: BadgeCheck, line: () => 'Both businesses confirmed. The exchange is complete.' },
  'exchange.cancellation_noticed': {
    icon: CalendarX,
    line: (who, d) => {
      const on = date(d.effective_at)
      return `${who} gave notice to cancel the exchange${on ? `. It ends on ${on}` : ''}.`
    },
  },
  'exchange.cancelled': { icon: CircleX, line: () => 'The exchange is cancelled.' },
  'dispute.opened': { icon: ShieldAlert, line: (who) => `${who} opened a dispute.` },
  'dispute.closed': { icon: Scale, line: () => 'BFB staff closed the dispute.' },
}

const FALLBACK: Copy = { icon: Info, line: () => 'There’s an update.' }

const LINKS: Record<string, { label: string; path: (id: string) => string }> = {
  proposal: { label: 'Open proposal', path: paths.proposal },
  exchange: { label: 'Open exchange', path: paths.exchange },
  match: { label: 'Open match', path: paths.match },
}

function copyFor(system: System): Copy {
  return (SYSTEM_COPY as Record<string, Copy | undefined>)[system.type] ?? FALLBACK
}

export function systemLine(system: System, viewpoint: Viewpoint): string {
  const who = system.actor_business_id === null ? 'BFB' : system.actor_business_id === viewpoint.businessId ? 'You' : viewpoint.otherName
  return copyFor(system).line(who, system.data)
}

/** A step of the proposal or exchange, centred in the thread. */
export function SystemMessageCard({ message, viewpoint }: { message: Message; viewpoint: Viewpoint }) {
  const system = message.system
  if (!system) return null
  const { icon: Icon } = copyFor(system)
  const link = LINKS[system.link.kind]
  return (
    <div className="system-message" role="note" aria-label="Update">
      <Icon size={15} aria-hidden="true" />
      <p>{systemLine(system, viewpoint)}</p>
      <span>
        <time dateTime={message.created_at}>{messageTime(message.created_at)}</time>
        {link && <> · <Link to={link.path(system.link.id)}>{link.label}</Link></>}
      </span>
    </div>
  )
}
