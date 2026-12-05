# Daylings

**Live your life. Grow your world.**

A cosy pixel-art life simulation powered by Gemini. Your miniature human character grows through real-life experiences: studying, exercising, working, creating, resting and spending time with friends. Talk naturally to your Dayling, confirm daily quests and memories, and watch your own world evolve.

Built for **JustBuildLah — Gemini 4 for Everyone**, 5 December 2026.

[Play Daylings](https://daylings-654490727807.asia-southeast1.run.app) · [Asset workbench](https://daylings-654490727807.asia-southeast1.run.app/daylings/assets.html) · [Full product roadmap](PLAN.md) · [API contract](AGENTS.md)

> **Progress snapshot:** 5 December 2026. This checklist describes the latest reviewed code on `main`, not unmerged branches. Checked boxes indicate merged implementations; backend-ready features are listed separately from fully integrated gameplay. A merged feature may still require deployment or end-to-end verification. Update this tracker as PRs merge and tests pass.

## Progress checklist

### Playable game and Gemini Live
- [x] Full-screen pixel-art home with game HUD, dialogue box and bottom dock
- [x] Human chibi avatar (Pip), matching portrait and eight-frame animation atlas
- [x] Idle/blink, walking, listening, speaking and celebration frames
- [x] Real-time Gemini 4 Live microphone conversation and native spoken replies
- [x] Mute, stop, typed input, live audio meter and streamed dialogue
- [x] Voice-driven daily quest planning with editable proposals
- [x] Fibonacci effort points (1, 2, 3, 5, 8), estimated minutes, category and priority
- [x] Activity logging and quest completion through user-confirmed journal pages
- [x] Server-calculated XP, levels and duplicate activity protection
- [x] XP animation, level-up celebration and collectible unlock notification
- [x] Context-aware suggestion for tomorrow
- [x] Seeded demo reset and in-page confirmation
- [x] Responsive game UI and reduced-motion support
- [x] Living Singapore clock/weather, keyboard walking and Add to Home Screen manifest
- [x] Tap/click-to-walk across home, personal rooms and shared venues (Claude reports live browser verification)
- [ ] Direct interactive laptop, shelf, bed, mailbox and camera shortcuts (components in PR #10; integration pending)
- [x] Optional hands-free wake phrase implementation (real-device verification pending)
- [ ] Final mobile/desktop usability and full live demo regression test

### Memories and artwork
- [x] Memory creation, standard souvenir fallback, shelf and memory-detail view
- [x] Gemini-generated pixel-art souvenirs from confirmed memories; asynchronous image swap
- [x] Asset workbench with sprite animation previews, searchable media catalog and personal souvenirs
- [x] Assets entry in game menu
- [x] Optional photo input supported by backend souvenir endpoint
- [x] Photo picker, compression and photo-based souvenir flow in merged game UI
- [x] Gemini vision-based photo interpretation into editable activity proposals
- [ ] Structured receipt amounts, currency, merchant and expense history
- [x] Character journal with memory collection and activity timeline
- [ ] Searchable journal and calendar browsing
- [ ] Gemini-illustrated daily postcard / life replay (generation contract needed)
- [ ] Explicit camera/gallery preview, Gemini analysis consent and proposal review (PR #10)

### Character progression and personal realms
- [x] Backend character title, six lifestyle attributes and nine achievements
- [x] Backend activity-driven room offers and accept/rename/dismiss/remove endpoints
- [x] Backend room ownership per player and category-specific room definitions (Gym, Café, Library, Workshop, Garden)
- [x] Character sheet displaying server-returned attributes, title, totals and achievements
- [x] New achievement unlock notification
- [x] Room invitation after a confirmed activity, with accept/rename/dismiss UI
- [x] Interactive portals for accepted rooms, return-home navigation and category-filtered room memories/quests
- [x] Distinct personal room scene templates
- [ ] Interactive themed activities in those rooms
- [x] Gemini-generated personalised still avatar from selfie or description, with default fallback
- [ ] Further avatar customisation and class outfits
- [ ] Gemini-generated reusable animation atlases for each personalised character
- [ ] Gemini-generated personal room artwork and new realm themes, saved and reused
- [x] Unlockable furniture and a Decorate home panel (ten pieces, unlocked by quests, memories and levels)
- [ ] Coins, inventory and a furniture shop
- [ ] Level/theme-based decor and lifestyle pet (App wiring ready in PR #13)
- [x] Demo shared-venue presence with other avatars and movement (in-memory, 5-second TTL; not production multiplayer)
- [x] Opt-in "Share my presence" in shared venues; other players get an opaque visitor id, never the player id
- [x] Fixed Wave, Cheer and Coffee emotes in shared venues (code merged; UI verification pending)
- [ ] Secure public presence identities/assets and cross-instance presence storage
- [x] Buddy List: friend codes, requests, accept/decline/remove and an opt-in shared level and status
- [ ] Realm visits and shared activities
- [x] Shared real-world place catalog, demo office teleport and Home return (PR #7)
- [ ] Opt-in venue lookup and generated shared place art cached by canonical place ID

### Personal productivity and intelligence
- [x] Live daily standup, editable task estimates and confirmed completion
- [x] Gemini context based on existing quests and memories
- [x] Basic daily suggestions using confirmed history
- [x] Co-working focus timer and confirmed per-quest actual duration logging (PR #8)
- [ ] Cozy focus encounter and actual reward chest (PR #10; encounter wired, chest mount pending)
- [x] Quest board: AI suggestions, accept/finish/forfeit, reward previews and saved Maps destinations
- [x] Weekly sprint commitment, time budget, carry-over and history
- [ ] Advanced backlog management, recurring quests and task edits
- [x] Measured velocity and estimate calibration with history thresholds
- [x] Sprint context in Gemini planning
- [ ] Further per-category adaptive estimate calibration
- [x] Gemini retrospective with workload/estimate recommendations and a suggested next goal
- [ ] Longer-term goal tracking
- [ ] Personal search/retrieval across confirmed life history

### Google Workspace integrations
- [x] Google Identity Services sign-in and Workspace UI/API implementation (PR #9)
- [x] Calendar agenda read and Gemini quest proposals around events — code merged
- [x] Gmail inbox, message preview, editable Gemini reply and explicit save to Drafts — code merged; never auto-send
- [x] OAuth consent (External, Testing), authorised web origin, test accounts and GOOGLE_OAUTH_CLIENT_ID configured on Cloud Run
- [x] Sign-in, Calendar agenda and Gmail inbox confirmed live with real test accounts
- [ ] Verify quest proposals from mail/events, revocation and draft creation end to end
- [ ] Secure ownership of all game-state and asset routes before using real private Workspace data
- [ ] Incremental consent, private/no-store responses and production Google API policy/verification review
- [ ] Google Tasks sync and selected Drive/Docs/Sheets workflows

### Platform, storage and accounts
- [x] React + TypeScript + Vite frontend, Python/FastAPI backend and Cloud Run Docker build
- [x] Public GitHub repository and shared agent handoffs
- [x] Server-side Gemini integration; short-lived Live tokens rather than a permanent browser API key
- [x] Firestore persistence integration for player state and smaller generated souvenirs
- [x] Distinct guest player IDs per browser/device
- [x] Firestore persistence confirmed across many redeploys
- [ ] Verify Firestore failure paths
- [x] Google-account identity: sign in at sign-up, same world on any device; token audience checked server-side
- [ ] Server-enforced authenticated account ownership and two-user isolation test
- [ ] Private Cloud Storage for generated sprite sheets, room art and other larger assets
- [ ] Per-user durable asset metadata and secure retrieval
- [x] MIT open-source LICENSE in repository
- [ ] Record final demo (≤3 min) and submit before 4:00pm SGT

## What we're building next

| Priority | Codex / frontend | Claude Code / backend |
| --- | --- | --- |
| 1 | Desktop/mobile HUD, portal sizing and core demo polish | OAuth configuration; bind account identity to game-state/asset access |
| 2 | Verify photo → editable activity → souvenir and sprint screens | Validate photo/sprint responses and deduplicate focus-time retries |
| 3 | Verify Workspace connected/disconnected states and quest review | Test read-only Calendar and Gmail draft-only with synthetic test accounts |
| 4 | Quest board search/grouping and additional realm content | Production privacy, incremental OAuth scopes and durable generated-asset storage |

Use the server's actual returned data. Do not present mock stats, accounts, AI generation or currency as working. Preserve a playable core at every merge; prioritise a stable demonstration over unfinished extras.

## Architecture

| Layer | Implementation |
| --- | --- |
| Game frontend | React 19, TypeScript, Vite, custom CSS and SVG pixel artwork |
| Voice | Gemini 4 Live, native audio, server-minted ephemeral tokens |
| Game API | FastAPI (Python); validated confirmation and reward logic |
| AI reasoning and images | Gemini for structured quests/activity interpretation/suggestions; Vertex AI for souvenir images |
| Current storage | Firestore `players/{player}` and `souvenirs/{memoryId}`, with in-memory cache/fallback |
| Deployment | Google Cloud Run; FastAPI serves the built frontend |
| Google Workspace | GIS OAuth and FastAPI integration implemented; OAuth configuration and account tests pending |
| Proposed storage/security upgrade | Enforced ownership across game routes and private Cloud Storage |

**Current demo limitation:** Google sign-in and Workspace code are merged, but require OAuth configuration and real-account testing. Game-state routes still trust a player ID rather than enforce authenticated ownership. Do not link sensitive email/calendar data to an unprotected game profile; test with synthetic accounts and content until isolation, logout, scope and data-handling checks pass. Firestore save failures can fall back to memory; generated images have a size cap for database storage.

## Repository guide

- [PLAN.md](PLAN.md) — complete product vision, game design and priorities.
- [AGENTS.md](AGENTS.md) — authoritative API schemas, file ownership and deployment instructions.
- [handoff/claude.md](handoff/claude.md) and [handoff/codex.md](handoff/codex.md) — latest completed work and integration dependencies.
- [web/](web/) — frontend and game art; [web/public/daylings/](web/public/daylings/) — shared static sprites, portraits and asset workbench.
- [server/](server/) — backend, Gemini integrations, progression and Firestore.
- [voice/](voice/) — reusable native-audio LiveSession client.
- [Pull requests](https://github.com/kohqingjia/qjxseljbl/pulls) — review and merge status.

Local frontend build: `cd web && npm ci && npm run build`. Type check: `npm run typecheck` from `web/`. Follow the backend setup and security instructions in AGENTS.md; never commit API keys or environment files.

## Demo flow

Talk to Pip → plan today's quests → confirm → log a completed real-life activity → earn XP and a personalised collectible → see a context-aware suggestion for tomorrow. New personal realms and character progression expand this loop as their UI integrations land.

---

**Team workflow:** QJ directs the product; Codex owns design/frontend; Claude Code owns backend/Gemini/storage/deployment. Edsel may join for two-user testing. Always read the latest plan, contract, handoffs and PRs before starting work. Keep this checklist current and mark incomplete items only when the corresponding work is verified.


### Final demo polish
- [ ] Full-viewport scenery, mounted room hotspots, actual XP reward chest, furniture unlock notification, Hawker Centre and Marina Park — [PR #13](https://github.com/kohqingjia/qjxseljbl/pull/13), pending build/deploy verification.
- [x] Full-body avatar generation validation and retry (merged; existing avatars may need a redraw).

## Architecture (C4)

### Level 1: System context

```mermaid
C4Context
  title Daylings: system context
  Person(player, "Player", "Logs their real day and plays on phone or desktop")
  System(daylings, "Daylings", "Cosy pixel life-sim that grows from the player's real day")
  System_Ext(gemini, "Gemini", "Text, image, speech and Live voice models")
  System_Ext(google, "Google account", "Sign-in, Calendar and Gmail (read-only, optional)")
  Rel(player, daylings, "Plays, logs activities, talks", "HTTPS")
  Rel(daylings, gemini, "Plans quests, draws avatars and trophies, reflects")
  Rel(player, google, "Signs in and grants read-only access")
  Rel(daylings, google, "Reads events and mail with the player's token")
```

### Level 2: Containers

```mermaid
C4Container
  title Daylings: containers
  Person(player, "Player")
  System_Boundary(run, "Cloud Run service: daylings (asia-southeast1)") {
    Container(web, "Web app", "React, TypeScript, Vite", "Pixel rooms, quests, shelf, shared places. Served as static files")
    Container(api, "API", "Python, FastAPI", "Game rules, XP and stats, rooms, presence, Gemini calls")
  }
  ContainerDb(db, "Firestore", "Document store", "Player state, memories, avatars")
  System_Ext(secrets, "Secret Manager", "Holds the Gemini API key")
  System_Ext(gemini, "Gemini on Vertex AI / Gemini API", "Text, image and Live voice")
  System_Ext(google, "Google OAuth, Calendar, Gmail", "Read-only, optional")
  Rel(player, web, "Uses", "HTTPS")
  Rel(web, api, "Calls", "JSON over HTTPS")
  Rel(web, gemini, "Live voice session", "WebSocket, short-lived token from the API")
  Rel(web, google, "Sign-in in the browser")
  Rel(api, db, "Reads and writes")
  Rel(api, gemini, "Generates text and pixel art")
  Rel(api, google, "Verifies the token, reads Calendar and Gmail; tokens are never stored")
  Rel(api, secrets, "Reads key at start")
```
