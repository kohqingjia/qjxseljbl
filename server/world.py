"""World clock + weather, onboarding with a Gemini-drawn avatar, and the quest board.

Kept apart from game.py so the core reward rules stay small. Everything here follows the
same rule: Gemini proposes or draws, the player confirms, the server decides what is stored.
"""
import base64
import binascii
import datetime
import io
import json
import time
import threading
import urllib.request
import uuid
from typing import Literal

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

from . import game
from .game import (ATTRIBUTES, CATEGORIES, TEXT_MODELS, XP_PER_EFFORT, _clean_category, _clean_effort, _get, _lock,
                   _norm, _public, _save, _today, db, vertex)

router = APIRouter(prefix="/api")
SGT = datetime.timezone(datetime.timedelta(hours=8))
AVATAR_MODEL = "gemini-3.1-flash-image"

# ---------- clock and weather (Singapore; Open-Meteo, free, no key, no user data sent) ----------

_weather_cache: dict = {"at": 0.0, "data": None}
WMO = {
    0: ("clear", "Clear"), 1: ("clear", "Mostly clear"), 2: ("cloudy", "Partly cloudy"), 3: ("cloudy", "Overcast"),
    45: ("fog", "Hazy"), 48: ("fog", "Hazy"),
    51: ("drizzle", "Light drizzle"), 53: ("drizzle", "Drizzle"), 55: ("drizzle", "Heavy drizzle"),
    61: ("rain", "Light rain"), 63: ("rain", "Rain"), 65: ("rain", "Heavy rain"),
    80: ("rain", "Showers"), 81: ("rain", "Showers"), 82: ("rain", "Heavy showers"),
    95: ("storm", "Thunderstorm"), 96: ("storm", "Thunderstorm"), 99: ("storm", "Thunderstorm"),
}


def _phase(hour: int) -> str:
    if 5 <= hour < 7:
        return "dawn"
    if 7 <= hour < 17:
        return "day"
    if 17 <= hour < 19:
        return "dusk"
    return "night"


def world_now() -> dict:
    now = datetime.datetime.now(SGT)
    if time.time() - _weather_cache["at"] > 600:
        try:
            url = ("https://api.open-meteo.com/v1/forecast?latitude=1.29&longitude=103.85"
                   "&current=temperature_2m,weather_code,is_day&timezone=Asia%2FSingapore")
            with urllib.request.urlopen(url, timeout=6) as res:
                cur = json.load(res)["current"]
            kind, label = WMO.get(int(cur["weather_code"]), ("cloudy", "Cloudy"))
            _weather_cache["data"] = {"kind": kind, "label": label, "tempC": round(cur["temperature_2m"]), "source": "open-meteo"}
        except Exception:
            if _weather_cache["data"] is None:
                _weather_cache["data"] = {"kind": "clear", "label": "Clear", "tempC": None, "source": "fallback"}
        _weather_cache["at"] = time.time()
    return {
        "city": "Singapore",
        "timezone": "Asia/Singapore",
        "iso": now.isoformat(timespec="seconds"),
        "time": now.strftime("%H:%M"),
        "hour": now.hour,
        "phase": _phase(now.hour),
        "weather": _weather_cache["data"],
    }


def world_line() -> str:
    w = world_now()
    temp = f", about {w['weather']['tempC']} degrees" if w["weather"]["tempC"] is not None else ""
    return f"It is {w['time']} in Singapore ({w['phase']}). Outside the window: {w['weather']['label'].lower()}{temp}."


@router.get("/world")
def get_world():
    """Poll every minute or so. Drives the window, lighting and clock. Weather refreshes every 10 minutes."""
    return world_now()


# ---------- onboarding: who the player is, their starting room, and an avatar that looks like them ----------

HOME_THEMES = {
    "study": {"key": "study_nook", "name": "Study Nook", "props": ["bookshelf", "desk lamp", "stack of notes"], "palette": "sage and cream"},
    "fitness": {"key": "active_den", "name": "Active Den", "props": ["yoga mat", "dumbbells", "water bottle"], "palette": "teal and sand"},
    "social": {"key": "cosy_lounge", "name": "Cosy Lounge", "props": ["two beanbags", "board games", "string lights"], "palette": "peach and cream"},
    "creative": {"key": "makers_loft", "name": "Maker's Loft", "props": ["easel", "paint pots", "pinboard"], "palette": "mustard and plum"},
    "work": {"key": "builders_studio", "name": "Builder's Studio", "props": ["dual monitors", "whiteboard", "coffee mug"], "palette": "slate and wood"},
    "rest": {"key": "garden_room", "name": "Garden Room", "props": ["hanging plants", "reading chair", "tea set"], "palette": "leaf green and linen"},
}
_avatars: dict[str, tuple[bytes, str]] = {}


class OnboardIn(BaseModel):
    player: str
    name: str = Field(min_length=1, max_length=20, description="What the player wants to be called")
    focus: Literal["study", "fitness", "social", "creative", "work", "rest"] = "study"
    spriteName: str | None = Field(default=None, max_length=16)
    photo: str | None = Field(default=None, max_length=8_000_000, description="Optional selfie as a data URL. Sent to Gemini once, never stored.")
    look: str | None = Field(default=None, max_length=160, description="Optional text instead of a photo, e.g. 'short black hair, glasses, green hoodie'")


def _decode_photo(photo: str):
    from google.genai import types

    try:
        header, b64 = photo.split(",", 1)
        mime = header.split(";")[0].removeprefix("data:")
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            raise ValueError
        return types.Part.from_bytes(data=base64.b64decode(b64, validate=True), mime_type=mime)
    except (ValueError, binascii.Error):
        raise HTTPException(400, "photo must be a JPEG, PNG or WebP data URL")


def _cut_out(png_or_jpeg: bytes) -> bytes:
    """Remove the flat magenta background the model was asked for, crop, and shrink to a sprite-sized PNG."""
    from PIL import Image

    img = Image.open(io.BytesIO(png_or_jpeg)).convert("RGBA")
    img.thumbnail((640, 640), Image.NEAREST)
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            if r > 150 and b > 150 and g < 120 and abs(r - b) < 90:  # magenta-ish
                px[x, y] = (0, 0, 0, 0)
    box = img.getbbox()
    if box:
        img = img.crop(box)
    img.thumbnail((384, 384), Image.NEAREST)
    out = io.BytesIO()
    img.save(out, "PNG", optimize=True)
    return out.getvalue()


def _avatar_has_full_body(raw: bytes) -> bool:
    """Check generated art, not the source selfie; never publish a cropped bust."""
    from .game import text_client
    from google.genai import types

    # The generated image is already a small transparent PNG.
    part = types.Part.from_bytes(data=raw, mime_type="image/png")
    prompt = (
        "Inspect this generated pixel-art human sprite, ignoring its transparent background. "
        "Return fullBody=true ONLY if there is one complete standing character with the whole head, "
        "torso, both arms, two clearly drawn legs extending below the waist, and two visible feet or shoes. "
        "Reject portraits, waist-up art, cropped legs, missing feet, floating torsos and ambiguous silhouettes. "
        "A stylised chibi may have short legs but they must be visibly present."
    )
    schema = {"type": "OBJECT", "properties": {"fullBody": {"type": "BOOLEAN"}}, "required": ["fullBody"]}
    for model in TEXT_MODELS:
        try:
            res = text_client().models.generate_content(
                model=model, contents=[types.Content(role="user", parts=[part, types.Part.from_text(text=prompt)])],
                config={"response_mime_type": "application/json", "response_schema": schema},
            )
            return json.loads(res.text).get("fullBody") is True
        except Exception:
            continue
    # Fail closed: the existing full-body default sprite is safer than an unverified crop.
    return False


def _draw_avatar(photo: str | None, look: str | None) -> bytes:
    from google.genai import types

    parts = []
    if photo:
        parts.append(_decode_photo(photo))
    subject = (
        "Use the attached photo only as a reference for the person's hairstyle, hair colour, skin tone, "
        "glasses or facial hair and upper clothing. Never copy the photo framing or background. "
        "If the photo is a selfie or upper-body portrait, invent matching modest trousers and shoes."
        if photo else f"The character looks like this: {look or 'short dark hair, friendly face, green hoodie'}."
    )
    instruction = (
        "Draw exactly ONE complete HEAD-TO-TOE human chibi RPG game sprite in cosy 16-bit pixel art. "
        "The canvas shows the entire standing character, including the top of the hair, both arms, waist, "
        "TWO separate visible legs in trousers, and TWO visible shoes or feet, with clear empty margins "
        "around the top, sides AND underneath the shoes. No bust, no waist-up framing, no cropped feet. "
        "Use a centered portrait composition, approximately 2.5 to 3 heads tall, with the lower body "
        "clearly occupying the bottom third of the character. Front-facing, friendly smile, arms relaxed. "
        "Simple everyday clothing, chunky readable pixels with dark outlines. No weapons, no lettering, "
        "no shadow, no extra objects. Use a single flat solid pure magenta (#FF00FF) background. "
        + subject
    )
    for attempt in range(2):
        prompt = instruction + (" IMPORTANT: redraw the entire person; both distinct legs and shoes must be visible." if attempt else "")
        res = vertex().models.generate_content(
            model=AVATAR_MODEL,
            contents=[types.Content(role="user", parts=[*parts, types.Part.from_text(text=prompt)])],
            config=types.GenerateContentConfig(response_modalities=["IMAGE"]),
        )
        raw = next(p.inline_data.data for p in res.candidates[0].content.parts if p.inline_data)
        sprite = _cut_out(raw)
        if _avatar_has_full_body(sprite):
            return sprite
    raise ValueError("The drawing did not show both legs and feet. Try again or use the full-body default character.")


def _store_avatar(player: str, data: bytes) -> str:
    _avatars[player] = (data, "image/png")
    if db() is not None and len(data) < 900_000:
        try:
            db().collection("avatars").document(player).set({"data": data, "mime": "image/png"})
        except Exception as exc:
            print(f"[storage] avatar save failed: {str(exc)[:200]}")
    return f"/api/avatar/{player}?v={uuid.uuid4().hex[:6]}"


@router.post("/onboard")
def onboard(body: OnboardIn):
    """Creates the player's profile and starting room. With `photo` or `look`, also draws their avatar (about 10-20 s)."""
    theme = HOME_THEMES[body.focus]
    avatar_url, avatar_error = None, None
    if body.photo or body.look:
        try:
            avatar_url = _store_avatar(body.player, _draw_avatar(body.photo, body.look))
        except HTTPException:
            raise
        except Exception as exc:
            avatar_error = f"Could not draw your avatar: {str(exc)[:160]}"
    with _lock:
        state = _get(body.player)
        profile = state.get("profile") or {}
        profile.update({
            "name": body.name.strip(),
            "focus": body.focus,
            "onboarded": True,
            "homeTheme": theme,
            "joinedAt": profile.get("joinedAt") or _today(),
        })
        if avatar_url:
            profile["avatarUrl"] = avatar_url
        state["profile"] = profile
        if body.spriteName and body.spriteName.strip():
            state["sprite"]["name"] = body.spriteName.strip()
        _save(state)
        return {"state": _public(state), "avatarError": avatar_error}


class AvatarIn(BaseModel):
    player: str
    photo: str | None = Field(default=None, max_length=8_000_000)
    look: str | None = Field(default=None, max_length=160)


@router.post("/avatar")
def redraw_avatar(body: AvatarIn):
    """Draw the avatar again (new selfie, or a retry). The photo is sent to Gemini once and not stored."""
    if not (body.photo or body.look):
        raise HTTPException(400, "send photo or look")
    try:
        url = _store_avatar(body.player, _draw_avatar(body.photo, body.look))
    except HTTPException:
        raise
    except Exception as exc:
        return Response(json.dumps({"error": f"Could not draw your avatar: {str(exc)[:160]}"}), status_code=502, media_type="application/json")
    with _lock:
        state = _get(body.player)
        state.setdefault("profile", {})["avatarUrl"] = url
        _save(state)
        return {"state": _public(state)}


@router.get("/avatar/{player}")
def avatar_image(player: str):
    if player not in _avatars and "/" not in player and db() is not None:
        try:
            snap = db().collection("avatars").document(player).get(timeout=8)
            if snap.exists:
                _avatars[player] = (snap.get("data"), snap.get("mime"))
        except Exception as exc:
            print(f"[storage] avatar load failed: {str(exc)[:200]}")
    if player not in _avatars:
        raise HTTPException(404, "no avatar")
    data, mime = _avatars[player]
    return Response(data, media_type=mime, headers={"Cache-Control": "public, max-age=3600"})


# ---------- quest board: available / in progress / completed, with rewards shown up front ----------

def quest_rewards(quest: dict, state: dict) -> dict:
    """What finishing this quest gives. Shown on the board before the player commits to it."""
    key = next((k for k, (_, cats) in ATTRIBUTES.items() if quest["category"] in cats), "wellbeing")
    template = game._template_for(quest["category"])
    has_room = any(r["template"] == template for r in state.get("rooms", []))
    extras = []
    if template and not has_room and template not in state.get("dismissedRooms", []):
        extras.append({"kind": "room", "label": f"May open a portal to the {game.ROOM_TEMPLATES[template]['name']}"})
    extras.append({"kind": "memory", "label": "+15 XP and a souvenir if you keep it as a memory"})
    return {
        "xp": quest["effort"] * XP_PER_EFFORT,
        "attribute": {"key": key, "name": ATTRIBUTES[key][0], "points": quest["effort"]},
        "extras": extras,
    }


def decorate(state_public: dict, state: dict) -> dict:
    """Adds board fields to the public state: rewards on every quest and the 'available' list."""
    for q in state_public["quests"]:
        q["rewards"] = quest_rewards(q, state)
    available = [dict(q, rewards=quest_rewards(q, state)) for q in state.get("available", []) if q.get("day") == _today()]
    state_public["board"] = {
        "available": available,
        "inProgress": [q for q in state_public["quests"] if q["status"] == "active"],
        "completed": [q for q in state_public["quests"] if q["status"] == "done"][::-1],
        "forfeited": [q for q in state_public["quests"] if q["status"] == "forfeited"][::-1],
    }
    state_public.pop("available", None)
    return state_public


class BoardIn(BaseModel):
    player: str


@router.post("/quests/suggest")
def suggest_quests(body: BoardIn):
    """Gemini fills the 'Available' tab with three quests for today, based on the player's focus, history and the weather."""
    from .game import text_client as game_text

    with _lock:
        state = _get(body.player)
        profile = state.get("profile") or {}
        context = json.dumps({
            "playerFocus": profile.get("focus"),
            "activeQuests": [q["title"] for q in state["quests"] if q["status"] == "active"],
            "recentlyDone": [q["title"] for q in state["quests"] if q["status"] == "done"][-6:],
            "recentMemories": [{"title": m["title"], "category": m["category"]} for m in state["memories"][-5:]],
            "now": world_line(),
        })
    prompt = (
        "You are the quest giver of Daylings, a cosy life-sim where real-life activities are quests.\n"
        "Suggest exactly 3 small, concrete, real-life quests for TODAY for this player. Mix areas of life; at least one should be restful or social. "
        "Fit the time of day and weather. Do not repeat active or recently done quests. Each must be doable in under 90 minutes.\n"
        "For each: a title under 7 words, a one-sentence 'giver note' written like a friendly RPG quest giver (no fantasy violence), "
        "a category, effort points (1, 2, 3, 5 or 8) and realistic minutes.\n"
        f"Player context (JSON): {context}"
    )
    schema = {
        "type": "ARRAY", "minItems": 3, "maxItems": 3,
        "items": {
            "type": "OBJECT",
            "properties": {
                "title": {"type": "STRING"}, "note": {"type": "STRING"},
                "category": {"type": "STRING", "enum": list(CATEGORIES)},
                "effort": {"type": "INTEGER"}, "minutes": {"type": "INTEGER"},
            },
            "required": ["title", "note", "category", "effort", "minutes"],
        },
    }
    items, used, last_error = None, None, None
    for model in TEXT_MODELS:
        try:
            res = game_text().models.generate_content(model=model, contents=prompt,
                                                   config={"response_mime_type": "application/json", "response_schema": schema})
            items, used = json.loads(res.text), model
            break
        except HTTPException:
            raise
        except Exception as exc:
            last_error = exc
    if not items:
        return Response(json.dumps({"error": f"Could not fetch new quests: {str(last_error)[:160]}"}), status_code=502, media_type="application/json")
    with _lock:
        state = _get(body.player)
        taken = {_norm(q["title"]) for q in state["quests"] if q["status"] == "active"}
        state["available"] = [{
            "id": "av" + uuid.uuid4().hex[:6],
            "title": str(it["title"]).strip()[:80],
            "note": str(it.get("note", "")).strip()[:240],
            "category": _clean_category(it["category"]),
            "effort": _clean_effort(int(it["effort"])),
            "minutes": max(5, min(600, int(it["minutes"]))),
            "priority": "medium",
            "status": "available",
            "day": _today(),
            "rewardXp": _clean_effort(int(it["effort"])) * XP_PER_EFFORT,
            "source": "gemini",
        } for it in items if _norm(str(it["title"])) not in taken]
        _save(state)
        return {"state": _public(state), "model": used}


class QuestAction(BaseModel):
    player: str
    questId: str


@router.post("/quests/accept")
def accept_quest(body: QuestAction):
    """Moves a quest from Available to In progress."""
    with _lock:
        state = _get(body.player)
        quest = next((q for q in state.get("available", []) if q["id"] == body.questId), None)
        if not quest:
            raise HTTPException(404, "quest is not on the available list")
        state["available"] = [q for q in state["available"] if q["id"] != body.questId]
        quest = dict(quest, id=uuid.uuid4().hex[:8], status="active")
        state["quests"].append(quest)
        state["sprite"].update(mood="focused", spot="desk")
        _save(state)
        return {"state": _public(state), "quest": quest}


@router.post("/quests/forfeit")
def forfeit_quest(body: QuestAction):
    """Gives up an in-progress quest. No penalty: it just leaves the list."""
    with _lock:
        state = _get(body.player)
        quest = next((q for q in state["quests"] if q["id"] == body.questId and q["status"] == "active"), None)
        if not quest:
            raise HTTPException(404, "no such quest in progress")
        quest["status"] = "forfeited"
        _save(state)
        return {"state": _public(state)}


class QuestLocation(BaseModel):
    player: str
    questId: str
    label: str | None = Field(default=None, max_length=80, description="Place name the PLAYER typed, e.g. 'ActiveSG Gym Clementi'. null clears it.")
    address: str | None = Field(default=None, max_length=160)


@router.post("/quests/location")
def set_quest_location(body: QuestLocation):
    """Set, correct or clear the real-world destination of a quest. Only ever what the player entered: the server never invents a place."""
    with _lock:
        state = _get(body.player)
        quest = next((q for q in state["quests"] + state.get("available", []) if q["id"] == body.questId), None)
        if not quest:
            raise HTTPException(404, "no such quest")
        label = (body.label or "").strip()
        if label:
            quest["location"] = {"label": label, "address": (body.address or "").strip() or None, "source": "player"}
        else:
            quest.pop("location", None)
        _save(state)
        return {"state": _public(state), "quest": quest}


class PhotoIn(BaseModel):
    player: str
    photo: str = Field(max_length=8_000_000, description="JPEG/PNG/WebP data URL, downscaled to ~1024 px")


@router.post("/activities/analyze-photo")
def analyze_photo(body: PhotoIn):
    """Gemini looks at a photo and drafts a log entry. Read-only: nothing is saved and nothing is completed until the player confirms."""
    from .game import text_client

    part = _decode_photo(body.photo)
    with _lock:
        state = _get(body.player)
        active = [{"id": q["id"], "title": q["title"], "category": q["category"]} for q in state["quests"] if q["status"] == "active"]
    from google.genai import types

    prompt = (
        "This photo was taken by the player of Daylings, a cosy life-sim, to log something they just did in real life.\n"
        "Describe only what is visibly there. Write: summary (one first-person sentence of what they probably did, under 18 words, "
        "hedged if unsure), category, memoryTitle (2-4 words, like a keepsake name), and candidateQuestIds: ids of the player's "
        "active quests that this photo plausibly completes (empty if none clearly match; never guess). "
        "Also confidence: high, medium or low. Do not identify people, read out personal details, or mention prices or amounts.\n"
        f"Active quests (JSON): {json.dumps(active)}"
    )
    schema = {"type": "OBJECT", "properties": {
        "summary": {"type": "STRING"}, "category": {"type": "STRING", "enum": list(CATEGORIES)}, "memoryTitle": {"type": "STRING"},
        "candidateQuestIds": {"type": "ARRAY", "items": {"type": "STRING"}}, "confidence": {"type": "STRING", "enum": ["high", "medium", "low"]}},
        "required": ["summary", "category", "memoryTitle", "candidateQuestIds", "confidence"]}
    last = None
    for model in TEXT_MODELS:
        try:
            res = text_client().models.generate_content(
                model=model, contents=[types.Content(role="user", parts=[part, types.Part.from_text(text=prompt)])],
                config={"response_mime_type": "application/json", "response_schema": schema})
            d = json.loads(res.text)
            ids = {q["id"] for q in active}
            return {"summary": str(d["summary"])[:300], "category": _clean_category(d["category"]), "memoryTitle": str(d["memoryTitle"])[:60],
                    "candidateQuestIds": [i for i in d.get("candidateQuestIds", []) if i in ids], "confidence": d.get("confidence", "low"), "model": model}
        except Exception as exc:
            last = exc
    return Response(json.dumps({"error": f"Could not read the photo: {str(last)[:160]}"}), status_code=502, media_type="application/json")


# ---------- presence: opt-in shared demo scenes and fixed pixel emotes ----------

_presence: dict[str, dict[str, dict]] = {}
_presence_lock = threading.RLock()
PRESENCE_TTL = 5.0
EMOTE_TTL = 2.8
_visitor_ids: dict[str, str] = {}
PlaceId = Literal["demo-google-singapore", "demo-hawker-centre", "demo-marina-park"]
Emote = Literal["wave", "cheer", "coffee"]
import re  # noqa: E402  (kept local to the presence section)
from typing import Any  # noqa: E402

# A profile link the player typed themselves (not LinkedIn sign-in). Anything else is ignored.
_LINKEDIN_RE = re.compile(r"https://(www\.)?linkedin\.com/in/[A-Za-z0-9\-_%]{3,100}/?")


def _prune_presence(now: float):
    for place, visitors in list(_presence.items()):
        for player, visitor in list(visitors.items()):
            if now - visitor["at"] > PRESENCE_TTL:
                _visitor_ids.pop(visitor["id"], None)
                del visitors[player]
        if not visitors:
            del _presence[place]


@router.get("/visitor/{pid}/avatar")
def visitor_avatar(pid: str):
    with _presence_lock:
        _prune_presence(time.monotonic())
        player = _visitor_ids.get(pid)
    if not player:
        raise HTTPException(404, "no active visitor avatar")
    response = avatar_image(player)
    response.headers["Cache-Control"] = "private, max-age=3"
    return response


class PresenceIn(BaseModel):
    player: str = Field(min_length=1, max_length=64)
    place: PlaceId
    x: float = Field(ge=0, le=720)
    y: float = Field(ge=0, le=440)
    dir: int = 1
    moving: bool = False
    emote: Emote | None = None
    emoteNonce: str | None = Field(default=None, max_length=64)
    emoteTo: str | None = Field(default=None, max_length=64)  # opaque visitor id of the target
    linkedin: Any = None  # validated below; invalid values are dropped silently


@router.post("/presence")
def presence(body: PresenceIn):
    """Temporary, opt-in demo presence. Fixed emotes expire and never award XP."""
    now = time.monotonic()
    with _presence_lock:
        _prune_presence(now)
        here = _presence.setdefault(body.place, {})
        mine = here.get(body.player)
        if mine is None:
            with _lock:
                profile = _get(body.player).get("profile") or {}
            pid = uuid.uuid4().hex
            _visitor_ids[pid] = body.player
            mine = {"id": pid, "name": (profile.get("name") or "Traveller")[:20],
                    "avatarUrl": f"/api/visitor/{pid}/avatar" if profile.get("avatarUrl") else None}
            here[body.player] = mine
        mine.update(x=round(body.x, 1), y=round(body.y, 1), dir=1 if body.dir >= 0 else -1,
                    moving=body.moving, at=now)
        link = body.linkedin
        mine["linkedin"] = link if isinstance(link, str) and _LINKEDIN_RE.fullmatch(link) else None
        if body.emote and body.emoteNonce and mine.get("emoteNonce") != body.emoteNonce:
            # Deduplicate repeated heartbeat packets. Limit rapid emote changes.
            if now >= mine.get("emoteNext", 0):
                target = body.emoteTo if body.emoteTo in _visitor_ids and body.emoteTo != mine["id"] else None
                mine.update(emote=body.emote, emoteNonce=body.emoteNonce, emoteUntil=now + EMOTE_TTL,
                            emoteNext=now + 0.8, emoteTo=target)
        others = []
        for player, visitor in here.items():
            if player == body.player:
                continue
            public = {k: visitor[k] for k in ("id", "name", "avatarUrl", "x", "y", "dir", "moving")}
            public["emote"] = visitor.get("emote") if now < visitor.get("emoteUntil", 0) else None
            public["emoteTo"] = visitor.get("emoteTo") if public["emote"] else None
            public["linkedin"] = visitor.get("linkedin")
            others.append(public)
        return {"you": mine["id"], "others": others[:24]}
