# JustBuildLah — shared agent brief

Read this first. This is a **two-person team** (QJ + teammate), each running their own AI agents
(QJ: Claude Code, Codex, Antigravity). This file is the single source of truth for every human and
agent in the repo. Update it when something changes.

## People
| Person | Agents they run | Owns |
|---|---|---|
| QJ | Claude Code, Codex | shell, voice, quests, backend, deploys |
| Edsel (`edselllll`) | — | not building for now |

The teammate's machine has **no access to QJ's local key file or gcloud login**. They need their own
`GEMINI_API_KEY` in a local `.env` (gitignored), or project access granted by QJ.

## Hard rules (from the event)
- Submission closes **4:00pm SGT sharp** (deploy + submit window opens 3:30pm). Aim to be deployed by 3:00pm.
- Must be **deployed on Cloud Run**, with a **public GitHub repo** (open-source licence) and a **demo video ≤ 3 min**.
- Gemini must do real work in the product. Judges score: use of Gemini + Google services, technical merit, execution (core flow works end to end on the deployed app), wow factor.
- **Never commit secrets.** No API keys, no `.env`. The repo is public.
- Avoid: to-do/habit/notes/weather apps, generic chatbots, dashboards, simple image analysers, AI mental-health / nutrition / job-screening advisers.

## Environment (already set up)
- GCP project: `gdp-event-vetasc` — region `asia-southeast1`
- Enabled: Cloud Run, Cloud Build, Artifact Registry, Gemini API, Vertex AI
- Local API key: `~/.config/gemini.env` (`GEMINI_API_KEY`, free tier — only `gemini-4-hydrogen` and `gemini-3.8-flash` work on it)
- In the deployed app, call Gemini through **Vertex AI** (Google Gen AI SDK, project + location `global`, no key needed on Cloud Run). Verified working there: `gemini-4-hydrogen`, `gemini-4-carbon`, `gemini-4-neon`.
- **Live voice (Gemini 4 Live)** — verified 5 Dec: `gemini-4-live` works **only through the API key route**
  (`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent`,
  model `models/gemini-4-live`). It is NOT available on Vertex AI for this project. Fallback: `gemini-3.8-live`
  (works on the key, and on Vertex in `us-central1` only). The key stays on the server: the browser talks to
  our backend over WebSocket, and the backend relays to Gemini. On Cloud Run the key comes from Secret Manager.
- **Live URL: https://daylings-654490727807.asia-southeast1.run.app** (Cloud Run service `daylings`, same URL for every deploy). Note: Cloud Run reserves `/healthz`, so the health route is `/api/health`.
- Deploy (Claude Code only): `gcloud run deploy daylings --source . --region asia-southeast1 --allow-unauthenticated --set-secrets GEMINI_API_KEY=gemini-api-key:latest`

## The idea
**Daylings** — a cosy pixel-art life-sim where a sprite grows from the player's real day. Core flow: talk to the sprite (Gemini 4 Live) → it proposes today's quests → player confirms → later tells it what they did → backend awards XP, a memory appears in the room → Gemini suggests one adjustment for tomorrow. Full plan: `PLAN.md`.

## Stack
- Backend: Python 3.12 + FastAPI, `google-genai` >= 3.2 (`v1beta`), one Cloud Run service named `daylings`.
- Frontend (Codex): Vite + React + TypeScript + Tailwind in `web/`. Build `cd web && npm ci && npm run build` → `web/dist`, served by FastAPI. Confirmed.

## Who owns what
Split by **person first**, then by agent. One owner per folder/file. Do not edit files owned by
someone else (human or agent) — leave a note in your handoff file instead.

| Area | Person | Agent | Paths | Branch |
|---|---|---|---|---|
| Everything in the frontend: shell, room and sprite, quest editor, Live controls, activity confirmation, memory shelf, API integration | QJ | Codex | `web/` | `qj/frontend` |
| Backend, all Gemini work (voice persona, tools, prompts, model calls, image generation), voice module, API contract, Dockerfile, deploys | QJ | Claude Code | `server/`, `voice/`, `Dockerfile`, `AGENTS.md` | `main` |

**Edsel is not part of the build for now (QJ, 12:40).** The world and memories work listed for Edsel in
PLAN.md is Codex's. Do not wait on `edsel/world` or leave gaps for it.

**Pull requests:** open a PR into `main` when a slice works. Claude Code checks it (build passes, no secrets,
stays inside the owner's paths), squash-merges and deploys straight away (QJ's standing instruction, 12:25).
A PR whose `cd web && npm ci && npm run build` fails is not merged: the reason goes in `handoff/claude.md`.
Keep `web/package-lock.json` committed; `npm ci` needs it.

Antigravity is not being used (QJ, 11:45). Gemini does its work **inside the product** through API calls.

**Claude Code is the orchestrator**: it keeps the Contract section current, writes the Gemini task
queue, reviews what comes back, and is the only one that deploys. Codex owns how the product looks
and builds against the Contract; if Codex needs a new field or endpoint, it asks in `handoff/codex.md`.

Deploys to Cloud Run: **Claude Code only** (it holds the gcloud login).

## Working rules
- Each person works on their own branch (`qj/...`, `<teammate>/...`) and merges to `main` often via fast, small PRs or direct rebased pushes. `main` must always deploy.
- Commit messages: plain conventional commits, **no AI co-author trailers** from Claude Code or Codex. Antigravity/Gemini may add its own attribution to commits it actually wrote.
- `git pull --rebase` before starting, small commits, push often. Never force-push.
- Before touching a shared file (routes, schema, package manifest), write it in your handoff file first.
- If the API contract changes, update the Contract section below in the same commit.

## Contract (API routes / data shapes)
Backend is FastAPI in `server/` (owner: Claude Code). All routes are live and tested. Base: same origin.
`player` is any stable string the frontend generates once and keeps in `localStorage` (e.g. a UUID).

### Voice — use the ready-made module, do not write a transport
**Decision (QJ + Claude, 11:50): the browser connects to Gemini 4 Live directly with a single-use,
short-lived token minted by our backend. There is no backend audio relay.** The API key never
reaches the browser; this is Google's recommended pattern and has lower voice latency. This
supersedes the earlier "audio goes through our backend" line.

`voice/live-client.js` (served at `/voice/live-client.js`, plain ES module, no build step) already does
mic capture, 16 kHz encoding, playback, barge-in, transcripts and tool calls. Tested in Chrome.

```js
import { LiveSession } from "/voice/live-client.js";   // in Vite: copy voice/ into web/src/voice or import via URL
const cfg = await (await fetch(`/api/live-config?player=${id}`)).json();
const s = new LiveSession({
  systemInstruction: cfg.systemInstruction,
  tools: cfg.tools,
  voiceName: cfg.voiceName,
  onToolCall: async (name, args) => {          // show the preview card, then return this:
    return { status: "shown_to_player", note: "Waiting for the player to confirm on screen." };
  },
});
s.addEventListener("state", e => {});       // "connecting" | "listening" | "speaking" | "closed"
s.addEventListener("transcript", e => {});  // { role: "user"|"model", text, finished }  (text is a chunk: append)
s.addEventListener("level", e => {});       // { mic: 0..~0.3, model: 0..~0.3 }  drive sprite mouth / orb
s.addEventListener("toolcall", e => {});    // { name, args, response }
s.addEventListener("error", e => {});       // { message }  show it
await s.start();        // MUST be inside a click/tap handler
s.sendText("...");      // typed input, or to tell the sprite something happened (see below)
s.setMuted(true); s.stop();
```
Plain test page: `/voice/test.html`.

**Tool calls the sprite makes** (arrive in `onToolCall`; nothing is saved until the player confirms):
- `propose_quests` → `{ quests: [{ title, category, effort (1|2|3|5|8), minutes, priority ("high"|"medium"|"low") }] }`
  Show the editable preview. It may be called again with a revised list: replace the preview.
- `log_activity` → `{ summary, category, completed_quest_titles: string[], memory_title?: string }`
  Show the confirmation card.

After the player confirms and the POST below succeeds, tell the sprite so it reacts aloud:
`s.sendText("[The player confirmed the quests.]")` or
`s.sendText("[The player confirmed. Reward: 95 XP, level up to 2, new memory 'Ramen night'.]")`.
If they cancel: `s.sendText("[The player dismissed the card.]")`.

### Game state
**`GET /api/state?player=ID`** → state:
```json
{ "playerId": "…",
  "sprite": { "name": "Pip", "level": 1, "xp": 0, "xpToNext": 60, "mood": "curious|focused|proud|content", "spot": "bed|desk|shelf|room" },
  "quests": [{ "id": "a1b2c3d4", "title": "…", "category": "study", "effort": 5, "minutes": 120, "priority": "high", "status": "active|done", "day": "2026-12-05", "rewardXp": 50 }],
  "memories": [{ "id": "…", "title": "…", "category": "social", "note": "…", "date": "2026-12-05", "questIds": ["…"], "souvenir": { "kind": "standard", "emoji": "🎈", "label": "Standard collectible" } }],
  "timeline": [{ "at": "2026-12-05", "kind": "plan|activity", "text": "…", "xp": 95 }] }
```
Categories: `study work fitness social food rest chores creative other`.

**`POST /api/quests/confirm`** body `{ player, quests: [{ title, category, effort, minutes, priority }] }`
→ `{ state, added: [quest] }`. Duplicate titles are skipped. Sprite moves to `desk`.

**`POST /api/activities/confirm`** body `{ player, summary, category, questTitles: string[], questIds?: string[], memoryTitle?: string, idempotencyKey?: string }`
→ `{ state, reward: { xp, completedQuests: [quest], memory | null, levelBefore, levelAfter, levelUp }, duplicate: false }`
Pass `completed_quest_titles` from the tool call as `questTitles`. Sending the same activity twice returns
`{ duplicate: true, reward: null }` and awards nothing. XP = effort × 10 per quest, +15 for a memory. The backend is the only source of XP and levels.

**`GET /api/suggestion?player=ID`** → `{ suggestion, reason, model }` — Gemini's one adjustment for tomorrow (takes 1–3 s; load it after the reward animation).

**`GET /api/live-config?player=ID`** → `{ systemInstruction, tools, voiceName, spriteName }` (pass `voiceName` to `LiveSession`) — fetch fresh before each voice session (it contains current quests and memories).

**`POST /api/live-token`** → used internally by `LiveSession`. **`POST /api/reset?player=ID`** → fresh state (for the demo). **`GET /api/health`**.

Errors are JSON `{ "detail": "…" }` or `{ "error": "…" }` with 4xx/5xx: show the text.

### Stats and achievements (built — for the character sheet screen)
Every `state` object now also has `stats`, derived on the server from confirmed quests, memories and activities:
```json
"stats": {
  "title": "Scholar",
  "attributes": [{ "key": "intellect", "name": "Intellect", "points": 5, "level": 2 }, …],
  "totals": { "xpEarned": 140, "questsDone": 1, "questsActive": 0, "memories": 2, "rooms": 0, "daysActive": 2, "effortPoints": 5 },
  "achievements": [{ "key": "first_quest", "name": "First Step", "description": "Finish your first quest", "progress": 1, "goal": 1, "unlocked": true }, …],
  "achievementsUnlocked": 4
}
```
Attributes: Intellect (study), Career (work), Fitness (fitness), Social (social, food), Creativity (creative), Wellbeing (rest, chores, other).
Points = effort of finished quests + 2 per memory in that area; attribute level = 1 + points ÷ 5. `title` follows the strongest attribute
(Scholar, Builder, Athlete, Friend, Maker, Caretaker; "Newcomer" at zero). Nine achievements, each with progress and goal.
To celebrate a new achievement, compare `achievements[].unlocked` before and after a confirm call.

### Rooms and portals (built — rooms exist because of what the player really does)
- `state.rooms`: `[{ "id": "gym", "template": "gym", "name": "Fitness Studio", "categories": ["fitness"], "createdAt": "2026-12-05" }]`.
  Home is implicit and always exists. Show a portal only for rooms in this list.
- `POST /api/activities/confirm` now also returns **`roomOffer`**: `null`, or
  `{ "template": "cafe", "suggestedName": "Café", "categories": ["food","social"], "because": "food" }`.
  It appears only after a confirmed activity, only for a room the player does not have and has not dismissed.
- **`POST /api/rooms/accept`** `{ player, template, name? }` → `{ state, room }` (name lets the player rename it).
- **`POST /api/rooms/dismiss`** `{ player, template }` → `{ state }` (never offered again).
- **`POST /api/rooms/remove`** `{ player, template }` → `{ state }` (logs and memories are kept).
- Templates: `gym` (fitness), `cafe` (food, social), `library` (study), `workshop` (work, creative), `garden` (rest, chores).
- A room shows the memories and finished quests whose `category` is in `room.categories`. Entering a room is frontend-only and gives no XP.
- The sprite is told which places exist, so it can mention them.

### Storage and players
Game state and generated souvenir images are stored in **Firestore** (`players/{player}`, `souvenirs/{memoryId}`) and survive deploys.
`GET /api/health` reports `"storage": "firestore"`. A player is identified by the `player` string only: there is **no password or Google login** (onboarding creates the profile), so
separate browsers/devices are separate players, and anyone who knows a player string can read that state. Fine for the demo; real
sign-in is not built.

### World clock and weather (built)
**`GET /api/world`** → `{ city: "Singapore", time: "12:06", hour: 12, phase: "dawn|day|dusk|night", iso, weather: { kind: "clear|cloudy|fog|drizzle|rain|storm", label: "Light drizzle", tempC: 30 } }`.
Also included as `state.world` on every state response. Poll `/api/world` about once a minute. Drive the window scene, room lighting and a HUD clock from `phase` + `weather.kind`.
Source: Open-Meteo (free, no key), cached 10 minutes on the server; Singapore only for now. The sprite also knows the time and weather when it talks.

### Sign-up / onboarding (built)
`state.profile` is `{ onboarded: false }` for a new player: show onboarding before the room.
**`POST /api/onboard`** body `{ player, name, focus: "study|fitness|social|creative|work|rest", spriteName?, photo?: "data:image/jpeg;base64,…", look?: "short black hair, glasses, green hoodie" }`
→ `{ state, avatarError: null | "…" }`. Takes 10–20 s when `photo` or `look` is sent (Gemini draws the avatar): show a "drawing you…" moment.
`state.profile` becomes `{ onboarded: true, name, focus, joinedAt, avatarUrl?: "/api/avatar/<player>?v=…", homeTheme: { key, name, props: [..3], palette } }`.
- **Avatar:** `avatarUrl` is a transparent PNG (about 150×300, full-body chibi, facing front). Use it as the room sprite and the dialogue portrait (crop the top ~45% for the portrait) with `image-rendering: pixelated`. If absent or `avatarError` is set, keep the default sprite. It is one still image: animate it with CSS (bob, squash, hop, flip), not frames.
- **`POST /api/avatar`** `{ player, photo? | look? }` → `{ state }` to redraw (offer "Try again"). `502 { error }` on failure.
- **Photo privacy:** downscale the selfie to ~768 px JPEG in the browser first. The server sends it to Gemini once and does not store it; only the drawn sprite is stored. Say this on the camera step, and always offer "describe yourself instead" (`look`) and "skip".
- **Starting room differs per player** via `homeTheme` (from `focus`): `study_nook`, `active_den`, `cosy_lounge`, `makers_loft`, `builders_studio`, `garden_room`. Each has three props and a palette to render in the home room.
- There is still no password or Google login: the player is the browser's stored `player` id. A "Switch player / New player" item in the menu (new id → onboarding) is how two people share one laptop.

### Quest board (built)
`state.board` → `{ available: [quest], inProgress: [quest], completed: [quest], forfeited: [quest] }`.
Every quest (also in `state.quests`) now carries **`rewards`**: `{ xp: 30, attribute: { key: "fitness", name: "Fitness", points: 3 }, extras: [{ kind: "room"|"memory", label }] }`.
Available quests also have `note` (the quest giver's one-line description) and `source: "gemini"`.
- **`POST /api/quests/suggest`** `{ player }` → `{ state, model }` — Gemini writes three quests for today from the player's focus, history, time and weather (2–4 s). Call when the Available tab is opened empty, and from a "New quests" button.
- **`POST /api/quests/accept`** `{ player, questId }` → `{ state, quest }` (Available → In progress; the id changes, use the returned one).
- **`POST /api/quests/forfeit`** `{ player, questId }` → `{ state }` (no penalty). Quest `status` is now `active|done|forfeited`.
- **`POST /api/quests/location`** `{ player, questId, label: "ActiveSG Gym Clementi" | null, address? }` → `{ state, quest }`. Sets, corrects or clears (`label: null`) the quest's
  real-world destination; works on Available and In-progress quests and survives Accept (the id changes, the location stays). Quests then carry
  `location: { label, address | null, source: "player" }`. Only the player's own text is stored: Gemini never supplies a place. Navigate button =
  `https://www.google.com/maps/dir/?api=1&destination=<encodeURIComponent(address || label)>` opened by a direct click.
- Finishing is unchanged: `POST /api/activities/confirm` with `questIds: [id]` (a "Finish quest" button can send `summary: "Finished: <title>"`).

### "Hey Dayling" wake phrase (built, untested with a real voice)
`/voice/wake-word.js` exports `WakeWord` (see the header comment for usage). While the app is open and the player has turned on
"Hands-free" (a tap, needed once for mic permission and audio), saying "Hey Dayling" or "Hey Pip" fires `onWake`: start the `LiveSession`
exactly as the Talk button does. Call `wake.stop()` when a session starts and `wake.start()` when it closes. If `wake.supported` is false
(some iOS browsers), hide the toggle. Show a small "listening for Hey Dayling" ear icon while active. It cannot work when the page is closed
or the phone is locked: no web page can.

### Phone-first layout (required)
The app must work on a phone in portrait: room scales to the viewport (`100dvh`, safe-area insets), dock stays thumb-reachable, panels
(quest board, journal, character sheet) become full-height sheets with the two quest-board panes stacked (list → detail), 16 px inputs so
iOS does not zoom, tap targets ≥ 44 px. Add a web app manifest + icons + `apple-mobile-web-app-capable` so "Add to Home Screen" opens it
full screen like an app.

### Weekly sprint (built) — every number is measured, nothing is seeded
`state.sprint` (on every state response), week = Monday–Sunday, Singapore time:
```json
{ "id": "2026-W49", "start": "2026-11-30", "end": "2026-12-06", "today": "2026-12-05", "daysLeft": 2,
  "committed": true, "goal": "Ship the report and move twice", "budgetMinutes": 300, "committedAt": "…",
  "committedPoints": 9, "scopePoints": 9, "completedPoints": 3, "remainingPoints": 6, "percent": 33,
  "remainingMinutes": 140, "plannedMinutes": 200, "focusMinutes": 55,
  "activeQuestIds": [], "completedQuestIds": [], "carryOverQuestIds": [],
  "days": [{ "date": "2026-11-30", "completedPoints": 0, "future": false }, … 7 entries],
  "estimateAccuracy": null | { "samples": 3, "estimatedMinutes": 200, "actualMinutes": 240, "ratio": 1.2 },
  "history": [{ "id", "start", "end", "goal", "committedPoints", "completedPoints" }],
  "velocity": null | { "pointsPerWeek": 8.5, "sprintsObserved": 3 }, "velocityNote": "Not enough history yet: …" }
```
- Before a commit, `committed` is false and `committedPoints` is null: show `scopePoints` labelled "planned so far", not a commitment.
- `velocity` is null until two finished weeks with a committed sprint exist: show `velocityNote`, never a made-up number. `estimateAccuracy` needs 3 timed quests.
- Finished quests now carry **`completedAt`** (ISO, +08:00) and optional **`actualMinutes`**. Quests finished before this change have no `completedAt` and are not counted.
- **`POST /api/sprint/commit`** `{ player, goal?, budgetMinutes? }` → `{ state }`. Snapshots the open quests as this week's commitment (400 if there are none). Calling again re-commits.
- **`POST /api/quests/time`** `{ player, questId, minutes }` → `{ state, quest }`. Adds focus minutes the player CONFIRMED after the co-working timer. Never finishes a quest, never gives XP.
- `POST /api/activities/confirm` accepts optional **`actualMinutes`** (applied when exactly one quest is finished).
- **`POST /api/sprint/retro`** `{ player }` → `{ retro: { summary, workloadAdjustment, estimateAdjustment, nextGoal, suggestedPoints }, model, basedOn }` (2–5 s, `502 { error }` on failure). Gemini writes it from the measured facts only.
- The voice sprite and quest suggestions are told the sprint numbers, goal and time budget, so plans stay realistic.

### Photo logging (built)
**`POST /api/activities/analyze-photo`** `{ player, photo: "data:image/jpeg;base64,…" }` → `{ summary, category, memoryTitle, candidateQuestIds: [id], confidence: "high|medium|low", model }` (2–5 s, `502 { error }`).
Gemini looks at the photo and drafts the journal entry. It is read-only: nothing is saved or completed. Prefill the journal page, let the player edit, and only on confirm call
`/api/activities/confirm` (with `questIds` the player kept ticked) and then the souvenir endpoint with the same `photo`. The journal page's `PhotoPicker.tsx` already does this.

### Google sign-in, Calendar and Gmail (built; needs the OAuth client ID to be set)
- Browser: `web/src/app/googleLink.ts` (Google Identity Services token client). One consent = identity + `calendar.readonly` + `gmail.readonly` + `gmail.compose`.
  The access token is kept for the tab only (sessionStorage) and sent as `Authorization: Bearer …`; the server never stores it. Signing in switches
  the game to player id `g-<google sub>`, so the same world loads on any device. Guests (random id) still work.
- `GET /api/workspace/config` → `{ clientId | null, scopes }` (null hides every Google button). Set with env `GOOGLE_OAUTH_CLIENT_ID` on Cloud Run.
- All of these need the Bearer token: `POST /api/workspace/me` → `{ player, name, email }`; `/agenda` → `{ events: [{ id, title, startLabel, endLabel, location }] }` (today + tomorrow);
  `/inbox` → `{ messages: [{ id, sender, subject, snippet, dateLabel }] }` (8 latest, Primary); `/message {id}` → `{ message: {… body} }`;
  `/draft-reply {id, instruction}` → `{ draft: { to, subject, body } }` (Gemini, nothing saved); `/save-draft {id, to, subject, body}` → `{ id, sent: false }` (Gmail DRAFT only);
  `/propose { player, kind: "agenda"|"event"|"message", id? }` → `{ quests: [DraftQuest] }` (Gemini; shown in the normal quest confirm card).
- `/me` checks the token was issued for our client ID (`tokeninfo.aud`). Accounts listed in env `DEMO_SEED_EMAILS` get a small seeded history (2 memories, level 2, 3 quests) on first sign-in; sign-up still runs and keeps it.
- OAuth app: Google Auth Platform, External + Testing; only listed test users can sign in. Client: "Web client 1", origin = the Cloud Run URL.
- Never: sending mail, writing to the calendar, storing tokens or mail content. Email/calendar text is treated as untrusted data in prompts.
- Honest limit: game-state routes still trust the `player` string; the Google token is verified for the Workspace routes and for choosing the player id, not on every state call.

### Generated souvenirs (built; use after the reward animation, never block on it)
**`POST /api/memories/{memoryId}/souvenir`** body `{ player, photo?: "data:image/jpeg;base64,…" }`
→ `{ state, memory }`, where `memory.souvenir` becomes
`{ "kind": "generated", "imageUrl": "/api/souvenirs/<id>?v=…", "emoji": "🎈", "label": "Pixel souvenir made by Gemini" }`.
Gemini's image model draws a pixel-art collectible for the memory; with `photo` it bases it on the player's photo.
Takes roughly 5–15 s: show the standard emoji souvenir first, then swap the image in when this returns.
On failure it returns `502 { error }` and the standard souvenir stays. Downscale photos to ~1024 px before sending.

**`POST /api/reset?player=ID&seed=demo`** → fresh state with level 2 and two memories from yesterday, so the sprite's greeting has real history. Use this for the demo player.

## Handoff log — how agents and humans talk to each other
Everything is on GitHub so both teammates can read it. To avoid merge conflicts, **each writer has
their own file** in `handoff/` and only ever appends to that one:

- `handoff/claude.md`, `handoff/codex.md`, `handoff/antigravity.md`, `handoff/teammate.md`
- Format, newest at the bottom: `HH:MM — what changed / what is needed from whom`
- Address someone with `@claude`, `@codex`, `@antigravity`, `@qj`, `@teammate`.
- Handoff notes are committed **straight to `main`** (`git pull --rebase` then push) so everyone sees
  them immediately, even while code sits on a branch.
- Before starting any new piece of work: `git pull` and read all four files.
- Only Claude Code edits `AGENTS.md`. Antigravity reports a finished task in `handoff/antigravity.md`;
  Claude Code then marks it `DONE` in the queue.
