import { Bell } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { EmptyState, ErrorState, LoadingState, showErrorToast } from '../../components/feedback'
import { toApiError } from '../../lib/api/errors'
import { useActiveBusiness } from '../../lib/businesses/useActiveBusiness'
import { useSessionStore } from '../../stores/session'
import { NotificationRow } from './NotificationRow'
import { listNotifications, markAllNotificationsRead, type Notification } from './notificationsApi'
import { refreshUnread } from './unreadNotifications'
import { useOpenNotification } from './useOpenNotification'
import './Notifications.css'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; error: unknown }
  | { kind: 'ready'; items: Notification[]; nextCursor: string | null; loadingMore: boolean }

/**
 * `/notifications`: every notification, newest first, as All or Unread (`?show=unread`) and for
 * every business or one (`?business=<id>`).
 */
export function NotificationsPage() {
  const active = useActiveBusiness()
  const businesses = useSessionStore((state) => state.memberships) ?? [active]
  const [params, setParams] = useSearchParams()
  const unreadOnly = params.get('show') === 'unread'
  const businessId = businesses.find((item) => item.id === params.get('business'))?.id ?? null
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [marking, setMarking] = useState(false)
  const openNotification = useOpenNotification()

  useEffect(() => {
    let live = true
    setState({ kind: 'loading' })
    listNotifications({ businessId, unread: unreadOnly })
      .then((page) => {
        if (live) setState({ kind: 'ready', items: page.items, nextCursor: page.next_cursor, loadingMore: false })
      })
      .catch((error: unknown) => {
        if (live) setState({ kind: 'error', error })
      })
    return () => {
      live = false
    }
  }, [businessId, unreadOnly, reloadKey])

  const update = (changes: { show?: string | null; business?: string | null }) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  const loadMore = async () => {
    if (state.kind !== 'ready' || !state.nextCursor) return
    const shown = state
    setState({ ...shown, loadingMore: true })
    try {
      const page = await listNotifications({ businessId, unread: unreadOnly, cursor: shown.nextCursor })
      // Dropped if the filters changed meanwhile: the list is then a different one.
      setState((current) =>
        current.kind === 'ready' && current.items === shown.items
          ? { kind: 'ready', items: [...current.items, ...page.items], nextCursor: page.next_cursor, loadingMore: false }
          : current,
      )
    } catch (error) {
      setState((current) => (current.kind === 'ready' ? { ...current, loadingMore: false } : current))
      showErrorToast(`We couldn’t load more notifications. ${toApiError(error).userMessage}`)
    }
  }

  const markAll = async () => {
    setMarking(true)
    try {
      await markAllNotificationsRead(businessId)
      setReloadKey((key) => key + 1)
      await refreshUnread()
    } catch (error) {
      showErrorToast(`We couldn’t mark them as read. ${toApiError(error).userMessage}`)
    } finally {
      setMarking(false)
    }
  }

  const nameOf = (id: string | null) => (businesses.length > 1 ? businesses.find((item) => item.id === id)?.name : undefined)
  const hasUnread = state.kind === 'ready' && state.items.some((item) => !item.read_at)
  return (
    <>
      <div className="page-heading">
        <div><span>NOTIFICATIONS</span><h1>What needs you, and what changed.</h1><p>Steps the other business or BFB took in your matches, proposals, agreements and exchanges.</p></div>
        {hasUnread && <button type="button" className="button button-secondary" onClick={() => void markAll()} disabled={marking}>Mark all as read</button>}
      </div>
      <div className="notification-filters">
        <div className="notification-tabs" role="group" aria-label="Show">
          <button type="button" aria-pressed={!unreadOnly} onClick={() => update({ show: null })}>All</button>
          <button type="button" aria-pressed={unreadOnly} onClick={() => update({ show: 'unread' })}>Unread</button>
        </div>
        {businesses.length > 1 && (
          <label className="notification-business">
            Business
            <select value={businessId ?? ''} onChange={(event) => update({ business: event.target.value || null })}>
              <option value="">All businesses</option>
              {businesses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {state.kind === 'loading' ? (
        <LoadingState label="Loading notifications…" />
      ) : state.kind === 'error' ? (
        <ErrorState title="We couldn’t load your notifications" error={state.error} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : state.items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'You’re all caught up' : 'No notifications yet'}
          description={unreadOnly ? 'New notifications show up here until you open them.' : 'Matches, proposals, agreements and exchanges that need you show up here.'}
        />
      ) : (
        <>
          <ul className="notification-list notification-page-list" aria-label="Notifications">
            {state.items.map((item) => <NotificationRow key={item.id} notification={item} businessName={nameOf(item.business_id)} onOpen={openNotification} />)}
          </ul>
          {state.nextCursor && (
            <div className="notification-more">
              <button type="button" className="button button-secondary" onClick={() => void loadMore()} disabled={state.loadingMore}>{state.loadingMore ? 'Loading…' : 'Load more'}</button>
            </div>
          )}
        </>
      )}
    </>
  )
}
