import { useEffect, useRef, useState } from 'react'

import { ErrorState, LoadingState, showErrorToast, showToast } from '../../components/feedback'
import { toApiError } from '../../lib/api/errors'
import { getNotificationPreferences, saveNotificationPreferences, type EmailPreferences, type NotificationCategory } from './notificationsApi'
import './NotificationSettings.css'

const CATEGORIES: Array<{ key: NotificationCategory; label: string; covers: string }> = [
  { key: 'matches', label: 'Matches', covers: 'New matches from BFB, and the other business accepting one.' },
  { key: 'proposals', label: 'Proposals', covers: 'Proposals and counteroffers, and when one is accepted, declined, withdrawn or expires.' },
  { key: 'agreements', label: 'Agreements', covers: 'Agreements ready to sign, being named as signer, signatures, and the exchange starting.' },
  { key: 'exchanges', label: 'Exchanges', covers: 'Deliveries, reviews and reminders, completion, cancellation and disputes.' },
  { key: 'messages', label: 'Messages', covers: 'New messages from the other business.' },
  { key: 'reviews', label: 'Reviews', covers: 'Reviews of your business after an exchange.' },
]

type LoadState = { kind: 'loading' } | { kind: 'error'; error: unknown } | { kind: 'ready'; email: EmailPreferences }

/** `/settings/notifications`: the user's email switch per category, saved on change. */
export function NotificationSettingsPage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)

  useEffect(() => {
    let live = true
    setState({ kind: 'loading' })
    getNotificationPreferences()
      .then(({ email }) => {
        if (live) setState({ kind: 'ready', email })
      })
      .catch((error: unknown) => {
        if (live) setState({ kind: 'error', error })
      })
    return () => {
      live = false
    }
  }, [reloadKey])

  // A save replaces every switch, so only one runs at a time: overlapping ones could undo each other.
  const toggle = async (before: EmailPreferences, key: NotificationCategory, label: string) => {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    const email = { ...before, [key]: !before[key] }
    setState({ kind: 'ready', email })
    try {
      const saved = await saveNotificationPreferences({ email })
      setState({ kind: 'ready', email: saved.email })
      showToast(`${label} emails are ${saved.email[key] ? 'on' : 'off'}.`)
    } catch (error) {
      setState({ kind: 'ready', email: before })
      showErrorToast(`We couldn’t save that. ${toApiError(error).userMessage}`)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div><span>SETTINGS</span><h1>Choose what we email you.</h1><p>These are your own settings, for every business you belong to.</p></div>
      </div>
      {state.kind === 'loading' ? (
        <LoadingState label="Loading your settings…" />
      ) : state.kind === 'error' ? (
        <ErrorState title="We couldn’t load your settings" error={state.error} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : (
        <section className="notification-settings" aria-label="Email notifications">
          <ul>
            {CATEGORIES.map(({ key, label, covers }) => (
              <li key={key}>
                <span className="notification-settings-text">
                  <strong id={`email-${key}`}>{label}</strong>
                  <span id={`email-${key}-covers`}>{covers}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  className="notification-switch"
                  aria-checked={state.email[key]}
                  aria-labelledby={`email-${key}`}
                  aria-describedby={`email-${key}-covers`}
                  aria-disabled={saving}
                  onClick={() => void toggle(state.email, key, label)}
                />
              </li>
            ))}
          </ul>
          <p className="notification-settings-note">Notifications in BFB are always on. Account and security emails, such as email verification, password resets and invitations, can’t be turned off.</p>
        </section>
      )}
    </>
  )
}
