import html
import json
from datetime import datetime, timezone

import yc_jobs
from hiring_service import HiringBoardService


def _page(props):
    return f'<div id="app" data-page="{html.escape(json.dumps({"props": props}))}"></div>'


COMPANY = {"id": 42, "name": "Acme", "slug": "acme", "batch_name": "Fall 2026", "website": "https://acme.dev"}
POSTING = {"id": 7, "title": "Founding Engineer", "url": "/companies/acme/jobs/x-founding-engineer",
           "location": "San Francisco, CA, US / Remote (US)", "salaryRange": "$150K - $200K",
           "type": "Full-time", "prettyRole": "Engineering", "minExperience": "3+ years", "lastActive": "2 weeks"}


def test_parse_salary_and_dates():
    assert yc_jobs.parse_salary("$180K - $250K") == (180000, 250000, "USD")
    assert yc_jobs.parse_salary("€60K – €80K") == (60000, 80000, "EUR")
    assert yc_jobs.parse_salary("") == (None, None, None)
    now = datetime(2026, 12, 21, tzinfo=timezone.utc)
    assert yc_jobs.approx_date("2 weeks", now).startswith("2026-12-07")
    assert yc_jobs.approx_date("about a month") is None


def test_map_posting_to_hiring_jobs_shape():
    job = yc_jobs.map_posting(POSTING, COMPANY)
    assert job["id"] == 7 and job["company_id"] == 42 and job["remote"] is True
    assert job["locations"] == ["San Francisco, CA, US", "Remote (US)"]
    assert job["show_path"] == "https://www.ycombinator.com/companies/acme/jobs/x-founding-engineer"
    assert (job["salary_min"], job["salary_max"]) == (150000, 200000)


def test_fetch_company_jobs_reads_inertia_payload(monkeypatch):
    class Resp:
        status_code = 200
        text = _page({"company": COMPANY, "jobPostings": [POSTING]})

    monkeypatch.setattr(yc_jobs.requests, "get", lambda *a, **k: Resp())
    out = yc_jobs.fetch_company_jobs("acme")
    assert out["company"]["slug"] == "acme" and len(out["jobs"]) == 1


class FakeDB:
    def __init__(self, before):
        self.before, self.upserted, self.pruned = before, None, None

    def count_hiring_jobs(self):
        return self.before

    def update_hiring_board(self, data):
        self.upserted = data
        return True

    def prune_hiring_board(self, keep):
        self.pruned = keep
        return 3

    def get_hiring_board(self):
        return {"companies": [], "jobs": []}


def _service(monkeypatch, jobs, failed=0, pages=10):
    monkeypatch.setattr(yc_jobs, "fetch_all", lambda slugs: {
        "companies": [{"id": 1}], "jobs": [{"id": i} for i in range(jobs)], "pages": pages, "failed": failed})
    return HiringBoardService()


def test_healthy_crawl_upserts_and_prunes_closed_jobs(monkeypatch):
    db = FakeDB(before=10)
    res = _service(monkeypatch, jobs=8).update_from_yc(db, ["a"])
    assert res["success"] and res["pruned"] and db.pruned == list(range(8))


def test_partial_crawl_never_prunes(monkeypatch):
    # Half the pages failed, or far fewer jobs than before: keep existing rows.
    db = FakeDB(before=10)
    assert _service(monkeypatch, jobs=8, failed=5).update_from_yc(db, ["a"])["pruned"] is False
    db2 = FakeDB(before=100)
    assert _service(monkeypatch, jobs=20).update_from_yc(db2, ["a"])["pruned"] is False
    assert db.pruned is None and db2.pruned is None


def test_empty_crawl_changes_nothing(monkeypatch):
    db = FakeDB(before=10)
    res = _service(monkeypatch, jobs=0).update_from_yc(db, ["a"])
    assert res["success"] is False and db.upserted is None


def test_backs_off_on_throttle_then_succeeds(monkeypatch):
    from collections import Counter
    calls = []

    class Resp:
        def __init__(self, code):
            self.status_code = code
            self.headers = {"Retry-After": "1"} if code == 429 else {}
            self.text = _page({"company": COMPANY, "jobPostings": [POSTING]})

    def fake_get(*a, **k):
        calls.append(1)
        return Resp(429 if len(calls) == 1 else 200)

    monkeypatch.setattr(yc_jobs.requests, "get", fake_get)
    monkeypatch.setattr(yc_jobs.time, "sleep", lambda s: None)
    statuses = Counter()
    out = yc_jobs.fetch_company_jobs("acme", statuses=statuses)
    assert len(calls) == 2 and out and len(out["jobs"]) == 1 and statuses[200] == 1
