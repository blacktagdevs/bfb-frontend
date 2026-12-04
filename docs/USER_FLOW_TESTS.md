# User Flow Tests

Manual, end-to-end checks of everything built so far, through the start of Phase 5. Use it before a demo, after a large merge, or before handing the app to pilot users. Automated tests cover the logic; this doc covers what a person sees when they use the app.

Each flow lists steps and what should happen. Tick a row when it passes. When one fails, note the flow number, the step, and what you saw, then file it or hand it to an agent.

Last updated: 17 November 2026 (FE-6.5, cancellation and disputes).

## Setup

### Run the app

- API (`bfb-api`): `poetry run uvicorn src.main:app --port 8000` with a migrated database (`poetry run alembic upgrade head`). Locally, invite codes are off and emails are printed in the API's terminal instead of being sent.
- Frontend (`bfb-frontend`): `VITE_API_URL=http://127.0.0.1:8000/api/v1 npm run dev`.
- Use one normal window and one private window, so you can be logged in as two people at once.

### Accounts you need

| Role | How to get it |
|---|---|
| Owner of business A | Register in the app |
| Owner of business B | Register in the app (second window) |
| Member of business A | Invite from A's team page (flow 4) |
| Staff (administrator) | Register, then set `platform_role = 'administrator'` on the user in the database |
| Unverified user | Register and do not open the verification link |

The local demo already has two approved businesses with live listings: Northline Studio (`northline.owner@example.com`) and Harbor & Pine Books (`harbor.owner@example.com`), password `Demo-pass-2026!`. These accounts are local only.

### Finding emails

Verification, password reset and team invitation emails appear in the API's terminal output. Copy the link from there into the browser.

---

## 1. Register, log in, log out

| # | Steps | Expected | Pass |
|---|---|---|---|
| 1.1 | Open `/register`, submit with every field empty | Each required field shows its own error; nothing is sent | [ ] |
| 1.2 | Enter a password under 10 characters, or one with only letters | Password error explaining the rule | [ ] |
| 1.3 | Enter a password containing the part of your email before the @ | Password error | [ ] |
| 1.4 | Leave the terms checkbox unticked | Terms error | [ ] |
| 1.5 | Register with valid details | Success notice telling you to check your email; you are not logged in yet | [ ] |
| 1.6 | Register again with the same email in different capitals | "Already registered" error | [ ] |
| 1.7 | Log in with a wrong password | One generic "email and password don't match" message | [ ] |
| 1.8 | Log in correctly | You land in the app (create-business page if you have no business) | [ ] |
| 1.9 | Reload the page | Still logged in, same page | [ ] |
| 1.10 | Open the app in a second tab, wait 15+ minutes, use both tabs | Both stay logged in; no unexpected log-outs | [ ] |
| 1.11 | Log out from the sidebar | Back to login; pressing Back does not show app pages | [ ] |

## 2. Verify email and reset a password

| # | Steps | Expected | Pass |
|---|---|---|---|
| 2.1 | Log in as an unverified user | A verify-email banner shows, with a resend button | [ ] |
| 2.2 | Try to create a business while unverified | Blocked, with a message to verify first | [ ] |
| 2.3 | Press resend, open the newest link from the API terminal | "Email verified" page; the banner is gone | [ ] |
| 2.4 | Open the same link again | Says the link no longer works | [ ] |
| 2.5 | Log out, click "Forgot password?", enter your email | A neutral "if that account exists" message (same for an unknown email) | [ ] |
| 2.6 | Open the reset link, set a new password | Success; log in with the new password works and the old one does not | [ ] |
| 2.7 | Open the reset link a second time | Says the link no longer works | [ ] |

## 3. Create and switch businesses

| # | Steps | Expected | Pass |
|---|---|---|---|
| 3.1 | As a verified user with no business, create business A | You become owner; onboarding opens | [ ] |
| 3.2 | Create a second business from the sidebar switcher | The switcher lists both; your role shows under the business name | [ ] |
| 3.3 | Switch businesses | Profile, listings, team and matches change to the chosen business | [ ] |
| 3.4 | Reload | The last chosen business is still active | [ ] |

## 4. Team

| # | Steps | Expected | Pass |
|---|---|---|---|
| 4.1 | As owner of A, open `/team`, invite an email as member | Invitation listed as pending; invite email in the API terminal | [ ] |
| 4.2 | Open the invite link logged in as a different email | Refused: the invite is for another email | [ ] |
| 4.3 | Open it as the invited, verified email | You join A as member | [ ] |
| 4.4 | As the member, open `/listings` and `/profile` | Read-only: no create, edit or upload controls | [ ] |
| 4.5 | As owner, change the member to administrator, then back | Role pill updates; the member's controls change after reload | [ ] |
| 4.6 | Try to demote or remove yourself as the only owner | Refused with an explanation | [ ] |
| 4.7 | Remove the member (confirm dialog) | They lose access to A; A disappears from their switcher | [ ] |
| 4.8 | Let an invitation expire, or revoke one | Shows the amber "Expired" pill, or disappears | [ ] |

## 5. Onboarding and profile

| # | Steps | Expected | Pass |
|---|---|---|---|
| 5.1 | Fill onboarding steps 1 and 2, leave, come back | Resumes at step 3 with your answers kept | [ ] |
| 5.2 | Finish onboarding | Summary lists what is still missing (usually the logo) | [ ] |
| 5.3 | On `/profile`, upload a logo that is not an image, or is over 5 MB | Refused before upload with a clear message | [ ] |
| 5.4 | Upload a valid logo and cover | Progress bar, then the image shows; saved without pressing Save | [ ] |
| 5.5 | Edit fields and save | Completeness meter and sidebar card update; hidden at 100% | [ ] |

## 6. Offers and needs

| # | Steps | Expected | Pass |
|---|---|---|---|
| 6.1 | On `/listings`, create an offer with only a title and category | Saved as draft with a "To publish, add …" note | [ ] |
| 6.2 | Enter a value range where max is below min | Range error on the value fields | [ ] |
| 6.3 | Try to publish while the business is not approved | Publish disabled, with the reason | [ ] |
| 6.4 | Create a need, check the same rules | Same behaviour as offers | [ ] |
| 6.5 | (After flow 8) Publish a complete offer | Status becomes Active | [ ] |
| 6.6 | Pause, then resume it | Status changes each time | [ ] |
| 6.7 | Archive it | Asks first; once archived it cannot be edited | [ ] |
| 6.8 | Use the status filter chips | List filters correctly | [ ] |

## 7. Portfolio

Keep the browser's network panel open for 7.3.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 7.1 | Add an image, a PDF and a link | Tiles appear; the "unsaved changes" bar shows | [ ] |
| 7.2 | Drag to reorder, remove one | Order updates on screen | [ ] |
| 7.3 | Save | Exactly one save request; after reload the order is kept | [ ] |
| 7.4 | Stop the API, make a change, save | Error toast; the previous order comes back | [ ] |

## 8. Submit for review and approval

| # | Steps | Expected | Pass |
|---|---|---|---|
| 8.1 | Submit an incomplete profile | Refused, listing what is missing | [ ] |
| 8.2 | Complete the profile (logo included) and submit | Banner shows "In review"; profile editing is locked | [ ] |
| 8.3 | As staff, open `/admin`, open the business, request changes with a note | Business sees "Changes requested" with the note; editing unlocks | [ ] |
| 8.4 | Resubmit, then approve as staff | Business sees "Approved"; publish becomes available | [ ] |
| 8.5 | As a normal user, open `/admin` | No access (sent to the dashboard) | [ ] |

## 9. Public profile

| # | Steps | Expected | Pass |
|---|---|---|---|
| 9.1 | Logged out, open `/b/<approved business id>` | Public profile with logo, details, portfolio and "Verified business" badge; no private fields such as legal name | [ ] |
| 9.2 | Open `/b/<draft business id>` | Not found | [ ] |

## 10. Marketplace

Needs at least two approved businesses with active listings (the demo businesses work).

| # | Steps | Expected | Pass |
|---|---|---|---|
| 10.1 | Open `/marketplace` | Active listings from other approved businesses; your own business is not shown | [ ] |
| 10.2 | Search for a word in a listing title | Results narrow; sort reads "Most relevant first" | [ ] |
| 10.3 | Switch All / Offers / Needs, pick category chips | Results and chip counts update | [ ] |
| 10.4 | Use the Location and Value filters | Results narrow; max below min shows an error | [ ] |
| 10.5 | Copy the URL into another tab | Same search and filters | [ ] |
| 10.6 | Filter to nothing | Empty state with "Reset filters" | [ ] |
| 10.7 | With more than 20 results, press "Load more" | More results, no repeats | [ ] |
| 10.8 | Open a card | The business's public profile | [ ] |
| 10.9 | As an unverified user, open the marketplace | Verify-email prompt instead of results | [ ] |
| 10.10 | Look over every card | No percentages, scores, ratings or "best match" anywhere | [ ] |

## 11. Saved businesses

| # | Steps | Expected | Pass |
|---|---|---|---|
| 11.1 | Save a business from a marketplace card | Bookmark fills immediately | [ ] |
| 11.2 | Save one from its public profile while logged in | Button reads "Saved" | [ ] |
| 11.3 | Open `/saved` | Both listed, newest first | [ ] |
| 11.4 | Log in as another member of the same business, open `/saved` | Same list (shared by the team) | [ ] |
| 11.5 | Unsave from the Saved page, reload | Gone after reload | [ ] |
| 11.6 | Stop the API, press save | Bookmark flips back, error toast | [ ] |

## 12. Staff: create a match

| # | Steps | Expected | Pass |
|---|---|---|---|
| 12.1 | As staff, open Admin → Matches → New match | Business picker with approved businesses | [ ] |
| 12.2 | Pick Northline Studio | Suggested fits, best first; Harbor & Pine Books as Strong fit | [ ] |
| 12.3 | Choose pairs | Each pair shows its factors as words (Fits, Partial, Conflict, Needs confirmation) | [ ] |
| 12.4 | Add a note, keep the 14-day expiry, create | Match detail opens, status Proposed, both responses pending | [ ] |
| 12.5 | Try to create the same match again | Notice that a match already exists, with a link to it | [ ] |
| 12.6 | Filter the matches list by status and business | List filters correctly | [ ] |

## 13. Businesses respond to a match

Use the match from flow 12. Log in as each owner in a different window.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 13.1 | As Northline's owner, look at the sidebar and dashboard | "Matches" shows a waiting count of 1 | [ ] |
| 13.2 | Open `/matches` | Match card in the Open tab: other business, fit band in words, top reasons, "Respond by" date | [ ] |
| 13.3 | Open the match | Note from BFB, each offer and need side by side, every factor in words, link to the other public profile; no numbers for fit | [ ] |
| 13.4 | As a member (not owner or administrator), open it | No Accept or Decline; a note says who can answer | [ ] |
| 13.5 | As Northline's owner, Accept | Your response shows accepted; status stays Proposed; waiting count drops | [ ] |
| 13.6 | As Harbor's owner, Accept | "You both accepted" panel; match moves to the Accepted tab for both | [ ] |
| 13.7 | Create a second match (withdraw the first or use other businesses), decline it with a reason and note | Dialog says the other business will not see why; your reason shows under your response | [ ] |
| 13.8 | As the other business, open the declined match | Shows declined, but no reason or note | [ ] |
| 13.9 | As staff, open the declined match | Decline reason and note visible, marked staff only | [ ] |
| 13.10 | On any match, answer "Was this match useful?" with reasons and a comment, then edit it | Saved and editable; only staff see it in the admin match detail | [ ] |
| 13.11 | As staff, withdraw an open match with a reason | Moves to Closed for both businesses; feedback is no longer offered | [ ] |
| 13.12 | Open a match in two windows, answer in one, then the other | The second shows that it was already answered and refreshes | [ ] |

## 14. Proposals

Use the match from flow 13 once both businesses accepted it. Log in as each owner in a different window.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 14.1 | As Northline's owner, open the accepted match | "You both accepted" panel with "Start a proposal" | [ ] |
| 14.2 | As a member of Northline, open the same match | No start button; a line says owners and administrators can start one | [ ] |
| 14.3 | As Northline's owner, press "Start a proposal" | Toast "Proposal started…"; the builder opens with one service per offer from the match, each with its value | [ ] |
| 14.4 | Open `/proposals`, then each tab | Nothing under Waiting on you; the new proposal under Drafts as "Draft", "Not sent yet", "Waiting on you to send it" | [ ] |
| 14.5 | Go back to the match | The panel links to the open proposal instead of offering to start one | [ ] |
| 14.6 | As Harbor's owner, open `/proposals?tab=them` and the match | The proposal shows as "Being prepared" with no terms; the match links to it and has no start button | [ ] |
| 14.7 | In two windows as Northline's owner and administrator, press "Start a proposal" in both before reloading | The second says a proposal is already open and links to it | [ ] |
| 14.8 | In the builder, type a summary and dates, then stop typing | The bar shows "Unsaved changes", then "All changes saved"; the browser's network tab shows one save per pause, not one per field | [ ] |
| 14.9 | Read "Before you send" and click an item | Each item is plain words ("Add an end date", "Logo concepts: add a due date") and takes you to its field | [ ] |
| 14.10 | Look at the value comparison, then press "Add a cash adjustment of …" | Both totals and the difference in dollars, no score; the cash adjustment is filled with the business that provides less paying the difference | [ ] |
| 14.11 | Add two milestones, one for each business, and move one up | Order changes and stays after a reload | [ ] |
| 14.12 | Add a service from the other business's offers, and write one of your own | Both appear with the offer's title and value, or empty for the written one | [ ] |
| 14.13 | Stop the API and edit a field | "Couldn't save your changes" with "Try again"; your text stays. Start the API and press "Try again": saved | [ ] |
| 14.14 | Open the same draft in two windows, edit in both | The second save says the draft was saved somewhere else and loads the latest | [ ] |
| 14.15 | Fill in everything until the checklist says "Everything needed is filled in", then Send | The dialog shows 14 days and the respond-by date; after sending, the proposal page opens and Harbor sees it under Waiting on you with "Respond by" | [ ] |
| 14.16 | Start a proposal on another accepted match and "Discard draft" | Asks first; then back on the match, which offers "Start a proposal" again | [ ] |
| 14.17 | As a member, open `/proposals/<id>/edit` | No editor; a note says owners and administrators write proposals | [ ] |
| 14.18 | As Harbor's owner, open the proposal Northline sent | It reads as one document: summary, dates, what each business provides with values side by side and the difference, the cash adjustment in a sentence, milestones by date, terms in plain sentences. No scores or percentages. "Your answer" offers Counter and Decline | [ ] |
| 14.19 | As Northline's owner, open the same proposal | Same document; "Your proposal" offers only Withdraw | [ ] |
| 14.20 | As a member of either business, open it | Same document; a lock line instead of buttons | [ ] |
| 14.21 | As Harbor's owner, press Counter | The builder opens as "Counteroffer to Northline…" with every field copied from the current version. Change a value and the end date, then send | [ ] |
| 14.22 | Back on the proposal page, as each business | Version 2, status Countered; it is now Northline's turn to answer, and Harbor sees Withdraw | [ ] |
| 14.23 | On another proposal, press Decline and then "Decline proposal" without choosing a reason | "Choose a reason."; choose one, add a note and decline: the page says your business declined it, and nothing can be done with it. The other business sees it declined, with no reason | [ ] |
| 14.24 | As the sender of another proposal, press Withdraw, choose a reason and withdraw | The page says your business withdrew it; the other business sees it withdrawn, with no reason | [ ] |
| 14.25 | Open a proposal in two windows; decline it in one, then press Counter in the other | A red notice says the proposal closed since you opened it, and the page shows it closed | [ ] |
| 14.26 | After the counteroffer in 14.21, open the proposal as either business | "Versions" lists version 2 (Current) and version 1 (Replaced), each with who sent it, when, and who accepted it | [ ] |
| 14.27 | Read "What changed from version 1" | One row per change you made: the value and the end date, each with the old value struck through and the new one; an added or removed service or milestone shows as Added or Removed | [ ] |
| 14.28 | Press "Open version 1" | The version as it was sent, marked "Replaced by version 2", with a link to the current one and no buttons to act on it | [ ] |
| 14.29 | As an owner whose business has no legal details, press Accept on a proposal sent to you, then "Accept proposal" | The dialog summarises what you provide and receive, the cash adjustment and the end date; then "Add your legal details first" lists what is missing, with a link | [ ] |
| 14.30 | Send a counteroffer before adding legal details | The send dialog shows the same box; the draft stays saved | [ ] |
| 14.31 | Follow "Add legal details" | The profile opens at "Legal details for agreements", ready to edit. Fill in legal name, entity type and address and save: "Ready for agreements." Log out and open the public profile: none of it shows | [ ] |
| 14.32 | As a member, open the profile | Legal details are visible but cannot be edited | [ ] |
| 14.33 | Send the counteroffer, then as the other business accept it | Both see "Accepted" with "Both businesses accepted version N" and "Open the agreement"; no other buttons. Versions shows version N as Accepted by both | [ ] |
| 14.34 | Open the match as either business | "Proposal accepted" with a link to the proposal; the proposal is under Accepted on `/proposals` | [ ] |
| 14.35 | Open the proposal in two windows; send a counter from one, then press Accept on the old version in the other | A notice says a newer version replaced it and the current one loads | [ ] |

## 15. Agreements

Use the proposal both businesses accepted in 14.33. Locally the legal documents are drafts and drafts are allowed, so accepting generates the agreement.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 15.1 | Right after the second business accepts (14.33) | The toast ends "BFB prepared the agreement."; the green Accepted panel says BFB prepared the Business Exchange Agreement and has "Open the agreement" | [ ] |
| 15.2 | Open the match as either business | "Proposal accepted" with "Open the agreement" and "Open the proposal" | [ ] |
| 15.3 | Press "Open the agreement" | `/agreements/<id>`: "EXCHANGE AGREEMENT", the other business's name, a "Ready for signers" pill and the red banner "Draft terms, not reviewed by counsel. Not for real exchanges." above everything else | [ ] |
| 15.4 | Read the page | "Where it stands" says which version both accepted, that each business names who signs next, and the sign-by date (30 days on). The document reads in full in a white frame with no scroll bar of its own; under it the document fingerprint in small print. The side column has a Signing card (both businesses with "No signer yet" and "Must be signed by …"), Status (sign by, the proposal version, the Exchange Terms version, legal review) and both parties with legal name, entity type and address as they were at acceptance | [ ] |
| 15.5 | Press the Exchange Terms version link | A new tab opens the Exchange Terms at that version, with the draft banner | [ ] |
| 15.6 | Open the agreement as the other business | The same document and banner, with that business's name marked "Your business" under Parties | [ ] |
| 15.7 | Open `/agreements`, then each tab | "Agreements" in the sidebar under Proposals; the agreement under Open with "Ready for signers", "Draft terms", "Sign by …" and the draft banner above the list; Signed and Closed are empty with a line saying what goes there | [ ] |
| 15.8 | Log in as a third business and open the agreement's link | "We couldn't find this agreement", saying only the two businesses can open it and which business you are acting for. No document | [ ] |
| 15.9 | Log out and open `/legal/exchange-terms` | The Exchange Terms with the public header (Log in, Join BFB), version, published date, legal review, the draft banner, the full text and its fingerprint. `/legal/exchange-terms/nope` says that version doesn't exist and links to the current one | [ ] |
| 15.10 | Repeat 15.3, 15.7 and 15.9 at phone width (about 390 px) | The banner, status and signing card come first, then the document, which wraps to the screen and reads without zooming; no sideways scrolling | [ ] |
| 15.11 | With the API set to refuse drafts (`BFB_ALLOW_DRAFT_LEGAL_DOCUMENTS=false`), accept a proposal so it becomes final | The accept dialog stays open and says the legal documents are still drafts waiting for review by counsel, so the agreement can't be prepared yet, and that nothing changed. The proposal is still open | [ ] |
| 15.12 | As an owner of the first business, press "Name who signs" in the Signing card | A dialog lists only the business's owners and administrators (you marked "(you)" and chosen), says how many members can't sign with a Team page link, and has an optional title. Escape closes it | [ ] |
| 15.13 | Choose yourself, add a title and press "Name signer" | The card shows your name and title with an amber "Waiting to confirm"; the button becomes "Change signer"; a "Your signature" panel opens above "Where it stands" | [ ] |
| 15.14 | Press "Confirm" without ticking the boxes | Nothing is sent; each unticked box turns red with a line saying what to tick. The two checkbox texts match the API's consent wording exactly, with a red "Draft wording" pill and the wording version above them | [ ] |
| 15.15 | Tick both boxes and confirm | Toast "Confirmed. Signing starts once …"; the panel says you confirmed and that signing starts once the other business names its signer and they confirm, with "Change your details"; the card shows a blue "Confirmed" | [ ] |
| 15.16 | Press "Change signer", choose an administrator, then cancel | The dialog marks you "Current signer" and warns that the new signer replaces you and must confirm. Cancel changes nothing | [ ] |
| 15.17 | Open the agreement as a member of the first business | The Signing card shows who signs and "Only owners and administrators of … can name who signs." No buttons, no "Your signature" panel | [ ] |
| 15.18 | As the other business's owner, name yourself and confirm | Toast "Confirmed. Signing has started."; the pill becomes "Out for signature"; "Your signature" asks you to type your full name as you confirmed it. Changing signers is no longer offered | [ ] |
| 15.19 | Back as the first signer, reload, type a different name and press "Sign agreement" | The field turns red: "This doesn't match the name you confirmed, … Capitals and extra spaces don't matter." | [ ] |
| 15.20 | Type your name in different capitals and press "Sign agreement" | Toast "Signed. Waiting for …'s signer."; the panel says you signed and who you are waiting for; the card shows "Signed on …" for you and "Confirmed" for the other business | [ ] |
| 15.21 | As the other signer, reload and sign | Toast "Signed. Both businesses have signed the agreement."; the pill and Status read "Signed", "Where it stands" turns green, the card says "Both businesses signed." with both "Signed on …"; "Your signature" is gone | [ ] |
| 15.22 | Repeat 15.14 and 15.19 at phone width | Name and title stack, the boxes and the sign field fit the screen, no sideways scrolling | [ ] |
| 15.23 | After 15.21, reload the agreement as either business | A green "Signed documents" panel at the top with "Signed agreement", "Signature certificate", "Open the exchange" and both file fingerprints; "Where it stands" says when both signed and that the exchange is active; Status shows Signed (date) and Exchange: Active | [ ] |
| 15.24 | Press "Signed agreement", then "Signature certificate" | Each opens in a new tab: the agreement with the signature certificate at the end, then the certificate alone (both signers' names, titles, emails, times, IP address and browser). Pressing again works after the first link has expired | [ ] |
| 15.25 | Open the signed agreement as a member of either business | The same panel and downloads; no signing controls | [ ] |

## 16. Exchanges

Use the agreement both businesses signed in 15.21.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 16.1 | Press "Open the exchange" on the signed agreement | `/exchanges/<id>`: "EXCHANGE", the other business's name, "Active since …" with a link back to the signed agreement and a green Active pill. "Exchanges" is highlighted in the sidebar | [ ] |
| 16.2 | Read the milestones | Every milestone from the accepted proposal, in order, each with "You deliver" or "You receive" and who delivers to whom, its due date, the service it is part of, description and "Done when: …", and a grey "Not started" pill. Status shows progress, the next due date, review period, revisions, cancellation notice and links to the agreement and proposal | [ ] |
| 16.3 | Open `/exchanges` | The exchange in the prototype's card with the other business's logo or initials, "Business exchange with …", Active, milestones, next due date and start date, "Signed agreement" and "View details". No demo exchanges. Completed shows 0 and "No completed exchanges yet" | [ ] |
| 16.4 | Open the dashboard | "Your active exchanges" lists the exchange with "View exchange"; the "Active exchanges" stat shows 1 and when the next milestone is due. No demo exchanges, and no "3" next to Exchanges in the sidebar | [ ] |
| 16.5 | Open the exchange as the other business | The same milestones, with "You deliver" and "You receive" swapped | [ ] |
| 16.6 | Log in as a third business: open the exchange's link, then `/exchanges` and the dashboard | "We couldn't find this exchange", naming the business you are acting for; "No active exchanges yet" linking to agreements; the dashboard says there are none yet | [ ] |
| 16.7 | Repeat 16.1, 16.3 and 16.4 at phone width (about 390 px) | Cards and milestones stack, no sideways scrolling | [ ] |
| 16.8 | Read "Where it stands" | "0 of 3 milestones accepted." with an empty progress bar, and "Next step for <your business>: Deliver "<your first milestone>" by …". As the other business, the next step is its own first milestone, or that there is nothing to do until you deliver | [ ] |
| 16.9 | Read "What each business provides" | Both businesses' services from the accepted proposal, yours first, with values, deliverables and "Not included", each side's total, and the cash adjustment as agreed (or "No cash changes hands.") | [ ] |
| 16.10 | Read History | "Exchange started: both businesses signed the agreement" by BFB, with the date and time it became active. More entries appear as milestones are delivered (flow 16.11 on) | [ ] |
| 16.11 | After a milestone is accepted (FE-6.3), open `/exchanges` and the dashboard | The card says "3 milestones, 1 accepted" and its bar is a third full; the dashboard row says "1 of 3 milestones accepted" with the same bar | [ ] |
| 16.12 | As the business that delivers milestone 1, press "Submit delivery" on it and then "Submit delivery" in the form without writing anything | The form opens inside the milestone; "Write a note on what you delivered." under the note and nothing is sent | [ ] |
| 16.13 | Write a note, add a link with a label, add a PDF and an image, and try a `.zip` | The two files upload with a progress bar and read "uploaded"; the `.zip` is refused in red, naming the formats; "Files 3 of 10". Remove the `.zip` | [ ] |
| 16.14 | Press "Submit delivery" | Toast "Delivery submitted. <Other business> has until <date> to review it."; the milestone is "Submitted" with "Delivery 1", your name and the time, the note, the link and both files; History adds "Delivery submitted" for Milestone 1 by you. No "Submit delivery" on it any more | [ ] |
| 16.15 | Open the exchange as the other business | Milestone 1 shows the same delivery with "Review it by …", no submit button, and "Accept" and "Ask for changes" under the delivery. Press each file: a new tab opens the file; press again and it opens again (a fresh link each time) | [ ] |
| 16.16 | As a member (not an owner or administrator) of the delivering business, deliver milestone 3 | Allowed, the same as 16.12 to 16.14 | [ ] |
| 16.17 | After the other business asks for changes on milestone 1 (16.21) | Milestone 1 reads "Changes requested" and "Revisions used: 0 of 2"; the button says "Submit revision"; the form is headed "Revision 1 of 2". Submitting shows "Revision 1 of 2" above "Show the earlier delivery", which adds "Delivery 1" | [ ] |
| 16.18 | Ask for changes again past the revision limit, then resubmit | The form says the agreement doesn't require this revision but you can still submit; the delivery is labelled "Revision 3 (beyond the 2 agreed)" with the same neutral note | [ ] |
| 16.19 | Repeat 16.12 to 16.14 at phone width (about 390 px) | The link fields stack, no sideways scrolling | [ ] |
| 16.20 | As an owner or administrator of the receiving business, press "Accept" on a delivery, read the dialog, then Cancel | The dialog shows the delivery and "Done when", says accepting is final and has effects under the agreement, and names the agreement's IP option with what it means for this work (for example "Transfer on payment and completion" and Exchange Terms 6.2); Cancel has focus and Escape closes it. Nothing changes | [ ] |
| 16.21 | Press "Ask for changes", then "Ask for changes" in the form with no reason | The form opens inside the milestone with "Done when"; "Say which acceptance criteria the delivery doesn't meet yet." and nothing is sent | [ ] |
| 16.22 | Write which criteria aren't met and send | Toast "Changes requested on …"; the milestone is amber "Changes requested", the delivery shows "Changes requested by <you>" with the reason; History adds "Changes requested". The delivering business sees the same reason and "Submit revision" (16.17) | [ ] |
| 16.23 | After the revision arrives, press "Accept" and "Accept delivery" | Toast "“…” accepted."; the milestone is green "Accepted" with "Accepted by <you>" on the revision; progress, the exchange card and the dashboard count it (16.11); History adds "Delivery accepted" | [ ] |
| 16.24 | As a member (not an owner or administrator) of the receiving business, open a submitted milestone | No "Accept" or "Ask for changes"; the lock line names who can | [ ] |
| 16.25 | As the delivering business, before the review deadline | "<Other business> reviews it by …" and no "Send a reminder" | [ ] |
| 16.26 | After the review deadline passes with no decision (in a throwaway database, move the submission's and milestone's `review_due_at` into the past), open the exchange as an owner of the delivering business and press "Send a reminder" | Before: "…'s review was due by …", what a reminder does, and the button (a member sees a lock line). After: the toast with the date it will be treated as accepted (5 business days later), an amber "Reminder sent …" box on the milestone for both businesses, "Reminder sent by …" on the delivery, no button; History adds "Reminder sent: treated as accepted on …" | [ ] |
| 16.27 | As the receiving business after the reminder | The same amber box naming the date; "Accept" and "Ask for changes" still work | [ ] |
| 16.28 | Let the deemed-acceptance date pass with no decision (move `deemed_acceptance_at` into the past, then run `python -m src.jobs.exchange_timers` or reload) | The milestone is "Accepted"; the delivery says "Treated as accepted by BFB under the agreement's terms" and that no decision came within 5 business days of the reminder; History has the same entry by BFB | [ ] |
| 16.29 | Repeat 16.20 to 16.26 at phone width (about 390 px) | Buttons wrap, the dialog fits, no sideways scrolling | [ ] |
| 16.30 | Before every milestone is accepted | No completion panel and no "Mark exchange complete" | [ ] |
| 16.31 | Once every milestone is accepted, open the exchange as a member | The blue Completion panel with the lock line, no buttons; Next step says an owner or administrator does it | [ ] |
| 16.32 | As an owner or administrator, press "Mark exchange complete" | Toast "Exchange marked complete. <Other> needs to confirm it."; the panel says who marked it and when, with "Withdraw request"; History adds "Completion requested" | [ ] |
| 16.33 | Press "Withdraw request", then mark it complete again | Toast "Completion request withdrawn."; History adds "Completion request withdrawn"; the button comes back | [ ] |
| 16.34 | As the other business, open the exchange and press "Decline" | Toast "Completion request declined…"; the exchange stays active; History adds "Completion request declined". Mark it complete again from the first business | [ ] |
| 16.35 | As the other business, press "Confirm completion", read the dialog, then confirm | The dialog says it's final; Cancel has focus and Escape closes it. After confirming: toast "Exchange completed…", a green "Exchange completed" panel naming who marked and who confirmed, the Completed pill, Status "Completed <date>"; History adds "Exchange completed: both businesses confirmed" | [ ] |
| 16.36 | Press "Completion record" twice, as each business | A new tab opens the record each time (a fresh link); the fingerprint under the button matches the record | [ ] |
| 16.37 | Open `/exchanges` and the Completed tab, then the dashboard | Active no longer lists it; Completed (1) shows it with a green Completed pill and "Completed <date>". The dashboard's active list drops it and shows "Last completed: the exchange with …" with "See completed exchanges", which opens the Completed tab | [ ] |
| 16.38 | Repeat 16.32 to 16.37 at phone width (about 390 px) | The panel and buttons wrap, the fingerprint wraps, no sideways scrolling | [ ] |
| 16.39 | As a member of either business, open an active exchange | "If something goes wrong" under Status with a lock line and no buttons | [ ] |
| 16.40 | As an owner or administrator, press "Report a problem", then "Open dispute" with nothing filled in | The dialog says to talk first (15.1) and that BFB doesn't decide who is right (15.6); "Choose what the problem is about." and "Describe the problem." and nothing is sent. Escape closes it | [ ] |
| 16.41 | Choose "A deadline was missed", describe it, tick milestone 2 and open the dispute | Toast "Dispute opened…"; a red "Dispute open" panel at the top with the category, you and the time, "About Milestone 2 · …", your description, "<Other> hasn't responded yet." and "Withdraw dispute"; Status shows "Dispute: Open"; "Report a problem" is gone; History adds "Dispute opened: a deadline was missed" | [ ] |
| 16.42 | Once every milestone is accepted with a dispute open (or straight away on the panel) | The completion panel says it can't be completed yet because a dispute is open; no "Mark exchange complete" | [ ] |
| 16.43 | As the other business, press "Respond", then "Send response" empty, then write one and send | "Write your response." first; then toast "Response added to the dispute.", the response in the panel with who and when, no more buttons; History adds "Response to the dispute added". The first business sees the same response | [ ] |
| 16.44 | As the opener, open a second exchange's dispute and press "Withdraw dispute" | Toast "Dispute withdrawn…"; the panel goes; "Closed disputes" shows "Withdrawn by <business> on <date>."; History adds "Dispute withdrawn"; "Report a problem" is back | [ ] |
| 16.45 | Press "Cancel exchange", then "Give notice" with no reason | The dialog names the date it would take effect (14 days on), what happens at the end (13.5 and 14), "Say why you're cancelling." and nothing is sent. "Go back" closes it | [ ] |
| 16.46 | Write a reason and give notice | Toast "Notice given. The exchange is cancelled on <date> unless you withdraw it, or sooner if <other> agrees."; an amber "Notice to cancel" panel with who, when, the date it takes effect, the reason and "Withdraw notice"; Status adds "Cancels on <date>"; "Cancel exchange" is gone; History adds "Notice to cancel given: …". Delivery and review still work | [ ] |
| 16.47 | Press "Withdraw notice" | Toast "Cancellation notice withdrawn. The exchange carries on."; the panel goes; History adds "Cancellation notice withdrawn". Give notice again for the next steps | [ ] |
| 16.48 | As the other business (and as its member) | The same panel with "Agree to cancel now" (a member sees a lock line), no "Withdraw notice" | [ ] |
| 16.49 | Press "Agree to cancel now", read the dialog, then agree | "Go back" has focus and Escape closes it; after agreeing: toast "Exchange cancelled…", a grey "Exchange cancelled" panel naming who gave notice, that <your business> agreed to cancel at once and the reason, the Cancelled pill, Status "Cancelled <date>" (today), no delivery or review buttons, "Report a problem" still there; History adds "Exchange cancelled: both businesses agreed to cancel now" | [ ] |
| 16.50 | Let a notice run out instead (in a throwaway database, move the notice's `effective_at` and the exchange's `cancellation_effective_at` into the past, then reload or run `python -m src.jobs.exchange_timers`) | The exchange is cancelled; the "Exchange cancelled" panel says who gave notice, the reason and that the notice period ended on <date>; History reads "Exchange cancelled: the notice period ended" by BFB | [ ] |
| 16.51 | Open `/exchanges`, the Cancelled tab, then the dashboard | Active no longer lists it; Cancelled (1) shows it with a grey Cancelled pill and "Cancelled <date>" (the day it was cancelled); the dashboard's active list and stat leave it out | [ ] |
| 16.52 | After staff close a dispute (flow 17), open the exchange as either business | "Closed disputes" shows "Closed by BFB staff on <date>: resolved by the businesses." and the staff note; History says "Dispute closed by BFB staff: …" by "BFB staff", with no staff name anywhere | [ ] |
| 16.53 | Repeat 16.40 to 16.49 at phone width (about 390 px) | Panels and dialogs fit, the milestone checkboxes wrap, no sideways scrolling | [ ] |
| 16.54 | Read the Status panel on any exchange | "Ownership" names the IP option chosen in the proposal (for example "Transfer on payment and completion (Exchange Terms 6.2)") and "Confidentiality" reads "Applies (Exchange Terms 7)" or "Doesn't apply", matching the signed agreement | [ ] |
| 16.55 | Give notice to cancel on an exchange whose milestones are all accepted, then mark it complete and confirm it as the other business before the notice runs out | The exchange is completed and the notice panel goes; History reads "Exchange completed: both businesses confirmed, which ended the notice to cancel" | [ ] |

## 17. Staff: disputes

Use the dispute opened in 16.41 (with the response from 16.43) and the staff account.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 17.1 | Open Admin → Disputes | "Disputes" is highlighted in the sidebar and the admin tabs; the dispute with both businesses, the category, who opened it and when, "Response received", an amber Open pill and "Exchange active". Open disputes come first, oldest first | [ ] |
| 17.2 | Filter by Closed, then Open | Only closed ones (or "No closed disputes yet"), then only open ones | [ ] |
| 17.3 | Open the dispute | The blue box says BFB doesn't judge disputes and staff can't change milestones or the exchange; Statements show both sides; every milestone with its status and latest delivery (files open in a new tab), milestone 2 marked "Named in the dispute"; Exchange history with names (staff names too); the Exchange card shows a running notice to cancel if there is one. No accept, change or cancel buttons anywhere | [ ] |
| 17.4 | Press "Close dispute", then "Close dispute" in the dialog with nothing filled in | The dialog says both businesses see the outcome and note but not your name, and nothing else changes; "Choose how the dispute ended." and "Write a note for both businesses." and nothing is sent | [ ] |
| 17.5 | Choose "Resolved by the businesses", write a note and close | Toast "Dispute closed…"; Outcome shows how it ended, your name as BFB staff and the note; the pill reads Closed; the exchange's milestones and status are unchanged. The businesses see it (16.52) and can now complete the exchange if every milestone is accepted | [ ] |
| 17.6 | In a second window, close the same dispute again from a page loaded before 17.5 | Red notice that it was already closed, and the page shows the outcome | [ ] |
| 17.7 | As a normal user, open `/admin/disputes` | No access (sent to the dashboard) | [ ] |
| 17.8 | Repeat 17.1 and 17.3 at phone width (about 390 px) | Rows and cards stack, no sideways scrolling | [ ] |

## 18. Across the app

| # | Check | Expected | Pass |
|---|---|---|---|
| 18.1 | Repeat flows 10, 11, 13, 14, 15, 16 and 17 at phone width (about 390 px) | Usable, no sideways scrolling | [ ] |
| 18.2 | Use the main flows with the keyboard only | Every control reachable; dialogs trap focus and close with Escape | [ ] |
| 18.3 | Stop the API and visit each main page | Clear error with a retry, no blank screens | [ ] |
| 18.4 | Slow the network (browser throttling) | Loading states show, no layout jumps | [ ] |
| 18.5 | Search the whole app for fit numbers | None. Fit is always Strong, Potential or Limited in words | [ ] |

## 19. Notifications

Use two businesses with an active exchange, and a user who also belongs to a second business.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 19.1 | As business A submit a milestone, then log in as an owner of business B | The bell shows 1; its panel lists "Delivery to review" naming A, the milestone and the review date, with a blue dot | [ ] |
| 19.2 | Click it | The panel closes, the exchange opens and the count goes | [ ] |
| 19.3 | As B accept the milestone; as A wait up to a minute, or leave the tab and come back | A's bell counts "Milestone accepted" without a reload | [ ] |
| 19.4 | Send a proposal, counter it, sign an agreement, open a dispute, give notice to cancel | The other business gets one each, with a line that names your business; opening it goes to the right page | [ ] |
| 19.5 | With unread ones in a second business, use the bell while the first is active | A red dot, no change to the count; the panel lists only the active business; "See all notifications" lists both with their names | [ ] |
| 19.6 | Open one of the second business's from `/notifications` | The active business switches and the page opens | [ ] |
| 19.7 | Press "Mark all as read" in the panel, then on `/notifications` | The panel clears the active business only; the page clears the chosen business, or all | [ ] |
| 19.8 | Use All, Unread, the business menu and "Load more" (more than 20) | The list follows; Unread is empty with "You're all caught up" once all are read | [ ] |
| 19.9 | Stop the API, open the panel and `/notifications` | An error with a retry; the count keeps its last value | [ ] |
| 19.10 | Repeat 19.1, 19.2 and 19.8 by keyboard and at phone width (about 390 px) | Escape closes the panel and focus returns to the bell; no sideways scrolling | [ ] |

## 20. Notification settings

| # | Steps | Expected | Pass |
|---|---|---|---|
| 20.1 | Open the bell and press the gear; then open the business menu in the sidebar and choose "Notification settings" | Both open `/settings/notifications`: six switches, all on for a new account, and the note on what can't be turned off | [ ] |
| 20.2 | Turn Exchanges off and reload | Toast "Exchanges emails are off."; still off after the reload | [ ] |
| 20.3 | As the other business submit a milestone, then run `python -m src.jobs.notification_outbox` in bfb-api | The bell shows it; no `email.console` line for you | [ ] |
| 20.4 | Turn it back on and repeat 20.3 with another step | The bell shows it and the email is logged | [ ] |
| 20.5 | Stop the API and press a switch, then reload | The switch goes back with a red toast; after the reload, an error with a retry | [ ] |
| 20.6 | Repeat 20.1 and 20.2 by keyboard and at phone width (about 390 px) | Space and Enter toggle; no sideways scrolling | [ ] |

## 21. Messages

Use two businesses that both accepted a match, with a window for each.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 21.1 | As a business without accepted matches, open Messages | "No conversations yet" with a link to your matches | [ ] |
| 21.2 | As A open the accepted match and press "Message <B>" | The conversation opens at `/messages/<id>`, with a Match chip | [ ] |
| 21.3 | Write two lines with Shift+Enter, then press Enter | One message on the right with both lines; the list shows "You: …" | [ ] |
| 21.4 | As B wait up to a minute | The sidebar's Messages item shows 1, and the bell has "New message", which opens the thread | [ ] |
| 21.5 | Open it | The sidebar count, the row's count and the bell's item clear; A's sender name is under the message | [ ] |
| 21.6 | Attach a PDF and an image and send without text; open one as the other business | Both appear; the file opens in a new tab | [ ] |
| 21.7 | Attach a `.txt` file, one over 15 MB, or a sixth file | Each is refused with a reason | [ ] |
| 21.8 | Stop the API and send; start it and press "Try again" | "Not sent" with the text kept, then sent once | [ ] |
| 21.9 | Open a thread with more than 50 messages and press "Load earlier messages" | Older ones appear above and the thread stays where you were reading | [ ] |
| 21.10 | Search for part of a name, then for nonsense | The list follows; "No conversations with “…”" | [ ] |
| 21.11 | Open the proposal and the exchange from the same match and press "Message <B>" | The same conversation; its chip follows the newest step | [ ] |
| 21.12 | Open a conversation whose match was declined or expired | Read-only, with a line saying why | [ ] |
| 21.13 | Open a conversation's address while acting for another business | "We couldn't find this conversation", naming the active business | [ ] |
| 21.14 | Repeat 21.2 to 21.6 by keyboard and at phone width (about 390 px) | The list or the thread, with a back arrow; no sideways scrolling | [ ] |
| 21.15 | As A send a proposal, then open the conversation as A and as B | A card: "You sent a proposal (version 1)." for A, "<A> sent a proposal (version 1)." for B, with "Open proposal"; neither count goes up | [ ] |
| 21.16 | Accept it, sign the agreement, then submit and accept a milestone | A card for each: accepted, the exchange active, the delivery, the acceptance, each with "Open exchange" | [ ] |
| 21.17 | Decline a proposal, or respond to a dispute | No card (the bell still has it) | [ ] |
| 21.18 | Look at the conversation list after a step | The row shows the step's line and moves to the top | [ ] |

## 22. Realtime

Use two browsers: A and B are members of the two businesses of an accepted match.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 22.1 | A opens the conversation; B sends a message | It appears for A within a few seconds without reloading, and is marked read. B sees it once | [ ] |
| 22.2 | A is on the dashboard; B sends a message. Then A opens the conversation in a second tab | A's Messages count goes up within a few seconds, then clears in the first tab too | [ ] |
| 22.3 | B sends A a proposal | A gets the toast "New proposal: <B> sent you a proposal to review." and the bell count goes up. With the bell panel open, it appears at the top | [ ] |
| 22.4 | B accepts A's proposal | A's bell count goes up, without a toast | [ ] |
| 22.5 | A scrolls up in a long conversation; B sends a message | A's view doesn't jump; the message is there when A scrolls down | [ ] |
| 22.6 | A opens two tabs and marks all notifications read in one | The other tab's bell clears within a few seconds | [ ] |
| 22.7 | Stop the API for a minute, then start it again | Nothing breaks or shows an error; within a minute updates arrive again | [ ] |
| 22.8 | A switches to another tab for more than 5 minutes while B acts, then comes back | A's counts and open conversation catch up within a few seconds | [ ] |

## 23. Phone width

Use a phone, or a browser 390 px wide. Repeat 23.1, 23.3 and 23.5 at 768 px.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 23.1 | Open any page; open and close the menu | No sideways scrolling; no shadow along the left edge while the menu is closed | [ ] |
| 23.2 | Open the bell | The panel covers the screen; × closes it; a notification opens its page | [ ] |
| 23.3 | Open an exchange | Where it stands and the milestones come first, the status and other panels after them | [ ] |
| 23.4 | As the delivering business, submit a delivery; as the other, ask for changes, then accept a revision | Each form can be filled and sent with one thumb; tapping a field doesn't zoom the page | [ ] |
| 23.5 | Open Messages, a conversation, then back | The list, then the conversation full width with a back arrow; typing doesn't zoom | [ ] |

## 24. Dashboard

Log in as a demo account (for example maya@bfb-demo.example) after running the API's demo seed script.

| # | Steps | Expected | Pass |
|---|---|---|---|
| 24.1 | Open the dashboard | The hero names your business's category and your newest active need; with no active need it asks you to add one, and "Add what you need" opens Offers & needs | [ ] |
| 24.2 | Read the three stat cards, then click each | The counts match Exchanges, the sidebar's Proposals count and Saved businesses; each card opens that page | [ ] |
| 24.3 | Save a business in the marketplace, then go back to the dashboard | Saved businesses goes up by one | [ ] |
| 24.4 | Look at "Recommended for you"; click "View business" | Needs from other businesses, at most one each, none of your own; the button opens their public profile | [ ] |
| 24.5 | Keep the dashboard open while another business messages you | The message appears at the top of Recent activity without a reload; opening it goes to the conversation and clears its unread dot | [ ] |

## Known gaps (not failures)

- The landing page still uses demo content. Exchanges are real, from delivery and review to completion, cancellation and disputes. Notification emails are covered by the next point.
- Emails are printed, not sent, until an email provider is chosen ([DESIGN_SIGNOFFS.md](DESIGN_SIGNOFFS.md) row 37).
- Signing uses the development provider (a typed name inside BFB) locally. Staging and production have no signature provider yet, so the second confirmation there says signing isn't switched on ([DESIGN_SIGNOFFS.md](DESIGN_SIGNOFFS.md) row 135).
- Known issues to fix later are in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
- Design and product items waiting on sign-off are in [DESIGN_SIGNOFFS.md](DESIGN_SIGNOFFS.md). A flow that passes here can still change there.
