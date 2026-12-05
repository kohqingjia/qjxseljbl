#!/usr/bin/env python3
"""Assemble reviewed real demo chapters. Requires ffmpeg + ffprobe on PATH."""
import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

CHAPTERS = [
    ("01-hook.mp4", 10), ("02-avatar.mp4", 15), ("03-live.mp4", 23),
    ("04-calendar.mp4", 15), ("05-adventure.mp4", 22), ("06-photo.mp4", 30),
    ("07-world.mp4", 20), ("08-social.mp4", 28), ("09-close.mp4", 12),
]


def run(*args):
    subprocess.run([str(x) for x in args], check=True)


def probe(path):
    result = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)
    ], text=True)
    data = json.loads(result)
    duration = float(data["format"]["duration"])
    audio = any(x["codec_type"] == "audio" for x in data["streams"])
    return duration, audio


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--clips", required=True, type=Path, help="Reviewed chapter MP4 files outside the repo")
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--narration", type=Path, help="Optional aligned narration audio; silence during actual Gemini Live")
    args = parser.parse_args()
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        parser.error("Install FFmpeg and ffprobe first.")
    root = Path(__file__).resolve().parent.parent
    args.output = args.output.expanduser().resolve()
    if root == args.output or root in args.output.parents:
        parser.error("Write the final video outside the public repository.")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    sources = []
    total = 0.0
    for name, target in CHAPTERS:
        path = (args.clips / name).expanduser().resolve()
        if not path.is_file():
            parser.error(f"Missing reviewed clip: {name}")
        length, audio = probe(path)
        if length > target + 0.20:
            parser.error(f"{name} is {length:.1f}s, longer than its {target}s budget. Trim manually; don't cut spoken replies.")
        sources.append((path, length, audio))
        total += length
    if total >= 180:
        parser.error(f"Total {total:.2f}s exceeds the competition limit. Trim first.")
    if args.narration:
        args.narration = args.narration.expanduser().resolve()
        if not args.narration.is_file():
            parser.error("Narration file not found.")
    with tempfile.TemporaryDirectory(prefix="daylings-edit-") as tmp:
        folder = Path(tmp)
        normalized = []
        for i, (path, length, audio) in enumerate(sources):
            out = folder / f"chapter-{i:02}.mp4"
            cmd = ["ffmpeg", "-y", "-i", str(path)]
            if not audio:
                cmd += ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
            cmd += [
                "-map", "0:v:0", "-map", "0:a:0" if audio else "1:a:0",
                "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30,setsar=1",
                "-af", "apad", "-t", str(length), "-c:v", "libx264", "-preset", "fast",
                "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "48000",
                "-ac", "2", "-b:a", "192k", "-movflags", "+faststart", str(out),
            ]
            run(*cmd)
            normalized.append(out)
        manifest = folder / "concat.txt"
        manifest.write_text("".join(f"file '{p.name}'\n" for p in normalized), encoding="utf-8")
        joined = folder / "joined.mp4"
        run("ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", manifest, "-c", "copy", joined)
        if args.narration:
            # Preserve original live audio. Narration must be aligned and quiet during real conversation.
            run("ffmpeg", "-y", "-i", joined, "-i", args.narration,
                "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]",
                "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                "-movflags", "+faststart", args.output)
        else:
            shutil.copyfile(joined, args.output)
    seconds, _ = probe(args.output)
    if seconds >= 180:
        raise SystemExit(f"Final output is {seconds:.2f}s; trim before submitting.")
    print(f"Review your video: {args.output} ({seconds:.2f}s)")


if __name__ == "__main__":
    main()
