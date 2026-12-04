import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../../App'
import { useToastStore } from '../../components/feedback'
import { ACCESS_TOKEN_KEY, clearStoredSession, REFRESH_TOKEN_KEY } from '../../lib/auth/tokens'
import { useSessionStore } from '../../stores/session'
import { apiBusiness, apiErrorBody, mockApi, type MockReply, type MockRequest } from '../../test/mockApi'
import { EXCHANGE_ID, proposalServer, proposalSummary } from '../../test/proposalServer'
import type { Need } from '../listings/listingsApi'
import type { BusinessSummary, MarketplaceListing } from '../matching/marketplaceApi'
import type { Notification } from '../notifications/notificationsApi'

const DESIGN = { id: 'cat-design', slug: 'branding-design', name: 'Branding & design', requires_review: false }
const MARKETING = { id: 'cat-marketing', slug: 'marketing', name: 'Marketing & growth', requires_review: false }

function summary(id: string, name: string): BusinessSummary {
  return { id, display_name: name, logo_url: null, location_city: 'Atlanta', location_region: 'GA', location_country: 'US', service_area: 'local' }
}

function need(id: string, business: BusinessSummary, title = `Need ${id}`): MarketplaceListing {
  return {
    kind: 'need',
    id,
    business,
    category: DESIGN,
    title,
    deliverables: ['Logo'],
    value_min_minor: null,
    value_max_minor: null,
    currency: 'USD',
    published_at: '2026-11-12T12:00:00Z',
    saved: false,
    desired_outcome: 'A brand people remember.',
    desired_start_date: null,
    desired_end_date: null,
    location_preference: 'remote',
    urgency: null,
  } as MarketplaceListing
}

function ownNeed(overrides: Partial<Need> = {}): Need {
  return {
    id: 'own-need-1',
    business_id: 'business-1',
    category: MARKETING,
    title: 'Launch campaign',
    deliverables: [],
    value_min_minor: null,
    value_max_minor: null,
    currency: 'USD',
    status: 'active',
    missing_for_publish: [],
    published_at: '2026-11-12T12:00:00Z',
    archived_at: null,
    created_at: '2026-11-12T12:00:00Z',
    updated_at: '2026-11-12T12:00:00Z',
    desired_outcome: null,
    desired_start_date: null,
    desired_end_date: null,
    location_preference: null,
    location_notes: null,
    urgency: null,
    ...overrides,
  } as Need
}

function notification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'n-1',
    business_id: 'business-1',
    category: 'exchanges',
    type: 'milestone.accepted',
    data: { exchange_id: EXCHANGE_ID, other_business_name: 'Northside Studio', milestone_id: 'm-1', milestone_title: 'Logo concepts' },
    link: { kind: 'exchange', id: EXCHANGE_ID },
    read_at: null,
    created_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    ...overrides,
  } as Notification
}

interface Options {
  needs?: Need[]
  saved?: number
  /** Marketplace needs by whether the request filtered by category. */
  inCategories?: MarketplaceListing[]
  newest?: MarketplaceListing[]
  notifications?: Notification[]
  reply?: (request: MockRequest) => MockReply | undefined
}

let api: ReturnType<typeof mockApi> | undefined

function start({ needs = [], saved = 0, inCategories = [], newest = [], notifications = [], reply }: Options = {}) {
  api = mockApi(
    proposalServer({
      proposals: [proposalSummary(), proposalSummary({ id: 'p-2' }), proposalSummary({ id: 'p-3', waiting_on: 'them' })],
      reply: (request) => {
        const custom = reply?.(request)
        if (custom) return custom
        const { method, url, config } = request
        if (method === 'get' && url === '/businesses/business-1') return { status: 200, data: apiBusiness({ profile_status: 'approved', categories: [DESIGN] }) }
        if (method === 'get' && url === '/businesses/business-1/needs') return { status: 200, data: needs }
        if (method === 'get' && url === '/businesses/business-1/saved') {
          return { status: 200, data: Array.from({ length: saved }, (_, index) => ({ business: summary(`s-${index}`, `Saved ${index}`), saved_at: '2026-11-12T12:00:00Z' })) }
        }
        if (method === 'get' && url === '/marketplace/listings') {
          const params = (config.params ?? {}) as { category_id?: string[] }
          return { status: 200, data: { items: params.category_id ? inCategories : newest, next_cursor: null } }
        }
        if (method === 'get' && url === '/notifications') return { status: 200, data: { items: notifications, next_cursor: null } }
        if (method === 'get' && url === '/notifications/unread-count') return { status: 200, data: { total: 0, by_business: [] } }
        if (method === 'post' && url.startsWith('/notifications/')) return { status: 200, data: { ...notifications[0], read_at: '2026-12-01T10:00:00Z' } }
        return undefined
      },
    }),
  )
  return api
}

let location = ''
function Where() {
  const { pathname, search } = useLocation()
  location = pathname + search
  return null
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <App />
      <Where />
    </MemoryRouter>,
  )
}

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

describe('dashboard hero', () => {
  it('says what BFB looks for from the business’s categories and its newest active need', async () => {
    start({ needs: [ownNeed(), ownNeed({ id: 'own-need-2', status: 'draft', category: DESIGN })] })
    renderDashboard()
    expect(await screen.findByText((_, element) => element?.tagName === 'P' && element.textContent === 'BFB looks for businesses that need branding & design and offer the marketing & growth your team needs.')).toBeInTheDocument()
  })

  it('asks for a need when there is none, and “Add what you need” opens the listings page', async () => {
    start({ needs: [ownNeed({ status: 'paused' })] })
    renderDashboard()
    expect(await screen.findByText(/Add what your team needs to be matched both ways\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add what you need' }))
    await waitFor(() => expect(location).toBe('/listings'))
  })
})

describe('dashboard stats', () => {
  it('counts proposals waiting on the business and its saved businesses, each linking to its page', async () => {
    start({ saved: 4 })
    renderDashboard()
    const proposals = await screen.findByRole('link', { name: /^Proposals waiting on you: 2\./ })
    expect(proposals).toHaveAttribute('href', '/proposals')
    const saved = await screen.findByRole('link', { name: 'Saved businesses: 4. Your team’s shortlist' })
    expect(saved).toHaveAttribute('href', '/saved')
    expect(screen.getByRole('link', { name: /^Active exchanges: / })).toHaveAttribute('href', '/exchanges')
  })

  it('says when nothing is saved, and when the saved list cannot be loaded', async () => {
    start()
    renderDashboard()
    expect(await screen.findByRole('link', { name: 'Saved businesses: 0. Save businesses from the marketplace' })).toBeInTheDocument()
    cleanup()
    api?.restore()
    start({ reply: ({ url }) => (url === '/businesses/business-1/saved' ? { status: 500, data: apiErrorBody('internal_error') } : undefined) })
    renderDashboard()
    expect(await screen.findByRole('link', { name: 'Saved businesses: –. Couldn’t load' })).toBeInTheDocument()
  })
})

describe('recommended for you', () => {
  it('shows needs in the business’s categories, one per business, with no sample content', async () => {
    const studio = summary('b-studio', 'Northside Studio')
    const bakery = summary('b-bakery', 'Corner Bakery')
    start({ inCategories: [need('n1', studio, 'Brand refresh'), need('n2', studio), need('n3', bakery, 'Menu design')] })
    renderDashboard()
    expect(await screen.findByRole('heading', { name: 'Brand refresh' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Menu design' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Need n2' })).toBeNull()
    expect(screen.getByText('Businesses that need what you offer.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View Northside Studio' })).toHaveAttribute('href', '/b/b-studio')
    expect(api!.calls('get', '/marketplace/listings')[0][0].params).toMatchObject({ kind: 'need', category_id: ['cat-design'], exclude_business_id: 'business-1' })
    // The prototype's demo businesses are gone.
    expect(screen.queryByText(/Peachtree|ClearPath/)).toBeNull()
  })

  it('falls back to the newest needs when none are in its categories', async () => {
    start({ newest: [need('n9', summary('b-x', 'Harbor Goods'), 'Shop photos')] })
    renderDashboard()
    expect(await screen.findByRole('heading', { name: 'Shop photos' })).toBeInTheDocument()
    expect(screen.getByText('The newest needs on BFB.')).toBeInTheDocument()
  })

  it('says so when there are no needs, or they cannot be loaded', async () => {
    start()
    renderDashboard()
    expect(await screen.findByText(/No needs from other businesses yet\./)).toBeInTheDocument()
    cleanup()
    api?.restore()
    start({ reply: ({ url }) => (url === '/marketplace/listings' ? { status: 500, data: apiErrorBody('internal_error') } : undefined) })
    renderDashboard()
    expect(await screen.findByText(/We couldn’t load recommendations\./)).toBeInTheDocument()
  })
})

describe('recent activity', () => {
  it('lists the business’s newest notifications and opens one like the bell does', async () => {
    start({ notifications: [notification()] })
    renderDashboard()
    const activity = await screen.findByRole('list', { name: 'Recent activity' })
    expect(api!.calls('get', '/notifications').map((call) => call[0].params)).toContainEqual({ limit: 5, business_id: 'business-1' })
    const row = within(activity).getByRole('button', { name: /Milestone accepted/ })
    expect(row).toHaveTextContent('Unread')
    fireEvent.click(row)
    await waitFor(() => expect(location).toBe(`/exchanges/${EXCHANGE_ID}`))
    expect(api!.calls('post', '/notifications/n-1/read')).toHaveLength(1)
  })

  it('says when there is nothing yet', async () => {
    start()
    renderDashboard()
    expect(await screen.findByText(/Nothing yet\. Matches, proposals, messages and exchange updates show here\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /See all/ })).toHaveAttribute('href', '/notifications')
  })

  it('offers a retry when it cannot be loaded', async () => {
    let fail = true
    start({ notifications: [notification()], reply: ({ url }) => (url === '/notifications' && fail ? { status: 500, data: apiErrorBody('internal_error') } : undefined) })
    renderDashboard()
    const alert = await screen.findByText(/We couldn’t load recent activity\./)
    fail = false
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('list', { name: 'Recent activity' })).toBeInTheDocument()
  })
})
