# BFB Frontend Work Packages

This file breaks the [development plan](DEVELOPMENT_PLAN.md#delivery-phases) into packages that one agent session can finish in one pull request. Phases 1 to 7 are broken down in detail. Later phases stay as outlines in the development plan and will be broken down when the phase before them is close to done.

The API has a matching file: `bfb-api/docs/WORK_PACKAGES.md`. Frontend packages list the API packages they need.

## How to work a package

1. Pick the first `todo` package whose dependencies are all `done`, including API packages. Packages in the same slice with no dependency on each other can run in parallel.
2. Work in your own git worktree on a branch named `wp/<id>-<short-name>`, for example `wp/FE-1.1-register-login`.
3. Set the package to `in progress` in the status table as your first commit.
4. Build only what the package lists. If something outside it is needed, add a new package to this file instead of growing the current one.
5. If a package turns out larger than one pull request, split it into `FE-x.ya`, `FE-x.yb` and note it here.
6. Before pushing, run the gate yourself, because hooks do not run in a fresh worktree:
   `npm run build && npm run lint && npm run test`
7. In the same pull request, set the package to `done`.

Every package also meets the plan's [definition of done](DEVELOPMENT_PLAN.md#definition-of-done) for the frontend: loading, empty, success and error states; BFB terminology; accessible critical interactions; tests for the logic it adds.

Open design sign-offs and product decisions are tracked in [DESIGN_SIGNOFFS.md](DESIGN_SIGNOFFS.md). Add a row there for any new screen or default a package introduces, and add or update the steps for any user-facing flow in [USER_FLOW_TESTS.md](USER_FLOW_TESTS.md).

**Keep the approved look.** The prototype is the visual reference. Packages change structure and data, not the design, unless the package says otherwise. Prototype screens that are not wired to the API yet (marketplace, exchanges, messages) keep working on demo data from `src/mocks/` until their phase.

## Slices

A slice is a working piece of the product you can demo end to end. It is done when every API and frontend package in it is done.

| Slice | You can demo | API packages | Frontend packages |
|---|---|---|---|
| S0 Foundation | Nothing new to users. Errors, tests and the frontend structure are ready to build on | API-0.1, API-0.2 | FE-0.1, FE-0.2, FE-0.3, FE-0.4 |
| S1 Sign up and log in | Create an account, log in, reload the page and stay logged in, log out | API-1.1, API-1.2 | FE-1.1, FE-1.2 |
| S2 Verify and recover | Verify an email address, reset a forgotten password | API-1.3, API-1.4 | FE-1.3 |
| S3 My business | Create a business, switch between businesses | API-1.5, API-1.6 | FE-1.4 |
| S4 Team and pilot access | Register with a pilot invite code, invite a teammate, change roles | API-1.7, API-1.8 | FE-1.5, FE-1.6 |
| S5 Business profile | Fill in the profile through onboarding, upload a logo, see the public profile | API-2.1, API-2.2, API-2.3 | FE-2.1, FE-2.2, FE-2.8 |
| S6 Offers and needs | Create, edit and pause offers and needs as drafts | API-2.4, API-2.5 | FE-2.3, FE-2.4 |
| S7 Portfolio | Upload work samples and reorder them | API-2.6 | FE-2.5 |
| S8 Verification and approval | Submit a business for review, approve it as an admin, publish offers and needs | API-2.7, API-2.8 | FE-2.6, FE-2.7 |
| S9 Marketplace | Search and filter real offers and needs from approved businesses | API-3.1 | FE-3.1 |
| S10 Saved businesses | Save businesses from the marketplace or a public profile and see them on one page | API-3.2 | FE-3.2 |
| S11 Concierge matches | As an operator, see suggested fits for a business and create a match between two businesses | API-3.3, API-3.4 | FE-3.5 |
| S12 Respond to matches | As a business, see why you were matched, accept or decline, and leave feedback | API-3.5, API-3.6 | FE-3.3, FE-3.4 |
| S13 Draft and send a proposal | From an accepted match, build a proposal (services, values, milestones, terms) and send it | API-4.1, API-4.2 | FE-4.1, FE-4.2 |
| S14 Counter and compare | Review a proposal, decline it or send a counteroffer, and see what changed between versions | API-4.3 | FE-4.3, FE-4.4 |
| S15 Accept the same version | Both businesses accept the current version, which locks it as the source for the agreement | API-4.4 | FE-4.5 |
| S16 Agreement generated | An accepted proposal produces an agreement both businesses can read, under a versioned set of Exchange Terms | API-5.1, API-5.2 | FE-5.1 |
| S17 Sign | Each business names its signer, who confirms authority and consent and signs (development signing provider) | API-5.3, API-5.4 | FE-5.2 |
| S18 Signed and active | Once both sign, the signed document and evidence are downloadable and the exchange becomes active | API-5.5 | FE-5.3 |
| S19 Exchange workspace | Both businesses see the same exchange: who provides what, milestones and their full history | API-6.1 | FE-6.1 |
| S20 Deliver | The delivering business submits a milestone with a note, links and files | API-6.2 | FE-6.2 |
| S21 Review | The receiving business accepts or asks for changes; a reminder and silence lead to deemed acceptance | API-6.3 | FE-6.3 |
| S22 Complete | With every milestone accepted, both businesses confirm completion and download the completion record | API-6.4 | FE-6.4 |
| S23 Cancel or dispute | Give cancellation notice, open a dispute, and close it as staff | API-6.5 | FE-6.5 |
| S24 Notifications | Act on a match, proposal, agreement or exchange: the other business sees it in the bell and gets an email (logged by the console sender until a provider is chosen) | API-7.1, API-7.2, API-7.3 | FE-7.1 |
| S25 Notification settings | Turn email off for a kind of notification and stop receiving it | API-7.2 | FE-7.2 |
| S26 Conversations | Message the other business from a match, proposal or exchange, with attachments and unread counts | API-7.4 | FE-7.3 |
| S27 System messages | Important steps (proposal sent, agreement signed, delivery submitted, …) appear in the conversation as system messages | API-7.5 | FE-7.4 |
| S28 Realtime | The bell, unread counts and an open conversation update without a reload | API-7.6 | FE-7.5 |
| S29 Reviews | After a completed exchange, each business reviews the other; reviews appear on the public profile | API-7.7 | FE-7.6 |
| S30 Phone-ready | Messages, notifications, the exchange page and delivery review work at phone width | none | FE-7.7 |
| S31 Install and push (proposed) | Install BFB to the home screen and get push notifications | API-7.8 | FE-7.8 |

Recommended order is S0 through S8. The frontend S0 packages need no API work and can start now. In Phase 7, S24 comes first; S25 and S26 can then run in parallel, then S27 and S28. S29 can run any time after S24, and S30 after S26. S31 waits for Jamar's go-ahead.

## Status

| ID | Package | Depends on | Status |
|---|---|---|---|
| FE-0.1 | Split App.tsx into routes and features | none | done |
| FE-0.2 | Split styles into tokens and feature styles | FE-0.1 | done |
| FE-0.3 | API errors, forms and feedback components | FE-0.1 | done |
| FE-0.4 | Typed API contract from OpenAPI | none | done |
| FE-1.1 | Register and log in | FE-0.3, FE-0.4, API-1.2 | done |
| FE-1.2 | Session restore, protected routes, log out | FE-1.1 | done |
| FE-1.3 | Verify email and reset password | FE-1.2, API-1.4 | done |
| FE-1.4 | Create and switch businesses | FE-1.2, API-1.5 | done |
| FE-1.5 | Team members page | FE-1.4, API-1.7 | done |
| FE-1.6 | Invite code at registration | FE-1.1, API-1.8 | done |
| FE-2.1 | Onboarding saved to the API | FE-1.4, API-2.2 | done |
| FE-2.2 | Profile editor with logo and cover upload | FE-2.1, API-2.3 | done |
| FE-2.3 | Offers management | FE-1.4, API-2.4 | done |
| FE-2.4 | Needs management | FE-2.3, API-2.5 | done |
| FE-2.5 | Portfolio upload and reorder | FE-2.2, API-2.6 | done |
| FE-2.6 | Submit for review and status banner | FE-2.2, API-2.7 | done |
| FE-2.7 | Admin review queue | FE-1.2, API-2.8 | done |
| FE-2.8 | Public business profile from the API | FE-1.2, API-2.2 | done |
| FE-3.1 | Marketplace search and filters from the API | FE-2.8, API-3.1 | done |
| FE-3.2 | Saved businesses | FE-3.1, API-3.2 | done |
| FE-3.3 | Match inbox and explainable match cards | FE-1.4, API-3.5 | done |
| FE-3.4 | Accept, decline and feedback | FE-3.3, API-3.6 | done |
| FE-3.5 | Admin match workspace | FE-2.7, API-3.4 | done |
| FE-4.1 | Proposals page and starting a proposal | FE-3.4, API-4.2 | done |
| FE-4.2 | Proposal builder | FE-4.1, API-4.2 | done |
| FE-4.3 | Proposal review, decline and counteroffer | FE-4.2, API-4.3 | done |
| FE-4.4 | Version timeline and changes | FE-4.3, API-4.3 | done |
| FE-4.5 | Accept a proposal and party details | FE-4.3, API-4.4 | done |
| FE-5.1 | Agreement page and Exchange Terms | FE-4.5, API-5.2 | done |
| FE-5.2 | Signer setup and signing | FE-5.1, API-5.4 | done |
| FE-5.3 | Signed agreement, downloads and active exchange | FE-5.2, API-5.5 | done |
| FE-6.1 | Exchange workspace and status history | FE-5.3, API-6.1 | done |
| FE-6.2 | Deliver a milestone | FE-6.1, API-6.2 | done |
| FE-6.3 | Review a delivery | FE-6.2, API-6.3 | done |
| FE-6.4 | Completion | FE-6.3, API-6.4 | done |
| FE-6.5 | Cancellation and disputes | FE-6.1, API-6.5 | done |
| FE-6.6 | Exchange follow-ups | FE-6.5, API-6.6 | done |
| FE-7.1 | Notification center | FE-1.2, API-7.3 | done |
| FE-7.2 | Notification settings | FE-7.1, API-7.2 | done |
| FE-7.3 | Messages from the API | FE-7.1, API-7.4 | done |
| FE-7.4 | System messages in conversations | FE-7.3, API-7.5 | done |
| FE-7.5 | Realtime updates | FE-7.3, API-7.6 | done |
| FE-7.6 | Reviews | FE-6.4, API-7.7 | todo |
| FE-7.7 | Phone-width pass | FE-7.3 | done |
| FE-7.8 | Installable app and push (proposed) | FE-7.1, API-7.8, go-ahead | blocked |
| FE-7.9 | Dashboard from real data | FE-7.5 | in progress |

## Phase 0: Foundation

### FE-0.1 Split App.tsx into routes and features

Scope:
- Move each page out of `src/App.tsx` into `src/features/<area>/` following the structure in the development plan, and shared pieces (`Logo`, `Avatar`, `AppShell`) into `src/components/`.
- Replace the view switch with a route table in `src/app/router/`, keeping the hash router and today's URLs.
- Move demo businesses and other sample data into `src/mocks/`.

Done when:
- Every current URL renders the same screen as before. Compare screenshots of each page before and after.
- `src/App.tsx` is only the router entry.
- A test renders each route without crashing.

### FE-0.2 Split styles into tokens and feature styles

Scope:
- Move colors, type, spacing and radius from `index.css` and `App.css` into one tokens file in `src/styles/`.
- Move page-specific rules next to their features. Keep class names unless they collide.

Done when:
- Screens look the same as before, checked by screenshot at desktop and phone width.
- No feature stylesheet uses a literal color that has a token.

### FE-0.3 API errors, forms and feedback components

Scope:
- Turn API errors (the shared shape from API-0.1) into a typed error with the code and a user-facing message, plus a code-to-message map.
- Add React Hook Form with Zod and shared form fields: text input, select, textarea, with label, hint and error text.
- Shared loading, empty and error-state components, and a toast for success messages.

Done when:
- Tests cover error mapping for an API error, a network failure and an unknown error.
- A sample form in a test shows field errors from Zod and from the API.

### FE-0.4 Typed API contract from OpenAPI

Scope:
- An `npm run api:types` script that generates TypeScript types from the API's `/openapi.json` into `src/lib/api/schema.ts`.
- Typed request helpers built on the existing Axios client.
- Document in the README how to regenerate types when the API changes.

Done when:
- Types generate from the running local API and the build passes with them.
- The health endpoint is called through a typed helper in a test.

## Phase 1: Authentication, accounts, and application shell

### FE-1.1 Register and log in

Scope:
- Registration page (name, email, password, terms acceptance) and login page, styled from the prototype.
- Store the session through the existing `useSessionStore`.
- Replace the 401 handler in `src/lib/api/client.ts` with refresh-then-retry. Only one refresh runs at a time; if it fails, clear the session and go to login.
- The landing page's "Sign in" and "Get started" go to these pages.

Done when:
- Tests cover a successful login, wrong credentials, a duplicate email at registration, and two requests failing with 401 at the same time triggering one refresh.

### FE-1.2 Session restore, protected routes, log out

Scope:
- On app load, try to restore the session through the refresh endpoint before rendering protected routes. Show a loading state meanwhile.
- A route guard that sends logged-out users to login and returns them to the page they asked for.
- Log out from the app shell.

Done when:
- Reloading a protected page keeps the user logged in.
- A logged-out visit to `/dashboard` goes to login, then back to `/dashboard` after login.

### FE-1.3 Verify email and reset password

Scope:
- A page that handles the verification link, and a banner for unverified users with a resend button.
- Forgot-password and reset-password pages.

Done when:
- Tests cover a valid link, an expired link, resend, and a completed reset sending the user to login.

### FE-1.4 Create and switch businesses

Scope:
- After first login with no business, show a create-business step.
- A business switcher in the app shell. The active business is stored and sent with business-scoped requests.

Done when:
- A user with two businesses can switch, and pages reload data for the chosen business.
- A user with no business cannot reach business pages.

### FE-1.5 Team members page

Scope:
- A team page listing members and roles, with invite by email, change role and remove.
- An accept-invitation page for the email link.
- Controls hidden or disabled for roles that cannot use them. The API still enforces the rules.

Done when:
- Tests cover inviting, a role change, and the last-owner error shown clearly.

### FE-1.6 Invite code at registration

Scope:
- An invite-code field on registration, prefilled from a link like `#/register?code=...` when present.

Done when:
- Tests cover a valid code and an invalid code error.

## Phase 2: Onboarding, profiles, offers, and needs

### FE-2.1 Onboarding saved to the API

Scope:
- Rebuild the prototype onboarding steps to save each step to the business profile, replacing the `bfb-onboarding` local-storage data.
- Categories come from the API.
- The dashboard reads the profile from the API instead of local storage.

Done when:
- Leaving onboarding midway and coming back resumes at the right step with saved answers.

Notes (built):
- Onboarding moved behind login and an active business; a new business opens it after creation.
- Four steps, each saved to the profile: basics (business name, legal name, business stage), what you provide (categories, industry), about you (description, team size), where you work (city, region, country, service area). The summary lists what is still missing (usually the logo, uploaded on the profile page in FE-2.2).
- Prototype questions mapped: business name to `display_name`; "Which best describes your business?" to `business_stage` (Startup and Growing business kept; "Independent studio" and "Local business" have no field, and service area now covers "local"); "What does your business provide?" to `category_ids` from `GET /categories` (the prototype's free list, including "Home services", is gone).
- Prototype questions dropped, no profile field: "What services are you looking for?" (needs are listings, FE-2.4) and "What would make BFB valuable to you?" (the goal).

### FE-2.2 Profile editor with logo and cover upload

Scope:
- Wire the profile management page to the API.
- Logo and cover upload with type and size checks before upload, progress, and error states.
- A completeness meter that lists missing items from the API.

Done when:
- Tests cover saving the profile, a rejected file, and the completeness list updating after a save.

Notes (built):
- Logo and cover save as soon as they upload (no "Save changes" needed). Removing a logo or cover is not offered yet.
- The sidebar's "Complete your profile" card shows the real score and hides once the profile is complete. On narrow screens the completeness meter now shows above the form instead of being hidden.

### FE-2.3 Offers management

Scope:
- Wire the offers side of the listings page to the API: create, edit, pause, archive.
- Show status on each offer, with a status filter and the details still missing before it can be published.
- Lifecycle commands: publish, pause, resume and archive (archive asks first, since it is final). Publish and resume are enabled only when the business is approved and nothing is missing, and say why otherwise. Moved here from FE-2.6.
- Members see listings read-only; owners and administrators manage them.

Done when:
- Tests cover creating an offer, a validation error (including `invalid_range`), pausing, publish disabled while the business is not approved, publishing an approved and complete offer, and the archive confirmation.

### FE-2.4 Needs management

Scope:
- The same as FE-2.3 for needs, reusing its components, including the publish, resume and archive commands.

Done when:
- Tests cover creating a need, a validation error, pausing, and publishing.

### FE-2.5 Portfolio upload and reorder

Scope:
- Add, remove and reorder portfolio items. Collect the changes and send them in one batch request rather than one call per change.

Done when:
- Tests prove a reorder sends a single batch request, and a failed batch restores the previous order.

### FE-2.6 Submit for review and status banner

Scope:
- A submit-for-review action, shown when the profile is complete.
- A status banner for in review, changes requested (with the admin's notes) and approved.
- Publish buttons on offers and needs moved to FE-2.3 and FE-2.4, which build all listing lifecycle commands. They already read the business's `profile_status`.

Done when:
- Tests cover each status.

Notes (built):
- Publish, pause and resume on offers and needs were built by FE-2.3 and FE-2.4 (as noted in the scope); this package built only the submit action and the status banner.
- "Submit for review" sits under the completeness meter on the profile page, for owners and administrators, once the profile is complete and in draft or changes requested. It submits without a confirmation step; the copy beside it says editing pauses during review.
- The status banner is at the top of every shell page: in review (with the submission date), changes requested (with the reviewer's notes and an "Edit profile" button), approved (with any notes, until dismissed, remembered per business and decision in this browser) and suspended. Drafts get none.

### FE-2.7 Admin review queue

Scope:
- An admin area visible only to support and administrator users.
- The review queue, a business detail view, and approve or request-changes actions with notes.

Done when:
- Non-admin users cannot reach the admin routes.
- Tests cover approving and requesting changes.

### FE-2.8 Public business profile from the API

Scope:
- Wire the business profile page to the public endpoint for approved businesses, with a not-found state for others.
- The marketplace stays on demo data until Phase 3.

Done when:
- An approved business's profile shows real data, and an unapproved one shows the not-found state.

## Phase 3: Marketplace and matching

Phase goal: help businesses find relevant opportunities without overstating match quality. **No screen shows fabricated precision**: no percentages, scores or star ratings for fit. Show the fit band in words (Strong fit, Potential fit, Limited fit) and the reasons behind it. Factor and reason codes are documented in `bfb-api/docs/MATCHING.md`; map them to copy in one place.

### FE-3.1 Marketplace search and filters from the API

Scope:
- Replace the prototype marketplace's demo data (`src/mocks/businesses`) with `GET /marketplace/listings`, keeping the prototype's look: banner, search bar, category chips, location filter and card grid.
- Offers and needs tabs (or a toggle), category chips from `GET /categories`, delivery and location filters, an optional value range. Filters live in the URL query so a search can be shared and survives reload.
- Cards show the listing title, kind, category, value in dollars, the business name, logo and location, and open the business's public profile (`/b/:id`).
- Hide the viewer's own business. "Load more" with the cursor.
- Remove the prototype's numeric "match" claims on cards and the "Best match" sort until matching backs them; sort is "Newest" or "Most relevant" when searching.
- The old `/business/:id` demo profile and its mock data can go once nothing links to them.
  - Kept for now: the dashboard's demo recommendations still link to `/business/:id`, and the dashboard, landing page, onboarding and exchanges still use `src/mocks/businesses`. They go when those screens are wired up (FE-3.3 for the dashboard's matches).

Done when:
- Tests cover a search updating the URL, a filter change refetching, the empty state with reset, load more, and an API error.

### FE-3.2 Saved businesses

Scope:
- The save button on marketplace cards and on the public profile (when logged in) calls the API instead of local storage. Optimistic toggle that rolls back on failure.
- A Saved businesses page reached from the sidebar, with an empty state pointing to the marketplace.
- Drop the `bfb-saved` local-storage key.

Done when:
- Tests cover saving, unsaving, a failed save rolling back, and the saved list.

### FE-3.3 Match inbox and explainable match cards

Scope:
- A Matches page in the sidebar listing the active business's matches, with tabs for open, accepted and closed (declined, expired, withdrawn). A count of open matches waiting on your business on the sidebar item and the dashboard.
- A match card: the other business (logo, name, location, verified badge), the fit band in words, the top two or three reasons, and the expiry ("Respond by 4 Dec").
- Match detail at `/matches/:id`: each offer-need pair side by side with every factor as fits, partial, conflict or "needs confirmation", the operator note, both businesses' responses, and a link to the other business's public profile.
  - Built: the dashboard hero's match count and featured match now come from the API. Its "Recommended for you" cards are still demo marketplace content (`src/mocks/businesses`) and still link to `/business/:id`.

Done when:
- Tests cover each band and factor outcome rendering as words (and no numbers), the empty state, and an expired match showing as closed.

### FE-3.4 Accept, decline and feedback

Scope:
- Accept and Decline on the match detail for owners and administrators; members see the status read-only with who can respond.
- Decline opens a dialog with reason choices and optional text, and says the other business will not see the reason.
- After both accept, the detail says what happens next ("A proposal can be started in the next release" until Phase 4).
- A small feedback prompt on the detail ("Was this match useful?") with optional reasons and a comment, editable later.

Done when:
- Tests cover accept, decline with a reason, a `409 invalid_match_status` (already expired or answered) refreshing the match, a member seeing no buttons, and saving feedback.

### FE-3.5 Admin match workspace

Scope:
- A Matches tab in the admin area. Pick an approved business, see its candidate businesses ranked with fit band and factor results, open one to choose offer-need pairs, write an operator note, set an expiry, and create the match.
- A list of matches with status and business filters; a detail with both responses, decline reasons, feedback and a Withdraw action with a reason.
- Show `409 match_exists` with a link to the existing match.

Done when:
- Tests cover choosing pairs and creating a match, the `match_exists` error, withdraw, and the list filters.

## Phase 4: Proposals and negotiation

Phase goal: two businesses turn an accepted match into a precise, versioned proposal. The terms schema, statuses, send rules and error codes are in `bfb-api/docs/PROPOSALS.md` (and the Phase 4 section of `bfb-api/docs/WORK_PACKAGES.md`). Money is shown in dollars and stored in cents.

**This phase has new screens the prototype does not have** (builder, review, timeline). Follow the app's existing look and components; keep each new screen simple and add it to [DESIGN_SIGNOFFS.md](DESIGN_SIGNOFFS.md) so Jamar can review it. Value comparisons show the amounts the businesses entered and the difference between them; never invent a "fairness" score.

### FE-4.1 Proposals page and starting a proposal

Scope:
- A Proposals item in the sidebar with a count of proposals waiting on your business, and a Proposals page with tabs: Waiting on you, Waiting on them, Drafts, Accepted, Closed.
- Each row: the other business, summary, current version number, status in words, who it is waiting on, and "Respond by" date.
- On an accepted match, replace the "A proposal can be started in the next release" note with "Start a proposal" (owners and administrators), or a link to the open proposal (`409 proposal_exists`).

Done when:
- Tests cover each tab, starting a proposal, `proposal_exists` linking to the open one, and a member seeing no start button.

### FE-4.2 Proposal builder

Scope:
- A builder at `/proposals/:id/edit` in sections: summary and dates; what each business provides (services pre-filled from the match, add from your or their active offers, or write one; deliverables, exclusions, value); milestones (add, reorder, assign to a business and service, due date, acceptance criteria); terms (review period, revision limit, IP terms, confidentiality, cancellation notice, notes); and an optional cash adjustment.
- A value comparison panel: each business's total and the difference, with "Add a cash adjustment" pre-filled to the difference. Words and amounts only.
- Autosave the whole draft in one `PUT` after edits pause (debounced), with a saved / saving / failed indicator; a `409 stale_draft` reloads and explains. No per-field requests.
- A checklist of what is still missing before sending, from the API's `missing` keys, linking to each section. Send asks to confirm, with the expiry (default 14 days).
- Discard draft (asks first).

Done when:
- Tests cover autosave sending one request per pause, a failed save keeping local edits, the missing checklist, the value comparison and cash pre-fill, reordering milestones, sending, and discarding.

### FE-4.3 Proposal review, decline and counteroffer

Scope:
- A proposal page at `/proposals/:id` showing the current version as a readable document: who provides what, values side by side, milestones as a timeline by date, terms in plain words, and the cash adjustment if any.
- For the business that did not send it: Counter (opens the builder with a copy), Decline (dialog with reasons and optional note; says the other business will not see why). The Accept button arrives in FE-4.5.
- For the sender: Withdraw (asks first). Members see everything read-only.
- Status and expiry in words; an expired or closed proposal says why and offers nothing to act on.

Done when:
- Tests cover the review layout for both sides, counter opening a pre-filled draft, decline, withdraw, `409 invalid_proposal_status` refreshing the page, and a member seeing no actions.

### FE-4.4 Version timeline and changes

Scope:
- A timeline on the proposal page: every sent version with who sent it, when, and which businesses accepted it.
- "What changed" for each version after the first, from the API's changes endpoint: added, removed and edited services, milestones and terms, with before and after values.
- Open any older version read-only, clearly marked "Replaced by version N".

Done when:
- Tests cover the timeline, the changes list for each change type, and an older version showing as replaced with no actions.

### FE-4.5 Accept a proposal and party details

Scope:
- Accept on the current version for the business that did not send it, with a confirmation that summarises what your business provides, what it receives, the cash adjustment and the end date.
- A "Legal details for agreements" section on the profile page (owners and administrators): legal name, entity type and registered address, private. If they are missing, Accept explains and links there.
- After both accept: an "Accepted" state on the proposal and the match, saying the agreement and signatures come next (Phase 5).

Done when:
- Tests cover accepting, `party_details_missing` linking to the profile section, accepting a replaced version being refused, and the accepted state on both businesses' views.
- This meets the Phase 4 exit criteria in the development plan.

## Phase 5: Agreements and signatures

Phase goal: turn an accepted proposal into a signed agreement and an active exchange. The document structure (standard Exchange Terms plus a per-deal Exchange Agreement), statuses and endpoints are in `bfb-api/docs/AGREEMENTS.md` and the Phase 5 section of `bfb-api/docs/WORK_PACKAGES.md`.

While the legal documents are drafts, every agreement screen shows a clear banner: "Draft terms, not reviewed by counsel. Not for real exchanges." Do not hide or soften it.

### FE-5.1 Agreement page and Exchange Terms

Scope:
- An agreement page at `/agreements/:id`, reached from the accepted proposal and the match: the rendered agreement in a readable document frame, its status, the Exchange Terms version it uses (linking to a public `/legal/exchange-terms` page), and the document hash in small print.
- An Agreements section (or tab in Proposals) listing agreements by status.
- Replace the "agreement and signatures come next" note on accepted proposals with a link to the agreement.

Done when:
- Tests cover the agreement page, the draft banner, the Exchange Terms page, and a non-participant getting not found.

### FE-5.2 Signer setup and signing

Scope:
- On the agreement page, owners and administrators name their business's signer from its owners and administrators (or themselves), and can replace them before signing starts.
- The named signer confirms full name, title, authority to sign for the business and consent to electronic records and signatures, each as an explicit checkbox with the exact consent wording, then signs by typing their full name (development provider).
- Status for both businesses: who signs for each, confirmed or not, signed or not, and the signing deadline.

Done when:
- Tests cover naming and replacing a signer, confirm blocked until every box is ticked, only the named signer seeing the sign step, and both signatures updating the status.

### FE-5.3 Signed agreement, downloads and active exchange

Scope:
- Signed state on the agreement: download the signed document and the signature certificate (short-lived links from the API).
- Replace the prototype Exchanges page's demo data with the business's real exchanges: the other business, status Active, milestones with due dates and who delivers each (read-only until Phase 6).
- The dashboard shows active exchanges instead of demo ones.

Done when:
- Tests cover downloads, the exchanges list and detail, and the dashboard change.
- This meets the Phase 5 exit criteria in the development plan, apart from the real provider.

## Phase 6: Exchange workspace, delivery and completion

Phase goal: both businesses carry out the signed exchange on BFB and see the same obligations and history. The rules (review period, reminders and deemed acceptance, revision limit, cancellation notice, disputes), statuses and endpoints are in `bfb-api/docs/EXCHANGES.md` and the Phase 6 section of `bfb-api/docs/WORK_PACKAGES.md`.

Who can do what: any member of the delivering business can submit a delivery. Accepting, asking for changes, completion, cancellation and disputes need an owner or administrator. Members see these actions with a lock line instead of a button, as on the signing card.

Notifications arrive in Phase 7. Until then, screens say plainly what the other business needs to do next, rather than promising that they have been told.

Design sign-off rows: to avoid numbering clashes between parallel packages, FE-6.1 uses rows 160 to 169, FE-6.2 170 to 179, FE-6.3 180 to 189, FE-6.4 190 to 199 and FE-6.5 200 to 209.

### FE-6.1 Exchange workspace and status history

Scope:
- Rework `/exchanges/:id` into the workspace: a "What each business provides" section (services and values for both sides, from the exchange detail), the milestone timeline with real statuses (Not started, Submitted, Changes requested, Accepted), and a "Next step" line for your business.
- A status history panel on the exchange: every entry from the history endpoint, newest first, with who did it, when, and the milestone it concerns.
- The exchange cards and the dashboard show progress from `milestones_accepted` (the empty progress bar fills in) and what each business provides where the API now gives it.

Done when:
- Tests cover the services section, every milestone status label, the history list (including entries by BFB itself), and dashboard progress.

### FE-6.2 Deliver a milestone

Scope:
- On a milestone you deliver: "Submit delivery" opens a form with a note (required), up to 10 links and up to 10 files (uploaded through the existing upload flow), then submits.
- Each milestone shows its submissions in order: number, who submitted, when, the note, links and files (each file download asks for a fresh signed link, as signed documents do). A resubmission is labelled as a revision, with revisions used out of the limit; going over the limit shows a neutral note that the agreement does not require further revisions.

Done when:
- Tests cover submitting with files and links, the note required, the form hidden from the receiving business, resubmission after changes requested, and file downloads.

### FE-6.3 Review a delivery

Scope:
- On a submitted milestone you receive: "Accept" (with a short confirm that accepting has effects under the agreement, for example ownership transfer) and "Ask for changes" with a required reason that names which acceptance criteria are not met. Shows the review deadline.
- For the delivering business, after the review deadline: "Send a reminder", then the date the milestone will be treated as accepted if there is still no answer. Deemed acceptance appears in the milestone and history as accepted by BFB under the agreement's terms.

Done when:
- Tests cover accept, ask for changes with and without a reason, the reminder only after the deadline, the deemed-acceptance date, and the members-only lock line.

### FE-6.4 Completion

Scope:
- When every milestone is accepted: "Mark exchange complete" for owners and administrators, a pending state for the requesting business (with withdraw), and "Confirm completion" for the other business. Completed state: a completion summary and "Completion record" download (fresh signed link).
- The Exchanges page's Completed tab and the dashboard show completed exchanges.

Done when:
- Tests cover request, withdraw, confirm, the completed state with the download, and the Completed tab.
- With FE-6.1 to FE-6.3 this meets the Phase 6 exit criteria in the development plan, apart from notifications (Phase 7).

### FE-6.5 Cancellation and disputes

Scope:
- "Cancel exchange": a reason and the date the notice takes effect (from the agreement's notice period). While notice runs: a banner on the exchange for both businesses, "Withdraw notice" for the giving business and "Agree to cancel now" for the other.
- "Report a problem": open a dispute with a category, description and the milestones it concerns. The other business can respond once; the opener can withdraw it. An open dispute shows on the exchange and blocks completion.
- Admin: a Disputes page (open first) with each dispute's exchange, statements, milestones and history, and "Close dispute" with a resolution and note.

Done when:
- Tests cover giving, withdrawing and agreeing to a cancellation, opening, responding to and withdrawing a dispute, completion blocked while a dispute is open, and staff closing a dispute.

### FE-6.6 Exchange follow-ups

Scope (uses API-6.6; sign-off rows 215 to 219):
- Date completed and cancelled exchanges by `completed_at` and `cancelled_at` (cards, dashboard, exchange page, Status) instead of `updated_at`.
- The accept-delivery dialog names the agreement's IP option (`ip_terms_label`) and what it means for the delivery (Exchange Terms 6.2 to 6.4); Status shows the IP option and confidentiality.
- The cancelled state shows the reason, who gave notice, and whether the notice ran out or the other business agreed, from `cancellation`.
- History says when completing ended a pending notice to cancel (`superseded`).

Done when:
- Tests cover the new dates, the IP wording for each option, Status, each way a cancelled exchange ended, and the superseded history line.

## Phase 7: Messaging, notifications and reviews

Phase goal: businesses hear about what needs them without opening BFB, talk to each other inside it, and build a record of trust once an exchange is done. Notification types, recipients, message rules, realtime and reviews are in the Phase 7 section of `bfb-api/docs/WORK_PACKAGES.md`; the defaults are rows 220 to 229 in [DESIGN_SIGNOFFS.md](DESIGN_SIGNOFFS.md).

Once notifications exist (FE-7.1), screens that said what the other business needs to do "on the exchange" can say the other business has been notified (rows 159, 166 and 188).

The approved look stays. The Signal redesign canvas is an exploration and is not part of any Phase 7 package unless Jamar signs it off.

Design sign-off rows: FE-7.1 uses rows 230 to 239, FE-7.2 240 to 244, FE-7.3 245 to 254, FE-7.4 255 to 259, FE-7.5 260 to 264, FE-7.6 265 to 274, FE-7.7 275 to 279 and FE-7.8 280 to 284.

### FE-7.1 Notification center

Scope:
- A bell in the topbar with the unread count for the active business (a dot when other businesses you belong to have unread ones). It opens a panel with the latest 20: icon by category, title and one line built from the notification's type and data (copy lives in the frontend, unknown types fall back to a generic line), relative time, unread marking, and "Mark all as read".
- Clicking one marks it read and goes to its target (exchange, proposal, agreement, match, conversation, profile).
- `/notifications`: the full list with All and Unread, filtered by business, paginated.
- The unread count refreshes every 60 seconds and on window focus until FE-7.5 replaces it.
- Update the Phase 6 copy that avoided saying the other business was told (rows 166 and 188), now that it is.

Done when:
- Tests cover the count, the panel, copy for every notification type the API lists plus an unknown one, mark read and mark all read, navigation to each target kind, and empty and error states.

### FE-7.2 Notification settings

Scope:
- `/settings/notifications`: one email switch per category (matches, proposals, agreements, exchanges, messages, reviews) with a line on what each covers, saved on change with a toast. A note that in-app notifications are always on and that account and security emails cannot be turned off.
- Linked from the notification panel and the account menu.

Done when:
- Tests cover loading, saving each switch, a failed save reverting the switch, and the notes.

### FE-7.3 Messages from the API

Scope:
- Replace `src/mocks/conversations.ts` on `/messages`: the conversation list for the active business (other business's logo and name, context chip such as "Proposal" or "Exchange", last message, time, unread count), search by business name, and the thread with cursor pagination ("Load earlier messages"), date separators, own messages on the right, sender names for the other business's members.
- Composer: text up to 5,000 characters (Enter sends, Shift+Enter for a new line), up to 5 attachments through the existing upload flow (category `message_attachment`), sending state and retry on failure.
- Opening a thread marks it read. `/messages/<conversation_id>` links straight to a thread.
- "Message <business>" on the match, proposal and exchange pages opens their conversation. Closed conversations (declined or expired match, exchange closed more than 90 days ago) show read-only with a line saying why.
- Unread count on the sidebar's Messages item.

Done when:
- Tests cover the list, opening and reading a thread, sending text and files, a failed send, loading earlier messages, the links from match, proposal and exchange pages, read-only conversations, and the empty state. The demo conversations are removed.

### FE-7.4 System messages in conversations

Scope:
- System messages render as centred cards in the thread (icon, one line from type and data, a link such as "Open exchange"), distinct from people's messages. Unknown types fall back to a generic line.
- The conversation list shows a system message as the last message when it is the latest.

Done when:
- Tests cover every system message type the API lists, an unknown one, and links.

### FE-7.5 Realtime updates

Scope:
- One `EventSource` per signed-in session: get a ticket, connect, reconnect with backoff and a new ticket when the server closes the stream, `Last-Event-ID` on reconnect, refetch on `resync`. Paused while the tab is hidden for more than 5 minutes.
- New notifications update the bell (and show a toast for ones that ask you to act); new messages appear in an open thread and update unread counts; `conversation.read` clears counts in other tabs.
- If the stream can't connect, fall back to the FE-7.1 polling.

Done when:
- Tests (with a mocked `EventSource`) cover each event, reconnecting, resync, the polling fallback, and no duplicate messages when a sent message also arrives over the stream.

### FE-7.6 Reviews

Scope:
- On a completed exchange, owners and administrators see "Review <business>" until the window closes, with the date it closes. The form: a 1 to 5 rating (radio buttons styled as stars, keyboard accessible) and a required comment, with a line that both reviews publish together.
- After submitting: your review, and "<other> hasn't reviewed yet" or theirs once published. Members see a lock line.
- Public business profile: average rating and count near the name, and a Reviews section (newest first, "Show more"), each with the reviewing business, rating, comment and month.
- Marketplace cards show the rating and count when a business has reviews.

Done when:
- Tests cover the form (rating required, comment required), the window closed, hidden until published, the profile summary and list, cards with and without reviews, and the members' lock line.

### FE-7.7 Phone-width pass

Scope:
- At 390 px wide: the app shell's sidebar becomes a menu button, `/messages` shows the list then the thread full width with a back button, the notification panel goes full screen, and the exchange page stacks its side column under the milestones with delivery and review forms usable one-handed (inputs at least 16 px so iOS does not zoom, touch targets at least 44 px).
- No new features; only layout and the media queries for it.

Done when:
- Each listed screen checked at 390 px and 768 px, with screenshots in the pull request, and a user-flow test section for phone width.

### FE-7.8 Installable app and push (proposed)

Waiting for Jamar's go-ahead. If approved: `vite-plugin-pwa` (new dependency, needs approval) with a manifest, icons from the BFB mark (including a maskable one) and a service worker that caches the app shell only, never API data; "Turn on notifications on this device" in notification settings, which asks permission and registers a push subscription (API-7.8); notification clicks open the target route; on iPhone, a short "Add to Home Screen" guide, since push needs the app installed there.

### FE-7.9 Dashboard from real data

Scope:
- Replace the prototype's sample content on `/dashboard` (known issue 13) with the active business's own data: the hero line from its categories and active needs, "Add what you need" going to `/listings`, the proposals stat from the proposals waiting on it, the saved stat from its saved businesses, "Recommended for you" from marketplace needs in its categories, and "Recent activity" from its newest notifications, updating live.
- No API changes. Each section fails quietly on its own and says so, without taking the rest of the page down.

Done when:
- No dashboard content comes from `src/mocks`, tests cover each section's empty, filled and failed states, and the page is checked against the demo seed data.
