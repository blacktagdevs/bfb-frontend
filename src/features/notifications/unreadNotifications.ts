import { useEffect } from 'react'
import { create } from 'zustand'

import { getUnreadCount, type UnreadCount } from './notificationsApi'

/**
 * Unread notifications in total and per business, for the bell. `null` until loaded. A failed
 * refresh keeps the last known count: it is a hint, and the next refresh is a minute away.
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

export function resetUnread() {
  latest += 1
  useUnreadStore.setState({ count: null })
}

/** Loads the count for `userId`, then every minute and when the window gets focus. The app
 * shell calls it once. FE-7.5 replaces the polling. */
export function useLoadUnread(userId: string | null) {
  useEffect(() => {
    if (!userId) return
    const refresh = () => void refreshUnread()
    refresh()
    const timer = setInterval(refresh, UNREAD_REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      resetUnread()
    }
  }, [userId])
}

/** Unread for `businessId`, and whether other businesses have any. */
export function useUnread(businessId: string | null): { unread: number; elsewhere: boolean } {
  const count = useUnreadStore((state) => state.count)
  const unread = count?.by_business.find((item) => item.business_id === businessId)?.unread ?? 0
  const elsewhere = count?.by_business.some((item) => item.business_id !== businessId && item.unread > 0) ?? false
  return { unread, elsewhere }
}
