"""Tests for ScraperService live key extraction, 403 retry, and batch-partitioned full scraping."""

import asyncio
import base64
import json
from unittest.mock import MagicMock

from database import Database
from ingestion import registry
from scraper_service import ScraperService


def _make_key(valid_until: int, token: str = "abc123") -> str:
    payload = (
        f"{token}analyticsTags=ycdc&restrictIndices=YCCompany_production"
        f"&tagFilters=%5B%22ycdc_public%22%5D&validUntil={valid_until}"
    )
    return base64.b64encode(payload.encode()).decode()


def test_extract_algolia_key_picks_latest_unexpired():
    expired = _make_key(1_700_000_000, "old")
    soon = _make_key(1_800_000_500, "soon")
    fresh = _make_key(1_900_000_000, "fresh")
    html = f'"k1":"{expired}", "k2":"{soon}", "k3":"{fresh}"'

    picked = ScraperService.extract_algolia_key_from_html(html, now=1_800_000_000)
    assert picked == fresh


def test_post_algolia_refreshes_on_403(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "t.db"))
    svc = ScraperService(db)
    svc._live_api_key = _make_key(1_900_000_000, "stale")
    fresh_key = _make_key(1_950_000_000, "fresh")

    monkeypatch.setattr(svc, "_fetch_live_algolia_key", lambda force_refresh=False: fresh_key if force_refresh else svc._live_api_key)

    r403 = MagicMock(status_code=403)
    r200 = MagicMock(status_code=200)
    r200.json.return_value = {"results": [{"hits": []}]}
    r200.raise_for_status.return_value = None

    calls = []

    def fake_post(url, json=None, timeout=20):
        calls.append(url)
        return r403 if len(calls) == 1 else r200

    monkeypatch.setattr(svc.session, "post", fake_post)

    out = svc._post_algolia_sync({"requests": []})
    assert out == {"results": [{"hits": []}]}
    assert len(calls) == 2
    assert f"x-algolia-api-key={fresh_key}" in calls[1]


def test_full_scrape_partitions_by_batch_past_1000_limit(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "t.db"))
    svc = ScraperService(db)
    job_id = db.create_scrape_job({})

    calls = []

    def fake_post_sync(body):
        params = body["requests"][0]["params"]
        calls.append(params)
        if "hitsPerPage=0" in params:
            return {"results": [{"facets": {"batch": {"Winter 2027": 2, "Fall 2026": 2}}}]}
        if "Winter+2027" in params or "Winter%202027" in params:
            return {
                "results": [{
                    "hits": [
                        {"id": 1, "name": "Nova", "slug": "nova", "batch": "Winter 2027", "isHiring": True},
                        {"id": 2, "name": "Apex", "slug": "apex", "batch": "Winter 2027", "isHiring": False},
                    ]
                }]
            }
        return {
            "results": [{
                "hits": [
                    {"id": 3, "name": "Pulse", "slug": "pulse", "batch": "Fall 2026", "isHiring": True},
                    {"id": 2, "name": "Apex", "slug": "apex", "batch": "Winter 2027", "isHiring": False},
                ]
            }]
        }

    monkeypatch.setattr(svc, "_post_algolia_sync", fake_post_sync)

    total = asyncio.run(svc.scrape_companies(job_id=job_id, hits_per_page=1000, max_pages=20))
    assert total == 3
    assert db.get_company_by_id(1)["batch"] == "Winter 2027"
    assert db.get_company_by_id(3)["batch"] == "Fall 2026"
    assert len(calls) == 3


def test_a16z_registered_in_ingestion_registry():
    assert "a16z" in registry.ADAPTERS


def test_terminal_changes_endpoint_uses_90d_window(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    import main as app_main

    db = Database(str(tmp_path / "t.db"))
    db.insert_company({"id": 77, "name": "SignalCo", "slug": "signalco", "batch": "Winter 2027", "isHiring": True})
    db.log_change(company_id=77, change_type="hiring_started", field_name="is_hiring", old_value="false", new_value="true")
    with db.get_connection() as conn:
        conn.execute("UPDATE company_changes SET changed_at = datetime('now', '-5 days') WHERE company_id = 77")
        conn.commit()

    monkeypatch.setattr(app_main, "db", db)
    client = TestClient(app_main.app)
    res = client.get("/api/terminal/changes?limit=25")
    assert res.status_code == 200
    items = res.json()["changes"]
    assert len(items) == 1
    assert items[0]["company_name"] == "SignalCo"
    assert items[0]["slug"] == "signalco"
