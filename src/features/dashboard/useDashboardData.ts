import { useCallback, useEffect, useState } from 'react'

import { listNeeds, type Need } from '../listings/listingsApi'
import { searchListings, type MarketplaceListing } from '../matching/marketplaceApi'
import { listNotifications, type Notification } from '../notifications/notificationsApi'
import { useRealtimeEvent } from '../realtime/realtime'
import { listSaved } from '../saved/savedApi'

// The dashboard's own reads. Each section loads on its own and fails on its own: one that
// cannot load says so in its place and the rest of the page carries on.

export type Loaded<T> = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; value: T }

/** Runs `load` whenever `key` changes (nothing while it is null). Answers for an older key are dropped. */
function useLoaded<T>(key: string | null, load: () => Promise<T>): { state: Loaded<T>; retry: () => void; set: (update: (value: T) => T) => void } {
  const [state, setState] = useState<{ key: string | null; loaded: Loaded<T> }>({ key, loaded: { kind: 'loading' } })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (key === null) return
    let current = true
    setState({ key, loaded: { kind: 'loading' } })
    load()
      .then((value) => current && setState({ key, loaded: { kind: 'ready', value } }))
      .catch(() => current && setState({ key, loaded: { kind: 'error' } }))
    return () => {
      current = false
    }
    // `load` is rebuilt every render; `key` says when it reads something else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const set = useCallback(
    (update: (value: T) => T) => setState((previous) => (previous.loaded.kind === 'ready' ? { ...previous, loaded: { kind: 'ready', value: update(previous.loaded.value) } } : previous)),
    [],
  )
  return { state: state.key === key ? state.loaded : { kind: 'loading' }, retry, set }
}

/** The business's active needs, newest first: what the hero says the team is looking for. */
export function useActiveNeeds(businessId: string | null) {
  return useLoaded<Need[]>(businessId, async () => (await listNeeds(businessId!)).filter((need) => need.status === 'active')).state
}

/** How many businesses the team has saved. */
export function useSavedCount(businessId: string | null) {
  return useLoaded<number>(businessId, async () => (await listSaved(businessId!)).length).state
}

export const RECOMMENDATIONS = 3

export interface Recommendations {
  items: MarketplaceListing[]
  /** True when they are in the business's own categories; false when they are just the newest needs. */
  inCategories: boolean
}

/**
 * Up to three active needs from other businesses, one per business: first those in the
 * business's categories (needs it could answer), otherwise the newest on BFB.
 */
export function useRecommendations(businessId: string | null, categoryIds: string[] | null) {
  const key = businessId && categoryIds ? `${businessId}:${categoryIds.join(',')}` : null
  return useLoaded<Recommendations>(key, async () => {
    const options = { viewerBusinessId: businessId! }
    if (categoryIds!.length > 0) {
      const matching = onePerBusiness((await searchListings({ kind: 'need', category_id: categoryIds! }, options)).items)
      if (matching.length > 0) return { items: matching, inCategories: true }
    }
    return { items: onePerBusiness((await searchListings({ kind: 'need' }, options)).items), inCategories: false }
  }).state
}

function onePerBusiness(items: MarketplaceListing[]): MarketplaceListing[] {
  const seen = new Set<string>()
  return items.filter((item) => !seen.has(item.business.id) && seen.add(item.business.id)).slice(0, RECOMMENDATIONS)
}

export const ACTIVITY_SIZE = 5

/** The business's newest notifications. New ones arrive live; a resync reloads them. */
export function useRecentActivity(businessId: string | null) {
  const { state, retry, set } = useLoaded<Notification[]>(businessId, async () => (await listNotifications({ businessId, limit: ACTIVITY_SIZE })).items)

  useRealtimeEvent('notification.created', (notification) => {
    if (notification.business_id !== businessId) return
    set((items) => [notification, ...items.filter((item) => item.id !== notification.id)].slice(0, ACTIVITY_SIZE))
  })
  useRealtimeEvent('resync', retry)

  /** Shows one as read straight away, as the bell does when it is opened. */
  const markRead = useCallback((id: string) => set((items) => items.map((item) => (item.id === id && !item.read_at ? { ...item, read_at: new Date().toISOString() } : item))), [set])

  return { state, retry, markRead }
}
