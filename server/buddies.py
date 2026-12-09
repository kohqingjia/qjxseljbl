"""Opt-in Buddy List, isolated from the unauthenticated demo game-state API.

A browser owns a random 256-bit capability. Only a domain-separated hash (friend
code) is stored. A friend code is an invitation target, never a credential.
Social profiles publish a nickname, an explicitly shared level snapshot, and a
manual status; they cannot read game state, email, memories or location.
"""
import datetime
import hashlib
import re
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import JSONResponse
from google.cloud import firestore
from pydantic import BaseModel, Field

from .game import db

router = APIRouter(prefix="/api/buddies")
COLLECTION = "buddyProfiles"
LIMIT = 30
DAILY_REQUEST_LIMIT = 12
Status = Literal["private", "available", "studying", "working", "focus", "exploring", "resting", "busy"]
CODE_RE = re.compile(r"^[0-9a-f]{32}$")
TOKEN_RE = re.compile(r"^[0-9a-f]{64}$")


def fail(code: int, detail: str):
    raise HTTPException(code, detail, headers={"Cache-Control": "no-store"})


def result(data: dict, status_code: int = 200):
    return JSONResponse(data, status_code=status_code, headers={"Cache-Control": "no-store"})


def identity(authorization: str | None = Header(default=None)) -> str:
    token = authorization[7:].strip().lower() if authorization and authorization.lower().startswith("bearer ") else ""
    if not TOKEN_RE.fullmatch(token):
        fail(401, "Open your own Buddy List first.")
    return hashlib.sha256(("daylings-buddy-v1:" + token).encode()).hexdigest()[:32]


def clean_code(value: str) -> str:
    code = value.strip().lower().replace("-", "").replace(" ", "")
    if not CODE_RE.fullmatch(code):
        fail(400, "Enter a valid friend code.")
    return code


def now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=24)
    level: int = Field(ge=1, le=10000)
    status: Status = "private"


class CodeIn(BaseModel):
    code: str = Field(min_length=1, max_length=48)


class RespondIn(CodeIn):
    accept: bool


def profile_fields(body: ProfileIn) -> dict:
    name = body.name.strip()
    if not name or any(ord(c) < 32 for c in name):
        fail(400, "Choose a nickname between 1 and 24 characters.")
    return {"name": name, "level": body.level, "status": body.status, "sharedAt": now_iso()}


def _transaction(operation):
    """No in-memory fallback: social mutations must be durable and atomic."""
    d = db()
    if d is None:
        fail(503, "Buddy List storage is temporarily unavailable.")
    if hasattr(d, "lock"):  # file store: one operation at a time
        with d.lock:
            return operation(d.transaction(), d.collection(COLLECTION))
    try:
        @firestore.transactional
        def run(tx):
            return operation(tx, d.collection(COLLECTION))

        return run(d.transaction())
    except HTTPException:
        raise
    except Exception:
        fail(503, "Buddy List storage is temporarily unavailable. Try again.")


def _get(ref, tx, missing=404):
    snap = ref.get(transaction=tx)
    if not snap.exists:
        fail(missing, "Buddy profile not found. Check the code or create your own profile.")
    return snap.to_dict()


def _public_profile(doc: dict, code: str, full: bool) -> dict:
    public = {"code": code, "name": str(doc.get("name") or "Adventurer")[:24]}
    if full:
        public.update(level=doc["level"], status=doc["status"], sharedAt=doc["sharedAt"])
    return public


def _view(tx, collection, code: str) -> dict:
    own = _get(collection.document(code), tx)
    links = own.get("links") or {}
    data = {"me": _public_profile(own, code, True), "friends": [], "incoming": [], "outgoing": []}
    for peer, kind in sorted(links.items())[:LIMIT]:
        if not CODE_RE.fullmatch(peer):
            continue
        snap = collection.document(peer).get(transaction=tx)
        if not snap.exists:
            continue
        other = snap.to_dict()
        reciprocal = (other.get("links") or {}).get(code)
        # Only mutual, accepted friendships can see level/status.
        if kind == "friend" and reciprocal == "friend":
            data["friends"].append(_public_profile(other, peer, True))
        elif kind == "incoming" and reciprocal == "outgoing":
            data["incoming"].append(_public_profile(other, peer, False))
        elif kind == "outgoing" and reciprocal == "incoming":
            data["outgoing"].append(_public_profile(other, peer, False))
    return data


def view(code: str):
    return result(_transaction(lambda tx, c: _view(tx, c, code)))


@router.get("")
def buddy_list(code: str = Depends(identity)):
    return view(code)


@router.post("/register")
def register(body: ProfileIn, code: str = Depends(identity)):
    fields = profile_fields(body)

    def create(tx, collection):
        ref = collection.document(code)
        if not ref.get(transaction=tx).exists:
            tx.set(ref, {**fields, "links": {}, "requestDay": "", "requestCount": 0})
    _transaction(create)
    return view(code)


@router.post("/profile")
def update_profile(body: ProfileIn, code: str = Depends(identity)):
    fields = profile_fields(body)

    def update(tx, collection):
        ref = collection.document(code)
        _get(ref, tx)
        tx.update(ref, fields)
    _transaction(update)
    return view(code)


def relationship(own: dict, other: dict, code: str, peer: str, action: str):
    """Pure transition rules, shared by request/respond/remove and unit tests."""
    a = dict(own.get("links") or {})
    b = dict(other.get("links") or {})
    left, right = a.get(peer), b.get(code)
    updates = {}
    if action == "request":
        if (left, right) in (("outgoing", "incoming"), ("friend", "friend")):
            return a, b, updates
        if (left, right) == ("incoming", "outgoing"):
            fail(409, "This player already invited you. Accept their request instead.")
        if left or right:
            fail(409, "This request has changed. Refresh your Buddy List.")
        if len(a) >= LIMIT or len(b) >= LIMIT:
            fail(409, "One of these Buddy Lists is full.")
        day = now_iso()[:10]
        count = int(own.get("requestCount") or 0) if own.get("requestDay") == day else 0
        if count >= DAILY_REQUEST_LIMIT:
            fail(429, "You've sent enough invitations for today. Try tomorrow.")
        a[peer], b[code] = "outgoing", "incoming"
        updates = {"requestDay": day, "requestCount": count + 1}
    elif action == "accept":
        if (left, right) == ("friend", "friend"):
            return a, b, updates
        if (left, right) != ("incoming", "outgoing"):
            fail(409, "There is no incoming request to accept.")
        a[peer], b[code] = "friend", "friend"
    elif action == "decline":
        if not left and not right:
            return a, b, updates
        if (left, right) != ("incoming", "outgoing"):
            fail(409, "There is no incoming request to decline.")
        a.pop(peer, None)
        b.pop(code, None)
    elif action == "remove":
        # Cancel outgoing requests or remove accepted friends; either side may remove.
        a.pop(peer, None)
        b.pop(code, None)
    else:
        fail(400, "Unknown buddy action.")
    return a, b, updates


def change(code: str, value: str, action: str):
    peer = clean_code(value)
    if code == peer:
        fail(400, "That's your own friend code.")

    def mutate(tx, collection):
        me, them = collection.document(code), collection.document(peer)
        own, other = _get(me, tx), _get(them, tx)
        a, b, updates = relationship(own, other, code, peer, action)
        tx.update(me, {"links": a, **updates})
        tx.update(them, {"links": b})
    _transaction(mutate)
    return view(code)


@router.post("/request")
def request_buddy(body: CodeIn, code: str = Depends(identity)):
    return change(code, body.code, "request")


@router.post("/respond")
def respond(body: RespondIn, code: str = Depends(identity)):
    return change(code, body.code, "accept" if body.accept else "decline")


@router.post("/remove")
def remove(body: CodeIn, code: str = Depends(identity)):
    return change(code, body.code, "remove")
