# Known issues

Problems found while building something else and left for later. When one is fixed, delete its row in the same pull request. Design and product decisions belong in [DESIGN_SIGNOFFS.md](DESIGN_SIGNOFFS.md), not here.

| # | Where | Issue | Found | When |
|---|---|---|---|---|
| 1 | API, signed documents | Times are printed in the database's time zone but labelled "UTC" when the database isn't in UTC | 2026-12-02 | Before staging |
| 2 | App, email links | A link from an email may open under the wrong business when another one is active. Inferred from the routes, not tested | 2026-12-02 | |
| 3 | App, sidebar | Cut off in short windows: its content is 884 px tall and does not scroll, so at 800 px the business menu and log out can't be reached | 2026-12-02 | |
| 4 | API, messages | Sending has no idempotency key, so a message retried after a timeout can be sent twice | 2026-12-02 | |
| 5 | API, messages | Every message adds its own bell notification. They clear when the thread is read | 2026-12-02 | |
| 6 | API, conversations | A conversation closes 90 days after its newest exchange ends, even if the match has a newer open proposal | 2026-12-02 | |
| 7 | API, message emails | An email held back by the throttle is not sent later | 2026-12-02 | |
| 8 | API, message notifications | Someone who belongs to both businesses is notified of their own message | 2026-12-02 | |
| 9 | API, exchanges | A pending completion request is not closed when the exchange is cancelled. Noted earlier, not checked again | 2026-12-02 | |
| 11 | App, notifications page | `/notifications` doesn't update live; only the bell does. Reload to see new ones | 2026-12-03 | |
| 12 | API, realtime | Each open tab queries the database every 3 seconds (four small queries). Fine for the pilot; check the load before many people use BFB at once | 2026-12-03 | Before launch |
| 13 | App, dashboard | "Recommended for you", "Recent activity" and the proposals and saved-businesses stats are sample content from the prototype, not the business's own data. It's the first screen a demo shows | 2026-12-03 | Before demos |
