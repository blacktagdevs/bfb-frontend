export const paths = {
  landing: '/',
  onboarding: '/onboarding',
  login: '/login',
  register: '/register',
  verifyEmail: '/verify-email',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  createBusiness: '/create-business',
  acceptInvite: '/accept-invite',
  dashboard: '/dashboard',
  marketplace: '/marketplace',
  saved: '/saved',
  /** The active business's matches, and one match with why it was made. */
  matches: '/matches',
  match: (id: string) => `/matches/${id}`,
  /** The active business's proposals, and one proposal. */
  proposals: '/proposals',
  proposal: (id: string) => `/proposals/${id}`,
  /** The proposal builder: this business's draft. */
  proposalEdit: (id: string) => `/proposals/${id}/edit`,
  /** One sent version of a proposal, read-only. */
  proposalVersion: (id: string, versionNumber: number) => `/proposals/${id}/versions/${versionNumber}`,
  /** The active business's agreements, and one agreement. */
  agreements: '/agreements',
  agreement: (id: string) => `/agreements/${id}`,
  /** The Exchange Terms, current or one version. Public: works logged out, outside the app shell. */
  exchangeTerms: '/legal/exchange-terms',
  exchangeTermsVersion: (version: string) => `/legal/exchange-terms/${encodeURIComponent(version)}`,
  /** The active business's exchanges, and one exchange with its milestones. */
  exchanges: '/exchanges',
  exchange: (id: string) => `/exchanges/${id}`,
  /** The active business's conversations, one of them, and the one of a match. */
  messages: '/messages',
  conversation: (id: string) => `/messages/${id}`,
  messagesForMatch: (matchId: string) => `/messages?match=${matchId}`,
  /** Every notification, across the user's businesses. */
  notifications: '/notifications',
  /** The user's email switch per kind of notification. */
  notificationSettings: '/settings/notifications',
  profile: '/profile',
  /** The profile's "Legal details for agreements" section, brought into view. */
  profileLegalDetails: '/profile?section=legal-details',
  listings: '/listings',
  team: '/team',
  /** Prototype profile of a demo business (marketplace data until Phase 3). */
  business: (id: number) => `/business/${id}`,
  /** Public profile of a real, approved business. Works logged out, so it sits outside the app shell. */
  publicBusiness: (id: string) => `/b/${id}`,
  /** Admin review queue (support and administrator users only). */
  admin: '/admin',
  adminBusiness: (id: string) => `/admin/businesses/${id}`,
  /** Admin match workspace: the list of concierge matches, creating one, and a match's detail. */
  adminMatches: '/admin/matches',
  adminNewMatch: '/admin/matches/new',
  adminMatch: (id: string) => `/admin/matches/${id}`,
  /** Admin disputes: open first, and one dispute with its evidence. */
  adminDisputes: '/admin/disputes',
  adminDispute: (id: string) => `/admin/disputes/${id}`,
} as const

export const adminBusinessPattern = '/admin/businesses/:businessId'

export const adminMatchPattern = '/admin/matches/:matchId'

export const adminDisputePattern = '/admin/disputes/:disputeId'

/** One route, so opening a conversation keeps the list. */
export const messagesPattern = '/messages/:conversationId?'

export const matchPattern = '/matches/:matchId'

export const proposalPattern = '/proposals/:proposalId'

export const proposalEditPattern = '/proposals/:proposalId/edit'

export const proposalVersionPattern = '/proposals/:proposalId/versions/:versionNumber'

export const agreementPattern = '/agreements/:agreementId'

export const exchangeTermsVersionPattern = '/legal/exchange-terms/:version'

export const publicBusinessPattern = '/b/:businessId'

export const businessPathPrefix = '/business/'

/** Same rule as the prototype: anything but `/business/<digits>` falls back to business 1. */
export function getBusinessIdFromPath(pathname: string): number {
  return Number(pathname.match(/^\/business\/(\d+)$/)?.[1] ?? 1)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Real business IDs are UUIDs; demo businesses have small numeric IDs. */
export function isBusinessUuid(value: string | undefined): value is string {
  return value !== undefined && UUID.test(value)
}

/** The id of the profile's legal details section, and its `?section=` value. */
export const LEGAL_DETAILS_SECTION = 'legal-details'

export const exchangePattern = '/exchanges/:exchangeId'
