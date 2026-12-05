# JustBuildLah — shared agent brief

Read this first. This is a **two-person team** (QJ + teammate), each running their own AI agents
(QJ: Claude Code, Codex, Antigravity). This file is the single source of truth for every human and
agent in the repo. Update it when something changes.

## People
| Person | Agents they run | Owns |
|---|---|---|
| QJ | Claude Code, Codex, Antigravity | _TODO_ |
| _TODO (teammate name / GitHub handle)_ | _TODO_ | _TODO_ |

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
See `PLAN.md` (written by Codex from the plan agreed with QJ). _TODO: one-paragraph summary here once PLAN.md exists._

## Stack
- Backend: Python 3.12 + FastAPI, `google-genai` >= 3.2 (`v1beta`), one Cloud Run service named `daylings`.
- Frontend: _TODO — Codex proposes in PLAN.md; must build to static files in `web/dist`._

## Who owns what
Split by **person first**, then by agent. One owner per folder/file. Do not edit files owned by
someone else (human or agent) — leave a note in your handoff file instead.

| Area | Person | Agent | Paths |
|---|---|---|---|
| Design + frontend UI (look, layout, components, copy) | QJ | Codex | _TODO once stack is set_ |
| Backend, Gemini integration (prompts, model calls, tools, agents), API contract, deploy | QJ | Claude Code | _TODO_ |
| Tasks handed out by Claude Code (see "Gemini task queue") | QJ | Antigravity / Gemini | only the paths named in each task |
| _TODO_ | Teammate | | |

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
Backend is FastAPI in `server/` (owner: Claude Code). It also serves the built frontend from `web/dist`.

**`GET /api/health`** → `{ "ok": true, "live_model": "gemini-4-live", "key_configured": true }`

**`POST /api/live-token`** (no body) → starts one voice session
```json
{ "token": "auth_tokens/…", "expiresAt": "ISO time", "model": "models/gemini-4-live", "wsUrl": "wss://generativelanguage.googleapis.com/ws/…BidiGenerateContentConstrained" }
```
- Token is **single-use** and must open its WebSocket **within 1 minute**. Ask for a fresh one per session.
- Browser connects to `${wsUrl}?access_token=${token}` and sends the first frame:
  `{"setup":{"model":<model>,"generationConfig":{"responseModalities":["AUDIO"]},"inputAudioTranscription":{},"outputAudioTranscription":{},"systemInstruction":{"parts":[{"text":"…"}]}}}`
  then waits for `{"setupComplete":{}}`.
- Mic → `{"realtimeInput":{"audio":{"mimeType":"audio/pcm;rate=16000","data":"<base64 16-bit PCM mono>"}}}`
- Model audio arrives in `serverContent.modelTurn.parts[].inlineData` as `audio/pcm;rate=24000` (base64).
- Transcripts: `serverContent.inputTranscription.text` / `outputTranscription.text`. On `serverContent.interrupted: true`, stop playback and clear the audio queue. A turn ends on `serverContent.turnComplete`.
- Errors: `429` (too many sessions from one IP), `502 {"error": "..."}` (Gemini refused), `503` (key not configured). Show the `error` text to the user.

Reference implementation of the browser side (audio worklets, playback queue):
`google-gemini/gemini-live-api-examples` → `gemini-live-ephemeral-tokens-websocket/frontend/`.

## Gemini task queue (written by Claude Code, done in Antigravity)
Each task: goal, exact files it may touch, inputs/outputs, how to check it.

_none yet_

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
