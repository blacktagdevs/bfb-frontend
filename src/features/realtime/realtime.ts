import { useEffect, useRef } from 'react'
import { create } from 'zustand'

import { apiPost } from '../../lib/api/requests'
import type { components } from '../../lib/api/schema'
import { env } from '../../lib/config/env'
import type { Notification } from '../notifications/notificationsApi'

type Schemas = components['schemas']

// The realtime stream (bfb-api docs/REALTIME.md): one EventSource per signed-in session. It
// opens with a single-use ticket, reconnects with a new one and the last event ID, and hands
// each event to whoever listens. While it is down, the unread counts poll instead.

export type StreamNotification = Notification
export type StreamUnreadCount = Schemas['UnreadCountResponse']
export interface MessageCreated {
  business_id: string
  message: Schemas['MessageResponse']
}
export interface ConversationRead {
  business_id: string
  conversation_id: string
  last_read_number: number
  read_at: string
}

export interface RealtimeEvents {
  'notification.created': StreamNotification
  'notifications.unread_count': StreamUnreadCount
  'message.created': MessageCreated
  'conversation.read': ConversationRead
  /** What the stream missed could not be replayed: refetch what is shown. */
  resync: undefined
  /** The stream (re)opened. Counts that are not streamed should be refreshed. */
  open: undefined
}
export type RealtimeEventName = keyof RealtimeEvents

/**
 * `off`: no stream (signed out, or no business). `connecting`: waiting for it to open. `live`:
 * open. `down`: it failed and will try again; counts poll meanwhile. `paused`: the tab has been
 * hidden for a while.
 */
export type RealtimeStatus = 'off' | 'connecting' | 'live' | 'down' | 'paused'

export const useRealtimeStore = create<{ status: RealtimeStatus }>(() => ({ status: 'off' }))

/** Waits before reconnecting after a failure, longest last. */
export const RETRY_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000, 60_000]
/** Hidden longer than this, the stream closes until the tab is shown again. */
export const HIDDEN_PAUSE_MS = 5 * 60_000
/** Remembered event IDs, to drop events that arrive twice after a reconnect. */
const SEEN_LIMIT = 500

const STREAMED: Exclude<RealtimeEventName, 'open'>[] = ['notification.created', 'notifications.unread_count', 'message.created', 'conversation.read', 'resync']

type Handler<K extends RealtimeEventName> = (data: RealtimeEvents[K]) => void
const handlers = new Map<RealtimeEventName, Set<Handler<never>>>()

/** Listen for one kind of event. Returns the way to stop. */
export function onRealtime<K extends RealtimeEventName>(name: K, handler: Handler<K>): () => void {
  const set = handlers.get(name) ?? new Set()
  handlers.set(name, set)
  set.add(handler as Handler<never>)
  return () => set.delete(handler as Handler<never>)
}

function emit<K extends RealtimeEventName>(name: K, data: RealtimeEvents[K]) {
  for (const handler of [...(handlers.get(name) ?? [])]) {
    try {
      ;(handler as Handler<K>)(data)
    } catch (error) {
      console.error(`A realtime ${name} handler failed`, error)
    }
  }
}

/** `onRealtime` for a component: always calls the latest `handler`. */
export function useRealtimeEvent<K extends RealtimeEventName>(name: K, handler: Handler<K>) {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  useEffect(() => onRealtime(name, (data) => latest.current(data)), [name])
}

const seen = new Set<string>()

/** False the second time an ID comes by. */
function firstTime(id: string): boolean {
  if (seen.has(id)) return false
  seen.add(id)
  if (seen.size > SEEN_LIMIT) seen.delete(seen.values().next().value as string)
  return true
}

function eventKey(name: string, data: unknown): string | null {
  if (name === 'notification.created') return `n:${(data as StreamNotification).id}`
  if (name === 'message.created') {
    const { business_id, message } = data as MessageCreated
    return `m:${business_id}:${message.id}`
  }
  return null
}

/** One connection's life. Only one exists at a time. */
class Connection {
  private source: EventSource | null = null
  private lastEventId: string | null = null
  private failures = 0
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private hiddenTimer: ReturnType<typeof setTimeout> | null = null
  private stopped = false
  // Bumped on every (re)connect, so a ticket that arrives late is ignored.
  private attempt = 0

  start() {
    document.addEventListener('visibilitychange', this.onVisibility)
    if (document.visibilityState === 'hidden') this.onVisibility()
    void this.connect()
  }

  stop() {
    this.stopped = true
    this.attempt += 1
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.close()
    this.clearTimers()
    seen.clear()
    useRealtimeStore.setState({ status: 'off' })
  }

  private clearTimers() {
    if (this.retryTimer) clearTimeout(this.retryTimer)
    if (this.hiddenTimer) clearTimeout(this.hiddenTimer)
    this.retryTimer = this.hiddenTimer = null
  }

  private close() {
    this.source?.close()
    this.source = null
  }

  private async connect() {
    const attempt = ++this.attempt
    this.close()
    if (useRealtimeStore.getState().status !== 'down') useRealtimeStore.setState({ status: 'connecting' })
    let ticket: string
    try {
      ;({ ticket } = await apiPost('/stream/ticket', undefined))
    } catch {
      if (attempt === this.attempt) this.fail()
      return
    }
    if (attempt !== this.attempt || this.stopped) return
    const query = new URLSearchParams({ ticket })
    if (this.lastEventId) query.set('last_event_id', this.lastEventId)
    const source = new EventSource(`${env.apiUrl}/stream?${query}`)
    this.source = source
    source.onopen = () => {
      if (this.source !== source) return
      this.failures = 0
      useRealtimeStore.setState({ status: 'live' })
      emit('open', undefined)
    }
    // A ticket works once, so the browser's own retry would be refused: start again instead.
    source.onerror = () => {
      if (this.source === source) this.fail()
    }
    for (const name of STREAMED) source.addEventListener(name, (event) => this.receive(source, name, event as MessageEvent<string>))
    source.addEventListener('reconnect', (event) => {
      if (this.source !== source) return
      this.remember(event as MessageEvent<string>)
      void this.connect()
    })
  }

  private remember(event: MessageEvent<string>) {
    if (event.lastEventId) this.lastEventId = event.lastEventId
  }

  private receive(source: EventSource, name: Exclude<RealtimeEventName, 'open'>, event: MessageEvent<string>) {
    if (this.source !== source) return
    this.remember(event)
    let data: unknown
    try {
      data = JSON.parse(event.data)
    } catch {
      return
    }
    const key = eventKey(name, data)
    if (key && !firstTime(key)) return
    emit(name, (name === 'resync' ? undefined : data) as never)
  }

  private fail() {
    this.close()
    if (this.stopped) return
    useRealtimeStore.setState({ status: 'down' })
    const delay = RETRY_DELAYS_MS[Math.min(this.failures, RETRY_DELAYS_MS.length - 1)]
    this.failures += 1
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      void this.connect()
    }, delay)
  }

  private onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      if (this.hiddenTimer) return
      this.hiddenTimer = setTimeout(() => {
        this.hiddenTimer = null
        this.attempt += 1
        this.close()
        if (this.retryTimer) clearTimeout(this.retryTimer)
        this.retryTimer = null
        useRealtimeStore.setState({ status: 'paused' })
      }, HIDDEN_PAUSE_MS)
      return
    }
    if (this.hiddenTimer) clearTimeout(this.hiddenTimer)
    this.hiddenTimer = null
    if (useRealtimeStore.getState().status === 'paused') {
      this.failures = 0
      void this.connect()
    }
  }
}

let connection: Connection | null = null

/** Keeps the stream open while `userId` is signed in. The app shell calls it once. Without
 * `EventSource` (old browsers, tests that don't provide one) the status stays `down`, so the
 * counts poll. */
export function useRealtime(userId: string | null) {
  useEffect(() => {
    if (!userId) return
    if (typeof EventSource === 'undefined') {
      useRealtimeStore.setState({ status: 'down' })
      return () => useRealtimeStore.setState({ status: 'off' })
    }
    const current = new Connection()
    connection = current
    current.start()
    return () => {
      current.stop()
      if (connection === current) connection = null
    }
  }, [userId])
}

/** Whether the counts should poll: the stream is not delivering them. */
export function useNeedsPolling(): boolean {
  return useRealtimeStore((state) => state.status === 'down' || state.status === 'off')
}
