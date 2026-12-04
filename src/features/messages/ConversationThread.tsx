import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, FileText, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'

import { paths } from '../../app/router/paths'
import { ErrorState, LoadingState, showErrorToast } from '../../components/feedback'
import { toApiError } from '../../lib/api/errors'
import { useSessionStore, type SessionBusiness } from '../../stores/session'
import { BusinessLogo } from '../businesses/BusinessLogo'
import { refreshUnread } from '../notifications/unreadNotifications'
import { useRealtimeEvent } from '../realtime/realtime'
import { MessageComposer, type DraftFile } from './MessageComposer'
import { SystemMessageCard } from './systemMessages'
import { CLOSED_TEXT, CONTEXT_LABELS, contextPath, dayLabel, messageTime } from './messageDisplay'
import { getConversation, getMessageAttachment, listMessages, markConversationRead, sendMessage, type Conversation, type Message, type MessageAttachment } from './messagesApi'
import { refreshUnreadMessages } from './unreadMessages'

interface Pending {
  key: number
  body: string
  files: DraftFile[]
  /** Why it was not sent, or `null` while sending. */
  error: string | null
}

/** How close to the bottom counts as reading the newest messages, in pixels. */
const NEAR_BOTTOM_PX = 80

/** Messages by number, without repeats. */
function merge(current: Message[], more: Message[]): Message[] {
  const byId = new Map([...current, ...more].map((message) => [message.id, message]))
  return [...byId.values()].sort((a, b) => a.number - b.number)
}

/** One conversation: earlier messages on request, the composer, or why it is closed. */
export function ConversationThread({ business, conversationId, onRead, onSent }: { business: SessionBusiness; conversationId: string; onRead: (conversationId: string) => void; onSent: () => void }) {
  const userId = useSessionStore((state) => state.user?.id ?? null)
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [pending, setPending] = useState<Pending[]>([])
  const nextKey = useRef(0)
  const live = useRef(true)
  // Sends run one after the other, so messages arrive in the order they were written.
  const queue = useRef<Promise<void>>(Promise.resolve())
  const readUpTo = useRef(0)
  const threadRef = useRef<HTMLDivElement>(null)
  const messagesRef = useRef<Message[]>([])
  // The thread's height before earlier messages were added above, to keep the reader's place.
  const heightBefore = useRef<number | null>(null)
  // A message arrived while the reader was scrolled up: leave them where they are.
  const keepScroll = useRef(false)

  /** Mark read up to the newest message shown, if the other business wrote since last time. */
  const markRead = useCallback((shown: Message[]) => {
    const newest = shown.at(-1)
    // System messages are never unread.
    const incoming = shown.findLast((message) => message.kind === 'text' && message.sender_business_id !== business.id)
    if (!newest || !incoming || incoming.number <= readUpTo.current) return
    readUpTo.current = newest.number
    markConversationRead(business.id, conversationId, newest.id)
      .then(() => {
        void refreshUnreadMessages(business.id)
        void refreshUnread()
        onRead(conversationId)
      })
      .catch(() => {
        // Stays unread; the next opening tries again.
        readUpTo.current = 0
      })
  }, [business.id, conversationId, onRead])

  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])

  useEffect(() => {
    let current = true
    setLoadError(null)
    Promise.all([getConversation(business.id, conversationId), listMessages(business.id, conversationId)])
      .then(([found, page]) => {
        if (!current) return
        const shown = merge([], page.items)
        setConversation(found)
        setMessages(shown)
        setCursor(page.next_cursor)
        markRead(shown)
      })
      .catch((error: unknown) => {
        if (current) setLoadError(error)
      })
    return () => {
      current = false
    }
  }, [business.id, conversationId, reloadKey, markRead])

  useLayoutEffect(() => {
    messagesRef.current = messages
    const thread = threadRef.current
    if (!thread) return
    if (!keepScroll.current) thread.scrollTop = heightBefore.current === null ? thread.scrollHeight : thread.scrollTop + thread.scrollHeight - heightBefore.current
    heightBefore.current = null
    keepScroll.current = false
  }, [messages, pending.length])

  // Messages that arrive on the realtime stream. One that leaves a gap (the stream missed some)
  // fetches the newest page instead. Your own, sent from this thread, arrive with the send.
  useRealtimeEvent('message.created', ({ business_id, message }) => {
    if (business_id !== business.id || message.conversation_id !== conversationId || !conversation) return
    const shown = messagesRef.current
    if (shown.some((other) => other.id === message.id)) return
    if (message.sender_user_id !== null && message.sender_user_id === userId && pending.some((item) => item.error === null)) return
    const thread = threadRef.current
    keepScroll.current = thread !== null && thread.scrollHeight - thread.scrollTop - thread.clientHeight > NEAR_BOTTOM_PX
    const newest = shown.at(-1)?.number ?? 0
    if (message.number > newest + 1) {
      void catchUp()
      return
    }
    const next = merge(shown, [message])
    setMessages(next)
    if (document.visibilityState === 'visible') markRead(next)
  })
  useRealtimeEvent('resync', () => {
    if (conversation) void catchUp()
  })

  // Read what arrived while the tab was in the background once it is shown.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') markRead(messagesRef.current)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [markRead])

  const loadEarlier = async () => {
    if (!cursor) return
    setLoadingEarlier(true)
    try {
      const page = await listMessages(business.id, conversationId, cursor)
      if (!live.current) return
      heightBefore.current = threadRef.current?.scrollHeight ?? null
      setMessages((current) => merge(current, page.items))
      setCursor(page.next_cursor)
    } catch (error) {
      showErrorToast(`We couldn’t load earlier messages. ${toApiError(error).userMessage}`)
    } finally {
      if (live.current) setLoadingEarlier(false)
    }
  }

  /** Messages the other business sent since the thread loaded. A failure waits for the next send. */
  const catchUp = async () => {
    try {
      const page = await listMessages(business.id, conversationId)
      if (!live.current) return
      const latest = merge([], page.items)
      const from = latest[0]?.number ?? 0
      // More than a page arrived: start again from it, so "Load earlier messages" fills the gap.
      const gap = !messagesRef.current.some((message) => message.number === from - 1 || message.number === from)
      if (gap) setCursor(page.next_cursor)
      setMessages((current) => merge(gap ? [] : current, latest))
      markRead(latest)
    } catch {
      // The message itself was sent.
    }
  }

  const deliver = (item: Pending) => {
    queue.current = queue.current.then(async () => {
      try {
        const sent = await sendMessage(business.id, conversationId, { body: item.body, attachment_upload_ids: item.files.map((file) => file.uploadId) })
        if (!live.current) return
        setPending((current) => current.filter((other) => other.key !== item.key))
        setMessages((current) => merge(current, [sent]))
        onSent()
        await catchUp()
      } catch (caught) {
        const error = toApiError(caught)
        if (!live.current) {
          showErrorToast(`Your message${conversation ? ` to ${conversation.other_business.display_name}` : ''} wasn’t sent. ${error.userMessage}`)
          return
        }
        setPending((current) => current.map((other) => (other.key === item.key ? { ...other, error: error.userMessage } : other)))
        // Closed meanwhile: show why in place of the composer.
        if (error.code === 'conversation_closed') getConversation(business.id, conversationId).then((found) => live.current && setConversation(found)).catch(() => {})
      }
    })
  }

  const send = (body: string, files: DraftFile[]) => {
    const item: Pending = { key: nextKey.current++, body, files, error: null }
    setPending((current) => [...current, item])
    deliver(item)
  }

  const retry = (item: Pending) => {
    setPending((current) => current.map((other) => (other.key === item.key ? { ...other, error: null } : other)))
    deliver(item)
  }

  const openFile = async (message: Message, file: MessageAttachment) => {
    // Opened while the click still counts as the user's, so popup blockers allow it.
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    try {
      const { url } = await getMessageAttachment(business.id, conversationId, message.id, file.upload_id)
      if (tab) tab.location.href = url
      else window.open(url, '_blank', 'noopener')
    } catch (error) {
      tab?.close()
      showErrorToast(`We couldn’t open ${file.original_filename ?? 'the file'}. ${toApiError(error).userMessage}`)
    }
  }

  const back = <Link className="icon-button message-back" to={paths.messages} aria-label="Back to conversations"><ArrowLeft size={18} aria-hidden="true" /></Link>

  if (!conversation) {
    const notFound = loadError !== null && toApiError(loadError).code === 'not_found'
    return (
      <section className="message-panel message-panel-state" aria-label="Conversation">
        {loadError ? (
          <>
            {back}
            <ErrorState
              title={notFound ? 'We couldn’t find this conversation' : 'We couldn’t load this conversation'}
              message={notFound ? `Only the two businesses in a conversation can open it. Check whether you’re acting for the right business (you’re acting for ${business.name}).` : undefined}
              error={loadError}
              onRetry={notFound ? undefined : () => setReloadKey((key) => key + 1)}
            />
          </>
        ) : (
          <LoadingState label="Loading conversation…" />
        )}
      </section>
    )
  }

  const other = conversation.other_business
  const label = CONTEXT_LABELS[conversation.context.kind]
  return (
    <section className="message-panel" aria-label={`Conversation with ${other.display_name}`}>
      <header className="message-panel-head">
        {back}
        <BusinessLogo business={other} size="small" />
        <div><strong>{other.display_name}</strong><span>{label}</span></div>
        <Link className="button button-secondary button-small" to={contextPath(conversation.context)}>View {label.toLowerCase()}</Link>
      </header>
      <div className="message-thread" ref={threadRef} tabIndex={0} role="log" aria-label="Messages">
        {cursor && <button type="button" className="button button-secondary button-small thread-earlier" onClick={() => void loadEarlier()} disabled={loadingEarlier}>{loadingEarlier ? 'Loading…' : 'Load earlier messages'}</button>}
        {messages.length === 0 && pending.length === 0 && <p className="thread-empty">No messages yet. {conversation.closed_reason ? '' : `Say hello to ${other.display_name}.`}</p>}
        {messages.map((message, at) => {
          const day = dayLabel(message.created_at)
          const mine = message.sender_business_id === business.id
          const sender = message.sender_name ?? 'A former team member'
          return (
            <Fragment key={message.id}>
              {(at === 0 || dayLabel(messages[at - 1].created_at) !== day) && <div className="thread-date">{day}</div>}
              {message.system ? <SystemMessageCard message={message} viewpoint={{ businessId: business.id, otherName: other.display_name }} /> : <div className={`message ${mine ? 'outgoing' : 'incoming'}`}>
                {message.body && <p>{message.body}</p>}
                {message.attachments.length > 0 && (
                  <ul className="message-files" aria-label="Files">
                    {message.attachments.map((file) => (
                      <li key={file.upload_id}><button type="button" onClick={() => void openFile(message, file)}><FileText size={14} aria-hidden="true" /> {file.original_filename ?? 'File'}</button></li>
                    ))}
                  </ul>
                )}
                <span>{message.sender_user_id !== null && message.sender_user_id === userId ? '' : `${sender} · `}<time dateTime={message.created_at}>{messageTime(message.created_at)}</time></span>
              </div>}
            </Fragment>
          )
        })}
        {pending.map((item) => (
          <div key={item.key} className={`message outgoing ${item.error === null ? 'message-sending' : 'message-failed'}`}>
            {item.body && <p>{item.body}</p>}
            {item.files.length > 0 && <ul className="message-files" aria-label="Files">{item.files.map((file) => <li key={file.uploadId}><FileText size={14} aria-hidden="true" /> {file.name}</li>)}</ul>}
            {item.error === null ? (
              <span>Sending…</span>
            ) : (
              <span role="alert">
                Not sent. {item.error}{' '}
                <button type="button" onClick={() => retry(item)}>Try again</button>{' '}
                <button type="button" onClick={() => setPending((current) => current.filter((other) => other.key !== item.key))}>Discard</button>
              </span>
            )}
          </div>
        ))}
      </div>
      {conversation.closed_reason ? (
        <p className="message-closed"><Lock size={14} aria-hidden="true" /> {CLOSED_TEXT[conversation.closed_reason]}</p>
      ) : (
        <MessageComposer businessId={business.id} name={other.display_name} onSend={send} />
      )}
    </section>
  )
}
