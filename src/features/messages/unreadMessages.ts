import { useEffect, useRef } from 'react'
import { create } from 'zustand'

import { UNREAD_REFRESH_MS } from '../notifications/unreadNotifications'
import { useNeedsPolling, useRealtimeEvent } from '../realtime/realtime'
import { getUnreadMessages } from './messagesApi'

/**
 * The active business's unread messages, for the sidebar. `null` until loaded. Refreshed when
 * the realtime stream says a message arrived or was read; while the stream is down, every minute.
 * A failed refresh keeps the last known count: it is a hint.
 */
interface UnreadMessagesState {
  businessId: string | null
  count: number | null
}

export const useUnreadMessagesStore = create<UnreadMessagesState>(() => ({ businessId: null, count: null }))

let latest = 0

export async function refreshUnreadMessages(businessId: string): Promise<void> {
  const request = ++latest
  if (useUnreadMessagesStore.getState().businessId !== businessId) useUnreadMessagesStore.setState({ businessId, count: null })
  try {
    const { messages } = await getUnreadMessages(businessId)
    if (request === latest) useUnreadMessagesStore.setState({ businessId, count: messages })
  } catch {
    // Keep the last known count.
  }
}

export function resetUnreadMessages() {
  latest += 1
  useUnreadMessagesStore.setState({ businessId: null, count: null })
}

/** Several stream events in a row cause one refresh. */
export const STREAM_REFRESH_DELAY_MS = 250

/** Loads the count for `businessId` and keeps it current: after stream events for it, or while
 * the stream is down, every minute and on window focus. */
export function useLoadUnreadMessages(businessId: string | null) {
  const polling = useNeedsPolling()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!businessId) return
    void refreshUnreadMessages(businessId)
    return () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
    }
  }, [businessId])
  useEffect(() => {
    if (!businessId || !polling) return
    const refresh = () => void refreshUnreadMessages(businessId)
    const interval = setInterval(refresh, UNREAD_REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', refresh)
    }
  }, [businessId, polling])

  const soon = () => {
    if (!businessId || timer.current) return
    timer.current = setTimeout(() => {
      timer.current = null
      void refreshUnreadMessages(businessId)
    }, STREAM_REFRESH_DELAY_MS)
  }
  useRealtimeEvent('message.created', (event) => {
    if (event.business_id === businessId) soon()
  })
  useRealtimeEvent('conversation.read', (event) => {
    if (event.business_id === businessId) soon()
  })
  // Messages are not counted on the stream: count again whenever it (re)opens or missed events.
  useRealtimeEvent('open', soon)
  useRealtimeEvent('resync', soon)
}

export function useUnreadMessages(businessId: string | null): number | null {
  return useUnreadMessagesStore((state) => (state.businessId === businessId ? state.count : null))
}
