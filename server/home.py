"""Home furniture: pieces the player unlocks through real progress and chooses to place in the home room.

Unlocks are derived from existing data only (level, memories, finished quests, rooms). The only thing stored
is state["homePlaced"]: a dict of slot -> item id. An empty slot shows the default furniture.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .game import _get, _lock, _public, _save, _stats

router = APIRouter(prefix="/api")

SLOTS = ("bed", "rug", "chair", "wall", "plant", "lamp", "desk")


def _item(id: str, name: str, slot: str, kind: str, value: int, label: str) -> dict:
    return {"id": id, "name": name, "slot": slot, "unlock": {"kind": kind, "value": value, "label": label}}


CATALOGUE = [
    _item("bed_sunset", "Sunset patchwork quilt", "bed", "free", 0, "Free"),
    _item("rug_meadow", "Meadow rug", "rug", "free", 0, "Free"),
    _item("lamp_paper", "Paper floor lamp", "lamp", "level", 1, "Reach level 1"),
    _item("chair_cushion", "Cushioned chair", "chair", "questsDone", 1, "Finish 1 quest"),
    _item("wall_frame", "Memory frame", "wall", "memories", 1, "Keep 1 memory"),
    _item("plant_fern", "Big leafy fern", "plant", "level", 2, "Reach level 2"),
    _item("rug_honey", "Honey stripe rug", "rug", "questsDone", 3, "Finish 3 quests"),
    _item("desk_keepsakes", "Keepsake stack", "desk", "memories", 3, "Keep 3 memories"),
    _item("bed_starry", "Starry night quilt", "bed", "level", 3, "Reach level 3"),
    _item("wall_map", "Explorer's map", "wall", "rooms", 1, "Open a portal to a new room"),
]
BY_ID = {item["id"]: item for item in CATALOGUE}


def _progress(state: dict) -> dict:
    totals = _stats(state)["totals"]
    return {
        "level": state["sprite"]["level"],
        "memories": totals["memories"],
        "questsDone": totals["questsDone"],
        "rooms": totals["rooms"],
    }


def _unlocked(item: dict, progress: dict) -> bool:
    unlock = item["unlock"]
    return unlock["kind"] == "free" or progress.get(unlock["kind"], 0) >= unlock["value"]


def summary(state: dict) -> dict:
    progress = _progress(state)
    stored = state.get("homePlaced") or {}
    # Only report placements that are still valid, so the room never draws a piece the player has not earned.
    placed = {}
    for slot, item_id in stored.items():
        item = BY_ID.get(item_id)
        if item and item["slot"] == slot and _unlocked(item, progress):
            placed[slot] = item_id
    items = [
        {
            "id": item["id"], "name": item["name"], "slot": item["slot"],
            "unlocked": _unlocked(item, progress),
            "placed": placed.get(item["slot"]) == item["id"],
            "unlockLabel": item["unlock"]["label"],
        }
        for item in CATALOGUE
    ]
    return {"items": items, "placed": placed}


class PlaceIn(BaseModel):
    player: str
    slot: str
    itemId: str | None = Field(default=None, max_length=40)


@router.post("/home/place")
def place(body: PlaceIn):
    """Place an unlocked piece in its slot, or clear the slot (itemId null) to show the default furniture."""
    if body.slot not in SLOTS:
        raise HTTPException(400, "There is no such spot in the room.")
    with _lock:
        state = _get(body.player)
        placed = dict(state.get("homePlaced") or {})
        if body.itemId is None:
            placed.pop(body.slot, None)
        else:
            item = BY_ID.get(body.itemId)
            if not item:
                raise HTTPException(400, "There is no such furniture.")
            if item["slot"] != body.slot:
                raise HTTPException(400, f"{item['name']} does not go in the {body.slot} spot.")
            if not _unlocked(item, _progress(state)):
                raise HTTPException(400, f"{item['name']} is still locked: {item['unlock']['label'].lower()} first.")
            placed[body.slot] = item["id"]
        state["homePlaced"] = placed
        _save(state)
        return {"state": _public(state)}
