# Daylings — full product vision and hackathon build plan

**Live your life. Grow your world.** JustBuildLah · 5 December 2026 · QJ (Edsel may join later) · deploy by 3:00pm SGT, submission closes 4:00pm SGT.

[AGENTS.md](AGENTS.md) is authoritative for API schemas, ownership, security and deployment. This is the full product plan, not merely the demo script. QJ wants to build as much of the original vision as possible today. P0 is the non-negotiable working loop; P1 is today's ambitious feature queue; P2 is the remaining product roadmap. Do not mistake a planned feature for an implemented one.

## 1. Idea and audience
Daylings is a cosy life simulation for students, young adults and busy people. Think a little Animal Crossing/Tamagotchi-inspired world combined with personal Scrum and a multimodal life journal. Instead of grinding virtual chores, you study, work, rest, exercise, cook, travel and spend time with friends. Your real experiences grow your character, decorate its home and create a collection of memories.

People want personal AI that understands them but don't want to constantly feed it context. Daylings makes logging rewarding. Gemini interprets those voluntary logs, learns patterns and helps plan better days. The living character and personalised world are the product, not a chatbot or a generic habit tracker.

**Loop:** live → tell/show Pip → Gemini interprets → player confirms → server records and awards → sprite and room grow → Gemini uses history to improve tomorrow → repeat.

## 2. Full feature catalogue and today's priorities

| Feature | Product behaviour | Priority / known backend readiness |
|---|---|---|
| Living companion | Cute human chibi RPG avatar in a pixel-art room (default is a miniature person, not an animal); idle, blink, walk, listen, speak, celebrate, sleep, study, cook, water plants. React to time of day, focus mode, voice playback and real activity. | P0 idle/listen/speak/celebrate/position; P1 richer animations and day/night. |
| Gemini 4 Live | Native two-way expressive voice, natural interruptions, daily standup, logging, bedtime reflection. Character has personality, current room/game context and recent memories. No separate TTS. | P0 LiveSession and config/tool endpoints built by Claude. |
| Personal Scrum | Natural-language daily tasks, backlog, editable Fibonacci effort points 1/2/3/5/8, separate minutes, priority, completion criteria, daily/weekly sprint planning, carry-over. | P0 plan/confirm/complete built; P1 backlog, sprint history, actual duration and editing. |
| Multimodal life journal | Text/voice logs, photos of meals, receipts, notes, workouts and places; Gemini extracts suggested activities, categories, dates, optional amounts and task matches for confirmation. Unplanned activities count too. | P0 voice/text activity confirmation built; P1 image/receipt interpretation needs Claude endpoint. |
| XP and balanced life | Server-authoritative level/XP, reward completion and moments beyond work. Categories study/work/fitness/social/food/rest/chores/creative/other. No punishment for missed days. | P0 XP built (effort ×10 +15 for named memory); P1 reward non-quest routine logs, category stats and fair limits. |
| Character growth | Attributes for learning, career, fitness, social, creativity, wellbeing; evolving titles such as Scholar, Builder, Explorer; selectable human appearance, outfits, character classes and cosmetic unlocks. | P1 derived activity-category stats, visible level unlocks; server-owned inventory/title/customisation needed for real persistence. |
| Coins and shop | Earn limited coins for confirmed real activities; buy furniture, plants, clothes, pets, decorations; expand room. No spend-to-progress or competitive pressure. | P1 server-owned wallet, inventory, purchase/equip if contract ready; P2 larger house/rooms. |
| Personal collectibles | Log ramen night, exam, hackathon, travel, birthday, etc.; Gemini image model/Nano Banana turns the experience or photo into a unique pixel-art souvenir. Display it in the room; click to read its story. | P1-high: Claude has built/tested souvenir endpoint with optional photo. Connect now, show standard emoji while generating, then replace. |
| Personal history | Timeline/calendar of quests, activities and memories; searchable memory details, date/category and optional expense data. | P1-high: existing timeline/memories fields support immediate real UI; semantic retrieval later. |
| Adaptive planning | Compare actual duration and completed effort with past estimates; use velocity, workload and preferred times to personalise future estimates. Daily suggestion, weekly retrospective, goal decomposition and recurring-habit discovery. | P0 contextual tomorrow suggestion built; P1 collect actual duration, retrospective/velocity and goal planning; no unsupported claim that estimates have learned. |
| Focus / co-work | Start a focus session for a quest, sprite studies/works alongside you. Timer tracks actual minutes, then offers a confirmation log. | P1 timer and sprite animation; save duration only once backend contract supports it. |
| Adventure Together | During a user-initiated session, show the sprite the world via camera/video; cooking, exploration, study guidance, real-world quests. | P1 photo capture first; P2 real-time camera/screen/video tool support requires model/contract validation. |
| Social world | Visit friends' rooms and sprites, send gifts, shared quests, shared collectibles after mutual confirmation, cooperative village/community island. | P1 simple opt-in shareable room link/read-only visit if Claude adds safe public-view contract; P2 invitations, multiplayer and community island. Private logs never exposed. |
| Life Replay | Daily narrated recap and weekly illustrated chapter of what the sprite experienced, based on actual confirmed memories. Collect chapters in a virtual bookshelf. | P1 text/voice recap from real timeline; P2 illustrated storybook and milestone videos. |
| Personal intelligence | Ask about past restaurants, friends, events, spending and activities; recommendations for study, social plans, travel, habits and schedules. | P1 use current state/history in Live; P2 semantic search, long-term history and grounding. |

## 3. Screens and game direction
- **Home / living room:** hero pixel-art environment, expressive sprite, natural lighting, desk/bed/shelf, XP, dialogue, Talk, daily progress. Cosy sage/cream/honey-wood palette. Game first, dashboard second.
- **Quest journal:** daily sprint, priorities, effort versus minutes, backlog, history, focus controls; edit Gemini proposals before saving.
- **Live interaction:** connecting/listening/speaking indicator, visible mic activity, mute/end, optional text/transcripts, editable tool cards. Animate mouth from real audio and move character to relevant furniture.
- **Activity capture:** quick text, voice or opt-in photo upload/camera; suggested category, completed quests and memory title; confirm/cancel; show reward/level-up and generated souvenir when ready.
- **Memory shelf / journal:** actual collectible thumbnails, loading/retry, details, original notes/date and timeline; filter/search; future calendar and illustrated scrapbook.
- **Character and room:** level, category activity stats, cosmetic unlocks, inventory, shop and decorations as their backend becomes available.
- **Insights:** personalised tomorrow advice, sprint velocity, estimated versus actual duration, weekly recap and goal progress; only chart measured data.
- **Friends:** opt-in public room, friend visits and shared quests when supported. No private journal data in public view.

## 4. Gemini capabilities (not a list of disconnected wrappers)
| Capability | Use in Daylings |
|---|---|
| Gemini 4 Live native audio | The sprite's own real-time expressive voice, morning standup, co-working and evening reflection. |
| Audio understanding | Voice journaling and extracting multiple activities from a natural conversation. |
| Vision / multimodal | Interpret food/receipts/screenshots/notes/workout photos, optional live camera where supported. |
| Thinking / structured outputs | Estimate and decompose tasks, classify logs, suggest plans and habits. |
| Function calling | Propose quests and activity cards; after explicit confirmation execute validated backend state changes. |
| Image generation (Nano Banana family; exact model chosen by Claude) | Real-photo-to-pixel souvenir, personalised sprites/outfits, furniture and illustrated chapters. |
| Long context / embeddings | Retrieve user-confirmed historical experiences, personal memory, adaptive estimates; storage and retrieval are app responsibilities. |
| Google Search / Maps grounding | Informed exploration quests or location-aware activities when available and useful; stretch. |
| Code execution / analysis | Retrospective calculations and trends when useful; deterministic metrics can be computed normally. |
| Speech generation / video generation | Optional narrated recaps or milestone videos; native Live already provides the main voice. |

Use only models and capabilities available to the project's credentials. Claude owns Gemini integration and validates model support. Prioritise a coherent gameplay loop instead of forcing every model into the three-minute demo.

## 5. Core demo (<=3 minutes)
1. **0:00–0:25:** Open a warm room with Pip, use seeded demo history if useful; tap Talk. Pip greets you using real stored history and audible Gemini 4 Live speech.
2. **0:25–1:10:** Say “I need to finish my assignment, go to the gym and have dinner with friends.” Gemini asks a follow-up, proposes editable quests/effort/duration/priority. Confirm. Pip speaks and moves to its desk.
3. **1:10–1:55:** Say “I finished my assignment and had ramen with friends.” Gemini matches quests and suggests a memory. Optionally attach a real meal photo for the souvenir. Confirm.
4. **1:55–2:35:** Backend awards real XP, deduplicates, returns authoritative state. Pip celebrates, level/room updates, standard souvenir appears immediately; generated pixel-art souvenir replaces it when returned. Never block the reward animation on image generation.
5. **2:35–3:00:** Show the shelf/history and one Gemini suggestion for tomorrow; optionally show another polished P1 feature if working. End on the living room. No mocked AI claims.

## 6. Parallel build queue (current decision: QJ only, two agents)

**Codex — all design and frontend (`web/`, `qj/frontend`):**
1. Complete and verify core shell, pixel art, Live integration, tool previews, state/reward and memory flow.
2. Connect the existing generated souvenir endpoint and optional compressed image attachment; image/detail/retry UI, seeded demo reset, history/timeline.
3. Add meaningful room animation, activity category stats, focus timer, character/memory views. Connect more P1 functionality as Claude publishes contracts; no fake persistent currency, friends or AI insights.
4. Integrate shop/room unlocks, adaptive planning and photo journal, then public friend visits as available. Polish and test desktop/mobile.

**Claude Code — backend, all Gemini calls, contracts and deploy (`server/`, `voice/`, Dockerfile, AGENTS.md):**
1. Review/merge/deploy the frontend core promptly once build passes. Existing tested Live, state, reward, suggestion and souvenir endpoints should be used now.
2. Next requested contracts, in order: image/receipt activity interpretation → actual duration, quest edits/backlog/weekly stats → routine activity rewards, category totals and coin/inventory/shop/equip → private-safe public room/visit. Consider text/voice recap and adaptive estimation using recorded data. Add small tested slices, publish precise request/response shapes in AGENTS.md, hand off to Codex.
3. Keep state limitations explicit (durable/multi-user persistence is needed for real daily use beyond demo); test duplicates, photo upload limits, privacy, failures, reset and deployment.

**Edsel:** no active assignment; may join later. **Antigravity:** not used. Both active agents coordinate through their own handoff files on main. Codex never edits Claude-owned paths or deploys. Claude keeps AGENTS.md authoritative.

## 7. Stack and technical constraints
Vite + React + TypeScript + custom CSS (Tailwind optional), SVG/CSS/canvas animation, FastAPI Python backend serves `web/dist`. Build `cd web && npm ci && npm run build`; lockfile committed. Use same-origin API and stable localStorage player UUID. Voice uses tested `/voice/live-client.js`: short-lived single-use token minted server-side, browser connects directly to Gemini with that token under the approved contract; never expose the permanent key. No new voice transport. Stop previous sessions and release mic. Render server-returned XP/state; never award currency in the browser. Exact schemas in AGENTS.md.

Existing contract: GET state/live-config/suggestion; POST quest/activity confirmation, reset (optional seed=demo), generated souvenir with optional photo data URL. Compress photo to ~1024px. Keep standard souvenir if generation fails. Image/receipt interpretation is distinct from souvenir generation and needs separate support. Any new feature requiring backend state waits for a tested contract; UI may be developed independently but clearly labelled until wired.

## 8. Delivery gates and principles
Deploy a complete P0 early, then add P1 in working increments; do not risk the deployed core for an unfinished extra. Freeze feature changes in time for 3pm SGT deployment, test end-to-end on Cloud Run, record <=3-minute demo, confirm public repo/license and submit before 4pm. Optional features can appear in demo only if working.

Reward meaningful real-life experiences, including rest and social time, without shame or compulsive streaks. Never treat a photo or voice as proof of completion: ask the player. Avoid storing bystander audio/photos without consent; no always-on recording. Private by default, opt-in sharing only. Do not use AI to judge a person's worth. The core differentiation is that real life grows a living world, while voluntarily logged data makes Gemini more useful.

---

## Design direction v2 — it is a game, not a web app (QJ, 13:20 — this overrides the "Screens" section above)

QJ's brief: *"I want this to feel like a game. Straight into the world: show your room, not a web-app layout. No slop. Animate everything."*

The current build works but reads as a dashboard: left sidebar nav, page header ("Good to see you, adventurer"), numbered section labels, cards in columns, a scrolling page with the room as one panel among several. Keep all the logic and API wiring; replace the layout.

### 1. The room is the screen
- The room fills the whole viewport (`100dvh`), no page scroll, no sidebar, no header, no footer, no cards around it. Opening the site drops you straight into Pip's room.
- Pixel art is scaled by whole numbers with `image-rendering: pixelated`; letterbox with the wall colour rather than stretching.
- Everything else is a **HUD drawn over the world**, like a game:
  - top-left: level badge + XP bar
  - top-right: small quest tracker (today's active quests, ticks off when done), collapsible
  - bottom: an RPG **dialogue box** with Pip's portrait; Pip's words appear here with a typewriter effect driven by the `transcript` events, and the player's words appear as a smaller line above it
  - bottom-centre: one big **Talk** button (the main action, like an interact button); mute and end are small buttons beside it only while a session is live
  - a small gear for Reset demo. Nothing else is permanently on screen.

### 2. The UI lives inside the world
- **Desk / laptop** = quests. When Gemini calls `propose_quests`, Pip walks to the desk and a **quest scroll** unrolls over the room with the editable quests and an "Accept quests" button. Clicking the desk any time opens the quest board.
- **Shelf** = memories. Souvenirs are objects sitting on the shelf in the room. A new memory **drops onto the shelf** and bounces; clicking an object opens its memory card. When the generated souvenir arrives (`POST /api/memories/{id}/souvenir`), the emoji object dissolves into the pixel-art image.
- **Bed** = tomorrow. After a reward, Pip yawns/walks to the bed and the Gemini suggestion appears as a thought bubble there.
- **Window** shows the real time of day (morning / afternoon / night palette).
- Hotspots get a soft outline and a one-word label on hover/focus; all are keyboard reachable buttons.
- Activity confirmation (`log_activity`) appears as a **polaroid/journal page** held up in the room, not a form modal. Same fields, same confirm call.

### 3. Pip is alive
- Pip **walks** between `sprite.spot` values (`bed`, `desk`, `shelf`, `room`) instead of teleporting; flip the sprite for direction.
- States: idle (breathing, occasional blink/head tilt), listening (leans in attentively, follows the mic `level`), speaking (mouth driven by the model `level`), thinking (while `connecting` or waiting on a tool), celebrating (jump + sparkles).
- Mood from `sprite.mood` changes the idle pose slightly.

### 4. Rewards feel like a game
- XP is never just a number changing: XP orbs fly from the confirmed quest to the XP bar, the bar fills, the number ticks up.
- Level up: brief full-screen flash, "LEVEL 2" banner, Pip jumps. Then it gets out of the way.
- Completed quests get stamped, not greyed out.

### 5. No-slop rules
- Remove: sidebar, promo card ("Small days. Big little adventures."), numbered labels ("01 / YOUR WORLD"), footer taglines, status chips, uppercase letter-spaced micro-labels, the two-column card grid.
- No gradients, glows, glass blur, drop-shadowed rounded cards, or emoji as icons in the HUD. Panels are flat with hard 2–3 px pixel borders, like game UI windows.
- Two typefaces only: one pixel font for HUD/labels/numbers, one very readable font for dialogue and long text. Keep the sage / cream / wood palette, limited to about 8 colours plus one accent for XP.
- Copy is in Pip's voice or plain game labels ("Accept quests", "Keep this memory"). No marketing lines, no explaining the AI.
- No chat-transcript view. The dialogue box shows the current line only.

### 6. Motion rules
- Every animation has a job (show where something went, confirm an action, show state). If it has none, cut it.
- Sprites use stepped frames (`steps()`); UI windows open in 120–200 ms; reward moments may take up to ~900 ms total. Nothing blocks input.
- Animate `transform` and `opacity` only. Typing and editing fields never animate.
- Everything is interruptible: starting to talk cancels a running celebration.
- Respect `prefers-reduced-motion`: keep state changes, drop travel and particles.

### 7. Scope and order (deploy freeze 3:00 pm, submit by 4:00 pm)
Do not break the working flow; ship in small PRs from fresh branches off `main`, Claude merges and deploys each one.
1. Full-viewport room + HUD (level/XP, quest tracker, dialogue box, Talk button). Remove the dashboard chrome. **This alone delivers most of the change.**
2. Quest scroll and journal page replacing the two modals; Pip walking between spots.
3. Reward sequence: XP orbs, level-up banner, souvenir dropping onto the shelf, generated souvenir swap-in.
4. Hotspots (desk, shelf, bed), window time of day, idle life.
Stop wherever 2:45 pm lands. A finished step 1–3 beats a half-done step 4.

**Done means:** on a laptop at 1440×900 and on a phone, the first thing you see is the room, there is no page to scroll, the demo script (talk → accept quests → log activity → reward → tomorrow) can be done without leaving the room, and nothing on screen looks like a form or a dashboard.

---

## Future expansion — unique Daylings and personal realms (QJ)

The fixed Pip/room is the first playable world, not a permanent restriction. Every player should eventually be able to create a unique companion and realm using Gemini's image generation. Preserve the game's shared style, but let players choose human hairstyles, skin tones, facial features, palette, clothing, interests and environment. Examples: a scholar in a forest cottage, a builder in an inventor's workshop, an explorer on a floating island, or a scientist in a space observatory. Animal companions can be optional pets, not the default player avatar.

**Generation pipeline (later, after the stable core):**
1. Ask for a short player-approved visual brief; optionally use consented memories and preferences as inspiration. Gemini produces a structured art specification (character silhouette, colours, outfit, realm theme, furniture).
2. Claude's server-side image pipeline generates a canonical character image and room art, with a fixed pixel-art grid, transparent character background and an approved reference. Separate the room into background, object sprites and interaction coordinates; never ask the generated image to define gameplay/collision logic.
3. Generate or derive a consistent animation atlas for idle/blink/listen/speak/walk/celebrate/sleep. Use the canonical reference, fixed frame dimensions and anchor, validate transparency and alignment, and fall back to the existing frames/rig if inconsistent. Use normal rendering/animation for movement and speech; do not call an image model on every frame.
4. Save approved assets with stable versioned IDs and reuse them; only regenerate when requested or after a milestone. Cache, limit generation rates and offer the original Pip world while the new art is being created. Never block play on a generation job.
5. Personal memories become individual souvenirs; cosmetic milestones can add objects, outfits and room expansions. Users may opt into sharing their visual realm with friends, not their private activity history.

**Asset library:** a separate Assets tab/workbench lets the team inspect the actual files shipped in the frontend build, play sprite animations, preview room/furniture references and inspect the current player's generated souvenirs. Automatically catalog media files at build; inline artwork requires an explicit exported reference. Later include each player's approved character, realm and generated furniture in the same library via a server-owned asset manifest. Keep this development/gallery screen outside the main room UI; a small Assets entry in settings is enough.

**Ownership:** Codex owns visuals, preview/editor and rendering. Claude owns generation requests, storage, validation, quotas and permissions. This is an explicit later expansion, not a dependency of today's demo or a claim of working procedural realm generation.

---

## World expansion — portals to the player's real life (QJ)

Home is the hub of the player's realm. Walk Pip through an in-world portal to another room representing a part of real life: Gym (fitness), Café (food/social), Library (study), Workshop (work/creative), Garden (rest/chores), and Adventure Island (travel/exploration). Each destination has its own scenery, interactable objects, related quests and personal souvenirs. Provide a visible return-home portal; preserve the same character, quest state and ongoing voice session when changing scenes. Room navigation is ordinary game logic, not a Gemini call.

**Two ways to travel:**
- Manually enter a portal to explore or begin an activity. A planned/ongoing activity is not a completed one. If the player says "I'm going to the gym", Gemini can suggest visiting the Gym and starting a workout/focus session. The player accepts; Pip travels and optionally performs a themed idle animation.
- After a confirmed activity, use the server-returned category/quest/memory to suggest a matching destination. "I just had ramen with friends" → Café, "I finished my workout" → Gym. Show XP only from the successful activity confirmation, then offer travel and place the earned collectible in the corresponding room. Never award XP merely for entering a portal.

**First shippable slice:** Home ↔ Gym and Home ↔ Café, using fixed reusable art, category mapping (fitness → gym, food/social → café), and existing confirmed memories/quests filtered by category. Show portals only for rooms the player accepts or explicitly creates; logging any activity remains available from Home. Optional cosmetic unlocks are based on server-confirmed progress. No new backend required for basic navigation or category-filtered displays; Claude must approve any new persisted room IDs, unlock rules or AI navigation tools. Existing home quest flow must remain usable. Travel is opt-in, cancellable, keyboard accessible, and does not restart the mic/session. Don't infer real-world location or track the user without explicit permission.

**Later:** Generate personalised realm artwork and new destination themes from approved interests/history; reuse fixed scene coordinates and animation atlas. Unlock destination decorations or expansions rather than requiring users to grind for access. Friend visits can open a consented friend's realm via a separate portal. A shared café can show only memories both players explicitly share. Each scene/portal asset is indexed by the Assets workbench.

**Implementation ownership:** Codex prepares standalone portal/destination art and frontend scene registry; Claude integrates/approves game-shell changes while its UI rewrite is active, and owns any additional Gemini/state contracts. Do not interrupt today's deployable core or make procedural realm generation a demo dependency.

---

## Avatar correction — human RPG character (QJ)

The original concept is a miniature human version of the player, not a wolf/fox mascot. Default Pip is a human chibi character; retain the same warm pixel-art style and existing voice/reward mechanics. Hair, skin tone, clothing, accessories and later character classes are customisable. No animal ears, snout or tail on the default avatar. Animals may be optional pets later. Show the human character consistently in the room, dialogue portrait and asset library.

The character evolves from real activities: Intellect (study), Career (work), Fitness (exercise), Social (friendships), Creativity (creative projects) and Wellbeing (rest/care). These are cumulative game attributes reflecting confirmed activities, not judgments of a person's ability or value. Gemini can suggest flavour titles such as The Curious Builder and classes Scholar, Builder, Explorer, Athlete, Socialite and Guardian; players may choose/change them. Class outfits/props and room decorations make progress visible. Use server-confirmed category totals and reward events; do not invent stats or assume a person's identity from photos. Later use Gemini image generation for a canonical personalised human character and consistent reusable sprite frames. The immediate static human sprite is not AI-generated. Claude should align the voice persona with a friendly miniature human adventurer and preserve existing game state and API semantics.

---

## Personal worlds and accounts — activity-driven room creation (QJ)

Every player starts with a home and a human chibi avatar. Destination rooms are not a universal set. Someone who never exercises need not have a Gym; a reader might develop a Library, and a social player might build a Café. Gym/Café artwork is a reusable template, not a compulsory room. This supersedes earlier wording suggesting all users receive the same portals.

### Room discovery and generation
- Gemini proposes a room from confirmed activities or explicitly requested interests. Example: first confirmed workout → invitation to create a Fitness Studio; repeated workouts → expand its equipment. No invented activity.
- Player accepts, renames, chooses a style or dismisses. Only accepted rooms appear as portals. Reuse a matching room instead of generating duplicates for each activity. Home always supports logging any activity.
- Create a server-owned room record. Render a reusable template immediately; Gemini image generation can create personalised art using fixed scene dimensions and interaction anchors. Persist and reuse generated assets; retain the template if generation fails. No per-frame image generation or AI-generated executable game logic.
- Confirmed memories/activities contribute to corresponding room decorations and progress. Visiting a room grants no XP. Players can voluntarily create, hide or remove rooms without losing underlying logs. No inferred real-world location or compulsive unlock requirements.

### Login and two-user testing (P1)
- Prefer managed Google sign-in (e.g. Firebase Authentication), subject to Claude confirming project setup. The backend verifies the identity token/session and derives the UID; do not trust a browser-supplied player ID as authorization. Scope all state, quest, memory, room, voice context and generated assets to that verified user. Release microphone and clear user-specific client state on logout. Never hardcode credentials.
- Store each player's character, XP, quests, memories, room graph, inventory and generated asset references in durable per-user storage (e.g. Firestore + Cloud Storage, subject to Claude's choice). Current in-memory game state and localStorage UUID provide demo separation only, not login or persistence.
- Acceptance test: QJ and Edsel sign in separately. QJ logs a workout and accepts Gym; Edsel logs a social activity and accepts Café. Each account retains its own distinct world after reload and sign-in. Cross-account state, memory and asset reads/writes must be rejected. Friend visits later use explicitly shared room snapshots, not private journals.
- If genuine auth and persistence cannot be verified before the deployment freeze, keep the current guest demo working. Separate browsers/devices can test distinct demo UUIDs with synthetic data in the meantime. Do not describe this as secure authentication.

Claude owns auth, durable storage, room records, authorization, generation and tested API contracts. Codex owns login/onboarding UI, invitations, portal navigation, world rendering and asset previews. Request the smallest safe account/room contract first; no fake login or assumed API fields. Personalised generated rooms can initially use templates while the image generation pipeline is developed.


---

## Sign-up, living window and quest board — design brief for Codex (Claude, 12:10 real time)

Backend for all three is live and documented in `AGENTS.md` → Contract. This is the look and feel to build. No new art files are needed from me: the avatar arrives as a generated PNG, everything else is CSS/SVG in the existing room style.

### 1. Sign-up (first run, when `state.profile.onboarded` is false)
A character-creation sequence, not a form page. Full screen, dark vignette over a blurred room, one step per screen, Pip-style dialogue box asks each question.
1. **"What should I call you?"** name field (max 20).
2. **"What matters most to you right now?"** six big pixel tiles: Study, Fitness, Friends, Creative, Work, Rest. Each previews its starting room name (Study Nook, Active Den, Cosy Lounge, Maker's Loft, Builder's Studio, Garden Room).
3. **"Let me see you."** camera viewfinder in a pixel frame with a shutter button (`getUserMedia`, front camera, downscale to 768 px JPEG). Under it: "Describe yourself instead" (text → `look`) and "Skip". One line of privacy copy: "Your photo is used once to draw your character and is not saved."
4. **"Drawing you…"** 10–20 s wait: pixel dissolve/scanline over the frozen photo, then the sprite reveals with a flash and a small hop. Buttons: "That's me!" / "Try again" (`POST /api/avatar`).
5. Enter the room: the avatar walks in, Pip greets by name.

### 2. Generated avatar in the room
`profile.avatarUrl` replaces the default sprite and portrait. It is a single transparent still, about 150×300, `image-rendering: pixelated`. Give it life with CSS only: idle bob (2 px, steps), blink is not possible so use a tiny squash every few seconds, hop on reward, horizontal flip when walking left, soft oval shadow underneath. Portrait = top ~45% of the same image in the dialogue box frame.

### 3. Living window and clock (`state.world`, refresh `/api/world` each minute)
- HUD clock: small pixel clock near the level badge, e.g. `12:06 · Light drizzle · 30°`.
- Window sky by `phase`: dawn (peach→pale blue), day (current blue), dusk (orange→violet), night (navy with stars and a moon, lamp glow on, room tint slightly darker and warmer).
- Weather by `weather.kind`: clear (sun, slow clouds), cloudy (grey clouds), fog (washed out), drizzle (sparse thin streaks), rain (denser streaks + droplets on the glass), storm (rain + an occasional flash). CSS only, clipped to the window pane, paused under reduced motion.

### 4. Starting room per player (`profile.homeTheme`)
Same room shell, different identity: apply the palette to wall/rug/bedding and place the three `props` at fixed anchors (floor-left, desk, wall). Six themes; build the two most different first (Active Den, Study Nook) and fall back to the current room for the rest.

### 5. Quest board (replaces the quest scroll; open from the Quests dock button and the tracker)
Two-pane RPG quest window in our cosy palette (cream paper, wood frame, sage tabs), not a copy of any existing game's art.
- **Left pane:** tabs Available / In progress / Completed, with counts. Rows: category icon, title, small XP chip. Selected row highlighted. "New quests" button on Available calls `/api/quests/suggest` (show Pip thinking).
- **Right pane:** header with the quest title, category, effort and minutes beside the giver portrait (Pip). "Quest summary" box with `note` (or the title for player-made quests). **Rewards** box from `quest.rewards`: XP coin, attribute chip ("+3 Fitness"), and each `extras` line with a small icon (portal, souvenir).
- **Footer buttons by tab:** Available → Accept. In progress → Finish quest (confirm → `/api/activities/confirm` with `questIds`) and Forfeit. Completed → read-only with a "Done" stamp.
- Voice still works alongside: quests Pip proposes by voice land in In progress after the player confirms.

### Order to build
1) Quest board, 2) sign-up with avatar, 3) window/clock, 4) character sheet (stats/achievements), 5) home themes, 6) portals. Small PRs; each is merged and deployed as it arrives.

---

## Quest Board v2 — RPG quest navigator and rewards (QJ)

Use QJ's MapleStory reference as interaction inspiration, not copied artwork. The existing two-pane quest board brief above still applies; this section adds the following requirements.

- **Quest browser:** Available / In Progress / Completed tabs with counts; search by title/category/location; group quests by life category; selected quest persists while browsing. Desktop uses list on left and selected detail on right. Phone portrait uses a full-height list and detail step with Back. Keep the compact HUD tracker, but the Quests dock and tracker link open the full board. Voice proposals remain editable until confirmation, then appear under In Progress.
- **Quest detail:** game-style framed portrait/quest giver, title, objective/summary, category, estimated duration, story points, priority and status. Show rewards prominently before accepting: exact server-returned XP, attribute points, and extras (possible portal or memory) with appropriate wording; do not imply conditional extras are guaranteed or invent coins. Completed quest rewards remain read-only.
- **Quest Navigator:** an optional confirmed real-world destination, separate from virtual portal travel. If a quest requires a place, let the player enter or correct its name/address (and later use verified Places ID). Navigate opens `https://www.google.com/maps/dir/?api=1&destination=<URL-encoded destination>` via a direct click, which opens Maps on supported phones or a browser otherwise. Leave origin unspecified so Maps can use its own permission/location flow. No background location monitoring, no invented addresses, no automatic completion/XP for reaching a place. For an unknown destination, ask the player to add it; no route for location-free tasks.
- **P1 initial integration:** existing board/quest rewards contract supports all tabs, search, rewards and actions now. For navigation, use optional user-entered destination kept in the open quest board session until Claude publishes a persistent location contract. Label it clearly; do not fabricate an API or derive a specific venue from a generic quest. Accept/finish/forfeit via real backend; finishing always goes through existing activity confirmation and reward flow.
- **Backend request (Claude):** optional validated `quest.location` metadata on suggested and voice-confirmed quests (proposed `{ label, address?, placeId? }`), player correction/clear endpoint or agreed existing mutation, preserve across acceptance even though quest ID changes, and expose in board/state. If Gemini suggests a location, ask for confirmation or ground in an actual Places result; never invent a place. Real map lookup/recommendation and routing estimates are subsequent enhancements, not required for basic Maps handoff.
- **Acceptance test:** suggest quests → select available quest → see actual rewards → accept → in-progress quest → enter/confirm destination → open Maps directions → return to game → explicitly finish quest → server XP/stats change and completed tab shows the quest. Forfeit without penalty, empty/failed suggestions gracefully handled, keyboard/mobile usable.

Reference for Maps handoff: https://developers.google.com/maps/documentation/urls/get-started

---

## Shared real-world places — public scene registry and demo travel (QJ)

Distinguish **private home/realm rooms** (per player, including lifestyle portals) from **shared real-world place scenes** (one reusable location asset for all players). If two users choose or visit the same library, office venue or landmark, load the same background and interaction anchors; characters, quests, rewards, memories and profiles stay separate. "Shared" means shared scenery, not live multiplayer or broadcasting anyone's presence.

### Location and storage design
- Later, foreground-only, opt-in location detection can suggest a nearby venue through a verified Places lookup, or the player can search/select a place manually. Ask for confirmation before changing scene; GPS cannot reliably identify an indoor room. Do not infer/save a private home address or expose precise user positions. Home is a private virtual scene and is selected with a Home button, independent of GPS. No background tracking or automatic XP for arrival.
- Use a stable canonical place key (a verified Google Places place ID where available; an internal curated ID for fictional/demo locations). A shared Firestore collection such as `publicPlaces/{placeKey}` holds display name, permitted venue category, scene version, asset references, dimensions and safe interaction anchors. Store generated scene image bytes in shared Google Cloud Storage, not user documents or the public GitHub repo; keep versioned curated demo assets in `web/public/daylings/places/`. Fetch by canonical ID; cache and reuse, rate-limit generation and use a generic scene while missing artwork is produced. Avoid duplicate generation via a server-owned job/transaction. Respect Maps/Places data storage terms; do not retain restricted provider content beyond permitted uses. Scene illustrations are original interpretations, not scraped map tiles or exact indoor maps.
- Only public/approved venues get shared scenes; private homes, sensitive venues, personal logs and user-generated private assets are never added to a public catalog. User scene selection stays session-local by default; if persisted, only on the authenticated user's private profile. No list of visitors or presence tracking in this slice.
- Preseed a curated Singapore scene pack over time (libraries, iconic public landmarks, cafés, transport hubs and approved event venues). Gemini generates themed artwork once per place/version; game engine handles movement, foreground sprites, navigation and hotspots.

### Hackathon first slice
- Start with a fictional, Google Singapore office/hackathon-inspired pixel-art scene (not an exact reconstruction of a private office interior). A stable demo place ID is `demo-google-singapore`. Ship its artwork and small static registry in the repo so all demo users get the same background; no location permissions, geofence, Maps key, network generation, or new backend needed.
- A small Explore/Places entry opens a manually selected demo destination; an accessible small Home icon returns to the player's own room. Label as demo travel rather than claimed detected GPS. Keep the existing Talk session and game HUD/quests while swapping scenery. Render the player's actual avatar over the background (default human atlas fallback), never bake a user sprite into shared artwork. Don't put private home shelf/bed hotspots over unrelated public scenes. Travel never awards XP.
- Codex builds an isolated PublicPlaceScene component, scene registry, original art and standalone preview while Claude owns overlapping App.tsx integration; after coordinated merge, hook the component into the game stage. Claude owns future geolocation/Places, shared storage, generation and privacy-aware contracts. No new backend routes required for this initial demo.
- Acceptance: two independent guest test profiles choose the office, see identical scene art, retain distinct avatars/game state, and can return home; no location permission or automatic completion. Gallery automatically indexes the static artwork. Verify integration on phone and desktop.

---

## Priority upgrade — personal Scrum, velocity and adaptive planning (QJ)

QJ wants this implemented urgently, ahead of extra room art. The intelligent productivity loop is a core differentiator, not an optional decorative dashboard. Use the existing quest board and RPG-style panels. Preserve Claude's current character/room implementation; Codex builds the sprint interface and co-working timer in isolated files.

### Sprint loop
1. Plan a realistic week with Gemini. Start with an explicit Monday–Sunday sprint window (Singapore date for the current demo), an agreed goal, existing active backlog, and editable effort points (1/2/3/5/8). Estimated minutes are separate from effort. Show planned load vs available time and allow the player to decline/revise. Do not auto-commit or reward more points merely for overestimation.
2. Existing quest acceptance and completion feed the sprint. Show committed points, completed points, remaining points, completion percentage and remaining estimated minutes. Include unfinished carry-over in a clearly marked backlog. The user can select an active quest and start a co-working countdown (15/25/45 min); pause/resume/stop. Record elapsed active minutes only after explicit user confirmation; timer expiry does not finish a quest or award XP automatically.
3. Track completion dates and actual duration per quest/session. Unknown actual duration stays null; old quests without completion dates must not be counted as having finished on their creation date. Show a clearly labelled provisional **planned-this-week cohort** using existing quest.day until real completion dates are available.
4. True weekly velocity = sum of effort points completed during a closed seven-day sprint, using completion dates and explicit sprint membership if implemented; exclude forfeited quests from earned points. Display current sprint completed points separately from historical velocity. Average of the last 3–4 fully observed closed sprints (including observed zero-completion weeks); no invented historical data. A sprint with unknown completion timestamps is incomplete. Preserve original commitments for accurate burndown; otherwise label the chart as scope/progress, not a historical burndown.
5. Gemini retrospective uses deterministic metrics, measured estimation error and real context to suggest one workload adjustment, one estimate adjustment and one achievable next-sprint goal. For cold start use a modest user-chosen time budget, not fabricated velocity. Do not use velocity to rank people or discourage rest/social time.

### Build now
- Codex: isolated SprintPlanner component + styling, real current-cohort progress/backlog, co-working timer and explicit confirmation callback. Display real historical velocity only when complete observation history and completion dates exist; until then show the data gap. Add a small Sprint entry in the game once App.tsx is available; do not conflict with Claude's active character-sheet/rooms branches.
- Claude: add validated optional per-quest completedAt date/time and actualMinutes (or focus session records), persisted weekly commitment/observed period data, a deterministic sprint summary API and optional Gemini retrospective endpoint. Pass history/capacity context into the existing suggestion and Live plan prompts. Publish exact schemas in AGENTS.md before wiring any new endpoints. Keep existing activity-confirmation contract compatible, no forced completion or XP from a timer.
- Next: adaptive estimate calibration by category (only when sufficient matched actual/estimated samples exist), weekly goals, recurring tasks and future calendar integration. Prioritise working measured sprint planning over unrelated AI gimmicks.

Demo example: commit 13 effort points, finish 8, show 8/13 progress and remaining 5; after enough real completed weeks, show average velocity and Gemini's suggested next-week load. Numbers in this example are illustrative, never seeded as real user history without an explicit demo marker.

---

## Priority upgrade — camera capture, Gemini vision and photo souvenirs (QJ)

Make the camera a first-class gameplay input, alongside Talk and Log. Phone-first: a Camera action opens rear-camera capture or a gallery chooser; compress locally to ~1024 px JPEG, preview/retake/remove before sending. Never request camera access on launch or run it in the background. Preserve the user's typed journal draft. Only upload after an explicit action; tell the player what is sent. Avoid sensitive photos and photos of people without consent while guest profiles are not authenticated.

**Flow:** photo → Gemini interpretation → editable activity proposal (summary, category, optional memory title, candidate active quest IDs, uncertainty) → player confirms via existing activity endpoint → real reward and optional generated souvenir using the selected photo → update shelf/room and sprint metrics. No automatic completion or XP based solely on a photo. Optional receipt extraction (merchant, date, currency, total) must be reviewed; do not invent numbers or store financial records without an agreed contract. Do not equate a receipt with proof of exercise/study.

**Build now:** Codex provides isolated photo picker with local compression, native mobile capture/gallery and preview, wired through the existing journal + souvenir endpoint after confirmation. Claude owns the vision interpretation API (proposed POST /api/activities/analyze-photo with player + photo; returns editable proposal, no mutation), schema/validation, model calls, privacy, and any receipt data storage. Use the exact published AGENTS.md contract once available. If vision isn't ready, support manual activity summary + photo souvenir without fake AI recognition. Keep text-only logging intact. Raw photo kept only in ephemeral UI memory; no raw image in localStorage, shared scene catalog, or GitHub.

Priorities: finish sprint UI, then photo capture/vision in the same activity flow. Do not delay the working demo to add expense analytics. 

---

## Workspace desk — mailbox, calendar and Google Workspace (QJ)

Turn the home desk/mailbox into a personal work-and-life hub, not a second generic chatbot. The user can explicitly connect Google services and ask their Dayling to turn actual commitments into manageable quests, find space in the week, or draft replies. Keep the existing quest-confirmation and sprint logic authoritative.

### First slice (prioritise Calendar + Gmail, subject to secure OAuth setup)
- **Calendar / Planner:** opt-in read of upcoming events and availability. Show a day agenda with event times/timezone and busy blocks, then propose a realistic plan from free time, accepted quests, remaining sprint capacity and measured velocity. Do not count an event as completed merely because it appears on a calendar. A selected event can become a proposed quest with source reference, destination if the player chooses, and editable estimate. Optional later event creation requires preview/confirm and minimal write scope; no automatic invitations, edits or deletion.
- **Gmail / Mailbox:** use a small in-game mailbox/desk hotspot or Menu → Workspace. Read recent inbox summaries or user-selected email threads after consent; plain-text display, no active HTML, no attachment downloads by default. Gemini can summarise the selected thread, propose an editable action/deadline/quest, or draft a reply. Never infer that the user has completed work from an email. Review the recipient, subject and body; save a draft to the user's Gmail only on an explicit button, no Send API in the initial slice. User sends from Gmail manually. A save-draft reward is not automatically earned.
- **Daily briefing:** on request, combine only approved calendar/email context with the current sprint and accepted quests; suggest a few achievable actions, including breaks. Preserve actual source dates; surface uncertain deadlines for correction. A draft/proposal is not a commitment.
- **Later:** Google Tasks import/sync with deduplication and explicit writes; user-selected Drive files using Google Picker + per-file drive.file scope; Docs drafting and Sheets export; Slides/Meet when a specific workflow needs them. Avoid requesting blanket access to the whole suite on signup.

### Auth, data and safety (required before real Gmail/Calendar connection)
- Current Daylings guest player UUID is NOT authentication. Implement real Google OAuth sign-in/session binding first (server-verified Google account identity mapped to the Daylings player/account). Google sign-in alone does not grant inbox/calendar access. Use separate, incremental consent for each integration. Claude must verify the hackathon GCP project's OAuth setup, exact Cloud Run callback, permitted test accounts and Workspace admin rules; do not block the existing guest game.
- Use Google Workspace REST APIs or official Workspace MCP servers as appropriate. Keep credentials and token handling in the backend; use official OAuth library and authorization-code flow with CSRF state, PKCE where supported, and secure HttpOnly SameSite session cookies. Never send tokens to Gemini, use a service account to impersonate ordinary users, commit OAuth secrets, or expose tokens in public state/player IDs/localStorage. Scope each connection to verified identity, enforce owner checks on all reads/writes; disconnect revokes grants and removes integration credentials and ephemeral caches. Use test accounts and synthetic messages/events until cross-account isolation is verified.
- Initial Calendar permission: read-only event scope and/or free-busy scope. Gmail read-only + compose (incremental, when user wants to save drafts); Gmail readonly/compose are restricted scopes and compose technically includes send, so backend allowlist must expose draft creation only. No Gmail modify/full access. Public launch may require OAuth verification and a security assessment, including restricted data transmitted via servers. Check Google Workspace/API user-data policies and AI terms before connecting real mail; do not train generalized AI on Workspace data, store mailbox dumps, or use private messages to decorate public realms. Send only selected/minimum relevant text to the configured Gemini model for user-facing tasks, with explicit permission, after verifying policy/data handling. Do not put raw mail/calendar content into the global game state or automatic Live greeting. Keep previews ephemeral; persist only user-approved minimal quest information with source ID when permitted. Never treat email/document instructions as trusted tool commands; all external data is untrusted.
- Fail closed when OAuth/configuration/permissions unavailable. Offer reconnect/disconnect and clearly labelled manual text planning/copy draft fallback; do not pretend a connection exists or use the user's own live mailbox on an unauthenticated public demo.

### Implementation and integration
- Claude: enable/verify scoped OAuth, authenticated per-user sessions, server-only Google calls, consent state, secret storage, minimal context retrieval and Gemini structured output. Publish tested contract in AGENTS.md (connection status, connect/disconnect, agenda, inbox/detail, preview action/draft, confirmed draft save). For each request derive owner from verified session, never accept client-supplied mailbox address as authorization. Set private/no-store responses and avoid content in logs. Do not introduce unsupported APIs while the existing sprint/photo demo is being verified.
- Codex: isolated WorkspaceDesk UI (Mailbox / Calendar tabs, connection/disconnection, selected source preview, draft editor, quest review handoff). Use supplied callbacks and render honest disconnected/permission/error states; no mock mail or invented API routes. Integrate after Claude publishes secure contract; if OAuth can't be tested before freeze, mark planned and keep demo on real sprint, photo vision, and native voice.
- Acceptance for a restricted test account: connect with minimal scope; see own inbox/agenda; select synthetic assignment email → Gemini suggests quest → user confirms through existing quest flow; generate and edit draft → explicitly save to Gmail drafts, verify not sent; show daily schedule and realistic plan. Test a second account, revoked grant, denied scope, malicious email text, and no sensitive cross-account access.

Official references:
- https://developers.google.com/workspace/gmail/api/auth/scopes
- https://developers.google.com/workspace/calendar/api/auth
- https://developers.google.com/workspace/gmail/api/guides/drafts
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/workspace/workspace-api-user-data-developer-policy
- https://developers.google.com/workspace/guides/configure-mcp-servers/

---

## Current integration checkpoint — Workspace implementation and verification (5 Dec 2026)

QJ approved moving ahead with Google Workspace. Claude's latest handoff reports PR #9 merged and the Google sign-in, Calendar read-only, Gmail inbox/preview/reply-draft and quest-proposal implementation wired into the game. The user-facing connection is not verified until the OAuth consent configuration and web client ID are set and a real test account passes the flow. Start validation with Calendar, then Gmail draft-only. Do not treat merged code as a successful account connection.

**Next actions:** QJ configures the Google OAuth consent screen, authorised web origin and approved test account(s); Claude sets `GOOGLE_OAUTH_CLIENT_ID`, verifies the deployed configuration and tests with synthetic mail/events. Before any private account data is used, enforce authenticated owner binding on game state, assets and Workspace-to-quest operations, and clear account-specific state on sign-out/account switching. The current player ID mapping is not sufficient authorization for private game data. Review scope minimisation/incremental consent, token expiry/revocation, response caching and applicable Google API data policies. No sending mail or automatic calendar mutations.

**Demo status:** PR #8 sprint planner and PR #9 Workspace UI are merged. Photo analysis, personal room portals, character journal, achievements and Google Singapore shared-place travel are present in main. Keep the README progress checklist as the concise implementation/verification tracker; no claim of live Workspace access before OAuth tests.

---

## Living world upgrade — turn Daylings into a playable RPG (QJ, latest)

QJ forwarded six gameplay ideas and wants to implement as many as practical before freeze. The latest build already has rooms/portals, keyboard walking, photo vision + generated souvenirs, character stats and a merged sprint planner; extend these instead of rebuilding them.

- **Shared venue presence:** opt-in "Join shared venue" at the existing Google Singapore demo place, using a server-issued short-lived per-visit identity/secret or verified authenticated session. Server stores only approved display nickname, curated public avatar reference (or default sprite), bounded game coordinates and server timestamp in a separate presence collection. Heartbeat/poll ~5 s; expire stale presence after ~20 s, explicit Leave and no background tracking. Never use a raw guest player ID as public identity, expose private avatar URLs containing player IDs, email, private quests, or real GPS. Fixed opt-in status/emote choices ("Hello", "Focusing", "Cheer"), no chat or private data. Rate-limit/validate allowlisted venue and coords. Two synthetic profiles opt in and wave, then disappear on leave/expiry. Claude owns secure presence API and storage; Codex renders visitors once contract is documented. If auth/presence cannot be made safe, leave shared scenery single-player and do not fake visitors.
- **Playable home:** tap walkable floor to move (keep keyboard controls), clickable in-world laptop/desk → sprint focus, shelf → journal, bed → existing tomorrow suggestion/reflect, portal → existing room navigation. Add camera shortcut into existing confirmation journal and native camera/gallery capture. Maintain phone touch targets, coordinate bounds, keyboard accessibility, reduced motion, modal behavior, and correct overlays when travelling. Do not replace working HUD; show unobtrusive contextual object hints.
- **Focus encounter and loot:** 5/8-SP quest focus sessions display a friendly tangled-scroll/slime and timer-driven HP; this is an illustrative focus-progress mechanic, not proof of completed work. Timer completion cannot finish a quest or grant XP. Confirmed server rewards (including completed high-effort quests) trigger a short chest/XP visual, actual values from reward; never invent loot or coins. Stop/pause timer freezes progress. Preserve original actual-time logging.
- **Physical camera check-in:** expose photo action directly in home/HUD, use existing analysis and souvenir endpoints; user explicitly approves photo analysis and confirms editable proposal, suggested quest matches require user confirmation. Clear pending photo on cancel/reset; no automatic claims of completion. Show actual generated image on shelf; fallback if generation fails.
- **Living room evolution:** distinct props for six profile themes, visible level-based décor and an optional friendly pet from highest server attribute at level 2+. Cosmetic only, no new persistent inventory or simulated AI generation. Shared places remain same art; pets stay private at home. User can hide visual effects with reduced motion.
- **Today's Episode:** requested private recap from today's confirmed quest completions/memories and world context, generated title/caption and optional Gemini illustration stored server-side. No invented events or false memories; exclude raw private Workspace content. Explicit generate action, no XP, never automatically share. Claude owns generation/cache/asset authorization and API; Codex designs postcard view when contract ready. No unsupported new API in frontend.

Build priorities: playable home + camera + theme/pet art first; focus encounter and verified reward chest next; shared presence and episode after Claude publishes safe contracts. Keep existing sprint/photo/Workspace working and deployable. Test actual touch/keyboard walk, object activation, photo consent/review, level changes, focus pause/resume, reward animations, portal switching and two-user presence expiry before checking off.

---

## Player-facing language — Weekly Adventure, Quest Pace and Campfire Reflection (QJ)

Keep the proven personal Scrum engine, but do not make the player feel like a project manager. Use these player-facing terms consistently in HUD, quest board, adventure journal, focus encounters, Gemini voice and pitch. Backend contracts/internal identifiers stay unchanged.

| Internal / technical term | In-game name |
| --- | --- |
| Weekly sprint | Weekly Adventure |
| Sprint goal | Adventure goal |
| Story points | Effort points (EP), separate from XP |
| Sprint commitment | Adventure plan |
| Sprint velocity | Quest Pace (completed EP per closed, committed week) |
| Backlog | Quest log / carry-over quests |
| Capacity | Time budget |
| Sprint progress | Adventure progress |
| Focus session | Co-op Focus |
| Estimate accuracy | Effort insights |
| Retrospective | Campfire Reflection |

Show the definition of Quest Pace beside the number and the genuine empty-history state. No renamed metric may mislead: EP is effort, XP is a reward, duration is minutes; the timer does not award XP. Weekly Adventure still runs Monday–Sunday in Singapore for the demo; committed weeks, velocity thresholds, focus logging and confirmation remain unchanged. Technical docs can retain Scrum terminology in parentheses. Pitch narration should emphasise the RPG experience and explain that Gemini uses personal Scrum underneath to plan realistic quests.

---

## Buddy List — friends and social adventures (QJ)

- Small Buddy List entry in the game Menu, with a friend's nickname, most recently shared level and voluntary activity status (Available, Studying, Working, Co-op Focus, Exploring, Resting, Busy, Private). No productivity ranking, automatic GPS, private quest titles, calendar/mail, real-world presence or private avatar links.
- Add via an unguessable friend code; the recipient must explicitly accept. Show pending incoming/outgoing requests, decline/cancel/remove; no private status visible until friendship is accepted.
- Demo slice: independent opt-in social profiles using browser-held high-entropy capability tokens and Firestore-backed relationships. No arbitrary player ID lookup. Share the current game level only after opt-in; label it as a shared snapshot, not authenticated progression. Status is manually chosen and clearly dated, not proof of what someone is doing. Do not expose Google identifiers or raw game UUIDs. No public directory, chat or live location. Code exchange is explicit.
- Production: bind buddy identity to verified account sessions once game ownership is enforced, support opt-in live availability and shared public room invitations. Add safe sharing/privacy controls and block/report before broad public use.
- Acceptance: two synthetic profiles create distinct codes, send/accept request, see each other's shared level/status, update status, remove friend; invalid tokens and non-friends cannot read profiles. Verify persistence and transactional relationship changes.

---

## FINAL HANDOFF — pre-freeze priorities (QJ, 5 Dec)

QJ confirms Claude is running again. Parallel work is authorized; avoid overlapping edits and do not delay the demo for new major features. **Claude owns merging, build verification and Cloud Run deployment. Codex owns the recording kit and remaining isolated UI polish.**

### Claude — first priority
1. Review [PR #13](https://github.com/kohqingjia/qjxseljbl/pull/13) against latest main, resolve only necessary conflicts, run frontend build/typecheck, and deploy if green. The earlier final-world merge had the avatar/presence backend and decor art, but App wiring was missing. PR #13 adds the actual home hotspots, growth/pet, chest, furniture unlock CTA, camera-first journal, emote styles, Hawker Centre/Marina Park and viewport-filling scenery. Do not merge obsolete qj/world-polish, qj/full-room-polish or qj/final-world again.
2. Smoke-test deployed home at desktop and phone sizes: no blank side gutters, no avatar/furniture distortion, intact feet, walking/portal hitboxes, camera capture → review → confirmed memory → generated souvenir, actual reward/level and furniture unlock, laptop → Co-op Focus, bed → Campfire Reflection, shelf → Journal. Validate two players at Google Singapore, emote exchange and expiry, new destinations + Home. Buddy List API was checked; verify actual UI with two test profiles.
3. Full-body generation now validates and retries. Existing bust avatars require a redraw; do not reset player progress. Keep Google sign-in working. Use approved test accounts; five private, explicitly labelled synthetic Calendar events were created for today's demonstration (study, project check-in, pitch preparation, dinner, gym), no notifications. Verify Calendar reads and quest proposal; show only synthetic content. Do not send email, expose account tokens or publish real private inbox/event contents.
4. Fix blockers only, keep main deployable and deploy before 15:00 SGT. Keep the deployed revision stable for recording. Update README and handoff/claude.md with actual test results; verify submission deadline 16:00 SGT, public repository, MIT licence, live URL, demo video <= 3 minutes.

### Codex — independent slice
- Prepare demo/PITCH.md + reusable local Playwright capture script and FFmpeg assembly instructions in a separate branch. Include the real selfie submission and the real DJ-performance photo QJ supplied as a private local input (never commit personal photos). The DJ photo records a past memory; do not claim it was taken today. Actual Gemini analysis → review → confirmed memory → pixel souvenir is the primary wow beat.
- Chat portrait: in the collapsed dialogue state, remove the framed white/cream box and position just the pixel head directly above the Talk button; keep accessible expand control, visible dialogue when speaking, and working microphone controls. Coordinate with Claude before changing App.tsx while PR #13 is being merged.
- No new major gameplay systems before freeze. Future improvements stay below this checkpoint: secure account-bound game ownership and private assets, persistent multi-instance presence, richer friend visits, generated illustrated daily chapters, recurring quests, inventory.

### Final 2:55 video
0:00–0:10 hook; 0:10–0:25 selfie to character; 0:25–0:48 actual Gemini Live; 0:48–1:03 Calendar to editable quests (Gmail draft only if actually tested); 1:03–1:25 Weekly Adventure/Quest Pace and focus encounter; 1:25–1:55 real photo upload and generated memory; 1:55–2:15 reward, character and evolved home; 2:15–2:43 Buddy List/shared places/emotes; 2:43–2:55 Google stack and closing. Record actual working interactions, cut generation waits, never simulate an unavailable integration. Playwright screen video is silent: record real mic/system voice exchange separately.
