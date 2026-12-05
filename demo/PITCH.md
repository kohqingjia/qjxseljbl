# Daylings — final pitch and recording guide

Target **2:55 maximum**, landscape 1920×1080. Use the actual deployed build. The only illustrative material should be the titles/overlays. All AI-generated characters, quests, memory art and calendar results must come from real app interactions. Do not fake a missing integration.

## Prep
- Use the authorized test Google account and a second consenting demo player. Hide account addresses, real calendar/email content, friend codes and secrets in the public cut. Do not record passwords or the Google consent screen. Five labelled synthetic Daylings events already exist on the intended test account for 5 Dec 2026.
- Save the two original images locally **outside the repository**: your own selfie and your DJ-performance photo. Use permissioned photos; crop/blur other people if needed for the public video. Never commit originals, browser auth state, raw recordings or tokens. For the DJ shot, describe a **past** memory, not a new event today.
- PR #14 enables gallery-based onboarding and existing-player character redraw. If it is not deployed, use the actual webcam option; do not substitute a generated character for an upload.
- Playwright can capture silent UI footage. For the genuine Live conversation, record microphone + app audio using OBS or a local screen recorder, and use that separate clip. Do not narrate a fake Gemini answer.
- Install local Python Playwright and Chromium plus FFmpeg: `python -m pip install playwright`, `python -m playwright install chromium`. Use a fresh browser context for recording. The included capture script is interactive and uses real UI selectors; check them against the deployed version if a button changes.

## Final timeline / voiceover

| Time | Film this | Narration |
| --- | --- | --- |
| 0:00–0:10 | Walk in the room, quick look at the shared world. Daylings title. | What if the progress you make in real life could build an entire virtual world? Introducing Daylings. |
| 0:10–0:25 | Google sign-in button (cut private sign-in screens), choose interests, upload the real selfie, click Draw me with Gemini; cut the wait, reveal full-body character, accept. Existing account: Menu → Redraw character with Gemini. | After signing in with Google, I upload my own photo. Gemini generates a personalised, full-body pixel character, and my interests shape the world I begin with. |
| 0:25–0:48 | Genuine Gemini Live audio and editable quest proposal; confirm. | Speak live: “Hey Pip, I’m at a hackathon. I need to finish our project, have dinner with friends and prepare my pitch. Help me plan my day.” Let Gemini reply naturally. |
| 0:48–1:03 | Workspace → Calendar → Refresh → Plan around my agenda → Review in quest editor. Show only dummy events. | With Google Calendar, Gemini understands existing commitments and suggests quests that fit my schedule. |
| 1:03–1:25 | Weekly Adventure, actual current progress, Quest Pace, select high-effort quest in Co-op Focus, start timer; optionally show Campfire Reflection. | Underneath the game is a personal Scrum engine. Gemini learns from completed effort and logged time to help plan realistic adventures. Even focusing becomes a playful boss encounter. |
| 1:25–1:55 | Camera check-in → Gallery → select actual DJ photo, preview → Analyze with Gemini → review and edit → confirm memory → generated image on shelf. Cut real generation waits. | Here’s a real memory of my first time DJing at a club. Gemini interprets my photo, helps me record the experience, and generates a unique pixel-art collectible from it. |
| 1:55–2:15 | Actual XP/reward, character sheet, furniture unlock and decorate if earned, pet and personal room. | Studying, exercising, creating, resting and spending time with friends shape my character differently. As I grow, my world grows with me. |
| 2:15–2:43 | Two consenting demo profiles in Google Singapore, walking, opt-in shared presence, Wave/Cheer/Coffee; Buddy List if verified, quick new venue visit and Home. | And I’m not alone. I can explore shared Singapore locations, meet friends’ characters and adventure together. |
| 2:43–2:55 | Return home, logo and technology overlay. | Powered by Gemini Live, multimodal understanding, image generation, Firestore and Google Cloud Run. Daylings. Live your life. Grow your world. |

Keep narration concise. In the actual conversation, lower music and give Gemini time to reply. Avoid claiming that Quest Pace is already calibrated if the account has insufficient observed history; show its true empty/early-history state. Never claim photo evidence automatically completes a quest. Don't award XP or unlocks solely for recording; keep real confirmed state.

## Local recording
```sh
python demo/capture.py --selfie "/absolute/path/to/selfie.jpg" --memory-photo "/absolute/path/to/dj-photo.jpg" --output "$HOME/Desktop/daylings-pitch"
```
The script opens the actual game and prompts for sign-in and each scene. It performs both real photo selections using Playwright's file chooser. It writes a silent app-tab recording and a JSON shot log. Keep the raw recording local: sign-in and unrelated personal information may be visible. No real account credentials are collected by the script. The shot log helps an editor locate segments; verify boundaries against playback before trimming.

For a quick edit, export each chapter as a separate MP4 using the raw file's timestamps and the planned length. Use a separate recorded Live clip for the voice scene. Place clips named 01-hook.mp4 … 09-close.mp4 in an external folder. `demo/assemble.py` normalizes video, stitches them and optionally mixes a narration WAV; it preserves actual captured scene audio. Add music only with appropriate rights. Review final duration and captions; do not publish private footage or narration about unavailable features.

**Current status:** capture kit code only; actual filming, verified clip selection and final MP4 remain to be done on the reachable local browser. 
