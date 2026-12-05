# Daylings — one-day hackathon plan

**Live your life. Grow your world.** Daylings is a cosy miniature life simulation for students and busy young adults. A living sprite grows through real-world experiences, not repetitive in-game chores. Gemini learns from voluntarily logged activities and helps plan realistic days. The differentiator is a persistent, personalised game world and real-time character agency, not a generic habit tracker or chatbot.

## One core flow (three-minute demo)

1. **Meet your Dayling.** Open a warm pixel-art room with an animated companion, daily sprint and XP. Tap Talk; connect microphone via our backend WebSocket. Gemini 4 Live greets the player using available history.
2. **Plan today's adventure by voice.** Say: “I need to finish my assignment, go gym and have dinner with friends.” Gemini asks a useful follow-up, proposes quests, relative effort points (1/2/3/5/8), separate duration estimates and priorities. The frontend shows an editable preview; player confirms before persistence. Sprite responds aloud and moves to its desk.
3. **Live a little.** Tell the sprite “I finished my assignment and had ramen with friends”; optionally attach a meal photo. Gemini understands the audio/image, matches the completed quest and proposes a social memory. Player confirms; backend deduplicates records and calculates rewards deterministically.
4. **See your world change.** The sprite celebrates, XP increases, and a new memory appears in the room. If image generation is available, Nano Banana turns the photo into a personalised pixel-art souvenir; otherwise use a clearly labelled standard collectible. Gemini uses recent logs to suggest one realistic adjustment for tomorrow. End on the room, not a chat transcript.

## Screens and visual language

- **Room / home:** dominant animated pixel-art scene, sprite, level/XP, sprint summary and Talk button; collectible shelf and small activity timeline.
- **Live overlay:** listening/speaking/connecting states, mute/end, optional transcript, clear permission/error/reconnect states; sprite animates with audio playback.
- **Quest preview / activity confirmation:** compact editable cards with estimates, completion and reward preview; confirmation returns to the room with celebration.
- **Memory detail:** souvenir, original log (private by default), date and category. Friend-room visits and weekly retrospectives are stretch goals, not demo dependencies.

## Gemini and implementation

Gemini 4 Live (`models/gemini-4-live`, server API-key route) is the centrepiece: bidirectional audio and tool events. Claude owns integration and fallback to Gemini 3.8 Live; use server-side Gemini reasoning/structured output for plans, activity interpretation and optional photo analysis; Nano Banana is optional subject to access. History comes from application storage, not assumed persistent model memory. The client renders validated state; it never awards currency or calls Gemini directly. Browser audio goes to our backend over WebSocket; current ephemeral-token contract conflicts with this requirement and needs Claude's resolution before integration. Until then use explicitly labelled mocks.

**Proposed frontend:** Vite + React + TypeScript + Tailwind in `web/`, CSS/canvas sprite animation (Phaser only if needed), Web Audio API/AudioWorklet and a transport adapter. Static build: `cd web && npm ci && npm run build` → `web/dist`, served by FastAPI on Cloud Run. No browser keys, no new frontend server. Claude confirms ownership and contract; Codex stays within frontend paths. Prioritise genuine live voice, visible quest state and a polished reward transition; freeze features before 3:00pm SGT deployment target. No app code until QJ approves.
