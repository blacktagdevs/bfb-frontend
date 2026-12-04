import { useEffect } from 'react'
import { create } from 'zustand'

import { useNeedsPolling, useRealtimeEvent } from '../realtime/realtime'
import { getUnreadCount, type UnreadCount } from './notificationsApi'

/**
 * Unread notifications in total and per business, for the bell. `null` until loaded. The
 * realtime stream sends every change; while it is down the count polls. A failed refresh keeps
 * the last known count: it is a hint.
 */
interface UnreadState {
  count: UnreadCount | null
}

export const UNREAD_REFRESH_MS = 60_000

export const useUnreadStore = create<UnreadState>(() => ({ count: null }))

let latest = 0

export async function refreshUnread(): Promise<void> {
  const request = ++latest
  try {
    const count = await getUnreadCount()
    if (request === latest) useUnreadStore.setState({ count })
  } catch {
    // Keep the last known count.
  }
}

/** A count the stream sent. It is newer than any refresh still on its way. */
export function setUnread(count: UnreadCount) {
  latest += 1
  useUnreadStore.setState({ count })
}

export function resetUnread() {
  latest += 1
  useUnreadStore.setState({ count: null })
}

/** Loads the count for `userId` and keeps it current: from the realtime stream, or while that
 * is down, every minute and when the window gets focus. The app shell calls it once. */
export function useLoadUnread(userId: string | null) {
  const polling = useNeedsPolling()
  useEffect(() => {
    if (!userId) return
    void refreshUnread()
    return () => resetUnread()
  }, [userId])
  useEffect(() => {
    if (!userId || !polling) return
    const refresh = () => void refreshUnread()
    const timer = setInterval(refresh, UNREAD_REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [userId, polling])
  useRealtimeEvent('notifications.unread_count', (count) => {
    if (userId) setUnread(count)
  })
  useRealtimeEvent('resync', () => {
    if (userId) void refreshUnread()
  })
}

/** Unread for `businessId`, and whether other businesses have any. */
export function useUnread(businessId: string | null): { unread: number; elsewhere: boolean } {
  const count = useUnreadStore((state) => state.count)
  const unread = count?.by_business.find((item) => item.business_id === businessId)?.unread ?? 0
  const elsewhere = count?.by_business.some((item) => item.business_id !== businessId && item.unread > 0) ?? false
  return { unread, elsewhere }
}
