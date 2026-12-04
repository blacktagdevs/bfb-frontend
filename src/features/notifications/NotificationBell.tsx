import { Bell, Settings, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { paths } from '../../app/router/paths'
import { EmptyState, ErrorState, LoadingState, showErrorToast } from '../../components/feedback'
import { toApiError } from '../../lib/api/errors'
import { useRealtimeEvent } from '../realtime/realtime'
import { useActiveBusiness } from '../../lib/businesses/useActiveBusiness'
import { NotificationRow } from './NotificationRow'
import { listNotifications, markAllNotificationsRead, PANEL_SIZE, type Notification } from './notificationsApi'
import { refreshUnread, useUnread } from './unreadNotifications'
import { useOpenNotification } from './useOpenNotification'
import './Notifications.css'

type PanelState = { kind: 'loading' } | { kind: 'error'; error: unknown } | { kind: 'ready'; items: Notification[] }

/** The topbar bell: the active business's unread count, and a panel with its latest notifications. */
export function NotificationBell() {
  const business = useActiveBusiness()
  const { unread, elsewhere } = useUnread(business.id)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const label = `Notifications${unread ? `, ${unread} unread` : ''}${elsewhere ? ', more in your other businesses' : ''}`
  return (
    <div className="notification-bell" ref={rootRef}>
      <button ref={buttonRef} type="button" className="icon-button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen((value) => !value)}>
        <Bell size={19} aria-hidden="true" />
        {unread > 0 && <span className="notification-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
        {elsewhere && <span className="notification-elsewhere" aria-hidden="true" />}
      </button>
      {open && <NotificationPanel key={business.id} id={panelId} businessId={business.id} unread={unread} elsewhere={elsewhere} close={() => setOpen(false)} />}
    </div>
  )
}

function NotificationPanel({ id, businessId, unread, elsewhere, close }: { id: string; businessId: string; unread: number; elsewhere: boolean; close: () => void }) {
  const [state, setState] = useState<PanelState>({ kind: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [marking, setMarking] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const openNotification = useOpenNotification()

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  // New ones go on top while the panel is open.
  useRealtimeEvent('notification.created', (notification) => {
    if (notification.business_id !== businessId) return
    setState((current) => (current.kind === 'ready' && !current.items.some((item) => item.id === notification.id) ? { kind: 'ready', items: [notification, ...current.items].slice(0, PANEL_SIZE) } : current))
  })
  useRealtimeEvent('resync', () => setReloadKey((key) => key + 1))

  useEffect(() => {
    let live = true
    setState({ kind: 'loading' })
    void refreshUnread()
    listNotifications({ businessId, limit: PANEL_SIZE })
      .then((page) => {
        if (live) setState({ kind: 'ready', items: page.items })
      })
      .catch((error: unknown) => {
        if (live) setState({ kind: 'error', error })
      })
    return () => {
      live = false
    }
  }, [businessId, reloadKey])

  const markAll = async () => {
    setMarking(true)
    try {
      await markAllNotificationsRead(businessId)
      const readAt = new Date().toISOString()
      setState((current) => (current.kind === 'ready' ? { kind: 'ready', items: current.items.map((item) => ({ ...item, read_at: item.read_at ?? readAt })) } : current))
      await refreshUnread()
    } catch (error) {
      showErrorToast(`We couldn’t mark them as read. ${toApiError(error).userMessage}`)
    } finally {
      setMarking(false)
    }
  }

  const canMark = unread > 0 || (state.kind === 'ready' && state.items.some((item) => !item.read_at))
  return (
    <div className="notification-panel" id={id} role="dialog" aria-label="Notifications" tabIndex={-1} ref={panelRef}>
      <div className="notification-panel-head">
        <h2>Notifications</h2>
        <div className="notification-panel-tools">
          {canMark && <button type="button" className="notification-mark-all" onClick={() => void markAll()} disabled={marking}>Mark all as read</button>}
          <Link className="notification-settings-link" to={paths.notificationSettings} aria-label="Notification settings" title="Notification settings" onClick={close}><Settings size={16} aria-hidden="true" /></Link>
          <button type="button" className="icon-button notification-panel-close" aria-label="Close notifications" onClick={close}><X size={18} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="notification-panel-body">
        {state.kind === 'loading' ? (
          <LoadingState label="Loading notifications…" />
        ) : state.kind === 'error' ? (
          <ErrorState title="We couldn’t load your notifications" error={state.error} onRetry={() => setReloadKey((key) => key + 1)} />
        ) : state.items.length === 0 ? (
          <EmptyState icon={Bell} title="Nothing yet" description="Matches, proposals, agreements and exchanges that need you show up here." />
        ) : (
          <ul className="notification-list" aria-label="Latest notifications">
            {state.items.map((item) => (
              <NotificationRow key={item.id} notification={item} onOpen={(notification) => { close(); openNotification(notification) }} />
            ))}
          </ul>
        )}
      </div>
      <Link className="notification-panel-foot" to={paths.notifications} onClick={close}>
        See all notifications{elsewhere ? ', including your other businesses' : ''}
      </Link>
    </div>
  )
}
