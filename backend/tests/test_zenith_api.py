"""Zenith backend API tests — exercises journal CRUD + insights endpoints."""
import os
import time
import uuid

import pytest
import requests
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ALLOWED_MOODS = {"joyful", "content", "neutral", "anxious", "sad", "angry"}


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    yield s
    s.close()


@pytest.fixture(scope="module")
def created_entry(session):
    """Create one entry to be reused across tests. Cleanup at the end."""
    payload = {
        "text": "TEST_ Today felt unusually peaceful. I sat with a coffee and watched the rain. "
                "I noticed how relieved my shoulders felt after finishing the report."
    }
    r = session.post(f"{API}/journal/entries", json=payload, timeout=60)
    assert r.status_code == 200, f"create failed {r.status_code}: {r.text[:300]}"
    data = r.json()
    yield data
    # teardown
    session.delete(f"{API}/journal/entries/{data['id']}", timeout=30)


# --- health ---------------------------------------------------------------
class TestHealth:
    def test_root(self, session):
        r = session.get(f"{API}/", timeout=15)
        assert r.status_code == 200
        body = r.json()
        assert body.get("app") == "Zenith"
        assert body.get("status") == "ok"


# --- create + analysis ----------------------------------------------------
class TestCreateAnalysis:
    def test_entry_shape_and_analysis(self, created_entry):
        e = created_entry
        for k in ("id", "text", "created_at", "date", "analysis"):
            assert k in e, f"missing {k}"
        a = e["analysis"]
        assert a["mood"] in ALLOWED_MOODS, f"invalid mood {a['mood']}"
        assert isinstance(a["mood_score"], int) and 1 <= a["mood_score"] <= 10
        assert isinstance(a["insight"], str) and a["insight"].strip()
        assert isinstance(a["affirmation"], str) and a["affirmation"].strip()
        # date should match YYYY-MM-DD
        assert len(e["date"]) == 10 and e["date"][4] == "-" and e["date"][7] == "-"

    def test_empty_text_rejected(self, session):
        r = session.post(f"{API}/journal/entries", json={"text": ""}, timeout=20)
        assert r.status_code == 422, f"expected 422, got {r.status_code}"


# --- list -----------------------------------------------------------------
class TestList:
    def test_list_contains_created(self, session, created_entry):
        r = session.get(f"{API}/journal/entries", timeout=20)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        ids = [it["id"] for it in items]
        assert created_entry["id"] in ids

    def test_list_newest_first(self, session, created_entry):
        # add a second, then check ordering
        r2 = session.post(
            f"{API}/journal/entries",
            json={"text": "TEST_ A second short reflection later in the day, calm and steady."},
            timeout=60,
        )
        assert r2.status_code == 200
        second = r2.json()
        try:
            r = session.get(f"{API}/journal/entries", timeout=20)
            assert r.status_code == 200
            items = r.json()
            # find both, verify second appears before first
            idx_second = next(i for i, it in enumerate(items) if it["id"] == second["id"])
            idx_first = next(i for i, it in enumerate(items) if it["id"] == created_entry["id"])
            assert idx_second < idx_first, "list should be newest-first"
        finally:
            session.delete(f"{API}/journal/entries/{second['id']}", timeout=20)


# --- get + delete + 404 ---------------------------------------------------
class TestGetDelete:
    def test_get_existing(self, session, created_entry):
        r = session.get(f"{API}/journal/entries/{created_entry['id']}", timeout=20)
        assert r.status_code == 200
        assert r.json()["id"] == created_entry["id"]

    def test_get_missing_404(self, session):
        r = session.get(f"{API}/journal/entries/{uuid.uuid4()}", timeout=20)
        assert r.status_code == 404

    def test_delete_missing_404(self, session):
        r = session.delete(f"{API}/journal/entries/{uuid.uuid4()}", timeout=20)
        assert r.status_code == 404

    def test_delete_lifecycle(self, session):
        # create a throwaway, delete, ensure 404 after
        r = session.post(
            f"{API}/journal/entries",
            json={"text": "TEST_ throwaway entry for delete test, just a small note."},
            timeout=60,
        )
        assert r.status_code == 200
        eid = r.json()["id"]
        d = session.delete(f"{API}/journal/entries/{eid}", timeout=20)
        assert d.status_code == 200
        assert d.json().get("deleted") is True
        g = session.get(f"{API}/journal/entries/{eid}", timeout=20)
        assert g.status_code == 404


# --- insights -------------------------------------------------------------
class TestInsights:
    def test_stats_shape(self, session, created_entry):
        r = session.get(f"{API}/insights/stats", timeout=20)
        assert r.status_code == 200
        d = r.json()
        for k in ("total_entries", "current_streak", "longest_streak",
                  "mood_distribution", "calendar"):
            assert k in d, f"missing {k}"
        assert d["total_entries"] >= 1
        assert isinstance(d["mood_distribution"], dict)
        # all six moods present in distribution
        for m in ALLOWED_MOODS:
            assert m in d["mood_distribution"]
        assert isinstance(d["calendar"], dict)
        # today's bucket should contain mood + score
        if d["calendar"]:
            sample_key = next(iter(d["calendar"]))
            assert len(sample_key) == 10
            assert "mood" in d["calendar"][sample_key]
            assert "score" in d["calendar"][sample_key]
        assert d["current_streak"] >= 1  # at least today
        assert d["longest_streak"] >= 1

    def test_weekly_summary(self, session, created_entry):
        r = session.get(f"{API}/insights/weekly", timeout=60)
        assert r.status_code == 200
        d = r.json()
        for k in ("headline", "themes", "suggestion", "entry_count"):
            assert k in d
        assert isinstance(d["headline"], str) and d["headline"].strip()
        assert isinstance(d["themes"], list) and len(d["themes"]) >= 1
        assert isinstance(d["suggestion"], str) and d["suggestion"].strip()
        assert d["entry_count"] >= 1
        assert d.get("average_score") is not None
