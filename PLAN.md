# Daylings — shared product and build plan

**Live your life. Grow your world.** One-day JustBuildLah hackathon · QJ + Edsel · 5 December 2026 · deploy by 3:00pm SGT, submission closes 4:00pm SGT. Read [AGENTS.md](AGENTS.md) for the authoritative API contract, file ownership and working rules; this plan explains what we are building and why.

## Idea and audience
Daylings is a cosy pixel-art life simulation for students and busy young adults. A little companion lives in a room that grows from the player's real experiences. Instead of grinding in-game chores, the player lives their actual life: studying, working, resting, exercising and spending time with friends. Gemini turns natural conversations into achievable daily quests, understands activity logs and uses recent history to improve future plans. The emotional hook is a living companion and a room of personal memories, not a chatbot or a generic habit tracker.

## One core user flow — three-minute demo
1. **Meet your Dayling (0:00–0:30).** Open a warm, animated room with a sprite, XP/level, daily quests and a memory shelf. Tap Talk. The sprite responds in its native Gemini 4 Live voice; mouth/body react to real audio.
2. **Morning standup (0:30–1:15).** Say “I need to finish my assignment, go to the gym and have dinner with friends.” Gemini asks a useful follow-up and calls `propose_quests`: relative effort (1/2/3/5/8), separate estimated minutes, category and priority. Show an editable preview; player confirms via backend. The sprite acknowledges aloud and moves to its desk.
3. **Log your life (1:15–2:00).** Say “I finished my assignment and had ramen with friends.” Gemini calls `log_activity`, matching completed quests and proposing a memory. Review/edit and confirm. No silent write or unverified reward.
4. **Watch the world grow (2:00–2:40).** Backend awards effort × 10 XP per completed quest and +15 XP per memory, deduplicates submissions and returns authoritative state. Animate the sprite celebrating, XP/level change, completed quests and a new standard souvenir on the shelf. Send confirmed result to Live so the sprite celebrates aloud.
5. **Tomorrow (2:40–3:00).** Show one Gemini-generated suggestion informed by recent activity history. End on the living room. Use a resettable demo player; no simulated AI claims.

## Screens and visual direction
- **Home / room:** cosy warm pixel art, sage/cream/wood palette, expressive sprite (idle, listening, speaking, celebrating), desk, bed, furniture and memory shelf. Room is the hero; quest panel and XP are secondary. Responsive desktop/mobile.
- **Live conversation:** obvious Talk, connecting/listening/speaking state, mute, stop, errors and optional transcript; no conventional chat-first UI.
- **Quest preview:** editable task list, effort points, estimated duration, priority, confirm/cancel.
- **Activity preview and reward:** editable log, matched quests, optional memory, confirm/cancel; XP burst/level-up and collectible appearance after success.
- **Memory shelf and tomorrow:** souvenirs and details, private by default; one useful personalised adjustment.

## Team split and integration
| Owner | Dedicated deliverable | Branch / paths |
|---|---|---|
| **QJ / Codex** | Overall product design and frontend shell, initial pixel-art reference and sprite, Live UI, native audio-driven animation, quest/activity confirmation, API integration and final assembly. | `qj/frontend`; currently owns `web/` per AGENTS.md. |
| **QJ / Claude Code** | All backend and Gemini integrations: voice persona/tools, game-state storage, deterministic rewards, suggestions, API contract, Dockerfile and Cloud Run deployment. | QJ backend branch; `server/`, `voice/`, `Dockerfile`, `AGENTS.md`. |
| **Edsel / own agents** | Own the final living world and memory experience: improved room artwork and sprites/animations, furniture, memory shelf/collectible presentation, XP/level visuals and memory-detail UI. Build a standalone visual module against mock props so QJ can integrate without waiting. Stretch: photo logging UI, friend-room visits. | Proposed `edsel/world`, `web/src/features/world/`, `web/src/features/memories/`, `web/public/daylings/` — **Claude must ratify these exceptions to QJ's current web ownership in AGENTS.md before Edsel edits them.** Until then design assets/module locally without editing shared repo paths. |

QJ sets shared styling, renders Edsel's module and owns state/requests. Proposed component boundary: props for sprite (name, level, xp, xpToNext, mood, spot), voice state and audio level, celebration event and memories; callbacks for user actions. Edsel does not duplicate API calls or award XP. No one edits another owner's files. Append to own handoff file on main (`handoff/codex.md`, `handoff/claude.md`, `handoff/teammate.md`); Claude updates AGENTS.md. Antigravity is not being used per latest brief.

## Gemini and stack
**P0 Gemini 4 Live** is the character's actual voice and reasoning engine. Use the tested `LiveSession` from `/voice/live-client.js` and fresh `GET /api/live-config?player=ID`. The approved contract uses a short-lived single-use token from our backend, then a direct browser-to-Gemini connection; the API key stays server-side in Secret Manager. No separate TTS, no new WebSocket transport. Drive animation from state/level events; stop any previous session before opening another. Tool previews are not writes: confirm via `POST /api/quests/confirm` or `POST /api/activities/confirm`, update from returned state, then send outcome text to the sprite. Use `GET /api/state` on load, `GET /api/suggestion` after reward, and `POST /api/reset` for demos. AGENTS.md contains exact schemas.

Frontend: Vite + React + TypeScript + Tailwind/custom CSS; lightweight SVG/CSS or canvas animation. FastAPI/Python backend serves `web/dist`; build `cd web && npm ci && npm run build`. Stable localStorage player ID. Claude handles deployment and all Gemini API work. No secrets committed.

**Stretch only after P0 works on Cloud Run:** photo/receipt understanding, Nano Banana personalised pixel-art souvenirs, visit friends' rooms, shared quests and illustrated weekly life recaps. These are the future vision, not demo dependencies; currently the backend supports standard souvenirs. Integrate early, test voice, confirmation, duplicate prevention, reward, refresh and reset; record a ≤3-minute demo and submit before 4pm SGT.
