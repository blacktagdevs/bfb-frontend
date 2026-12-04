import { useCallback, useEffect, useRef, useState } from 'react'
import { MessageCircle, Search } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { paths } from '../../app/router/paths'
import { EmptyState, ErrorState, LoadingState, showErrorToast } from '../../components/feedback'
import { toApiError } from '../../lib/api/errors'
import { useActiveBusiness } from '../../lib/businesses/useActiveBusiness'
import { useSessionStore } from '../../stores/session'
import { BusinessLogo } from '../businesses/BusinessLogo'
import { useRealtimeEvent } from '../realtime/realtime'
import { ConversationThread } from './ConversationThread'
import { CONTEXT_LABELS, listTime, previewText } from './messageDisplay'
import { listConversations, type Conversation } from './messagesApi'
import './MessagesPage.css'

const SEARCH_DELAY_MS = 300
export const LIST_REFRESH_DELAY_MS = 250

type ListState = { kind: 'loading' } | { kind: 'error'; error: unknown } | { kind: 'ready'; items: Conversation[]; nextCursor: string | null; loadingMore: boolean }

/**
 * `/messages` and `/messages/:conversationId`: the active business's conversations and one
 * thread. `/messages?match=<id>` opens the conversation of that match.
 */
export function MessagesPage() {
  const { conversationId } = useParams()
  const [params] = useSearchParams()
  const matchId = params.get('match')
  const navigate = useNavigate()
  const business = useActiveBusiness()
  const userId = useSessionStore((state) => state.user?.id ?? null)
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [list, setList] = useState<ListState>({ kind: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const request = useRef(0)

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [typed])

  const load = useCallback(async (quiet: boolean) => {
    const current = ++request.current
    if (!quiet) setList({ kind: 'loading' })
    try {
      const page = await listConversations(business.id, { search })
      if (current === request.current) setList((shown) => {
        // A quiet refresh keeps the pages already loaded below the newest one.
        const rest = quiet && shown.kind === 'ready' ? shown.items.filter((item) => !page.items.some((other) => other.id === item.id)) : []
        return { kind: 'ready', items: [...page.items, ...rest], nextCursor: rest.length > 0 && shown.kind === 'ready' ? shown.nextCursor : page.next_cursor, loadingMore: false }
      })
    } catch (error) {
      // A quiet refresh that fails leaves the list as it was.
      if (current === request.current) setList((shown) => (quiet && shown.kind === 'ready' ? { ...shown, loadingMore: false } : { kind: 'error', error }))
    }
  }, [business.id, search])

  useEffect(() => {
    void load(false)
    return () => {
      request.current += 1
    }
  }, [load, reloadKey])

  // Stable for the thread: typing in the search must not reload it.
  const latestLoad = useRef(load)
  useEffect(() => {
    latestLoad.current = load
  }, [load])
  const sent = useCallback(() => void latestLoad.current(true), [])

  // The stream says a conversation changed: refresh the list quietly, once for several events.
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current)
  }, [])
  const refreshSoon = () => {
    if (refreshTimer.current) return
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null
      void latestLoad.current(true)
    }, LIST_REFRESH_DELAY_MS)
  }
  useRealtimeEvent('message.created', (event) => {
    if (event.business_id === business.id) refreshSoon()
  })
  useRealtimeEvent('conversation.read', (event) => {
    if (event.business_id === business.id) refreshSoon()
  })
  useRealtimeEvent('resync', refreshSoon)
  const read = useCallback((id: string) => {
    setList((shown) => (shown.kind === 'ready' ? { ...shown, items: shown.items.map((item) => (item.id === id ? { ...item, unread: 0 } : item)) } : shown))
  }, [])

  useEffect(() => {
    if (!matchId || conversationId) return
    let live = true
    listConversations(business.id, { matchId })
      .then(({ items }) => {
        if (!live) return
        if (!items[0]) showErrorToast('There is no conversation for this match yet. It starts once both businesses accept.')
        navigate(items[0] ? paths.conversation(items[0].id) : paths.messages, { replace: true })
      })
      .catch((error: unknown) => {
        if (!live) return
        showErrorToast(`We couldn’t open the conversation. ${toApiError(error).userMessage}`)
        navigate(paths.messages, { replace: true })
      })
    return () => {
      live = false
    }
  }, [business.id, matchId, conversationId, navigate])

  const loadMore = async () => {
    if (list.kind !== 'ready' || !list.nextCursor) return
    const shown = list
    setList({ ...shown, loadingMore: true })
    const current = request.current
    try {
      const page = await listConversations(business.id, { search, cursor: shown.nextCursor })
      if (current === request.current) setList({ kind: 'ready', items: [...shown.items, ...page.items], nextCursor: page.next_cursor, loadingMore: false })
    } catch (error) {
      if (current === request.current) setList({ ...shown, loadingMore: false })
      showErrorToast(`We couldn’t load more conversations. ${toApiError(error).userMessage}`)
    }
  }

  const none = list.kind === 'ready' && list.items.length === 0 && !search
  return (
    <>
      <div className="page-heading messages-heading">
        <div><span>MESSAGES</span><h1>Business conversations.</h1><p>Keep proposal details and exchange communication in one place.</p></div>
      </div>
      {none && !conversationId ? (
        <EmptyState
          icon={MessageCircle}
          title="No conversations yet"
          description="A conversation starts when you and another business both accept a match."
          action={<Link className="button button-secondary button-small" to={paths.matches}>See your matches</Link>}
        />
      ) : (
        <div className={`messages-layout ${conversationId ? 'messages-layout-open' : ''}`}>
          <aside className="conversation-list" aria-label="Conversations">
            <div className="conversation-search"><Search size={16} aria-hidden="true" /><input type="search" maxLength={100} value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="Search by business..." aria-label="Search conversations by business" /></div>
            {list.kind === 'loading' ? (
              <LoadingState label="Loading conversations…" />
            ) : list.kind === 'error' ? (
              <ErrorState title="We couldn’t load your conversations" error={list.error} onRetry={() => setReloadKey((key) => key + 1)} />
            ) : list.items.length === 0 ? (
              <p className="conversation-none">{search ? `No conversations with “${search}”.` : 'No conversations yet.'}</p>
            ) : (
              <ul>
                {list.items.map((item) => (
                  <li key={item.id}>
                    <Link className={item.id === conversationId ? 'active' : ''} aria-current={item.id === conversationId ? 'page' : undefined} to={paths.conversation(item.id)}>
                      <BusinessLogo business={item.other_business} size="small" />
                      <span>
                        <strong>{item.other_business.display_name}</strong>
                        <small>{previewText(item.last_message, userId, { businessId: business.id, otherName: item.other_business.display_name })}</small>
                        <i>{CONTEXT_LABELS[item.context.kind]}</i>
                      </span>
                      <span className="conversation-meta">
                        {item.last_message_at && <time dateTime={item.last_message_at}>{listTime(item.last_message_at)}</time>}
                        {item.unread > 0 && <b aria-label={`${item.unread} unread`}>{item.unread > 99 ? '99+' : item.unread}</b>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {list.kind === 'ready' && list.nextCursor && <button type="button" className="button button-secondary button-small conversation-more" onClick={() => void loadMore()} disabled={list.loadingMore}>{list.loadingMore ? 'Loading…' : 'Load more'}</button>}
          </aside>
          {conversationId ? (
            <ConversationThread key={`${business.id}/${conversationId}`} business={business} conversationId={conversationId} onRead={read} onSent={sent} />
          ) : (
            <section className="message-panel message-panel-state message-panel-none" aria-label="Conversation">
              {matchId ? <LoadingState label="Opening conversation…" /> : <EmptyState icon={MessageCircle} title="Choose a conversation" description="Pick a business on the left to read and write messages." />}
            </section>
          )}
        </div>
      )}
    </>
  )
}
