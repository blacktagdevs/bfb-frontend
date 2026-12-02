import { useEffect } from 'react'
import { create } from 'zustand'

import { UNREAD_REFRESH_MS } from '../notifications/unreadNotifications'
import { getUnreadMessages } from './messagesApi'

/**
 * The active business's unread messages, for the sidebar. `null` until loaded. A failed refresh
 * keeps the last known count: it is a hint, and the next refresh is a minute away.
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

/** Loads the count for `businessId`, then every minute and on window focus, until FE-7.5. */
export function useLoadUnreadMessages(businessId: string | null) {
  useEffect(() => {
    if (!businessId) return
    const refresh = () => void refreshUnreadMessages(businessId)
    refresh()
    const timer = setInterval(refresh, UNREAD_REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [businessId])
}

export function useUnreadMessages(businessId: string | null): number | null {
  return useUnreadMessagesStore((state) => (state.businessId === businessId ? state.count : null))
}
