import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../../App'
import { useToastStore } from '../../components/feedback'
import { ACCESS_TOKEN_KEY, clearStoredSession, REFRESH_TOKEN_KEY } from '../../lib/auth/tokens'
import { useSessionStore } from '../../stores/session'
import { apiErrorBody, mockApi, type MockReply, type MockRequest } from '../../test/mockApi'
import { acceptedMatch, EXCHANGE_ID, MATCH_ID, PROPOSAL_ID, proposalServer } from '../../test/proposalServer'
import { dayLabel, previewText } from './messageDisplay'
import { systemLine } from './systemMessages'
import type { Conversation, Message, SystemMessageType } from './messagesApi'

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

const mine = (number: number, overrides: Partial<Message> = {}) => message(number, { sender_user_id: 'user-1', sender_name: 'Alex Morgan', sender_business_id: 'business-1', ...overrides })

function conversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: 'c-1',
    match_id: MATCH_ID,
    other_business: studio,
    context: { kind: 'proposal', id: PROPOSAL_ID },
    last_message: message(2),
    last_message_at: message(2).created_at,
    unread: 1,
    closed_reason: null,
    created_at: '2026-11-10T08:00:00Z',
    ...overrides,
  }
}

const harbor = conversation({ id: 'c-2', match_id: 'match-2', other_business: { ...studio, id: 'business-3', display_name: 'Harbor Goods' }, context: { kind: 'exchange', id: EXCHANGE_ID }, last_message: null, last_message_at: null, unread: 0 })

interface Options {
  conversations?: Conversation[]
  messages?: Message[]
  pageSize?: number
  reply?: (request: MockRequest) => MockReply | Promise<MockReply> | undefined
}

/** Stores messages and the read state, and pages like the API does. */
function start({ conversations = [conversation(), harbor], messages = [message(1), message(2)], pageSize = 50, reply }: Options = {}) {
  let stored = messages
  let items = conversations
  api = mockApi(
    proposalServer({
      match: acceptedMatch(),
      reply: (request) => {
        const custom = reply?.(request)
        if (custom) return custom
        const { method, url, config, body } = request
        const params = (config.params ?? {}) as { search?: string; match_id?: string; cursor?: string }
        if (url === LIST) {
          return { status: 200, data: { items: items.filter((item) => item.other_business.display_name.toLowerCase().includes((params.search ?? '').toLowerCase()) && (!params.match_id || item.match_id === params.match_id)), next_cursor: null } }
        }
        if (url === `${LIST}/unread-count`) {
          const unread = items.filter((item) => item.unread > 0)
          return { status: 200, data: { messages: unread.reduce((sum, item) => sum + item.unread, 0), conversations: unread.length } }
        }
        if (url === `${THREAD}/read`) {
          items = items.map((item) => (item.id === 'c-1' ? { ...item, unread: 0 } : item))
          return { status: 204 }
        }
        if (method === 'post' && url === `${THREAD}/messages`) {
          const { body: text, attachment_upload_ids: ids } = body as { body: string; attachment_upload_ids: string[] }
          const sent = mine(Math.max(0, ...stored.map((item) => item.number)) + 1, { body: text, attachments: ids.map((id) => ({ upload_id: id, original_filename: `${id}.pdf`, content_type: 'application/pdf', size_bytes: 10 })) })
          stored = [...stored, sent]
          return { status: 201, data: sent }
        }
        if (url === `${THREAD}/messages`) {
          const older = [...stored].sort((a, b) => b.number - a.number).filter((item) => !params.cursor || item.number < Number(params.cursor))
          const page = older.slice(0, pageSize)
          return { status: 200, data: { items: page, next_cursor: older.length > pageSize ? String(page.at(-1)!.number) : null } }
        }
        const id = new RegExp(`^${LIST}/([^/]+)$`).exec(url)?.[1]
        if (id) {
          const found = items.find((item) => item.id === id)
          return found ? { status: 200, data: found } : { status: 404, data: apiErrorBody('not_found') }
        }
        return undefined
      },
    }),
  )
  return { arrive: (item: Message) => { stored = [...stored, item] }, close: () => { items = items.map((item) => ({ ...item, closed_reason: 'match_closed' as const })) } }
}

let location = ''
function Where() {
  const { pathname, search } = useLocation()
  location = pathname + search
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
  vi.restoreAllMocks()
})

const list = () => screen.findByRole('complementary', { name: 'Conversations' })
const thread = () => screen.findByRole('region', { name: 'Conversation with Northside Studio' })
const box = () => screen.findByRole('textbox', { name: 'Write a message' })
const bodies = (call: number) => JSON.parse(api!.calls('post', `${THREAD}/messages`)[call][0].data as string) as { body: string; attachment_upload_ids: string[] }
async function type(text: string) {
  const input = await box()
  fireEvent.change(input, { target: { value: text } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

describe('the conversation list', () => {
  it('shows who, what it is about, the last message and the unread counts, and opens none by itself', async () => {
    start()
    renderAt('/messages')
    const row = await within(await list()).findByRole('link', { name: /Northside Studio/ })
    expect(row).toHaveTextContent('Message number 2')
    expect(row).toHaveTextContent('Proposal')
    expect(row).toHaveTextContent('10 Nov')
    expect(within(row).getByLabelText('1 unread')).toBeInTheDocument()
    expect(within(await list()).getByRole('link', { name: /Harbor Goods/ })).toHaveTextContent('No messages yet')
    expect(screen.getByText('Choose a conversation')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /^Messages/ })).toHaveTextContent('1')
    expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(0)
  })

  it('searches by business without reloading the open thread', async () => {
    start()
    renderAt('/messages/c-1')
    await thread()
    const before = api!.calls('get', `${THREAD}/messages`).length
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search conversations by business' }), { target: { value: 'harbor' } })
    await waitFor(async () => expect(within(await list()).queryByRole('link', { name: /Northside/ })).not.toBeInTheDocument())
    expect(await within(await list()).findByRole('link', { name: /Harbor Goods/ })).toBeInTheDocument()
    expect(api!.calls('get', `${THREAD}/messages`)).toHaveLength(before)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search conversations by business' }), { target: { value: 'zzz' } })
    expect(await screen.findByText('No conversations with “zzz”.')).toBeInTheDocument()
  })

  it('says how a conversation starts when there are none', async () => {
    start({ conversations: [] })
    renderAt('/messages')
    expect(await screen.findByText('No conversations yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See your matches' })).toHaveAttribute('href', '/matches')
  })

  it('offers a retry when the list fails', async () => {
    let fail = true
    start({ reply: ({ url }) => (url === LIST && fail ? { status: 500, data: apiErrorBody('internal_error') } : undefined) })
    renderAt('/messages')
    expect(await screen.findByText('We couldn’t load your conversations')).toBeInTheDocument()
    fail = false
    fireEvent.click(within(await list()).getByRole('button', { name: /try again|retry/i }))
    expect(await within(await list()).findByRole('link', { name: /Northside Studio/ })).toBeInTheDocument()
  })
})

describe('a thread', () => {
  it('opens from the list, marks it read and clears the counts', async () => {
    start({ messages: [message(1, { created_at: new Date(2026, 10, 9, 9).toISOString() }), mine(2), message(3)] })
    renderAt('/messages')
    fireEvent.click(await within(await list()).findByRole('link', { name: /Northside Studio/ }))
    const open = await thread()
    expect(location).toBe('/messages/c-1')
    expect(within(open).getByText('9 Nov')).toBeInTheDocument()
    expect(within(open).getByText('10 Nov')).toBeInTheDocument()
    expect(within(open).getByText('Message number 3').closest('.message')).toHaveClass('incoming')
    expect(within(open).getByText('Message number 3').closest('.message')).toHaveTextContent('Sam Lee')
    expect(within(open).getByText('Message number 2').closest('.message')).toHaveClass('outgoing')
    expect(within(open).getByRole('link', { name: 'View proposal' })).toHaveAttribute('href', `/proposals/${PROPOSAL_ID}`)
    await waitFor(() => expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(1))
    expect(JSON.parse(api!.calls('post', `${THREAD}/read`)[0][0].data as string)).toEqual({ message_id: 'm-3' })
    await waitFor(() => expect(screen.queryByLabelText('1 unread')).not.toBeInTheDocument())
  })

  it('loads earlier messages above the newest', async () => {
    start({ messages: [1, 2, 3, 4, 5].map((number) => message(number)), pageSize: 2 })
    renderAt('/messages/c-1')
    const open = await thread()
    expect(within(open).getAllByText(/^Message number/).map((item) => item.textContent)).toEqual(['Message number 4', 'Message number 5'])
    fireEvent.click(within(open).getByRole('button', { name: 'Load earlier messages' }))
    await within(open).findByText('Message number 2')
    fireEvent.click(await within(open).findByRole('button', { name: 'Load earlier messages' }))
    await within(open).findByText('Message number 1')
    expect(within(open).getAllByText(/^Message number/).map((item) => item.textContent)).toEqual([1, 2, 3, 4, 5].map((number) => `Message number ${number}`))
    expect(within(open).queryByRole('button', { name: 'Load earlier messages' })).not.toBeInTheDocument()
  })

  it.each([
    ['match_closed', /the match is no longer active/],
    ['exchange_ended', /90 days after the exchange ended/],
  ] as const)('is read-only when closed (%s)', async (closed_reason, text) => {
    start({ conversations: [conversation({ closed_reason })] })
    renderAt('/messages/c-1')
    expect(within(await thread()).getByText(text)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Write a message' })).not.toBeInTheDocument()
  })

  it('says so when the conversation is not the active business’s', async () => {
    start()
    renderAt('/messages/unknown')
    expect(await screen.findByText('We couldn’t find this conversation')).toBeInTheDocument()
  })

  it('opens a file through a fresh link', async () => {
    const tab = { opener: {}, location: { href: '' }, close: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
    start({
      messages: [message(1, { body: '', attachments: [{ upload_id: 'u-1', original_filename: 'brief.pdf', content_type: 'application/pdf', size_bytes: 10 }] })],
      reply: ({ url }) => (url === `${THREAD}/messages/m-1/attachments/u-1` ? { status: 200, data: { url: 'https://files.test/brief', url_expires_at: '2026-12-02T10:00:00Z' } } : undefined),
    })
    renderAt('/messages/c-1')
    fireEvent.click(within(await thread()).getByRole('button', { name: 'brief.pdf' }))
    await waitFor(() => expect(tab.location.href).toBe('https://files.test/brief'))
  })
})

describe('sending', () => {
  it('sends with Enter, not Shift+Enter, and picks up what arrived meanwhile', async () => {
    const server = start()
    renderAt('/messages/c-1')
    const input = await box()
    fireEvent.change(input, { target: { value: 'Hello there' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(api!.calls('post', `${THREAD}/messages`)).toHaveLength(0)
    server.arrive(message(3, { body: 'One more thing' }))
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toHaveValue('')
    const open = await thread()
    expect(await within(open).findByText('One more thing')).toBeInTheDocument()
    expect(within(open).getByText('Hello there').closest('.message')).toHaveClass('outgoing')
    expect(bodies(0)).toEqual({ body: 'Hello there', attachment_upload_ids: [] })
    expect(api!.calls('post', `${THREAD}/messages`)).toHaveLength(1)
  })

  it('sends files without text, and refuses a sixth or a wrong type', async () => {
    let uploads = 0
    start({
      reply: ({ method, url, body }) => {
        if (method !== 'post' || url !== '/businesses/business-1/uploads') return undefined
        expect((body as FormData).get('category')).toBe('message_attachment')
        uploads += 1
        return { status: 201, data: { id: `upload-${uploads}`, category: 'message_attachment' } }
      },
    })
    renderAt('/messages/c-1')
    await box()
    const choose = (files: File[]) => fireEvent.change(screen.getByLabelText('Choose files to send'), { target: { files } })
    choose([new File(['x'], 'notes.txt', { type: 'text/plain' })])
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Remove the files')
    fireEvent.click(screen.getByRole('button', { name: 'Remove notes.txt' }))
    choose([1, 2, 3, 4, 5, 6].map((number) => new File(['%PDF'], `file-${number}.pdf`, { type: 'application/pdf' })))
    expect(screen.getByRole('alert')).toHaveTextContent('up to 5 files')
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Files to send' })).queryByText(/%/)).not.toBeInTheDocument())
    expect(uploads).toBe(5)
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('button', { name: 'upload-5.pdf' })).toBeInTheDocument()
    expect(bodies(0)).toEqual({ body: '', attachment_upload_ids: ['upload-1', 'upload-2', 'upload-3', 'upload-4', 'upload-5'] })
  })

  it('keeps a failed message with a retry', async () => {
    let fail = true
    start({ reply: ({ method, url }) => (method === 'post' && url === `${THREAD}/messages` && fail ? 'network-error' : undefined) })
    renderAt('/messages/c-1')
    await type('Are you free on Monday?')
    expect(await screen.findByText(/^Not sent\./)).toBeInTheDocument()
    expect(screen.getByText('Are you free on Monday?')).toBeInTheDocument()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.queryByText(/Not sent|Sending/)).not.toBeInTheDocument())
    expect(screen.getAllByText('Are you free on Monday?', { selector: '.message p' })).toHaveLength(1)
  })

  it('becomes read-only when the conversation closed meanwhile, and keeps the text', async () => {
    const server = start({ reply: ({ method, url }) => (method === 'post' && url === `${THREAD}/messages` ? { status: 409, data: apiErrorBody('conversation_closed') } : undefined) })
    renderAt('/messages/c-1')
    await box()
    server.close()
    await type('Too late')
    expect(await screen.findByText(/the match is no longer active/)).toBeInTheDocument()
    expect(screen.getByText('Too late')).toBeInTheDocument()
  })
})

describe('links to a conversation', () => {
  it.each([
    ['match', `/matches/${MATCH_ID}`],
    ['proposal', `/proposals/${PROPOSAL_ID}`],
    ['exchange', `/exchanges/${EXCHANGE_ID}`],
  ])('opens it from the %s page', async (_, path) => {
    start()
    renderAt(path)
    fireEvent.click(await screen.findByRole('link', { name: 'Message Northside Studio' }))
    await thread()
    expect(location).toBe('/messages/c-1')
  })

  it('is not offered on a match that is not accepted by both', async () => {
    start({ reply: ({ method, url }) => (method === 'get' && url.endsWith(`/matches/${MATCH_ID}`) ? { status: 200, data: acceptedMatch({ status: 'proposed', closed_at: null }) } : undefined) })
    renderAt(`/matches/${MATCH_ID}`)
    await screen.findByRole('heading', { level: 1, name: /Northside Studio/ })
    expect(screen.queryByRole('link', { name: /^Message/ })).not.toBeInTheDocument()
  })

  it('says so when the match has no conversation', async () => {
    start({ conversations: [] })
    renderAt('/messages?match=unknown')
    await waitFor(() => expect(location).toBe('/messages'))
    expect(await screen.findByText(/no conversation for this match/)).toBeInTheDocument()
  })
})

describe('message display', () => {
  it('names days and previews', () => {
    const now = new Date(2026, 11, 2, 12)
    const view = { businessId: 'business-1', otherName: 'Northside Studio' }
    expect(dayLabel(new Date(2026, 11, 2, 0, 5).toISOString(), now)).toBe('Today')
    expect(dayLabel(new Date(2026, 11, 1, 23, 55).toISOString(), now)).toBe('Yesterday')
    expect(previewText(mine(1, { body: 'Hi' }), 'user-1', view)).toBe('You: Hi')
    const file = { upload_id: 'u', original_filename: 'a.pdf', content_type: 'application/pdf', size_bytes: 1 }
    expect(previewText(message(1, { body: '', attachments: [file, file] }), 'user-1', view)).toBe('Sent 2 files')
  })
})

function step(number: number, type: string, data: Record<string, unknown>, actor: string | null, link = { kind: 'exchange', id: EXCHANGE_ID }): Message {
  return message(number, { kind: 'system', sender_user_id: null, sender_name: null, sender_business_id: null, body: '', system: { type, data, link, actor_business_id: actor } as Message['system'] })
}

const proposalLink = { kind: 'proposal', id: PROPOSAL_ID }
const titled = { exchange_id: EXCHANGE_ID, milestone_id: 'ms-1', milestone_title: 'Logo concepts' }

/** Every type the API lists, as the other business (business-2) took it, and as this one did. */
const STEPS: Record<SystemMessageType, { data: Record<string, unknown>; link?: typeof proposalLink; theirs: string; ours: string }> = {
  'proposal.received': { data: { proposal_id: PROPOSAL_ID, version_number: 1 }, link: proposalLink, theirs: 'Northside Studio sent a proposal (version 1).', ours: 'You sent a proposal (version 1).' },
  'proposal.countered': { data: { proposal_id: PROPOSAL_ID, version_number: 2 }, link: proposalLink, theirs: 'Northside Studio sent a counteroffer (version 2).', ours: 'You sent a counteroffer (version 2).' },
  'proposal.accepted': { data: { proposal_id: PROPOSAL_ID, version_number: 2 }, link: proposalLink, theirs: 'Northside Studio accepted the proposal (version 2).', ours: 'You accepted the proposal (version 2).' },
  'exchange.activated': { data: { exchange_id: EXCHANGE_ID }, theirs: 'Both businesses signed the agreement. The exchange is active.', ours: 'Both businesses signed the agreement. The exchange is active.' },
  'milestone.submitted': { data: { ...titled, review_due_at: '2026-12-08T12:00:00Z' }, theirs: 'Northside Studio submitted a delivery for “Logo concepts”.', ours: 'You submitted a delivery for “Logo concepts”.' },
  'milestone.changes_requested': { data: titled, theirs: 'Northside Studio asked for changes to “Logo concepts”.', ours: 'You asked for changes to “Logo concepts”.' },
  'milestone.accepted': { data: titled, theirs: 'Northside Studio accepted “Logo concepts”.', ours: 'You accepted “Logo concepts”.' },
  'exchange.completion_requested': { data: { exchange_id: EXCHANGE_ID }, theirs: 'Northside Studio marked the exchange complete.', ours: 'You marked the exchange complete.' },
  'exchange.completed': { data: { exchange_id: EXCHANGE_ID }, theirs: 'Both businesses confirmed. The exchange is complete.', ours: 'Both businesses confirmed. The exchange is complete.' },
  'exchange.cancellation_noticed': { data: { exchange_id: EXCHANGE_ID, effective_at: '2027-02-01T12:00:00Z' }, theirs: 'Northside Studio gave notice to cancel the exchange. It ends on 1 Feb 2027.', ours: 'You gave notice to cancel the exchange. It ends on 1 Feb 2027.' },
  'exchange.cancelled': { data: { exchange_id: EXCHANGE_ID }, theirs: 'The exchange is cancelled.', ours: 'The exchange is cancelled.' },
  'dispute.opened': { data: { exchange_id: EXCHANGE_ID }, theirs: 'Northside Studio opened a dispute.', ours: 'You opened a dispute.' },
  'dispute.closed': { data: { exchange_id: EXCHANGE_ID }, theirs: 'BFB staff closed the dispute.', ours: 'BFB staff closed the dispute.' },
}

describe('system messages', () => {
  const view = { businessId: 'business-1', otherName: 'Northside Studio' }

  it.each(Object.entries(STEPS))('words %s for both businesses', (type, { data, link, theirs, ours }) => {
    const system = step(1, type, data, 'business-2', link).system!
    expect(systemLine(system, view)).toBe(theirs)
    expect(systemLine({ ...system, actor_business_id: 'business-1' }, view)).toBe(ours)
  })

  it('names BFB when no business took the step, and words unknown types and missing facts generically', () => {
    expect(systemLine(step(1, 'dispute.opened', {}, null).system!, view)).toBe('BFB opened a dispute.')
    expect(systemLine(step(1, 'review.published', {}, 'business-2').system!, view)).toBe('There’s an update.')
    expect(systemLine(step(1, 'milestone.accepted', {}, 'business-2').system!, view)).toBe('Northside Studio accepted “a milestone”.')
    expect(systemLine(step(1, 'exchange.cancellation_noticed', { effective_at: 'soon' }, 'business-2').system!, view)).toBe('Northside Studio gave notice to cancel the exchange.')
  })

  it('shows steps as cards with links, between people’s messages, without marking them read', async () => {
    start({
      conversations: [conversation({ unread: 0, last_message: step(3, 'milestone.accepted', titled, 'business-1') })],
      messages: [
        step(1, 'proposal.received', { proposal_id: PROPOSAL_ID, version_number: 1 }, 'business-2', proposalLink),
        message(2, { body: 'Sent you the proposal.' }),
        step(3, 'milestone.accepted', titled, 'business-1'),
        step(4, 'review.published', {}, null, { kind: 'review', id: 'r-1' }),
      ],
    })
    renderAt('/messages/c-1')
    const open = await thread()
    const cards = within(open).getAllByRole('note', { name: 'Update' })
    expect(cards.map((card) => card.querySelector('p')!.textContent)).toEqual(['Northside Studio sent a proposal (version 1).', 'You accepted “Logo concepts”.', 'There’s an update.'])
    expect(within(cards[0]).getByRole('link', { name: 'Open proposal' })).toHaveAttribute('href', `/proposals/${PROPOSAL_ID}`)
    expect(within(cards[1]).getByRole('link', { name: 'Open exchange' })).toHaveAttribute('href', `/exchanges/${EXCHANGE_ID}`)
    expect(within(cards[2]).queryByRole('link')).not.toBeInTheDocument()
    expect(within(open).getByText('Sent you the proposal.').closest('.message')).toHaveClass('incoming')
    expect(within(await list()).getByRole('link', { name: /Northside Studio/ })).toHaveTextContent('You accepted “Logo concepts”.')
    // The newest message from people is read; the steps after it never count.
    await waitFor(() => expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(1))
    expect(JSON.parse(api!.calls('post', `${THREAD}/read`)[0][0].data as string)).toEqual({ message_id: 'm-4' })
  })

  it('does not mark a thread of steps only as read', async () => {
    start({ conversations: [conversation({ unread: 0 })], messages: [step(1, 'exchange.activated', { exchange_id: EXCHANGE_ID }, null)] })
    renderAt('/messages/c-1')
    expect(await within(await thread()).findByText(/The exchange is active/)).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api!.calls('post', `${THREAD}/read`)).toHaveLength(0)
  })
})
