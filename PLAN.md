# Daylings — one-day hackathon plan

**Live your life. Grow your world.** A cosy miniature life simulation for students and busy young adults. Real experiences grow a living sprite and room; Gemini learns from voluntarily logged activities and helps plan realistic days. The product is a living, personalised world, not a habit tracker or chatbot.

## One core flow (three-minute demo)

1. **Meet your Dayling.** Open the animated pixel-art room, daily sprint and XP. Tap Talk; the companion greets you in its own expressive voice via Gemini 4 Live.
2. **Plan today's adventure.** Say “I need to finish my assignment, go gym and have dinner with friends.” Gemini asks a follow-up, proposes quests, relative effort points (1/2/3/5/8), separate duration estimates and priorities. Review and confirm; the sprite speaks and moves to its desk.
3. **Log real life.** Say “I finished my assignment and had ramen with friends”; optionally attach a meal photo. Gemini understands the audio/image, matches the quest and proposes a social memory. Confirm; the backend deduplicates records and computes rewards.
4. **See the world change.** Sprite celebrates, XP increases and a memory appears on its shelf. Nano Banana generates a personalised souvenir if available; otherwise use a labelled standard collectible. Gemini suggests one realistic adjustment for tomorrow from recent history.

## Screens and parallel ownership (QJ + Edsel)

| Person | P0 deliverables | Proposed exclusive paths |
|---|---|---|
| **QJ — intelligence and core experience** | App shell, daily sprint/quest editor, Live controls, microphone and spoken audio playback, activity confirmation, integration. QJ Claude owns all backend, Gemini calls, game-state persistence, rewards, contract and Cloud Run deploy. QJ Antigravity handles only assigned Gemini tasks. | QJ Codex: `web/src/app/`, `web/src/features/live/`, `web/src/features/quests/`, `web/src/shared/`, root frontend config/entrypoint. QJ Claude: `server/` and deployment files (except explicitly delegated tasks). |
| **Edsel — living world and memories** | Pixel-art room and animated sprite (idle/listening/talking/celebrating), furniture, collectible shelf, XP/level display, photo picker and souvenir/memory detail. Supply sample assets and mock preview independently. Stretch: friend-room visits and extra decorations. | Edsel's agents: `web/src/features/world/`, `web/src/features/memories/`, `web/public/daylings/`. Branch `edsel/world`. No backend or shared-file edits. |

QJ Codex sets the visual direction and app shell; Edsel implements its world module against agreed props (sprite state, XP, level, collectibles, callbacks for photo/log selection). QJ renders the module; Edsel never calls Gemini directly. Both teams ask Claude for API changes via their own handoff files. Claude must ratify these proposed paths in AGENTS.md before coding; until then, use isolated mocks. QJ branch `qj/frontend`; Edsel appends to `handoff/teammate.md`.

## Gemini and implementation

**Gemini 4 Live is P0 and must be audibly two-way:** configure one tested cheerful native voice server-side (preset ID to be verified by Claude), concise character persona, mic → backend WebSocket → Gemini; stream the model's 24 kHz audio back to the browser, play it immediately, support interruption/mute/end, and drive sprite mouth/talking animations from actual playback. No extra TTS required. Claude owns session/tools, fallback to Gemini 3.8 Live, structured sprint/activity results and optional Nano Banana image generation. History is stored by the app; rewards are deterministic. Current direct ephemeral-token contract conflicts with the relay requirement: Claude resolves it first. No browser Gemini calls or keys.

**Stack:** Vite + React + TypeScript + Tailwind; lightweight CSS/canvas sprite animation, Phaser only if needed; Web Audio API/AudioWorklet; FastAPI serves static `web/dist`. Build: `cd web && npm ci && npm run build`. Integrate early, freeze for 3pm SGT deployment and 4pm submission; friend visits are not demo dependencies. Private logs by default. No app code until QJ approves.
