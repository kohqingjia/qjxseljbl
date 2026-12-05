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
- [ ] Final mobile/desktop usability and full live demo regression test

### Memories and artwork
- [x] Memory creation, standard souvenir fallback, shelf and memory-detail view
- [x] Gemini-generated pixel-art souvenirs from confirmed memories; asynchronous image swap
- [x] Asset workbench with sprite animation previews, searchable media catalog and personal souvenirs
- [x] Assets entry in game menu
- [x] Optional photo input supported by backend souvenir endpoint
- [ ] Photo picker, compression and photo-based souvenir flow in merged game UI
- [ ] Gemini vision-based photo/receipt interpretation into activity proposals (distinct from generating souvenir art)
- [ ] Full searchable life journal, timeline and calendar
- [ ] Illustrated daily/weekly life replay

### Character progression and personal realms
- [x] Backend character title, six lifestyle attributes and nine achievements
- [x] Backend activity-driven room offers and accept/rename/dismiss/remove endpoints
- [x] Backend room ownership per player and category-specific room definitions (Gym, Café, Library, Workshop, Garden)
- [ ] Character sheet displaying server-returned attributes, title, totals and achievements
- [ ] New achievement unlock animation/toast
- [ ] Room invitation after a confirmed activity, with accept/rename/dismiss UI
- [ ] Interactive portals for accepted rooms only, return-home navigation and category-filtered room memories/quests
- [ ] Distinct room scenery and themed activities
- [ ] User-customisable human avatar appearance and class outfits
- [ ] Gemini-generated unique character sprites and reusable animation atlases
- [ ] Gemini-generated personal room artwork and new realm themes, saved and reused
- [ ] Coins, inventory, furniture shop and room customisation
- [ ] Opt-in friend invitations, realm visits and shared activities
- [ ] Shared real-world place catalog, demo office teleport and Home return (PR #7; integration pending)
- [ ] Opt-in venue lookup and generated shared place art cached by canonical place ID

### Personal productivity and intelligence
- [x] Live daily standup, editable task estimates and confirmed completion
- [x] Gemini context based on existing quests and memories
- [x] Basic daily suggestions using confirmed history
- [ ] Co-working focus timer and structured actual duration logging
- [ ] Backlog management, task edits, recurring quests and weekly sprint history
- [ ] Adaptive estimates based on actual effort/duration and sprint velocity
- [ ] Weekly retrospective and longer-term goals
- [ ] Personal search/retrieval across confirmed life history

### Google Workspace integrations
- [ ] Calendar read-only connection and calendar-aware sprint planning (OAuth setup required)
- [ ] Gmail inbox, Gemini reply drafting and explicit save to Drafts (restricted-scope authorization required; UI reference in draft PR #9)
- [ ] Google Tasks sync and selected Drive/Docs/Sheets workflows

### Platform, storage and accounts
- [x] React + TypeScript + Vite frontend, Python/FastAPI backend and Cloud Run Docker build
- [x] Public GitHub repository and shared agent handoffs
- [x] Server-side Gemini integration; short-lived Live tokens rather than a permanent browser API key
- [x] Firestore persistence integration for player state and smaller generated souvenirs
- [x] Distinct guest player IDs per browser/device
- [ ] Verify Firestore persistence through redeploy/reload and failure paths
- [ ] Real user login and authenticated account ownership; two-user isolation test
- [ ] Private Cloud Storage for generated sprite sheets, room art and other larger assets
- [ ] Per-user durable asset metadata and secure retrieval
- [ ] Open-source LICENSE confirmed in repository
- [ ] Record final demo (≤3 min) and submit before 4:00pm SGT

## What we're building next

| Priority | Codex / frontend | Claude Code / backend |
| --- | --- | --- |
| 1 | Character sheet and achievement celebrations | Verify deployment and Firestore persistence; authentication contract |
| 2 | Room invitations, portal transitions, Gym/Café first and category-filtered collections | Authenticated player identity and ownership checks; room/asset contracts |
| 3 | Photo upload in journal, generated souvenir feedback and error recovery | Private generated-asset storage; validated generation endpoints |
| 4 | Focus mode, timeline and RPG-style inventory as contracts become available | Activity interpretation, actual time tracking, inventory/reward rules |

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
| Proposed account/storage upgrade | Managed Google sign-in and private Cloud Storage; not yet implemented |

**Current demo limitation:** guest player IDs are not authentication. Anyone with an ID can currently access its game state, and some generated images are served without user authorization. Use synthetic test data until real login, ownership checks and private asset access are verified. Firestore save failures can fall back to memory; generated images have a size cap for database storage.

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
