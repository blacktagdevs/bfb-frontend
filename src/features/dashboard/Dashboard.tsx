import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  CircleCheck,
  CircleDashed,
  Handshake,
  Plus,
  Send,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import { paths } from '../../app/router/paths'
import { useActiveBusiness } from '../../lib/businesses/useActiveBusiness'
import { useSessionStore } from '../../stores/session'
import type { Business } from '../businesses/profileApi'
import { canEditProfile } from '../businesses/profileFields'
import { BusinessLogo } from '../businesses/BusinessLogo'
import { formatLocation } from '../businesses/profileLabels'
import { useBusinessProfile } from '../businesses/useBusinessProfile'
import { progressText } from '../exchanges/exchangeCopy'
import { ProgressBar } from '../exchanges/ProgressBar'
import { useActiveExchanges, useExchangeList, type ActiveExchanges } from '../exchanges/useActiveExchanges'
import type { Need } from '../listings/listingsApi'
import { fitBandLabel } from '../matching/fitCopy'
import { MarketplaceCard } from '../matching/MarketplaceCard'
import { formatMatchDate } from '../matching/matchInboxDisplay'
import { useWaitingMatches } from '../matching/waitingMatches'
import { NotificationRow } from '../notifications/NotificationRow'
import { useOpenNotification } from '../notifications/useOpenNotification'
import { resumeStep, SUMMARY_STEP } from '../onboarding/onboardingSteps'
import { useWaitingProposals } from '../proposals/waitingProposals'
import { useActiveNeeds, useRecentActivity, useRecommendations, useSavedCount, type Loaded, type Recommendations } from './useDashboardData'
import './Dashboard.css'

const dateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

interface DashboardProps {
  goMarketplace: () => void
  goMatches: () => void
  openMatch: (id: string) => void
  openExchange: (id: string) => void
  goExchanges: () => void
  goListings: () => void
  openOnboarding: () => void
  openProfile: () => void
}

/** Good morning, afternoon or evening, by the user's own clock. */
function greeting(now: Date): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

/**
 * Everything here is the active business's own data: its profile, the matches and proposals
 * waiting on it, its exchanges, saved businesses, needs from others in its categories, and its
 * newest notifications. Each section loads, and fails, on its own.
 */
export function Dashboard({ goMarketplace, goMatches, openMatch, openExchange, goExchanges, goListings, openOnboarding, openProfile }: DashboardProps) {
  const { business } = useBusinessProfile({ fresh: true })
  const activeId = useActiveBusiness().id
  const { count: waiting, first: nextMatch } = useWaitingMatches(activeId)
  const { state: exchanges, retry: retryExchanges } = useActiveExchanges(activeId)
  const { state: completed } = useExchangeList(activeId, 'completed', 1)
  const proposals = useWaitingProposals(activeId)
  const saved = useSavedCount(activeId)
  const needs = useActiveNeeds(activeId)
  // Wait for the profile, so recommendations are read once, with its categories.
  const categoryIds = business && business.id === activeId ? business.categories.map((category) => category.id) : null
  const recommendations = useRecommendations(activeId, categoryIds)
  const firstName = useSessionStore((state) => state.user?.displayName.trim().split(/\s+/)[0]) || 'there'

  return (
    <>
      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="dashboard-date">{dateFormat.format(new Date()).toUpperCase()}</span>
          <h1>{greeting(new Date())}, {firstName}.<br /><span>Your next growth move is here.</span></h1>
          <HeroLine business={business} needs={needs} />
          <div className="dashboard-hero-actions">
            <button className="button button-primary" onClick={goMatches}>See your matches <ArrowRight size={17} /></button>
            <button type="button" className="button dashboard-ghost-button" onClick={goListings}><Plus size={16} aria-hidden="true" /> Add what you need</button>
          </div>
          <ProfileNote business={business} openOnboarding={openOnboarding} openProfile={openProfile} />
        </div>
        <div className="dashboard-hero-visual">
          <img src="https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1000&q=88" alt="Business team reviewing growth plans" />
          <div className="dashboard-hero-shade" />
          {waiting !== null && (
            <button type="button" className="dashboard-match-count" onClick={goMatches}>
              <Sparkles size={16} aria-hidden="true" />
              <span>
                <strong>{waiting === 0 ? 'No matches waiting' : `${waiting} ${waiting === 1 ? 'match' : 'matches'} waiting on you`}</strong>
                <small>{waiting === 0 ? 'New introductions from BFB show here' : 'Answer before they expire'}</small>
              </span>
            </button>
          )}
          {nextMatch && (
            <div className="dashboard-featured-match">
              <div className="featured-match-head"><span>RESPOND BY {formatMatchDate(nextMatch.expires_at).toUpperCase()}</span><b>{fitBandLabel(nextMatch.fit_band)}</b></div>
              <div>
                <BusinessLogo business={nextMatch.other_business} size="small" />
                <span><strong>{nextMatch.other_business.display_name}</strong><small>{formatLocation(nextMatch.other_business) || 'Matched by BFB'}</small></span>
              </div>
              <button onClick={() => openMatch(nextMatch.id)}>View match <ArrowUpRight size={14} /></button>
            </div>
          )}
        </div>
      </section>
      <div className="stats-grid">
        <StatCard label="Active exchanges" {...exchangeStat(exchanges)} icon={Handshake} tone="blue" to={paths.exchanges} />
        <StatCard label="Proposals waiting on you" {...proposalStat(proposals)} icon={Send} tone="purple" to={paths.proposals} />
        <StatCard label="Saved businesses" {...savedStat(saved)} icon={Bookmark} tone="green" to={paths.saved} />
      </div>
      <section className="dashboard-section">
        <div className="content-heading">
          <div>
            <h2>Recommended for you</h2>
            <p>{recommendations.kind === 'ready' && !recommendations.value.inCategories ? 'The newest needs on BFB.' : 'Businesses that need what you offer.'}</p>
          </div>
          <button className="link-button" onClick={goMarketplace}>View marketplace <ArrowRight size={16} /></button>
        </div>
        <RecommendationList state={recommendations} goMarketplace={goMarketplace} />
      </section>
      <div className="dashboard-columns">
        <section className="dashboard-panel">
          <div className="content-heading"><div><h2>Your active exchanges</h2><p>Keep your current collaborations moving.</p></div><button type="button" className="link-button" onClick={goExchanges}>View all <ArrowRight size={16} aria-hidden="true" /></button></div>
          <ActiveExchangeList state={exchanges} retry={retryExchanges} openExchange={openExchange} goExchanges={goExchanges} anyCompleted={completed.kind === 'ready' && completed.items.length > 0} />
          <CompletedExchangesLine state={completed} />
        </section>
        <section className="dashboard-panel activity-panel">
          <div className="content-heading"><div><h2>Recent activity</h2><p>The latest for {business?.display_name ?? 'your business'}.</p></div><Link className="link-button" to={paths.notifications}>See all <ArrowRight size={16} aria-hidden="true" /></Link></div>
          <RecentActivity businessId={activeId} />
        </section>
      </div>
    </>
  )
}

/** One of the three numbers under the hero, linking to its page. */
function StatCard({ label, value, meta, icon: Icon, tone, to }: { label: string; value: string; meta: string; icon: LucideIcon; tone: string; to: string }) {
  return (
    <Link className="stat-card" to={to} aria-label={`${label}: ${value}. ${meta}`}>
      <div className={`stat-icon ${tone}`}><Icon size={20} aria-hidden="true" /></div>
      <div><span>{label}</span><strong>{value}</strong><small>{meta}</small></div>
      <ArrowUpRight className="stat-arrow" size={18} aria-hidden="true" />
    </Link>
  )
}

/** "Proposals waiting on you": the count the sidebar shows. */
function proposalStat(count: number | null): { value: string; meta: string } {
  if (count === null) return { value: '–', meta: 'See your proposals' }
  if (count === 0) return { value: '0', meta: 'Nothing waiting on your answer' }
  return { value: String(count), meta: count === 1 ? 'Answer it on the Proposals page' : 'Answer them on the Proposals page' }
}

function savedStat(state: Loaded<number>): { value: string; meta: string } {
  if (state.kind === 'loading') return { value: '…', meta: 'Loading' }
  if (state.kind === 'error') return { value: '–', meta: 'Couldn’t load' }
  if (state.value === 0) return { value: '0', meta: 'Save businesses from the marketplace' }
  return { value: String(state.value), meta: 'Your team’s shortlist' }
}

/**
 * What BFB looks for on the business's behalf: others who need its categories, and who offer
 * what its newest active need asks for. Without a need, it asks for one.
 */
function HeroLine({ business, needs }: { business: Business | null; needs: Loaded<Need[]> }) {
  const offer = business?.categories[0]?.name.toLowerCase()
  const need = needs.kind === 'ready' ? needs.value[0] : undefined
  const offerText = offer ? <>businesses that need <strong>{offer}</strong></> : <>businesses that need what you offer</>
  if (need) return <p>BFB looks for {offerText} and offer the <strong>{need.category.name.toLowerCase()}</strong> your team needs.</p>
  if (needs.kind === 'ready') return <p>BFB looks for {offerText}. Add what your team needs to be matched both ways.</p>
  return <p>BFB looks for {offerText}.</p>
}

/** Up to three needs from other businesses, as marketplace cards. */
function RecommendationList({ state, goMarketplace }: { state: Loaded<Recommendations>; goMarketplace: () => void }) {
  if (state.kind === 'loading') return <p className="dashboard-panel-note">Loading recommendations…</p>
  if (state.kind === 'error') return <p className="dashboard-panel-note">We couldn’t load recommendations. <button type="button" className="dashboard-profile-action" onClick={goMarketplace}>Browse the marketplace <ArrowRight size={13} aria-hidden="true" /></button></p>
  if (state.value.items.length === 0) return <p className="dashboard-panel-note">No needs from other businesses yet. New ones show here as businesses join.</p>
  return (
    <div className="recommend-grid business-grid">
      {state.value.items.map((listing) => <MarketplaceCard key={listing.id} listing={listing} />)}
    </div>
  )
}

/** The business's five newest notifications, opened the way the bell opens them. */
function RecentActivity({ businessId }: { businessId: string | null }) {
  const { state, retry, markRead } = useRecentActivity(businessId)
  const open = useOpenNotification()
  if (state.kind === 'loading') return <p className="dashboard-panel-note">Loading activity…</p>
  if (state.kind === 'error') {
    return <p className="dashboard-panel-note" role="alert">We couldn’t load recent activity. <button type="button" className="dashboard-profile-action" onClick={retry}>Try again</button></p>
  }
  if (state.value.length === 0) return <p className="dashboard-panel-note">Nothing yet. Matches, proposals, messages and exchange updates show here.</p>
  return (
    <ul className="dashboard-activity" aria-label="Recent activity">
      {state.value.map((notification) => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          onOpen={(item) => {
            markRead(item.id)
            open(item)
          }}
        />
      ))}
    </ul>
  )
}

/** The "Active exchanges" stat: how many, and when the next milestone is due. */
function exchangeStat(state: ActiveExchanges): { value: string; meta: string } {
  if (state.kind === 'loading') return { value: '…', meta: 'Loading' }
  if (state.kind === 'error') return { value: '–', meta: 'Couldn’t load' }
  if (state.items.length === 0) return { value: '0', meta: 'Starts when an agreement is signed' }
  const next = state.items.map((item) => item.next_due_date).filter((date): date is string => Boolean(date)).sort()[0]
  return { value: `${state.items.length}${state.more ? '+' : ''}`, meta: next ? `Next milestone due ${formatMatchDate(next)}` : 'No milestones due' }
}

/** The newest three active exchanges, in the prototype's rows. */
function ActiveExchangeList({ state, retry, openExchange, goExchanges, anyCompleted }: { state: ActiveExchanges; retry: () => void; openExchange: (id: string) => void; goExchanges: () => void; anyCompleted: boolean }) {
  if (state.kind === 'loading') return <p className="dashboard-panel-note">Loading your exchanges…</p>
  if (state.kind === 'error') {
    return (
      <p className="dashboard-panel-note" role="alert">
        We couldn’t load your exchanges. <button type="button" className="dashboard-profile-action" onClick={retry}>Try again</button>
      </p>
    )
  }
  if (state.items.length === 0) {
    return (
      <p className="dashboard-panel-note">
        {anyCompleted ? 'No active exchanges right now.' : 'No active exchanges yet.'} One starts when both businesses sign its agreement.{' '}
        <button type="button" className="dashboard-profile-action" onClick={goExchanges}>Go to exchanges <ArrowRight size={13} aria-hidden="true" /></button>
      </p>
    )
  }
  return (
    <ul className="exchange-list" aria-label="Active exchanges">
      {state.items.slice(0, 3).map((exchange) => {
        const other = exchange.other_business
        return (
          <li className="active-exchange" key={exchange.id}>
            <BusinessLogo business={other} size="small" />
            <div className="active-exchange-main">
              <div><strong>Exchange with {other.display_name}</strong><span>{progressText(exchange.milestones_accepted, exchange.milestone_count)} · active since {formatMatchDate(exchange.activated_at)}</span></div>
              <span className="status status-progress">Active</span>
            </div>
            <ProgressBar accepted={exchange.milestones_accepted} count={exchange.milestone_count} className="exchange-progress" />
            <div className="exchange-footer">
              <span><CalendarDays size={14} aria-hidden="true" /> {exchange.next_due_date ? `Next due ${formatMatchDate(exchange.next_due_date)}` : 'Nothing due'}</span>
              <button type="button" onClick={() => openExchange(exchange.id)} aria-label={`View exchange with ${other.display_name}`}>View exchange <ArrowRight size={14} aria-hidden="true" /></button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Under the active exchanges: the most recently completed one, linking to the Completed tab. Nothing until one exists. */
function CompletedExchangesLine({ state }: { state: ActiveExchanges }) {
  if (state.kind !== 'ready' || state.items.length === 0) return null
  const latest = state.items[0]
  return (
    <p className="dashboard-panel-note dashboard-completed-note">
      <CircleCheck size={14} aria-hidden="true" /> Last completed: the exchange with {latest.other_business.display_name}{latest.completed_at ? `, ${formatMatchDate(latest.completed_at)}` : ''}.{' '}
      <Link className="dashboard-profile-action" to={`${paths.exchanges}?tab=completed`}>See completed exchanges <ArrowRight size={13} aria-hidden="true" /></Link>
    </p>
  )
}

/** One line on the user's own profile: where it stands and the next thing to do. */
function ProfileNote({ business, openOnboarding, openProfile }: { business: Business | null } & Pick<DashboardProps, 'openOnboarding' | 'openProfile'>) {
  const active = useActiveBusiness()
  const name = business?.display_name ?? active.name

  if (!business) {
    return <div className="dashboard-profile-note"><CircleDashed size={15} aria-hidden="true" /><span><strong>{name}</strong></span></div>
  }

  const editor = canEditProfile(business.role)
  let text: string
  let action: { label: string; onClick: () => void } | null = null

  switch (business.profile_status) {
    case 'approved':
      text = 'profile is approved and visible to potential partners.'
      break
    case 'in_review':
      text = 'profile is in review. We’ll show the result here.'
      break
    case 'changes_requested':
      text = 'profile needs a few changes before it can be approved.'
      action = { label: 'See what to change', onClick: openProfile }
      break
    case 'suspended':
      text = 'is suspended and hidden from other businesses.'
      break
    default:
      if (business.completeness.complete) {
        text = 'profile is complete and ready to submit for review.'
        action = { label: 'Review profile', onClick: openProfile }
      } else {
        text = `profile is ${business.completeness.score}% complete.`
        // Setup questions answered: what is left (the logo) is on the profile page.
        const answered = resumeStep(business) === SUMMARY_STEP
        const logoOnly = business.completeness.missing.length === 1 && business.completeness.missing[0] === 'logo'
        action = answered
          ? { label: logoOnly ? 'Add your logo' : 'Finish your profile', onClick: openProfile }
          : { label: 'Finish setup', onClick: openOnboarding }
      }
  }

  const Icon = business.profile_status === 'approved' ? CircleCheck : CircleDashed
  return (
    <div className="dashboard-profile-note">
      <Icon size={15} aria-hidden="true" />
      <span><strong>{name}</strong> {text}</span>
      {action && editor ? <button type="button" className="dashboard-profile-action" onClick={action.onClick}>{action.label} <ArrowRight size={13} aria-hidden="true" /></button> : null}
    </div>
  )
}
