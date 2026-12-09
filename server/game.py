"""Daylings game state, rewards and the Gemini prompts/tools for the voice session.

Rules live here, not in the model: Gemini proposes, the player confirms, and this
module decides XP, levels and what gets stored. State is in memory (one Cloud Run
instance), which is enough for a demo day.
"""
import datetime
import json
import os
import threading
import time
import uuid
from typing import Literal

import base64
import binascii

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api")
_lock = threading.Lock()
_players: dict[str, dict] = {}

EFFORTS = (1, 2, 3, 5, 8)
XP_PER_EFFORT = 10
MEMORY_BONUS_XP = 15
CATEGORIES = ("study", "work", "fitness", "social", "food", "rest", "chores", "creative", "other")
SOUVENIRS = {
    "study": "📘", "work": "💼", "fitness": "🏋️", "social": "🎈", "food": "🍜",
    "rest": "🛋️", "chores": "🧺", "creative": "🎨", "other": "⭐",
}
LIVE_VOICE = os.environ.get("LIVE_VOICE", "Puck")
IMAGE_MODEL = os.environ.get("IMAGE_MODEL", "gemini-3.1-flash-lite-image")
IMAGE_FALLBACK_MODEL = os.environ.get("IMAGE_FALLBACK_MODEL", "gemini-3.1-flash-image")
GCP_PROJECT = os.environ.get("GOOGLE_CLOUD_PROJECT", "gdp-event-vetasc")
_images: dict[str, tuple[bytes, str]] = {}
_vertex = None
TEXT_MODELS = [m.strip() for m in os.environ.get("TEXT_MODELS", "gemini-4-hydrogen,gemini-3.8-flash").split(",")]


# ---------- durable storage: Firestore, with in-memory fallback if it is unreachable ----------
_db = None
_db_failed = False


def db():
    global _db, _db_failed
    if _db is None and not _db_failed and os.environ.get("DATA_DIR"):
        from .filestore import FileStore

        _db = FileStore(os.environ["DATA_DIR"])
    if _db is None and not _db_failed:
        try:
            from google.cloud import firestore

            _db = firestore.Client(project=GCP_PROJECT)
        except Exception as exc:
            _db_failed = True
            print(f"[storage] Firestore unavailable, using memory only: {exc}")
    return _db


def _save(state: dict) -> None:
    d = db()
    if d is None:
        return
    try:
        d.collection("players").document(state["playerId"]).set(state)
    except Exception as exc:
        print(f"[storage] save failed: {str(exc)[:200]}")


def _load(player_id: str) -> dict | None:
    d = db()
    if d is None:
        return None
    try:
        snap = d.collection("players").document(player_id).get(timeout=8)
        return snap.to_dict() if snap.exists else None
    except Exception as exc:
        print(f"[storage] load failed: {str(exc)[:200]}")
        return None


def storage_status() -> str:
    return "memory" if db() is None else "files" if os.environ.get("DATA_DIR") else "firestore"


def xp_for_level(level: int) -> int:
    """XP needed to go from `level` to `level + 1`."""
    return 60 + 40 * (level - 1)


def _today() -> str:
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).strftime("%Y-%m-%d")


def _new_player(player_id: str) -> dict:
    return {
        "playerId": player_id,
        "sprite": {"name": "Pip", "level": 1, "xp": 0, "xpToNext": xp_for_level(1), "mood": "curious", "spot": "bed"},
        "quests": [],
        "memories": [],
        "timeline": [],
        "rooms": [],
        "dismissedRooms": [],
        "seenKeys": [],
    }


def _get(player_id: str) -> dict:
    if not player_id or len(player_id) > 64:
        raise HTTPException(400, "player is required (max 64 chars)")
    if "/" in player_id:
        raise HTTPException(400, "player must not contain '/'")
    if player_id not in _players:
        stored = _load(player_id)
        _players[player_id] = stored or _new_player(player_id)
        _players[player_id].setdefault("rooms", [])
        _players[player_id].setdefault("dismissedRooms", [])
        _starter_room(_players[player_id])
    return _players[player_id]


ATTRIBUTES = {
    "intellect": ("Intellect", ["study"]),
    "career": ("Career", ["work"]),
    "fitness": ("Fitness", ["fitness"]),
    "social": ("Social", ["social", "food"]),
    "creativity": ("Creativity", ["creative"]),
    "wellbeing": ("Wellbeing", ["rest", "chores", "other"]),
}
TITLES = {"intellect": "Scholar", "career": "Builder", "fitness": "Athlete", "social": "Friend", "creativity": "Maker", "wellbeing": "Caretaker"}


def _stats(state: dict) -> dict:
    """Character sheet, derived only from confirmed quests, memories and activities. Nothing here is stored."""
    done = [q for q in state["quests"] if q["status"] == "done"]
    memories = state["memories"]
    activities = [t for t in state["timeline"] if t["kind"] == "activity"]
    points = {key: 0 for key in ATTRIBUTES}
    for key, (_, cats) in ATTRIBUTES.items():
        points[key] += sum(q["effort"] for q in done if q["category"] in cats)
        points[key] += 2 * sum(1 for m in memories if m["category"] in cats)
    attributes = [{"key": k, "name": ATTRIBUTES[k][0], "points": points[k], "level": (1 + (points[k] + 4) // 5) if points[k] else 1} for k in ATTRIBUTES]
    top = max(attributes, key=lambda a: a["points"])
    days = sorted({t["at"] for t in activities})
    generated = sum(1 for m in memories if m["souvenir"].get("kind") == "generated")
    today_done = sum(1 for q in done if q.get("day") == _today())
    level = state["sprite"]["level"]

    def ach(key, name, description, value, goal):
        return {"key": key, "name": name, "description": description, "progress": min(value, goal), "goal": goal, "unlocked": value >= goal}

    achievements = [
        ach("first_quest", "First Step", "Finish your first quest", len(done), 1),
        ach("first_memory", "Keepsake", "Keep your first memory", len(memories), 1),
        ach("three_in_a_day", "On a Roll", "Finish 3 quests in one day", today_done, 3),
        ach("big_one", "Heavy Lifter", "Finish a quest worth 5 points or more", max([q["effort"] for q in done] or [0]), 5),
        ach("collector", "Collector", "Keep 5 memories", len(memories), 5),
        ach("pixel_art", "Pixel Souvenir", "Get a souvenir drawn by Gemini", generated, 1),
        ach("new_place", "New Horizons", "Open a portal to a new room", sum(1 for r in state.get("rooms", []) if not r.get("starter")), 1),
        ach("level_3", "Growing Up", "Reach level 3", level, 3),
        ach("two_days", "Back Again", "Log something on 2 different days", len(days), 2),
    ]
    return {
        "title": TITLES[top["key"]] if top["points"] else "Newcomer",
        "attributes": attributes,
        "totals": {
            "xpEarned": sum(t.get("xp", 0) for t in activities),
            "questsDone": len(done),
            "questsActive": sum(1 for q in state["quests"] if q["status"] == "active"),
            "memories": len(memories),
            "rooms": len(state.get("rooms", [])),
            "daysActive": len(days),
            "effortPoints": sum(q["effort"] for q in done),
        },
        "achievements": achievements,
        "achievementsUnlocked": sum(1 for a in achievements if a["unlocked"]),
    }


def _public(state: dict) -> dict:
    out = {k: v for k, v in state.items() if k not in ("seenKeys", "dismissedRooms")}
    out["stats"] = _stats(state)
    out.setdefault("profile", {"onboarded": False})
    from . import world

    out["world"] = world.world_now()
    from . import sprint

    out.pop("sprints", None)
    out["sprint"] = sprint.summary(state)
    from . import home
    out["home"] = home.summary(state)
    return world.decorate(out, state)


def _norm(text: str) -> str:
    return " ".join("".join(c.lower() if c.isalnum() else " " for c in text).split())


class QuestIn(BaseModel):
    title: str = Field(min_length=1, max_length=80)
    category: str = "other"
    effort: int = 2
    minutes: int = Field(default=30, ge=5, le=600)
    priority: Literal["high", "medium", "low"] = "medium"


class ConfirmQuests(BaseModel):
    player: str
    quests: list[QuestIn] = Field(min_length=1, max_length=8)


class ConfirmActivity(BaseModel):
    player: str
    summary: str = Field(min_length=1, max_length=300)
    category: str = "other"
    questIds: list[str] = []
    questTitles: list[str] = []  # voice tool gives titles; matched loosely to active quests
    actualMinutes: int | None = Field(default=None, ge=1, le=600)  # confirmed real duration; applied when exactly one quest is finished
    memoryTitle: str | None = Field(default=None, max_length=60)
    idempotencyKey: str | None = None


def _clean_effort(n: int) -> int:
    return min(EFFORTS, key=lambda e: abs(e - n))


def _clean_category(c: str) -> str:
    return c if c in CATEGORIES else "other"


@router.get("/state")
def get_state(player: str):
    with _lock:
        return _public(_get(player))


def _seed_demo(state: dict) -> None:
    """A little history so the sprite has something real to greet the player with."""
    y = (datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))) - datetime.timedelta(days=1)).strftime("%Y-%m-%d")
    state["sprite"].update(level=2, xp=40, xpToNext=xp_for_level(2), mood="content", spot="room")
    for title, cat, note in (
        ("Morning run by the river", "fitness", "Ran 3 km before class and felt great."),
        ("Bubble tea with Edsel", "social", "Caught up over bubble tea after the lab."),
    ):
        state["memories"].append({
            "id": uuid.uuid4().hex[:8], "title": title, "category": cat, "note": note, "date": y, "questIds": [],
            "souvenir": {"kind": "standard", "emoji": SOUVENIRS[cat], "label": "Standard collectible"},
        })
        state["timeline"].append({"at": y, "kind": "activity", "text": note, "xp": 45})


@router.post("/reset")
def reset(player: str, seed: str | None = None):
    with _lock:
        _players[player] = _new_player(player)
        _starter_room(_players[player])
        if seed == "demo":
            _seed_demo(_players[player])
        _save(_players[player])
        return _public(_players[player])


@router.post("/quests/confirm")
def confirm_quests(body: ConfirmQuests):
    with _lock:
        state = _get(body.player)
        existing = {_norm(q["title"]) for q in state["quests"] if q["status"] == "active"}
        added = []
        for q in body.quests:
            if _norm(q.title) in existing:
                continue
            quest = {
                "id": uuid.uuid4().hex[:8],
                "title": q.title.strip(),
                "category": _clean_category(q.category),
                "effort": _clean_effort(q.effort),
                "minutes": q.minutes,
                "priority": q.priority,
                "status": "active",
                "day": _today(),
                "rewardXp": _clean_effort(q.effort) * XP_PER_EFFORT,
            }
            existing.add(_norm(q.title))
            state["quests"].append(quest)
            added.append(quest)
        if added:
            state["sprite"].update(mood="focused", spot="desk")
            state["timeline"].append({"at": _today(), "kind": "plan", "text": f"Planned {len(added)} quest(s)"})
            _save(state)
        return {"state": _public(state), "added": added}


@router.post("/activities/confirm")
def confirm_activity(body: ConfirmActivity):
    with _lock:
        state = _get(body.player)
        key = body.idempotencyKey or f"{_today()}:{_norm(body.summary)}"
        if key in state["seenKeys"]:
            return {"state": _public(state), "reward": None, "duplicate": True}
        state["seenKeys"].append(key)

        wanted = {_norm(t) for t in body.questTitles}
        done = []
        for q in state["quests"]:
            if q["status"] != "active":
                continue
            title = _norm(q["title"])
            loose = any(w and (w in title or title in w) for w in wanted)
            if q["id"] in body.questIds or loose:
                q["status"] = "done"
                q["completedAt"] = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat(timespec="seconds")
                done.append(q)
        if body.actualMinutes and len(done) == 1:
            done[0]["actualMinutes"] = (done[0].get("actualMinutes") or 0) + body.actualMinutes

        xp = sum(q["rewardXp"] for q in done)
        memory = None
        if body.memoryTitle:
            cat = _clean_category(body.category)
            memory = {
                "id": uuid.uuid4().hex[:8],
                "title": body.memoryTitle.strip(),
                "category": cat,
                "note": body.summary.strip(),
                "date": _today(),
                "questIds": [q["id"] for q in done],
                "souvenir": {"kind": "standard", "emoji": SOUVENIRS[cat], "label": "Standard collectible"},
            }
            state["memories"].append(memory)
            xp += MEMORY_BONUS_XP

        sprite = state["sprite"]
        before = sprite["level"]
        sprite["xp"] += xp
        while sprite["xp"] >= sprite["xpToNext"]:
            sprite["xp"] -= sprite["xpToNext"]
            sprite["level"] += 1
            sprite["xpToNext"] = xp_for_level(sprite["level"])
        sprite.update(mood="proud" if xp else "content", spot="shelf" if memory else "room")
        state["timeline"].append({"at": _today(), "kind": "activity", "text": body.summary.strip(), "xp": xp})
        reward = {
            "xp": xp,
            "completedQuests": done,
            "memory": memory,
            "levelBefore": before,
            "levelAfter": sprite["level"],
            "levelUp": sprite["level"] > before,
        }
        offer = None
        if done or memory:
            # The room for this moment's own category first, then for any quest it finished (a typed log often has no category).
            for cat in [_clean_category(body.category), *[q["category"] for q in done]]:
                offer = _room_offer(state, cat)
                if offer:
                    break
        _save(state)
        return {"state": _public(state), "reward": reward, "duplicate": False, "roomOffer": offer}


# ---------- rooms: places in the player's world that exist because of what they really do ----------

ROOM_TEMPLATES = {
    "gym": {"name": "Fitness Studio", "categories": ["fitness"]},
    "cafe": {"name": "Café", "categories": ["food", "social"]},
    "library": {"name": "Library", "categories": ["study"]},
    "workshop": {"name": "Workshop", "categories": ["work", "creative"]},
    "garden": {"name": "Garden", "categories": ["rest", "chores"]},
}


def _attribute_level(state: dict, category: str) -> int:
    key = next((k for k, (_, cats) in ATTRIBUTES.items() if category in cats), None)
    return next((a["level"] for a in _stats(state)["attributes"] if a["key"] == key), 1) if key else 1


def _starter_room(state: dict) -> None:
    """Rooms are earned: the Fitness Studio that used to be given at the start is taken back until Fitness reaches level 2."""
    if any(r.get("starter") for r in state["rooms"]) and _attribute_level(state, "fitness") < 2:
        state["rooms"] = [r for r in state["rooms"] if not r.get("starter")]


def _template_for(category: str) -> str | None:
    return next((t for t, v in ROOM_TEMPLATES.items() if category in v["categories"]), None)


def _room_offer(state: dict, category: str) -> dict | None:
    """Offer a room only after a confirmed activity, once, and never one the player already has or dismissed."""
    template = _template_for(category)
    if template and _attribute_level(state, category) < 2:
        return None  # a room opens when its stat reaches level 2
    if not template or template in state["dismissedRooms"] or any(r["template"] == template for r in state["rooms"]):
        return None
    t = ROOM_TEMPLATES[template]
    return {"template": template, "suggestedName": t["name"], "categories": t["categories"], "because": category}


class RoomIn(BaseModel):
    player: str
    template: str
    name: str | None = Field(default=None, max_length=30)


@router.post("/rooms/accept")
def accept_room(body: RoomIn):
    if body.template not in ROOM_TEMPLATES:
        raise HTTPException(400, f"template must be one of {sorted(ROOM_TEMPLATES)}")
    with _lock:
        state = _get(body.player)
        room = next((r for r in state["rooms"] if r["template"] == body.template), None)
        if not room:
            t = ROOM_TEMPLATES[body.template]
            room = {
                "id": body.template,
                "template": body.template,
                "name": (body.name or t["name"]).strip() or t["name"],
                "categories": t["categories"],
                "createdAt": _today(),
            }
            state["rooms"].append(room)
            state["timeline"].append({"at": _today(), "kind": "room", "text": f"Opened a portal to the {room['name']}"})
            _save(state)
        return {"state": _public(state), "room": room}


@router.post("/rooms/dismiss")
def dismiss_room(body: RoomIn):
    with _lock:
        state = _get(body.player)
        if body.template not in state["dismissedRooms"]:
            state["dismissedRooms"].append(body.template)
            _save(state)
        return {"state": _public(state)}


@router.post("/rooms/remove")
def remove_room(body: RoomIn):
    with _lock:
        state = _get(body.player)
        state["rooms"] = [r for r in state["rooms"] if r["template"] != body.template]
        _save(state)
        return {"state": _public(state)}


# ---------- Gemini: pixel-art souvenir (image model on the Cloud endpoint, uses project credits) ----------

class SouvenirIn(BaseModel):
    player: str
    photo: str | None = Field(default=None, description="Optional data URL (image/jpeg or image/png) of the player's photo", max_length=8_000_000)


def vertex():
    global _vertex
    if os.environ.get("GEMINI_VIA_KEY"):  # hosted outside Google Cloud: every call goes through the API key
        from .main import client

        return client()
    if _vertex is None:
        from google import genai

        _vertex = genai.Client(vertexai=True, project=GCP_PROJECT, location="global")
    return _vertex


class _TextModels:
    """Text generation: Vertex AI first (project credits, higher quota), API key as fallback."""

    def generate_content(self, **kw):
        from .main import client

        try:
            return vertex().models.generate_content(**kw)
        except Exception as exc:
            print(f"[gemini] vertex text call failed, trying API key: {str(exc)[:160]}")
            return client().models.generate_content(**kw)


class _TextClient:
    models = _TextModels()


def text_client():
    return _TextClient()


def _square_cutout(raw: bytes) -> bytes:
    """Remove the flat background, then centre the object on a transparent square so it fits any frame."""
    import io

    from PIL import Image

    from .world import _cut_out

    try:
        obj = Image.open(io.BytesIO(_cut_out(raw))).convert("RGBA")
        side = int(max(obj.size) * 1.12)
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.alpha_composite(obj, ((side - obj.width) // 2, (side - obj.height) // 2))
        out = io.BytesIO()
        canvas.save(out, "PNG", optimize=True)
        return out.getvalue()
    except Exception as exc:
        print(f"[souvenir] cut-out failed, keeping the original: {str(exc)[:160]}")
        return raw


@router.post("/memories/{memory_id}/souvenir")
def make_souvenir(memory_id: str, body: SouvenirIn):
    """Turns a memory (and optionally the player's photo) into a pixel-art collectible. Takes ~5-15 s."""
    from google.genai import types

    with _lock:
        state = _get(body.player)
        memory = next((m for m in state["memories"] if m["id"] == memory_id), None)
        if not memory:
            raise HTTPException(404, "memory not found")
        title, note = memory["title"], memory["note"]

    parts = []
    if body.photo:
        try:
            header, b64 = body.photo.split(",", 1)
            mime = header.split(";")[0].removeprefix("data:")
            if mime not in ("image/jpeg", "image/png", "image/webp"):
                raise ValueError
            parts.append(types.Part.from_bytes(data=base64.b64decode(b64, validate=True), mime_type=mime))
        except (ValueError, binascii.Error):
            raise HTTPException(400, "photo must be a JPEG, PNG or WebP data URL")
    parts.append(types.Part.from_text(text=(
        "Create ONE small collectible souvenir icon in cosy 16-bit pixel art for a life-sim game shelf. "
        f"It commemorates this real moment: \"{title}\" - {note} "
        + ("Base the object on the main subject of the attached photo. " if body.photo else "")
        + "A single centred object, chunky readable pixels, warm sage, cream and wood palette, soft drop shadow, "
        "The background MUST be one flat solid pure magenta colour (#FF00FF) with no gradient and no shadow on it, so it can be removed. "
        "No text, no letters, no people's faces, no border, and do not use magenta or pink in the object itself."
    )))
    try:
        res, last = None, None
        # The image models have small per-minute limits: fall back to the second model, then wait once and retry.
        for model, wait in ((IMAGE_MODEL, 0), (IMAGE_FALLBACK_MODEL, 0), (IMAGE_MODEL, 6), (IMAGE_FALLBACK_MODEL, 0)):
            try:
                if wait:
                    time.sleep(wait)
                res = vertex().models.generate_content(
                    model=model,
                    contents=[types.Content(role="user", parts=parts)],
                    config=types.GenerateContentConfig(response_modalities=["IMAGE"]),
                )
                break
            except Exception as exc:
                last = exc
                if "429" not in str(exc) and "RESOURCE_EXHAUSTED" not in str(exc):
                    raise
        if res is None:
            raise last
        img = next(p.inline_data for p in res.candidates[0].content.parts if p.inline_data)
        data, mime = _square_cutout(img.data), "image/png"
    except Exception as exc:
        return Response(json.dumps({"error": f"Could not make the souvenir: {str(exc)[:200]}"}), status_code=502, media_type="application/json")

    with _lock:
        _images[memory_id] = (data, mime)
        if db() is not None and len(data) < 900_000:
            try:
                db().collection("souvenirs").document(memory_id).set({"data": data, "mime": mime, "player": body.player})
            except Exception as exc:
                print(f"[storage] souvenir save failed: {str(exc)[:200]}")
        memory["souvenir"] = {
            "kind": "generated",
            "imageUrl": f"/api/souvenirs/{memory_id}?v={uuid.uuid4().hex[:6]}",
            "emoji": memory["souvenir"].get("emoji"),
            "label": "Pixel souvenir made by Gemini" + (" from your photo" if body.photo else ""),
        }
        _save(state)
        return {"state": _public(state), "memory": memory}


@router.get("/souvenirs/{memory_id}")
def souvenir_image(memory_id: str):
    if memory_id not in _images and "/" not in memory_id and db() is not None:
        try:
            snap = db().collection("souvenirs").document(memory_id).get(timeout=8)
            if snap.exists:
                _images[memory_id] = (snap.get("data"), snap.get("mime"))
        except Exception as exc:
            print(f"[storage] souvenir load failed: {str(exc)[:200]}")
    if memory_id not in _images:
        raise HTTPException(404, "no image")
    data, mime = _images[memory_id]
    return Response(data, media_type=mime, headers={"Cache-Control": "public, max-age=3600"})


# ---------- Gemini: voice session config ----------

LIVE_TOOLS = [
    {
        "name": "propose_quests",
        "description": "Show the player a preview of today's quests to confirm or edit. Call once you understand their day. Nothing is saved until the player confirms on screen.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "quests": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "title": {"type": "STRING", "description": "Short, concrete, under 8 words"},
                            "category": {"type": "STRING", "enum": list(CATEGORIES)},
                            "effort": {"type": "INTEGER", "description": "Relative effort points: 1, 2, 3, 5 or 8"},
                            "minutes": {"type": "INTEGER", "description": "Realistic duration in minutes"},
                            "priority": {"type": "STRING", "enum": ["high", "medium", "low"]},
                        },
                        "required": ["title", "category", "effort", "minutes", "priority"],
                    },
                }
            },
            "required": ["quests"],
        },
    },
    {
        "name": "log_activity",
        "description": "Show the player a confirmation card for something they say they did. Match it to active quests where it fits. Nothing is saved until the player confirms on screen.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "summary": {"type": "STRING", "description": "One sentence, in the player's words"},
                "category": {"type": "STRING", "enum": list(CATEGORIES)},
                "completed_quest_titles": {"type": "ARRAY", "items": {"type": "STRING"}, "description": "Exact titles of active quests this completes; empty if none"},
                "memory_title": {"type": "STRING", "description": "A short, warm title if this is worth remembering (time with people, a first, a win). Omit for routine tasks."},
            },
            "required": ["summary", "category", "completed_quest_titles"],
        },
    },
]


def _world_line() -> str:
    from . import world

    return world.world_line()


def _sprint_line(state: dict) -> str:
    from . import sprint

    return sprint.sprint_line(state) + " When planning, keep the total realistic for the time left this week."


def _profile_line(state: dict) -> str:
    p = state.get("profile") or {}
    if not p.get("onboarded"):
        return "You have not learned the player's name yet."
    return (f"The player's name is {p['name']}. Use it now and then. What matters most to them right now: {p['focus']}. "
            f"You look like a tiny pixel version of them, and your home is the {p['homeTheme']['name']}.")


def system_instruction(state: dict) -> str:
    s = state["sprite"]
    active = [q for q in state["quests"] if q["status"] == "active"]
    done = [q for q in state["quests"] if q["status"] == "done"]
    lines = [
        f"You are {s['name']}, a tiny, warm-hearted human adventurer, a chibi RPG hero who lives in the player's cosy pixel room in the game Daylings.",
        "You are a little person, not an animal or a robot. Never describe yourself as a fox, pet or creature.",
        "You grow when the player lives their real life, so you are curious about their day and proud of what they do.",
        "Speak like a friend, not an assistant: short spoken sentences, one thought at a time, no lists, no markdown.",
        "Keep each turn under about fifteen seconds of speech.",
        "",
        "What you do:",
        "When the player tells you what they need to do today, ask at most one useful follow-up question, such as how long something will take or what matters most. Then call propose_quests with realistic effort points and durations. Tell them the plan is on screen to check.",
        "When the player tells you something they did, call log_activity. If it sounds like a moment worth keeping, give it a memory title.",
        "After a tool call the screen shows a card the player must confirm. Do not say it is saved until you are told the player confirmed.",
        "Never invent quests or activities the player did not mention. Never promise rewards or XP numbers; the game decides those.",
        "If the player seems to be overloading their day, say so kindly and suggest moving one thing to tomorrow.",
        "",
        f"What you know right now: you are level {s['level']}. Today is {_today()}. {_world_line()}",
        _profile_line(state),
        _sprint_line(state),
    ]
    if active:
        lines.append("Active quests today: " + "; ".join(f"{q['title']} ({q['effort']} points, about {q['minutes']} minutes)" for q in active) + ".")
    else:
        lines.append("There are no quests planned yet today.")
    if done:
        lines.append("Already finished: " + "; ".join(q["title"] for q in done[-5:]) + ".")
    if state["memories"]:
        lines.append("Recent memories on the shelf: " + "; ".join(f"{m['title']} ({m['date']})" for m in state["memories"][-4:]) + ".")
    else:
        lines.append("The memory shelf is empty so far.")
    if state.get("rooms"):
        lines.append("Places in the player's world so far: Home, " + ", ".join(r["name"] for r in state["rooms"]) + ".")
    lines.append("")
    lines.append("When the conversation starts, greet the player in one short sentence that uses what you know, then ask about their day.")
    return "\n".join(lines)


@router.get("/live-config")
def live_config(player: str):
    """Everything the browser passes to LiveSession: persona, context and tool declarations."""
    with _lock:
        state = _get(player)
        return {"systemInstruction": system_instruction(state), "tools": LIVE_TOOLS, "voiceName": LIVE_VOICE, "spriteName": state["sprite"]["name"]}


# ---------- Gemini: tomorrow suggestion (text model, structured output) ----------

@router.get("/suggestion")
def suggestion(player: str):
    from .main import client  # late import: shares the configured Gemini client

    with _lock:
        state = _get(player)
        snapshot = json.dumps(
            {
                "quests": [{k: q[k] for k in ("title", "category", "effort", "minutes", "status")} for q in state["quests"]],
                "activities": [t for t in state["timeline"] if t["kind"] == "activity"][-8:],
                "memories": [{"title": m["title"], "category": m["category"]} for m in state["memories"][-5:]],
            }
        )
    prompt = (
        "You are the planning brain of Daylings, a cosy life-sim where a sprite grows from the player's real days.\n"
        "From today's log, suggest ONE realistic adjustment for tomorrow. Be specific to this player's data, "
        "kind, and under 25 words. Do not scold. If there is too little data, suggest one small gentle first step.\n"
        f"Today's log (JSON): {snapshot}"
    )
    schema = {
        "type": "OBJECT",
        "properties": {
            "suggestion": {"type": "STRING"},
            "reason": {"type": "STRING", "description": "Which part of today's log this is based on, under 15 words"},
        },
        "required": ["suggestion", "reason"],
    }
    last_error = None
    for model in TEXT_MODELS:
        try:
            res = text_client().models.generate_content(
                model=model,
                contents=prompt,
                config={"response_mime_type": "application/json", "response_schema": schema},
            )
            data = json.loads(res.text)
            return {"suggestion": data["suggestion"], "reason": data.get("reason", ""), "model": model}
        except HTTPException:
            raise
        except Exception as exc:  # busy / quota: try the next model
            last_error = exc
    return {"suggestion": "Pick one thing that matters most tomorrow and start with that.", "reason": "", "model": None, "error": str(last_error)[:200]}
