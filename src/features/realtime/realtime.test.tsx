import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../../App'
import { useToastStore } from '../../components/feedback'
import { ACCESS_TOKEN_KEY, clearStoredSession, REFRESH_TOKEN_KEY } from '../../lib/auth/tokens'
import { useSessionStore } from '../../stores/session'
import { apiErrorBody, mockApi, type MockReply, type MockRequest } from '../../test/mockApi'
import { acceptedMatch, MATCH_ID, PROPOSAL_ID, proposalServer } from '../../test/proposalServer'
import type { Conversation, Message } from '../messages/messagesApi'
import type { Notification } from '../notifications/notificationsApi'
import { UNREAD_REFRESH_MS } from '../notifications/unreadNotifications'
import { HIDDEN_PAUSE_MS, RETRY_DELAYS_MS, useRealtimeStore } from './realtime'

/** Stands in for the browser's EventSource: tests open it, send events and fail it. */
class FakeEventSource {
  static all: FakeEventSource[] = []
  static get latest(): FakeEventSource {
    return FakeEventSource.all.at(-1)!
  }

  readonly url: string
  closed = false
  onopen: ((event: Event) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  private listeners = new Map<string, Array<(event: MessageEvent<string>) => void>>()

  constructor(url: string) {
    this.url = url
    FakeEventSource.all.push(this)
  }

  get params() {
    return new URL(this.url).searchParams
  }

  addEventListener(name: string, listener: (event: MessageEvent<string>) => void) {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener])
  }

  close() {
    this.closed = true
  }

  open() {
    act(() => this.onopen?.(new Event('open')))
  }

  send(name: string, data: unknown, id = '') {
    act(() => {
      for (const listener of this.listeners.get(name) ?? []) listener(new MessageEvent(name, { data: JSON.stringify(data), lastEventId: id }))
    })
  }

  fail() {
    act(() => this.onerror?.(new Event('error')))
  }
}

const LIST = '/businesses/business-1/conversations'
const THREAD = `${LIST}/c-1`
const studio: Conversation['other_business'] = { id: 'business-2', display_name: 'Northside Studio', profile_status: 'approved', logo_url: null, location_city: null, location_region: null, location_country: null, service_area: null }

function message(number: number, overrides: Partial<Message> = {}): Message {
  return {
    id: `m-${number}`,
    conversation_id: 'c-1',
    number,
    kind: 'text',
    sender_user_id: 'user-2',
    sender_name: 'Sam Lee',
    sender_business_id: 'business-2',
    body: `Message number ${number}`,
    attachments: [],
    created_at: new Date(2026, 10, 10, 9, number).toISOString(),
    ...overrides,
  }
}

function notification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'n-1',
    business_id: 'business-1',
    category: 'proposals',
    type: 'proposal.received',
    data: { proposal_id: PROPOSAL_ID, version_number: 1, other_business_name: 'Northside Studio' },
    link: { kind: 'proposal', id: PROPOSAL_ID },
    read_at: null,
    created_at: new Date().toISOString(),
    ...overrides,
  } as Notification
}

const count = (unread: number, businessId = 'business-1') => ({ total: unread, by_business: unread ? [{ business_id: businessId, unread }] : [] })

interface Options {
  messages?: Message[]
  unreadMessages?: number
  ticket?: (request: MockRequest) => MockReply | undefined
}

/** A server with one conversation and the counts. `state` changes what it answers. */
function start({ messages = [message(1), message(2)], unreadMessages = 0, ticket }: Options = {}) {
  const state = { messages, unreadMessages, notifications: [] as Notification[], tickets: 0 }
  const conversation: Conversation = { id: 'c-1', match_id: MATCH_ID, other_business: studio, context: { kind: 'proposal', id: PROPOSAL_ID }, last_message: messages.at(-1) ?? null, last_message_at: messages.at(-1)?.created_at ?? null, unread: 0, closed_reason: null, created_at: '2026-11-10T08:00:00Z' }
  api = mockApi(
    proposalServer({
      match: acceptedMatch(),
      reply: (request) => {
        const { method, url, body } = request
        if (method === 'post' && url === '/stream/ticket') {
          const custom = ticket?.(request)
          if (custom) return custom
          state.tickets += 1
          return { status: 201, data: { ticket: `ticket-${state.tickets}`, expires_at: new Date(Date.now() + 60_000).toISOString() } }
        }
        if (url === '/notifications/unread-count') return { status: 200, data: count(state.notifications.filter((item) => !item.read_at).length) }
        if (url === '/notifications') return { status: 200, data: { items: state.notifications, next_cursor: null } }
        if (url === LIST) return { status: 200, data: { items: [{ ...conversation, last_message: state.messages.at(-1) ?? null }], next_cursor: null } }
        if (url === `${LIST}/unread-count`) return { status: 200, data: { messages: state.unreadMessages, conversations: state.unreadMessages ? 1 : 0 } }
        if (url === THREAD) return { status: 200, data: conversation }
        if (url === `${THREAD}/read`) {
          state.unreadMessages = 0
          return { status: 204 }
        }
        if (method === 'post' && url === `${THREAD}/messages`) {
          const sent = message(state.messages.length + 1, { sender_user_id: 'user-1', sender_name: 'Alex Morgan', sender_business_id: 'business-1', body: (body as { body: string }).body })
          state.messages = [...state.messages, sent]
          return { status: 201, data: sent }
        }
        if (url === `${THREAD}/messages`) return { status: 200, data: { items: [...state.messages].reverse(), next_cursor: null } }
        if (url.startsWith(`${LIST}/`)) return { status: 404, data: apiErrorBody('not_found') }
        return undefined
      },
    }),
  )
  return state
}

let api: ReturnType<typeof mockApi> | undefined

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

/** Renders `path` and opens the stream it connects to. */
async function live(path = '/dashboard'): Promise<FakeEventSource> {
  renderAt(path)
  await waitFor(() => expect(FakeEventSource.all).toHaveLength(1))
  FakeEventSource.latest.open()
  expect(useRealtimeStore.getState().status).toBe('live')
  return FakeEventSource.latest
}

const bell = (name: RegExp | string) => screen.findByRole('button', { name })
/** The open conversation's messages. */
const thread = () => within(screen.getByRole('log', { name: 'Messages' }))
const shown = async (text: string) => {
  await waitFor(() => expect(thread().getByText(text)).toBeInTheDocument())
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

beforeEach(() => {
  localStorage.clear()
  clearStoredSession()
  useSessionStore.setState({ status: 'idle', endReason: null })
  useToastStore.setState({ toasts: [] })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  localStorage.setItem(ACCESS_TOKEN_KEY, 'stale-access')
  localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-1')
  FakeEventSource.all = []
  vi.stubGlobal('EventSource', FakeEventSource)
})

afterEach(() => {
  cleanup()
  api?.restore()
  api = undefined
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  setVisibility('visible')
})

describe('the realtime stream', () => {
  it('opens with a ticket from the API, never the access token', async () => {
    start()
    const source = await live()
    expect(source.url).toMatch(/\/stream\?ticket=ticket-1$/)
    expect(source.url).not.toMatch(/access/)
  })

  it('updates the bell from the count it sends, and toasts what asks you to act', async () => {
    start()
    const source = await live()
    source.send('notifications.unread_count', count(2), 'cursor-1')
    expect(await bell('Notifications, 2 unread')).toHaveTextContent('2')

    source.send('notification.created', notification())
    expect(await screen.findByText('New proposal: Northside Studio sent you a proposal to review.')).toBeInTheDocument()
    source.send('notification.created', notification({ id: 'n-2', type: 'proposal.accepted' }))
    source.send('notification.created', notification({ id: 'n-3', business_id: 'business-2' }))
    expect(useToastStore.getState().toasts).toHaveLength(1)
  })

  it('shows a toast once when the same notification arrives again after a reconnect', async () => {
    start()
    const source = await live()
    source.send('notification.created', notification())
    source.send('notification.created', notification())
    expect(useToastStore.getState().toasts).toHaveLength(1)
  })

  it('puts new notifications at the top of the open panel', async () => {
    const state = start()
    state.notifications = [notification({ id: 'n-old', type: 'proposal.accepted' })]
    const source = await live()
    fireEvent.click(await bell(/^Notifications/))
    const panel = await screen.findByRole('dialog', { name: 'Notifications' })
    await within(panel).findByText('Proposal accepted')
    source.send('notification.created', notification({ id: 'n-new', type: 'proposal.countered' }))
    const rows = within(panel).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('Counteroffer')
    expect(rows).toHaveLength(2)
  })

  it('puts new notifications for the active business at the top of the dashboard’s recent activity', async () => {
    const state = start()
    state.notifications = [notification({ id: 'n-old', type: 'proposal.accepted' })]
    const source = await live()
    const activity = await screen.findByRole('list', { name: 'Recent activity' })
    await within(activity).findByText('Proposal accepted')
    source.send('notification.created', notification({ id: 'n-new', type: 'proposal.countered' }))
    source.send('notification.created', notification({ id: 'n-other', business_id: 'business-2' }))
    const rows = within(activity).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('Counteroffer')
    expect(rows).toHaveLength(2)
  })

  it('does not poll the counts while it is live', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    start()
    await live()
    const notificationsBefore = api!.calls('get', '/notifications/unread-count').length
    const messagesBefore = api!.calls('get', `${LIST}/unread-count`).length
    await act(() => vi.advanceTimersByTimeAsync(UNREAD_REFRESH_MS * 3))
    expect(api!.calls('get', '/notifications/unread-count')).toHaveLength(notificationsBefore)
    expect(api!.calls('get', `${LIST}/unread-count`).length).toBeLessThanOrEqual(messagesBefore + 1)
  })

  it('falls back to polling while it is down, and reconnects with backoff and a new ticket', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    start()
    const first = await live()
    first.send('notifications.unread_count', count(0), 'cursor-7')
    first.fail()
    expect(first.closed).toBe(true)
    expect(useRealtimeStore.getState().status).toBe('down')

    const before = api!.calls('get', '/notifications/unread-count').length
    await act(() => vi.advanceTimersByTimeAsync(UNREAD_REFRESH_MS))
    expect(api!.calls('get', '/notifications/unread-count').length).toBeGreaterThan(before)
    // The first retry came after RETRY_DELAYS_MS[0], with a new ticket and the last event ID.
    expect(FakeEventSource.all).toHaveLength(2)
    const second = FakeEventSource.latest
    expect(second.params.get('ticket')).toBe('ticket-2')
    expect(second.params.get('last_event_id')).toBe('cursor-7')

    second.fail()
    // Half way, not 1 ms short: shouldAdvanceTime lets real milliseconds into the fake clock.
    await act(() => vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[1] / 2))
    expect(FakeEventSource.all).toHaveLength(2)
    await act(() => vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[1] / 2))
    await waitFor(() => expect(FakeEventSource.all).toHaveLength(3))
    FakeEventSource.latest.open()
    expect(useRealtimeStore.getState().status).toBe('live')
  })

  it('keeps polling and retrying when no ticket can be had', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let refuse = true
    start({ ticket: () => (refuse ? { status: 503, data: apiErrorBody('service_unavailable') } : undefined) })
    renderAt('/dashboard')
    await waitFor(() => expect(useRealtimeStore.getState().status).toBe('down'))
    expect(FakeEventSource.all).toHaveLength(0)
    refuse = false
    await act(() => vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]))
    await waitFor(() => expect(FakeEventSource.all).toHaveLength(1))
  })

  it('reconnects at once when the server asks, from the last event', async () => {
    start()
    const first = await live()
    first.send('notifications.unread_count', count(0), 'cursor-1')
    first.send('reconnect', {}, 'cursor-2')
    await waitFor(() => expect(FakeEventSource.all).toHaveLength(2))
    expect(first.closed).toBe(true)
    expect(FakeEventSource.latest.params.get('last_event_id')).toBe('cursor-2')
  })

  it('refetches the counts on resync', async () => {
    start()
    const source = await live()
    const notificationsBefore = api!.calls('get', '/notifications/unread-count').length
    const messagesBefore = api!.calls('get', `${LIST}/unread-count`).length
    source.send('resync', {}, 'cursor-1')
    await waitFor(() => expect(api!.calls('get', '/notifications/unread-count').length).toBeGreaterThan(notificationsBefore))
    await waitFor(() => expect(api!.calls('get', `${LIST}/unread-count`).length).toBeGreaterThan(messagesBefore))
  })

  it('pauses after the tab is hidden for five minutes and catches up when it is shown', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    start()
    const first = await live()
    first.send('notifications.unread_count', count(0), 'cursor-3')
    setVisibility('hidden')
    await act(() => vi.advanceTimersByTimeAsync(HIDDEN_PAUSE_MS - 1000))
    expect(first.closed).toBe(false)
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(first.closed).toBe(true)
    expect(useRealtimeStore.getState().status).toBe('paused')

    setVisibility('visible')
    await waitFor(() => expect(FakeEventSource.all).toHaveLength(2))
    expect(FakeEventSource.latest.params.get('last_event_id')).toBe('cursor-3')
  })

  it('closes when the user logs out', async () => {
    start()
    const source = await live()
    act(() => useSessionStore.getState().clearSession())
    await waitFor(() => expect(source.closed).toBe(true))
    expect(useRealtimeStore.getState().status).toBe('off')
  })
})

describe('messages on the stream', () => {
  it('shows a new message in the open conversation and marks it read', async () => {
    const state = start()
    const source = await live('/messages/c-1')
    await shown('Message number 2')
    await waitFor(() => expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(1))
    const incoming = message(3, { body: 'Fresh from the stream' })
    state.messages = [...state.messages, incoming]
    source.send('message.created', { business_id: 'business-1', message: incoming }, 'cursor-1')
    await shown('Fresh from the stream')
    await waitFor(() => expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(2))
    expect(JSON.parse(api!.calls('post', `${THREAD}/read`)[1][0].data as string)).toEqual({ message_id: 'm-3' })
  })

  it('does not show a message twice when one you sent also arrives on the stream', async () => {
    const state = start()
    const source = await live('/messages/c-1')
    await shown('Message number 2')
    fireEvent.change(screen.getByRole('textbox', { name: 'Write a message' }), { target: { value: 'Sent from here' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(state.messages).toHaveLength(3))
    source.send('message.created', { business_id: 'business-1', message: state.messages[2] })
    await waitFor(() => expect(screen.queryByText('Sending…')).not.toBeInTheDocument())
    source.send('message.created', { business_id: 'business-1', message: state.messages[2] })
    expect(thread().getAllByText('Sent from here')).toHaveLength(1)
  })

  it('fetches the newest page when a message leaves a gap', async () => {
    const state = start()
    const source = await live('/messages/c-1')
    await shown('Message number 2')
    state.messages = [...state.messages, message(3), message(4)]
    const before = api!.calls('get', `${THREAD}/messages`).length
    source.send('message.created', { business_id: 'business-1', message: message(4) })
    await shown('Message number 3')
    expect(api!.calls('get', `${THREAD}/messages`).length).toBe(before + 1)
  })

  it('ignores messages of other conversations and businesses in the thread', async () => {
    start()
    const source = await live('/messages/c-1')
    await shown('Message number 2')
    source.send('message.created', { business_id: 'business-1', message: message(3, { conversation_id: 'c-9', body: 'Elsewhere' }) })
    source.send('message.created', { business_id: 'business-2', message: message(3, { body: 'Other business' }) })
    expect(thread().queryByText('Elsewhere')).not.toBeInTheDocument()
    expect(thread().queryByText('Other business')).not.toBeInTheDocument()
  })

  it('waits for a hidden tab to be shown before marking read', async () => {
    const state = start()
    const source = await live('/messages/c-1')
    await shown('Message number 2')
    const reads = api!.calls('post', `${THREAD}/read`).length
    setVisibility('hidden')
    state.messages = [...state.messages, message(3)]
    source.send('message.created', { business_id: 'business-1', message: message(3) })
    await shown('Message number 3')
    expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(reads)
    setVisibility('visible')
    await waitFor(() => expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(reads + 1))
  })

  it('updates the Messages count when a message arrives or is read in another tab', async () => {
    const state = start()
    const source = await live()
    state.unreadMessages = 3
    source.send('message.created', { business_id: 'business-1', message: message(3) })
    expect(await screen.findByLabelText('3 unread')).toBeInTheDocument()
    state.unreadMessages = 0
    source.send('conversation.read', { business_id: 'business-1', conversation_id: 'c-1', last_read_number: 3, read_at: new Date().toISOString() })
    await waitFor(() => expect(screen.queryByLabelText('3 unread')).not.toBeInTheDocument())
  })
})

describe('the polling fallback', () => {
  it('is used when the browser has no EventSource', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.stubGlobal('EventSource', undefined)
    start()
    renderAt('/dashboard')
    await bell(/^Notifications/)
    expect(useRealtimeStore.getState().status).toBe('down')
    expect(api!.calls('post', '/stream/ticket')).toHaveLength(0)
    const before = api!.calls('get', '/notifications/unread-count').length
    await act(() => vi.advanceTimersByTimeAsync(UNREAD_REFRESH_MS))
    expect(api!.calls('get', '/notifications/unread-count').length).toBeGreaterThan(before)
  })
})

