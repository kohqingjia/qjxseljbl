#!/usr/bin/env python3
"""Real, interactive Daylings recording. No mocks, seeded API responses, or credentials.

Run locally with Playwright installed and access to the deployed game. All photos
and recordings are external files. Record spoken Gemini Live with system audio
separately; Playwright page.video is silent.
"""
import argparse
import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = "https://daylings-654490727807.asia-southeast1.run.app"


def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument("--url", default=URL)
    p.add_argument("--selfie", required=True, type=Path)
    p.add_argument("--memory-photo", required=True, type=Path)
    p.add_argument("--output", required=True, type=Path)
    args = p.parse_args()
    for name in ("selfie", "memory_photo"):
        image = getattr(args, name).expanduser().resolve()
        if not image.is_file() or image.stat().st_size > 20 * 1024 * 1024:
            p.error(f"{name}: choose a real local image smaller than 20 MB")
        setattr(args, name, image)
    args.output = args.output.expanduser().resolve()
    repo = Path(__file__).resolve().parent.parent
    if args.output == repo or repo in args.output.parents:
        p.error("Use a recording directory outside the public repository.")
    args.output.mkdir(parents=True, exist_ok=True)
    return args


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def pick(page, label, image):
    with page.expect_file_chooser(timeout=10000) as chooser:
        button(page, label).click()
    chooser.value.set_files(str(image))


def pause(message):
    print("\n" + message, flush=True)
    input("Press Enter when ready (keep the browser open): ")


def main():
    args = parse_args()
    marks = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=False)
        context = browser.new_context(
            viewport={"width": 1920, "height": 1080},
            record_video_dir=str(args.output / "raw"),
            record_video_size={"width": 1920, "height": 1080},
        )
        # Recording time is approximate; verify against actual video playback.
        t0 = time.monotonic()
        page = context.new_page()
        video = page.video

        def mark(name, note=""):
            marks.append({"name": name, "seconds": round(time.monotonic() - t0, 2), "note": note})
            print("MARK", marks[-1], flush=True)

        try:
            page.goto(args.url, wait_until="domcontentloaded", timeout=60000)
            pause("Sign in with your authorized Google test account manually. Do NOT publish the login/consent pages. Return to Daylings; if new, advance through name and interests to the photo step. If already onboarded, open Menu → Redraw character with Gemini.")
            mark("02-selfie-start")
            if not button(page, "Upload your photo").is_visible():
                if not button(page, "Choose another photo").is_visible():
                    pause("Open the real selfie upload step, or use the camera if the gallery PR is not deployed. Do not fabricate an upload.")
            if button(page, "Upload your photo").is_visible():
                pick(page, "Upload your photo", args.selfie)
            elif button(page, "Choose another photo").is_visible():
                pick(page, "Choose another photo", args.selfie)
            else:
                raise RuntimeError("Gallery upload not available; record the actual webcam flow manually.")
            page.get_by_alt_text("Your selected reference photo").wait_for(timeout=15000)
            page.wait_for_timeout(1200)
            button(page, "Draw me with Gemini").click()
            page.wait_for_timeout(1000)
            mark("02-generation-wait-start", "Cut the real waiting interval; do not substitute an image.")
            page.get_by_alt_text("Your pixel character").wait_for(timeout=120000)
            mark("02-avatar-reveal")
            page.wait_for_timeout(1700)
            button(page, "That's me!").click()
            mark("02-avatar-end")
            pause("Frame a clean room shot. Walk around, show the avatar and Home scene; record the opening hook.")
            mark("01-hook-start")
            page.wait_for_timeout(10000)
            mark("01-hook-end")
            pause("Prepare the real Gemini Live conversation. Use a separate screen recorder with microphone and app audio.")
            mark("03-live-start")
            pause("Tap Talk, speak your hackathon planning request, capture Gemini's real reply and confirm the editable quests. Finish the separate audio recording.")
            mark("03-live-end")
            mark("04-calendar-start")
            pause("Open Menu → Mailbox and calendar → Calendar → Refresh → Plan around my agenda → review proposed quests. Show only the synthetic events and avoid recording unrelated private details. Confirm only if appropriate.")
            mark("04-calendar-end")
            mark("05-adventure-start")
            pause("Show Weekly Adventure, Quest Pace (real history or honest empty state), a 5/8-EP quest, and Co-op Focus. Pause/stop the timer after demonstrating it. Do not automatically complete anything.")
            mark("05-adventure-end")
            pause("Close other panels. Open Menu → Camera check-in or the home Camera hotspot. Leave the photo journal open.")
            mark("06-real-photo-start")
            pick(page, "Gallery", args.memory_photo)
            page.get_by_alt_text("Photo selected for your journal").wait_for(timeout=15000)
            page.wait_for_timeout(1200)
            button(page, "Analyze with Gemini").click()
            mark("06-analysis-wait")
            button(page, "Use this suggestion").wait_for(timeout=60000)
            mark("06-analysis-review")
            page.wait_for_timeout(1700)
            button(page, "Use this suggestion").click()
            page.locator("#activity").fill("DJed at my first club — a past memory.")
            page.locator("#memory-title").fill("First Club DJ Set")
            pause("Review the historical memory, category and quest matches. Leave unrelated quest matches unticked. Confirm only if you want this memory saved to the test account.")
            button(page, "Keep this memory").click()
            mark("06-confirmed")
            pause("Let the actual reward and Gemini-generated collectible appear. Do not record a fabricated result. Once the image appears, open it and return here.")
            mark("06-generated-reveal")
            page.wait_for_timeout(4500)
            mark("06-photo-end")
            mark("07-world-start")
            pause("Show actual character stats, achievements, furniture and room growth. Use only unlocked items. Do not simulate a reward.")
            mark("07-world-end")
            mark("08-social-start")
            pause("A second consenting player joins Google Singapore from their own browser. Show Join together, walking/emotes, Buddy List, new shared venue and Home. Hide any private info.")
            mark("08-social-end")
            mark("09-close-start")
            page.wait_for_timeout(10000)
            mark("09-close-end")
        except (KeyboardInterrupt, Exception) as exc:
            print("Capture stopped:", exc, flush=True)
            mark("capture-stopped", "Keep only verified successful footage; check the app and retry.")
        finally:
            # Close the context before saving video. Never persist auth state.
            context.close()
            if video:
                video.save_as(str(args.output / "app-tab.webm"))
            browser.close()
            (args.output / "shots.json").write_text(json.dumps(marks, indent=2), encoding="utf-8")
            print(f"Raw app video and approximate shot markers: {args.output}")
            print("Private raw footage: review, trim OAuth/personal details, and add the real Live audio separately.")


if __name__ == "__main__":
    main()
