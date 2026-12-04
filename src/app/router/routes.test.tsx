import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../../App'
import { clearStoredSession } from '../../lib/auth/tokens'
import { useSessionStore } from '../../stores/session'
import { mockApi } from '../../test/mockApi'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const cases: Array<{ path: string; heading: RegExp; shell: boolean }> = [
  { path: '/', heading: /Exchange what your business does best/, shell: false },
  { path: '/create-business', heading: /^Create another business$/, shell: false },
  { path: '/dashboard', heading: /Good (morning|afternoon|evening), Alex/, shell: true },
  { path: '/marketplace', heading: /Find your next growth partner/, shell: true },
  { path: '/business/3', heading: /^Good Ground Creative$/, shell: true },
  { path: '/business/99', heading: /^Peachtree Growth Co\.$/, shell: true },
  { path: '/exchanges', heading: /Keep every trade moving/, shell: true },
  { path: '/messages', heading: /Business conversations/, shell: true },
  { path: '/notifications', heading: /What needs you, and what changed/, shell: true },
  { path: '/settings/notifications', heading: /Choose what we email you/, shell: true },
  { path: '/profile', heading: /Show partners what makes you valuable/, shell: true },
  { path: '/listings', heading: /Manage what you trade/, shell: true },
  { path: '/not-a-page', heading: /Exchange what your business does best/, shell: false },
]

describe('route table', () => {
  let api: ReturnType<typeof mockApi>

  beforeEach(() => {
    localStorage.clear()
    // These tests check that each screen renders, not its data: requests stay pending, so
    // nothing reaches a real API.
    api = mockApi(() => new Promise(() => {}))
    // App-shell routes need a session; the guard itself is covered in sessionGuards.test.tsx.
    useSessionStore.getState().setSession({
      accessToken: 'access-token',
      user: { id: 'user-1', email: 'founder@example.com', displayName: 'Alex Morgan' },
    })
    // Business pages need a business; RequireBusiness is covered in businesses.test.tsx.
    const business = { id: 'business-1', name: 'Northstar Digital', role: 'owner' as const }
    useSessionStore.getState().setMemberships([business], business)
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  afterEach(() => {
    cleanup()
    api.restore()
    clearStoredSession()
    vi.restoreAllMocks()
  })

  it.each(cases)('renders $path', ({ path, heading, shell }) => {
    const { container } = renderAt(path)

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(container.querySelector('.app-shell') !== null).toBe(shell)
  })

  it('highlights Marketplace in the sidebar on a business profile', () => {
    renderAt('/business/2')

    expect(screen.getByRole('button', { name: 'Marketplace' })).toHaveClass('active')
  })

  it('navigates between app screens from the sidebar', () => {
    renderAt('/dashboard')

    fireEvent.click(screen.getByRole('button', { name: /Exchanges/ }))

    expect(screen.getByRole('heading', { level: 1, name: /Keep every trade moving/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Exchanges/ })).toHaveClass('active')
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })
})
