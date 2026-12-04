import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../../App'
import { useToastStore } from '../../components/feedback'
import { ACCESS_TOKEN_KEY, clearStoredSession, REFRESH_TOKEN_KEY } from '../../lib/auth/tokens'
import { useSessionStore } from '../../stores/session'
import { apiErrorBody, apiMembership, apiUser, mockApi, type MockReply, type MockRequest } from '../../test/mockApi'
import { AGREEMENT_ID, EXCHANGE_ID, MATCH_ID, PROPOSAL_ID, proposalServer } from '../../test/proposalServer'
import { notificationCopy, notificationPath, relativeTime } from './notificationCopy'
import type { Notification, NotificationType } from './notificationsApi'
import { UNREAD_REFRESH_MS } from './unreadNotifications'

const other = { other_business_name: 'Northside Studio' }
const exchange = { exchange_id: EXCHANGE_ID, ...other }
const milestone = { ...exchange, milestone_id: 'milestone-1', milestone_title: 'Logo concepts' }
const proposal = { proposal_id: PROPOSAL_ID, version_number: 2, ...other }
const agreement = { agreement_id: AGREEMENT_ID, ...other }
const match = { match_id: MATCH_ID, ...other }

/** Data and the expected title for every type the API lists: a missing one fails the build. */
const SAMPLES: Record<NotificationType, { data: object; title: string; line: RegExp }> = {
  'system.test': { data: {}, title: 'Test notification', line: /working/ },
  'match.created': { data: match, title: 'New match', line: /matched you with Northside Studio/ },
  'match.other_accepted': { data: match, title: 'Match waiting on you', line: /Northside Studio accepted/ },
  'match.accepted': { data: match, title: 'Match accepted', line: /You and Northside Studio both accepted/ },
  'proposal.received': { data: proposal, title: 'New proposal', line: /Northside Studio sent you a proposal/ },
  'proposal.countered': { data: proposal, title: 'Counteroffer', line: /Northside Studio sent a counteroffer/ },
  'proposal.accepted': { data: proposal, title: 'Proposal accepted', line: /accepted version 2/ },
  'proposal.declined': { data: proposal, title: 'Proposal declined', line: /declined version 2/ },
  'proposal.withdrawn': { data: proposal, title: 'Proposal withdrawn', line: /withdrew the proposal/ },
  'proposal.expired': { data: proposal, title: 'Proposal expired', line: /with Northside Studio expired/ },
  'agreement.ready': { data: agreement, title: 'Agreement ready to sign', line: /Name who signs/ },
  'agreement.signer_named': { data: agreement, title: 'You were named as signer', line: /Confirm your details/ },
  'agreement.other_signed': { data: agreement, title: 'The other business signed', line: /Northside Studio signed/ },
  'exchange.activated': { data: exchange, title: 'Exchange active', line: /Both businesses signed/ },
  'milestone.submitted': { data: { ...milestone, review_due_at: '2027-01-23T12:00:00Z' }, title: 'Delivery to review', line: /“Logo concepts”. Review it by 23 Jan/ },
  'milestone.changes_requested': { data: milestone, title: 'Changes requested', line: /asked for changes to “Logo concepts”/ },
  'milestone.accepted': { data: milestone, title: 'Milestone accepted', line: /accepted “Logo concepts”/ },
  'milestone.reminder_sent': { data: { ...milestone, deemed_acceptance_at: '2027-01-28T12:00:00Z' }, title: 'Reminder to review', line: /treated as accepted on 28 Jan/ },
  'milestone.deemed_accepted': { data: milestone, title: 'Treated as accepted', line: /“Logo concepts” ended/ },
  'exchange.completion_requested': { data: exchange, title: 'Confirm completion', line: /marked the exchange complete/ },
  'exchange.completed': { data: exchange, title: 'Exchange completed', line: /Northside Studio/ },
  'exchange.cancellation_noticed': { data: { ...exchange, effective_at: '2027-02-01T12:00:00Z' }, title: 'Notice to cancel', line: /cancelled on 1 Feb/ },
  'exchange.cancellation_withdrawn': { data: exchange, title: 'Notice withdrawn', line: /withdrew its notice/ },
  'exchange.cancelled': { data: exchange, title: 'Exchange cancelled', line: /Your exchange with Northside Studio is cancelled/ },
  'messages.received': { data: { conversation_id: 'c-1', message_id: 'message-1', message_number: 1, ...other }, title: 'New message', line: /Northside Studio sent you a message/ },
  'dispute.opened': { data: exchange, title: 'Dispute opened', line: /opened a dispute/ },
  'dispute.responded': { data: exchange, title: 'Dispute response', line: /responded to your dispute/ },
  'dispute.withdrawn': { data: exchange, title: 'Dispute withdrawn', line: /withdrew its dispute/ },
  'dispute.closed': { data: exchange, title: 'Dispute closed', line: /BFB staff closed/ },
}

/** An unread exchange notification; `overrides` can make it one this version doesn't know. */
function notification(overrides: Record<string, unknown> = {}): Notification {
  return {
    id: 'n-1',
    business_id: 'business-1',
    category: 'exchanges',
    type: 'milestone.accepted',
    data: milestone,
    link: { kind: 'exchange', id: EXCHANGE_ID },
    read_at: null,
    created_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    ...overrides,
  } as Notification
}

interface ServerOptions {
  items?: Notification[]
  twoBusinesses?: boolean
  reply?: (request: MockRequest) => MockReply | Promise<MockReply> | undefined
}

/** Keeps its own read state and filters like the API does. */
function start({ items = [], twoBusinesses = false, reply }: ServerOptions = {}) {
  let stored = items
  api = mockApi(
    proposalServer({
      reply: (request) => {
        const custom = reply?.(request)
        if (custom) return custom
        const { method, url, config } = request
        const params = (config.params ?? {}) as { business_id?: string; unread?: boolean; limit?: number }
        if (twoBusinesses && method === 'get' && url === '/account') {
          return { status: 200, data: { user: apiUser({ email_verified: true }), memberships: [apiMembership(), apiMembership({ business_id: 'business-2', business_name: 'Harbor Goods' })] } }
        }
        if (method === 'get' && url === '/notifications') {
          const shown = stored.filter((item) => (!params.business_id || item.business_id === params.business_id) && (!params.unread || !item.read_at))
          return { status: 200, data: { items: shown, next_cursor: null } }
        }
        if (method === 'get' && url === '/notifications/unread-count') {
          const unread = stored.filter((item) => !item.read_at)
          const ids = [...new Set(unread.map((item) => item.business_id))]
          return { status: 200, data: { total: unread.length, by_business: ids.map((id) => ({ business_id: id, unread: unread.filter((item) => item.business_id === id).length })) } }
        }
        if (method === 'post' && url === '/notifications/read-all') {
          stored = stored.map((item) => (!params.business_id || item.business_id === params.business_id ? { ...item, read_at: '2026-12-01T10:00:00Z' } : item))
          return { status: 204 }
        }
        const id = /^\/notifications\/(.+)\/read$/.exec(url)?.[1]
        if (method === 'post' && id) {
          stored = stored.map((item) => (item.id === id ? { ...item, read_at: '2026-12-01T10:00:00Z' } : item))
          return { status: 200, data: stored.find((item) => item.id === id) }
        }
        return undefined
      },
    }),
  )
  return api
}

let location = ''
function Where() {
  location = useLocation().pathname
  return null
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Where />
    </MemoryRouter>,
  )
}

let api: ReturnType<typeof mockApi> | undefined

beforeEach(() => {
  localStorage.clear()
  clearStoredSession()
  useSessionStore.setState({ status: 'idle', endReason: null })
  useToastStore.setState({ toasts: [] })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  localStorage.setItem(ACCESS_TOKEN_KEY, 'stale-access')
  localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-1')
})

afterEach(() => {
  cleanup()
  api?.restore()
  api = undefined
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const bell = (name: RegExp | string = /^Notifications/) => screen.findByRole('button', { name })
async function openPanel(name?: RegExp | string) {
  fireEvent.click(await bell(name))
  return screen.findByRole('dialog', { name: 'Notifications' })
}

describe('notification copy', () => {
  it.each(Object.entries(SAMPLES))('writes %s', (type, { data, title, line }) => {
    const copy = notificationCopy(notification({ type, data }))
    expect(copy.title).toBe(title)
    expect(copy.line).toMatch(line)
    expect(copy.line).not.toMatch(/undefined|null|Invalid/)
  })

  it('falls back to a generic line for a type it does not know', () => {
    expect(notificationCopy(notification({ type: 'review.published', data: {} })).title).toBe('New activity')
  })

  it('leads to each kind of page, and nowhere without one it knows', () => {
    const path = (link: unknown) => notificationPath(notification({ link }))
    expect(path({ kind: 'match', id: 'x' })).toBe('/matches/x')
    expect(path({ kind: 'proposal', id: 'x' })).toBe('/proposals/x')
    expect(path({ kind: 'agreement', id: 'x' })).toBe('/agreements/x')
    expect(path({ kind: 'exchange', id: 'x' })).toBe('/exchanges/x')
    expect(path({ kind: 'conversation', id: 'x' })).toBe('/messages/x')
    expect(path({ kind: 'profile', id: 'x' })).toBeNull()
    expect(path(null)).toBeNull()
  })

  it('says how long ago it was', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    expect(relativeTime('2026-12-10T11:59:40Z', now)).toBe('Just now')
    expect(relativeTime('2026-12-10T11:55:00Z', now)).toBe('5 min ago')
    expect(relativeTime('2026-12-10T09:00:00Z', now)).toBe('3 h ago')
    expect(relativeTime('2026-12-09T09:00:00Z', now)).toBe('1 day ago')
    expect(relativeTime('2026-12-01T12:00:00Z', now)).toMatch(/^1 Dec/)
  })
})

describe('notification bell', () => {
  it('counts the active business and marks others with a dot', async () => {
    start({ twoBusinesses: true, items: [notification(), notification({ id: 'n-2' }), notification({ id: 'n-3', business_id: 'business-2' })] })
    const { container } = renderAt('/dashboard')
    expect(await bell('Notifications, 2 unread, more in your other businesses')).toHaveTextContent('2')
    expect(container.querySelector('.notification-elsewhere')).not.toBeNull()
  })

  it('shows no count or dot when everything is read, and caps a large count', async () => {
    let unread = 0
    start({ reply: ({ url }) => (url === '/notifications/unread-count' ? { status: 200, data: { total: unread, by_business: unread ? [{ business_id: 'business-1', unread }] : [] } } : undefined) })
    const { container } = renderAt('/dashboard')
    await bell('Notifications')
    expect(container.querySelector('.notification-elsewhere, .notification-count')).toBeNull()
    unread = 120
    fireEvent.focus(window)
    expect(await bell('Notifications, 120 unread')).toHaveTextContent('99+')
  })

  it('refreshes the count every minute, and keeps it when a refresh fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let fail = false
    start({ items: [notification()], reply: ({ url }) => (fail && url === '/notifications/unread-count' ? { status: 500, data: apiErrorBody('server_error') } : undefined) })
    renderAt('/dashboard')
    await bell('Notifications, 1 unread')
    const before = api!.calls('get', '/notifications/unread-count').length
    fail = true
    await act(() => vi.advanceTimersByTimeAsync(UNREAD_REFRESH_MS))
    expect(api!.calls('get', '/notifications/unread-count').length).toBeGreaterThan(before)
    expect(await bell('Notifications, 1 unread')).toBeInTheDocument()
  })

  it('closes with its close button, which a phone needs since the panel covers the screen', async () => {
    start({ items: [notification()] })
    renderAt('/dashboard')
    const panel = await openPanel()
    fireEvent.click(within(panel).getByRole('button', { name: 'Close notifications' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('lists the latest 20 of the active business and closes with Escape', async () => {
    start({ twoBusinesses: true, items: [notification(), notification({ id: 'n-2', business_id: 'business-2', type: 'match.created', data: match })] })
    renderAt('/dashboard')
    const panel = await openPanel()
    const row = await within(panel).findByRole('button', { name: /Milestone accepted/ })
    expect(row).toHaveTextContent('Northside Studio accepted “Logo concepts”.')
    expect(row).toHaveTextContent('5 min ago')
    expect(row).toHaveTextContent('Unread')
    expect(within(panel).queryByText('New match')).toBeNull()
    // The dashboard's recent activity reads the newest 5 too; the panel reads 20.
    expect(api!.calls('get', '/notifications').map((call) => call[0].params)).toContainEqual({ limit: 20, business_id: 'business-1' })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await bell()).toHaveFocus()
  })

  it.each([
    ['match', MATCH_ID, `/matches/${MATCH_ID}`],
    ['proposal', PROPOSAL_ID, `/proposals/${PROPOSAL_ID}`],
    ['agreement', AGREEMENT_ID, `/agreements/${AGREEMENT_ID}`],
    ['exchange', EXCHANGE_ID, `/exchanges/${EXCHANGE_ID}`],
  ])('marks one read and opens its %s', async (kind, id, path) => {
    start({ items: [notification({ link: { kind, id } })] })
    renderAt('/dashboard')
    const panel = await openPanel()
    fireEvent.click(await within(panel).findByRole('button', { name: /Milestone accepted/ }))
    await waitFor(() => expect(location).toBe(path))
    expect(api!.calls('post', '/notifications/n-1/read')).toHaveLength(1)
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull()
    expect(await bell('Notifications')).toBeInTheDocument()
  })

  it('marks all of the active business as read', async () => {
    start({ twoBusinesses: true, items: [notification(), notification({ id: 'n-2', business_id: 'business-2' })] })
    renderAt('/dashboard')
    const panel = await openPanel()
    await within(panel).findByRole('button', { name: /Milestone accepted/ })
    fireEvent.click(within(panel).getByRole('button', { name: 'Mark all as read' }))
    await bell('Notifications, more in your other businesses')
    expect(api!.calls('post', '/notifications/read-all')[0][0].params).toEqual({ business_id: 'business-1' })
    expect(within(panel).queryByText('Unread')).toBeNull()
    expect(within(panel).queryByRole('button', { name: 'Mark all as read' })).toBeNull()
  })

  it('says when there is nothing, and retries after an error', async () => {
    let fail = true
    start({ reply: ({ url }) => (fail && url === '/notifications' ? { status: 500, data: apiErrorBody('server_error') } : undefined) })
    renderAt('/dashboard')
    const panel = await openPanel()
    expect(await within(panel).findByText('We couldn’t load your notifications')).toBeInTheDocument()
    fail = false
    fireEvent.click(within(panel).getByRole('button', { name: /try again|retry/i }))
    expect(await within(panel).findByText('Nothing yet')).toBeInTheDocument()
  })
})

describe('notifications page', () => {
  it('lists every business, filters by unread and by business', async () => {
    start({ twoBusinesses: true, items: [notification(), notification({ id: 'n-2', business_id: 'business-2', type: 'match.created', data: match, read_at: '2026-12-01T10:00:00Z' })] })
    renderAt('/notifications')
    const list = await screen.findByRole('list', { name: 'Notifications' })
    expect(within(list).getByRole('button', { name: /Milestone accepted/ })).toHaveTextContent('Northstar Digital')
    expect(within(list).getByRole('button', { name: /New match/ })).toHaveTextContent('Harbor Goods')
    fireEvent.click(screen.getByRole('button', { name: 'Unread' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /New match/ })).toBeNull())
    expect(await screen.findByRole('button', { name: /Milestone accepted/ })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Business' }), { target: { value: 'business-2' } })
    expect(await screen.findByText('You’re all caught up')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(await screen.findByRole('button', { name: /New match/ })).toBeInTheDocument()
  })

  it('switches to the business a notification is about before opening it', async () => {
    start({ twoBusinesses: true, items: [notification({ business_id: 'business-2' })] })
    renderAt('/notifications')
    fireEvent.click(await screen.findByRole('button', { name: /Milestone accepted/ }))
    await waitFor(() => expect(location).toBe(`/exchanges/${EXCHANGE_ID}`))
    expect(useSessionStore.getState().activeBusiness?.id).toBe('business-2')
  })

  it('loads more, and marks everything read', async () => {
    start({
      items: [notification()],
      reply: ({ url, method, config }) => {
        if (method !== 'get' || url !== '/notifications' || api!.calls('post', '/notifications/read-all').length) return undefined
        const second = (config.params as { cursor?: string }).cursor === 'page-2'
        return { status: 200, data: second ? { items: [notification({ id: 'n-9', type: 'dispute.opened', data: exchange })], next_cursor: null } : { items: [notification()], next_cursor: 'page-2' } }
      },
    })
    renderAt('/notifications')
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }))
    expect(await screen.findByRole('button', { name: /Dispute opened/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull())
    expect(await bell('Notifications')).toBeInTheDocument()
  })

  it('shows empty and error states', async () => {
    let fail = true
    start({ reply: ({ url }) => (fail && url === '/notifications' ? { status: 500, data: apiErrorBody('server_error') } : undefined) })
    renderAt('/notifications')
    expect(await screen.findByText('We couldn’t load your notifications')).toBeInTheDocument()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }))
    expect(await screen.findByText('No notifications yet')).toBeInTheDocument()
  })
})
