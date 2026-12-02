import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../../App'
import { useToastStore } from '../../components/feedback'
import { ACCESS_TOKEN_KEY, clearStoredSession, REFRESH_TOKEN_KEY } from '../../lib/auth/tokens'
import { useSessionStore } from '../../stores/session'
import { apiErrorBody, mockApi, type MockReply, type MockRequest } from '../../test/mockApi'
import { proposalServer } from '../../test/proposalServer'

const URL = '/account/notification-preferences'
const ALL_ON = { matches: true, proposals: true, agreements: true, exchanges: true, messages: true, reviews: true }
const LABELS = { matches: 'Matches', proposals: 'Proposals', agreements: 'Agreements', exchanges: 'Exchanges', messages: 'Messages', reviews: 'Reviews' }

let api: ReturnType<typeof mockApi> | undefined

/** Stores what is saved, like the API does. */
function start(reply?: (request: MockRequest) => MockReply | Promise<MockReply> | undefined) {
  let email = ALL_ON
  api = mockApi(
    proposalServer({
      reply: (request) => {
        const custom = reply?.(request)
        if (custom) return custom
        if (request.url !== URL) return undefined
        if (request.method === 'put') email = (request.body as { email: typeof ALL_ON }).email
        return { status: 200, data: { email } }
      },
    }),
  )
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const saves = () => api!.calls('put', URL).map(([config]) => JSON.parse(config.data as string) as unknown)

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

describe('notification settings', () => {
  it('loads every switch with what it covers, and says what can’t be turned off', async () => {
    start(({ url, method }) => (url === URL && method === 'get' ? { status: 200, data: { email: { ...ALL_ON, proposals: false } } } : undefined))
    renderAt('/settings/notifications')
    expect(await screen.findByRole('switch', { name: 'Matches' })).toBeChecked()
    expect(screen.getAllByRole('switch')).toHaveLength(6)
    expect(screen.getByRole('switch', { name: 'Proposals' })).not.toBeChecked()
    expect(screen.getByRole('switch', { name: 'Exchanges' })).toHaveAccessibleDescription(/Deliveries, reviews and reminders/)
    expect(screen.getByText(/Notifications in BFB are always on\. Account and security emails.*can’t be turned off/)).toBeInTheDocument()
  })

  it.each(Object.entries(LABELS))('saves the %s switch, off and on again', async (key, label) => {
    start()
    renderAt('/settings/notifications')
    const control = await screen.findByRole('switch', { name: label })
    fireEvent.click(control)
    expect(await screen.findByText(`${label} emails are off.`)).toBeInTheDocument()
    expect(control).not.toBeChecked()
    fireEvent.click(control)
    expect(await screen.findByText(`${label} emails are on.`)).toBeInTheDocument()
    expect(control).toBeChecked()
    expect(saves()).toEqual([{ email: { ...ALL_ON, [key]: false } }, { email: ALL_ON }])
  })

  it('puts the switch back when the save fails', async () => {
    start(({ url, method }) => (url === URL && method === 'put' ? { status: 500, data: apiErrorBody('server_error') } : undefined))
    renderAt('/settings/notifications')
    const control = await screen.findByRole('switch', { name: 'Matches' })
    fireEvent.click(control)
    expect(control).not.toBeChecked()
    expect(await screen.findByText(/We couldn’t save that/)).toBeInTheDocument()
    expect(control).toBeChecked()
  })

  it('saves one change at a time', async () => {
    let finish = (_reply: MockReply) => {}
    start(({ url, method }) => (url === URL && method === 'put' ? new Promise<MockReply>((resolve) => { finish = resolve }) : undefined))
    renderAt('/settings/notifications')
    fireEvent.click(await screen.findByRole('switch', { name: 'Matches' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Reviews' }))
    expect(screen.getByRole('switch', { name: 'Reviews' })).toBeChecked()
    await waitFor(() => expect(saves()).toHaveLength(1))
    finish({ status: 200, data: { email: { ...ALL_ON, matches: false } } })
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Reviews' })).toHaveAttribute('aria-disabled', 'false'))
    expect(saves()).toHaveLength(1)
  })

  it('retries after a loading error', async () => {
    let fail = true
    start(({ url }) => (fail && url === URL ? { status: 500, data: apiErrorBody('server_error') } : undefined))
    renderAt('/settings/notifications')
    expect(await screen.findByText('We couldn’t load your settings')).toBeInTheDocument()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }))
    expect(await screen.findByRole('switch', { name: 'Matches' })).toBeInTheDocument()
  })

  it('opens from the notification panel', async () => {
    start()
    renderAt('/dashboard')
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Notifications' })).getByRole('link', { name: 'Notification settings' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose what we email you.' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull()
  })

  it('opens from the account menu', async () => {
    start()
    renderAt('/dashboard')
    fireEvent.click(await screen.findByRole('button', { name: /Switch business/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Notification settings' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose what we email you.' })).toBeInTheDocument()
  })
})
