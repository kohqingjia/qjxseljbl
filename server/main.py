"""Backend: serves the built frontend and mints short-lived Gemini Live tokens.

The real API key never reaches the browser. The browser asks POST /api/live-token,
gets a single-use token, and opens the Gemini Live WebSocket with it directly.
"""
import datetime
import os
import time
from collections import defaultdict, deque
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from google import genai

LIVE_MODEL = os.environ.get("LIVE_MODEL", "gemini-4-live")
LIVE_WS_URL = (
    "wss://generativelanguage.googleapis.com/ws/"
    "google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained"
)
TOKEN_TTL_MINUTES = 30
TOKENS_PER_IP_PER_MINUTE = 10
VOICE_DIR = Path(__file__).parent.parent / "voice"
WEB_DIR = Path(os.environ.get("WEB_DIR", Path(__file__).parent.parent / "web" / "dist"))

app = FastAPI(title="justbuildlah backend")
_client: genai.Client | None = None
_hits: dict[str, deque] = defaultdict(deque)


def client() -> genai.Client:
    global _client
    if _client is None:
        key = os.environ.get("GEMINI_API_KEY")
        if not key:
            raise HTTPException(503, "GEMINI_API_KEY is not configured on the server")
        _client = genai.Client(api_key=key, http_options={"api_version": "v1beta"})
    return _client


def rate_limit(ip: str) -> None:
    now = time.monotonic()
    q = _hits[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= TOKENS_PER_IP_PER_MINUTE:
        raise HTTPException(429, "Too many voice sessions started. Wait a minute and retry.")
    q.append(now)


@app.get("/api/health")
def healthz():
    from .game import storage_status

    return {"ok": True, "live_model": LIVE_MODEL, "key_configured": bool(os.environ.get("GEMINI_API_KEY")), "storage": storage_status()}


@app.post("/api/live-token")
def live_token(request: Request):
    """Single-use token for one Gemini Live session. Must be used within 1 minute."""
    ip = (request.headers.get("x-forwarded-for") or request.client.host or "?").split(",")[0].strip()
    rate_limit(ip)
    now = datetime.datetime.now(tz=datetime.timezone.utc)
    expires = now + datetime.timedelta(minutes=TOKEN_TTL_MINUTES)
    try:
        token = client().auth_tokens.create(
            config={
                "uses": 1,
                "expire_time": expires.isoformat(),
                "new_session_expire_time": (now + datetime.timedelta(minutes=1)).isoformat(),
                "http_options": {"api_version": "v1beta"},
            }
        )
    except HTTPException:
        raise
    except Exception as exc:  # surface the upstream reason to the UI instead of a blank 500
        return JSONResponse({"error": f"Could not start a voice session: {exc}"}, status_code=502)
    return {
        "token": token.name,
        "expiresAt": expires.isoformat(),
        "model": f"models/{LIVE_MODEL}",
        "wsUrl": LIVE_WS_URL,
    }


from .game import router as game_router  # noqa: E402

app.include_router(game_router)
from .world import router as world_router  # noqa: E402

app.include_router(world_router)
from .sprint import router as sprint_router  # noqa: E402

app.include_router(sprint_router)
from .home import router as home_router  # noqa: E402

app.include_router(home_router)
from .workspace import router as workspace_router  # noqa: E402

app.include_router(workspace_router)
from .buddies import router as buddies_router  # noqa: E402

app.include_router(buddies_router)

# Framework-free browser voice module, importable as /voice/live-client.js
app.mount("/voice", StaticFiles(directory=VOICE_DIR, check_dir=False), name="voice")

if WEB_DIR.is_dir():
    app.mount("/assets", StaticFiles(directory=WEB_DIR / "assets", check_dir=False), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        target = (WEB_DIR / path).resolve()
        if path and target.is_file() and WEB_DIR.resolve() in target.parents:
            return FileResponse(target)
        return FileResponse(WEB_DIR / "index.html")
else:

    @app.get("/")
    def placeholder():
        return {"status": "backend is up; frontend not built yet"}
