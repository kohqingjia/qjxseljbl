"""Personal weekly sprint: commitment, measured progress, real velocity and a Gemini retrospective.

Every number here is derived from what the player actually committed to and confirmed. Nothing is
estimated or seeded: when there is not enough observed history, the API says so instead of inventing it.
"""
import datetime
import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

from .game import TEXT_MODELS, _get, _lock, _public, _save

router = APIRouter(prefix="/api")
SGT = datetime.timezone(datetime.timedelta(hours=8))


def now_iso() -> str:
    return datetime.datetime.now(SGT).isoformat(timespec="seconds")


def week_of(date: datetime.date) -> tuple[str, datetime.date, datetime.date]:
    start = date - datetime.timedelta(days=date.weekday())  # Monday
    iso = start.isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}", start, start + datetime.timedelta(days=6)


def _date(text: str | None) -> datetime.date | None:
    try:
        return datetime.date.fromisoformat((text or "")[:10])
    except ValueError:
        return None


def _completed_in(state: dict, start: datetime.date, end: datetime.date) -> list[dict]:
    """Quests finished inside the window, by real completion time. Quests without completedAt are never counted."""
    out = []
    for q in state["quests"]:
        d = _date(q.get("completedAt"))
        if q["status"] == "done" and d and start <= d <= end:
            out.append(q)
    return out


def summary(state: dict) -> dict:
    today = datetime.datetime.now(SGT).date()
    sid, start, end = week_of(today)
    record = (state.get("sprints") or {}).get(sid)
    done = _completed_in(state, start, end)
    active = [q for q in state["quests"] if q["status"] == "active"]
    carry = [q for q in active if (_date(q.get("day")) or today) < start]
    completed_pts = sum(q["effort"] for q in done)
    # Scope right now = what is still open + what was finished this week.
    scope_pts = completed_pts + sum(q["effort"] for q in active)
    committed_pts = record["committedPoints"] if record else None
    base = committed_pts if committed_pts else scope_pts
    days = []
    for i in range(7):
        d = start + datetime.timedelta(days=i)
        days.append({"date": d.isoformat(), "completedPoints": sum(q["effort"] for q in done if _date(q["completedAt"]) == d), "future": d > today})

    timed = [q for q in state["quests"] if q["status"] == "done" and q.get("actualMinutes")]
    accuracy = None
    if len(timed) >= 3:
        est, act = sum(q["minutes"] for q in timed), sum(q["actualMinutes"] for q in timed)
        accuracy = {"samples": len(timed), "estimatedMinutes": est, "actualMinutes": act, "ratio": round(act / est, 2) if est else None}

    history = []
    for key, rec in sorted((state.get("sprints") or {}).items()):
        s, e = _date(rec["start"]), _date(rec["end"])
        if key == sid or not s or not e or e >= today:
            continue
        pts = sum(q["effort"] for q in _completed_in(state, s, e))
        history.append({"id": key, "start": rec["start"], "end": rec["end"], "goal": rec.get("goal"),
                        "committedPoints": rec["committedPoints"], "completedPoints": pts})
    recent = history[-4:]
    velocity = None
    if len(recent) >= 2:
        velocity = {"pointsPerWeek": round(sum(h["completedPoints"] for h in recent) / len(recent), 1), "sprintsObserved": len(recent)}

    return {
        "id": sid, "start": start.isoformat(), "end": end.isoformat(), "today": today.isoformat(),
        "daysLeft": (end - today).days + 1,
        "committed": bool(record),
        "goal": record.get("goal") if record else None,
        "budgetMinutes": record.get("budgetMinutes") if record else None,
        "committedAt": record.get("committedAt") if record else None,
        "committedPoints": committed_pts,
        "scopePoints": scope_pts,
        "completedPoints": completed_pts,
        "remainingPoints": max(0, base - completed_pts),
        "percent": round(100 * completed_pts / base) if base else 0,
        "remainingMinutes": sum(q["minutes"] for q in active),
        "plannedMinutes": sum(q["minutes"] for q in active) + sum(q["minutes"] for q in done),
        "focusMinutes": sum(q.get("actualMinutes") or 0 for q in done) + sum(q.get("actualMinutes") or 0 for q in active),
        "activeQuestIds": [q["id"] for q in active],
        "completedQuestIds": [q["id"] for q in done],
        "carryOverQuestIds": [q["id"] for q in carry],
        "days": days,
        "estimateAccuracy": accuracy,
        "history": history,
        "velocity": velocity,
        "velocityNote": None if velocity else "Not enough history yet: velocity appears after two finished weeks with a committed sprint.",
    }


def sprint_line(state: dict) -> str:
    s = summary(state)
    line = f"This week's sprint ({s['start']} to {s['end']}): {s['completedPoints']} of {s['committedPoints'] or s['scopePoints']} effort points done, {s['remainingMinutes']} planned minutes left, {s['daysLeft']} day(s) left."
    if s["goal"]:
        line += f" Sprint goal: {s['goal']}."
    if s["budgetMinutes"]:
        line += f" The player said they have about {s['budgetMinutes']} minutes this week; do not propose more than fits."
    if s["velocity"]:
        line += f" Their real velocity is about {s['velocity']['pointsPerWeek']} points a week: plan near that."
    return line


class CommitIn(BaseModel):
    player: str
    goal: str | None = Field(default=None, max_length=120)
    budgetMinutes: int | None = Field(default=None, ge=0, le=6000, description="Time the player says they have this week")


@router.post("/sprint/commit")
def commit_sprint(body: CommitIn):
    """Commit (or re-commit) this week's sprint: snapshots the current open quests as the commitment."""
    with _lock:
        state = _get(body.player)
        today = datetime.datetime.now(SGT).date()
        sid, start, end = week_of(today)
        active = [q for q in state["quests"] if q["status"] == "active"]
        done = _completed_in(state, start, end)
        if not active and not done:
            raise HTTPException(400, "Add at least one quest before committing a sprint.")
        sprints = state.setdefault("sprints", {})
        prev = sprints.get(sid) or {}
        sprints[sid] = {
            "start": start.isoformat(), "end": end.isoformat(),
            "goal": (body.goal or "").strip() or prev.get("goal"),
            "budgetMinutes": body.budgetMinutes if body.budgetMinutes is not None else prev.get("budgetMinutes"),
            "committedPoints": sum(q["effort"] for q in active) + sum(q["effort"] for q in done),
            "committedQuestIds": [q["id"] for q in active + done],
            "committedAt": now_iso(),
            "originalCommittedPoints": prev.get("originalCommittedPoints") or sum(q["effort"] for q in active) + sum(q["effort"] for q in done),
        }
        _save(state)
        return {"state": _public(state)}


class FocusIn(BaseModel):
    player: str
    questId: str
    minutes: int = Field(ge=1, le=600, description="Minutes the player CONFIRMED they actually worked")


@router.post("/quests/time")
def log_focus(body: FocusIn):
    """Add confirmed focus minutes to a quest (from the co-working timer). Never finishes the quest and never awards XP."""
    with _lock:
        state = _get(body.player)
        quest = next((q for q in state["quests"] if q["id"] == body.questId), None)
        if not quest:
            raise HTTPException(404, "no such quest")
        quest["actualMinutes"] = (quest.get("actualMinutes") or 0) + body.minutes
        quest.setdefault("focusSessions", []).append({"at": now_iso(), "minutes": body.minutes})
        _save(state)
        return {"state": _public(state), "quest": quest}


class RetroIn(BaseModel):
    player: str


@router.post("/sprint/retro")
def retro(body: RetroIn):
    """Gemini's retrospective, written from the measured numbers only."""
    from .game import text_client as game_text

    with _lock:
        state = _get(body.player)
        s = summary(state)
        done = [q for q in state["quests"] if q["id"] in s["completedQuestIds"]]
        active = [q for q in state["quests"] if q["status"] == "active"]
        facts = {
            "sprint": {k: s[k] for k in ("start", "end", "daysLeft", "goal", "budgetMinutes", "committedPoints", "scopePoints", "completedPoints", "remainingPoints", "percent", "remainingMinutes", "focusMinutes")},
            "finished": [{"title": q["title"], "category": q["category"], "effort": q["effort"], "estimatedMinutes": q["minutes"], "actualMinutes": q.get("actualMinutes")} for q in done],
            "stillOpen": [{"title": q["title"], "category": q["category"], "effort": q["effort"], "estimatedMinutes": q["minutes"], "carriedOver": q["id"] in s["carryOverQuestIds"]} for q in active],
            "forfeited": [q["title"] for q in state["quests"] if q["status"] == "forfeited"][-5:],
            "estimateAccuracy": s["estimateAccuracy"],
            "velocity": s["velocity"],
            "focus": (state.get("profile") or {}).get("focus"),
        }
    prompt = (
        "You are the sprint coach inside Daylings, a cosy life-sim where real-life tasks are quests with effort points (1,2,3,5,8).\n"
        "Write a short retrospective from these MEASURED facts only. Never invent numbers, history or a velocity that is not given; "
        "if velocity or estimateAccuracy is null, say plainly that there is not enough history yet and base advice on this week only.\n"
        "Be kind and concrete. Rest and social time count as real progress: never tell the player to cut them.\n"
        "Return: summary (2 sentences, cite the real numbers), workloadAdjustment (one change to how much to take on), "
        "estimateAdjustment (one change to how they estimate, or what to time next week if there is no timing data), "
        "nextGoal (one achievable goal for next sprint, under 12 words), suggestedPoints (integer effort points to commit next week).\n"
        f"Facts (JSON): {json.dumps(facts)}"
    )
    schema = {"type": "OBJECT", "properties": {
        "summary": {"type": "STRING"}, "workloadAdjustment": {"type": "STRING"}, "estimateAdjustment": {"type": "STRING"},
        "nextGoal": {"type": "STRING"}, "suggestedPoints": {"type": "INTEGER"}},
        "required": ["summary", "workloadAdjustment", "estimateAdjustment", "nextGoal", "suggestedPoints"]}
    last = None
    for model in TEXT_MODELS:
        try:
            res = game_text().models.generate_content(model=model, contents=prompt, config={"response_mime_type": "application/json", "response_schema": schema})
            return {"retro": json.loads(res.text), "model": model, "basedOn": facts["sprint"]}
        except Exception as exc:
            last = exc
    return Response(json.dumps({"error": f"Could not write the retrospective: {str(last)[:160]}"}), status_code=502, media_type="application/json")
