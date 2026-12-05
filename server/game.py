"""Daylings game state, rewards and the Gemini prompts/tools for the voice session.

Rules live here, not in the model: Gemini proposes, the player confirms, and this
module decides XP, levels and what gets stored. State is in memory (one Cloud Run
instance), which is enough for a demo day.
"""
import datetime
import json
import os
import threading
import uuid
from typing import Literal

from fastapi import APIRouter, HTTPException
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
TEXT_MODELS = [m.strip() for m in os.environ.get("TEXT_MODELS", "gemini-4-hydrogen,gemini-3.8-flash").split(",")]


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
        "seenKeys": [],
    }


def _get(player_id: str) -> dict:
    if not player_id or len(player_id) > 64:
        raise HTTPException(400, "player is required (max 64 chars)")
    if player_id not in _players:
        _players[player_id] = _new_player(player_id)
    return _players[player_id]


def _public(state: dict) -> dict:
    return {k: v for k, v in state.items() if k != "seenKeys"}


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


@router.post("/reset")
def reset(player: str):
    with _lock:
        _players[player] = _new_player(player)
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
                done.append(q)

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
        return {"state": _public(state), "reward": reward, "duplicate": False}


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


def system_instruction(state: dict) -> str:
    s = state["sprite"]
    active = [q for q in state["quests"] if q["status"] == "active"]
    done = [q for q in state["quests"] if q["status"] == "done"]
    lines = [
        f"You are {s['name']}, a small, warm companion creature who lives in the player's cosy pixel room in the game Daylings.",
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
        f"What you know right now: you are level {s['level']}. Today is {_today()}.",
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
            res = client().models.generate_content(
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
