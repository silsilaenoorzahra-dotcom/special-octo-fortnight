"""Zenith — AI journal & mood tracker backend.

Endpoints (all under /api):
  POST   /journal/entries        Create an entry; Claude analyses mood.
  GET    /journal/entries        List entries (newest first).
  GET    /journal/entries/{id}   Fetch one entry.
  DELETE /journal/entries/{id}   Delete an entry.
  GET    /insights/stats         Streak, mood distribution, calendar map.
  GET    /insights/weekly        Claude-generated summary of last 7 days.
"""

from __future__ import annotations

import json
import logging
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Literal, Optional

from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage
from fastapi import APIRouter, FastAPI, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# --- DB --------------------------------------------------------------------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# --- LLM -------------------------------------------------------------------
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
ANTHROPIC_MODEL = "claude-sonnet-4-5-20250929"

MoodLabel = Literal["joyful", "content", "neutral", "anxious", "sad", "angry"]
ALLOWED_MOODS: tuple[str, ...] = (
    "joyful",
    "content",
    "neutral",
    "anxious",
    "sad",
    "angry",
)

ANALYSIS_SYSTEM = (
    "You are Zenith, a warm and emotionally intelligent journaling companion. "
    "You analyse a single daily journal entry written by the user. Respond ONLY "
    "with a strict JSON object — no markdown, no commentary, no code fences — "
    "matching this schema:\n"
    "{\n"
    '  "mood": one of ["joyful","content","neutral","anxious","sad","angry"],\n'
    '  "mood_score": integer between 1 (very low) and 10 (very high),\n'
    '  "insight": 2-3 empathetic sentences reflecting their feelings,\n'
    '  "affirmation": one short, gentle affirmation (max 18 words)\n'
    "}\n"
    "Never invent facts about the user. Speak with care, never judgement."
)

WEEKLY_SYSTEM = (
    "You are Zenith. Given a list of the user's journal entries from the past "
    "week (each with a date, mood label, mood score, and text excerpt), produce "
    "a gentle weekly reflection. Respond ONLY with JSON:\n"
    "{\n"
    '  "headline": one short uplifting sentence (max 14 words),\n'
    '  "themes": array of 2-4 short theme phrases observed across the week,\n'
    '  "suggestion": one practical, compassionate suggestion for next week (max 30 words)\n'
    "}"
)


def _strip_fences(text: str) -> str:
    """Remove ```json ... ``` fences if the model added them."""
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


async def _llm_json(system: str, prompt: str, session_id: str) -> dict:
    """Call Claude and parse JSON. Falls back to a neutral payload on failure."""
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="EMERGENT_LLM_KEY not configured")
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system,
    ).with_model("anthropic", ANTHROPIC_MODEL)
    raw = await chat.send_message(UserMessage(text=prompt))
    try:
        return json.loads(_strip_fences(raw))
    except json.JSONDecodeError as exc:
        logger.warning("LLM JSON parse failed: %s — raw: %s", exc, raw[:300])
        # Surface a 502 so the client knows analysis failed but the entry is still saved separately.
        raise HTTPException(status_code=502, detail="LLM returned non-JSON output") from exc


# --- Models ----------------------------------------------------------------
class JournalEntryCreate(BaseModel):
    text: str = Field(..., min_length=1, max_length=8000)


class MoodAnalysis(BaseModel):
    mood: MoodLabel
    mood_score: int = Field(..., ge=1, le=10)
    insight: str
    affirmation: str


class JournalEntry(BaseModel):
    id: str
    text: str
    created_at: str  # ISO-8601 UTC
    date: str  # YYYY-MM-DD (UTC) for calendar grouping
    analysis: MoodAnalysis


class WeeklySummary(BaseModel):
    headline: str
    themes: List[str]
    suggestion: str
    entry_count: int
    average_score: Optional[float] = None


class InsightsStats(BaseModel):
    total_entries: int
    current_streak: int
    longest_streak: int
    mood_distribution: dict  # mood -> count
    calendar: dict  # date(YYYY-MM-DD) -> {"mood": str, "score": int}


# --- App --------------------------------------------------------------------
app = FastAPI(title="Zenith")
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root() -> dict:
    return {"app": "Zenith", "status": "ok"}


def _normalise_analysis(payload: dict) -> MoodAnalysis:
    mood = str(payload.get("mood", "neutral")).lower().strip()
    if mood not in ALLOWED_MOODS:
        mood = "neutral"
    try:
        score = int(payload.get("mood_score", 5))
    except (TypeError, ValueError):
        score = 5
    score = max(1, min(10, score))
    insight = str(payload.get("insight", "")).strip() or "Thank you for sharing today."
    affirmation = (
        str(payload.get("affirmation", "")).strip()
        or "You are doing better than you think."
    )
    return MoodAnalysis(
        mood=mood,  # type: ignore[arg-type]
        mood_score=score,
        insight=insight,
        affirmation=affirmation,
    )


def _doc_to_entry(doc: dict) -> JournalEntry:
    return JournalEntry(
        id=doc["id"],
        text=doc["text"],
        created_at=doc["created_at"],
        date=doc["date"],
        analysis=MoodAnalysis(**doc["analysis"]),
    )


@api_router.post("/journal/entries", response_model=JournalEntry)
async def create_entry(payload: JournalEntryCreate) -> JournalEntry:
    entry_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    prompt = (
        "Analyse this journal entry and respond with the strict JSON object only.\n\n"
        f"Entry:\n\"\"\"\n{payload.text}\n\"\"\""
    )
    raw = await _llm_json(ANALYSIS_SYSTEM, prompt, session_id=f"analysis-{entry_id}")
    analysis = _normalise_analysis(raw)

    doc = {
        "id": entry_id,
        "text": payload.text,
        "created_at": now.isoformat(),
        "date": now.date().isoformat(),
        "analysis": analysis.model_dump(),
    }
    await db.journal_entries.insert_one(doc)
    return _doc_to_entry(doc)


@api_router.get("/journal/entries", response_model=List[JournalEntry])
async def list_entries() -> List[JournalEntry]:
    cursor = db.journal_entries.find({}, {"_id": 0}).sort("created_at", -1)
    docs = await cursor.to_list(length=1000)
    return [_doc_to_entry(d) for d in docs]


@api_router.get("/journal/entries/{entry_id}", response_model=JournalEntry)
async def get_entry(entry_id: str) -> JournalEntry:
    doc = await db.journal_entries.find_one({"id": entry_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Entry not found")
    return _doc_to_entry(doc)


@api_router.delete("/journal/entries/{entry_id}")
async def delete_entry(entry_id: str) -> dict:
    result = await db.journal_entries.delete_one({"id": entry_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Entry not found")
    return {"deleted": True, "id": entry_id}


# --- Insights ---------------------------------------------------------------
def _calc_streaks(entry_dates: set[str]) -> tuple[int, int]:
    """Return (current_streak, longest_streak) given UTC YYYY-MM-DD strings."""
    if not entry_dates:
        return 0, 0
    sorted_dates = sorted({datetime.fromisoformat(d).date() for d in entry_dates})
    longest = current_run = 1
    for i in range(1, len(sorted_dates)):
        if (sorted_dates[i] - sorted_dates[i - 1]).days == 1:
            current_run += 1
            longest = max(longest, current_run)
        else:
            current_run = 1

    # Current streak: consecutive days ending today or yesterday.
    today = datetime.now(timezone.utc).date()
    current = 0
    cursor = today
    date_set = set(sorted_dates)
    if cursor not in date_set and (cursor - timedelta(days=1)) in date_set:
        cursor = cursor - timedelta(days=1)
    while cursor in date_set:
        current += 1
        cursor -= timedelta(days=1)
    return current, longest


@api_router.get("/insights/stats", response_model=InsightsStats)
async def get_stats() -> InsightsStats:
    docs = await db.journal_entries.find({}, {"_id": 0}).to_list(length=5000)
    distribution = {m: 0 for m in ALLOWED_MOODS}
    calendar: dict = {}
    dates: set[str] = set()
    for d in docs:
        mood = d["analysis"]["mood"]
        distribution[mood] = distribution.get(mood, 0) + 1
        date_key = d["date"]
        dates.add(date_key)
        # Latest entry of the day wins (docs aren't pre-sorted here, but
        # we use the highest created_at).
        prev = calendar.get(date_key)
        if prev is None or d["created_at"] > prev["_ts"]:
            calendar[date_key] = {
                "mood": mood,
                "score": d["analysis"]["mood_score"],
                "_ts": d["created_at"],
            }
    for v in calendar.values():
        v.pop("_ts", None)
    current_streak, longest_streak = _calc_streaks(dates)
    return InsightsStats(
        total_entries=len(docs),
        current_streak=current_streak,
        longest_streak=longest_streak,
        mood_distribution=distribution,
        calendar=calendar,
    )


@api_router.get("/insights/weekly", response_model=WeeklySummary)
async def weekly_summary() -> WeeklySummary:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    cursor = db.journal_entries.find(
        {"created_at": {"$gte": cutoff}}, {"_id": 0}
    ).sort("created_at", 1)
    docs = await cursor.to_list(length=500)

    if not docs:
        return WeeklySummary(
            headline="Your week is a blank canvas.",
            themes=["Start with one small entry today."],
            suggestion="Try a 2-minute brain-dump tonight — no pressure, just notice how the day landed.",
            entry_count=0,
            average_score=None,
        )

    avg_score = round(sum(d["analysis"]["mood_score"] for d in docs) / len(docs), 1)
    bullet_lines = []
    for d in docs:
        excerpt = d["text"].replace("\n", " ").strip()
        if len(excerpt) > 240:
            excerpt = excerpt[:240] + "…"
        bullet_lines.append(
            f"- {d['date']} | mood={d['analysis']['mood']} | score={d['analysis']['mood_score']} | {excerpt}"
        )
    prompt = (
        "Here are the user's journal entries from the past 7 days. "
        "Produce the strict JSON object only.\n\n" + "\n".join(bullet_lines)
    )
    raw = await _llm_json(WEEKLY_SYSTEM, prompt, session_id="weekly-summary")

    headline = str(raw.get("headline", "")).strip() or "A week of small steps."
    themes_raw = raw.get("themes", []) or []
    if isinstance(themes_raw, str):
        themes_raw = [themes_raw]
    themes = [str(t).strip() for t in themes_raw if str(t).strip()][:5] or [
        "Reflection",
    ]
    suggestion = (
        str(raw.get("suggestion", "")).strip()
        or "Keep showing up for yourself, one entry at a time."
    )

    return WeeklySummary(
        headline=headline,
        themes=themes,
        suggestion=suggestion,
        entry_count=len(docs),
        average_score=avg_score,
    )


# --- Wire up ---------------------------------------------------------------
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client() -> None:
    client.close()
