"""
Live YC job listings from each company's public jobs page.

workatastartup.com's JSON API (the hiring board's original source) now returns 404 and the
site blocks scripts, so the board froze in March 2026. ycombinator.com/companies/<slug>/jobs
embeds every open posting for that company in its Inertia `data-page` payload. We read it
for companies flagged as hiring, map postings to the hiring_jobs shape, and upsert them.
"""

import html
import json
import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple

import requests

logger = logging.getLogger(__name__)

YC = "https://www.ycombinator.com"
USER_AGENT = "Mozilla/5.0 (compatible; ExploreYC/1.0; +https://exploreyc.com) hiring-board"
_PAGE_RE = re.compile(r'data-page="([^"]+)"')
_MONEY_RE = re.compile(r"([$€£])\s*([\d.,]+)\s*([KkMm]?)")
_AGO_RE = re.compile(r"(\d+)\s*(minute|hour|day|week|month|year)s?", re.I)
_AGO_DAYS = {"minute": 1 / 1440, "hour": 1 / 24, "day": 1, "week": 7, "month": 30, "year": 365}
_CURRENCY = {"$": "USD", "€": "EUR", "£": "GBP"}


def parse_page(page_html: str) -> Optional[dict]:
    """Return the Inertia props of a YC page, or None."""
    m = _PAGE_RE.search(page_html or "")
    if not m:
        return None
    try:
        return json.loads(html.unescape(m.group(1))).get("props") or None
    except ValueError:
        return None


def parse_salary(text: Optional[str]) -> Tuple[Optional[int], Optional[int], Optional[str]]:
    """'$180K - $250K' -> (180000, 250000, 'USD')."""
    found = _MONEY_RE.findall(text or "")
    if not found:
        return None, None, None
    values = []
    for _, number, unit in found:
        try:
            v = float(number.replace(",", ""))
        except ValueError:
            continue
        v *= {"k": 1_000, "m": 1_000_000}.get(unit.lower(), 1)
        values.append(int(v))
    if not values:
        return None, None, None
    return min(values), max(values), _CURRENCY.get(found[0][0])


def approx_date(ago: Optional[str], now: Optional[datetime] = None) -> Optional[str]:
    """'2 months' -> ISO timestamp about that long ago (YC only shows relative ages)."""
    m = _AGO_RE.search(ago or "")
    if not m:
        return None
    now = now or datetime.now(timezone.utc)
    return (now - timedelta(days=int(m.group(1)) * _AGO_DAYS[m.group(2).lower()])).isoformat()


def map_posting(posting: dict, company: dict) -> dict:
    location = posting.get("location") or ""
    salary_min, salary_max, currency = parse_salary(posting.get("salaryRange"))
    return {
        "id": posting.get("id"),
        "company_id": company.get("id"),
        "title": posting.get("title"),
        "description": None,
        "pretty_role": posting.get("prettyRole"),
        "salary_min": salary_min,
        "salary_max": salary_max,
        "salary_currency": currency,
        "job_type": posting.get("type"),
        "remote": "remote" in location.lower(),
        "locations": [part.strip() for part in location.split("/") if part.strip()],
        "pretty_location_or_remote": location or None,
        "pretty_job_type": posting.get("type"),
        "pretty_min_experience": posting.get("minExperience"),
        "pretty_updated_at": approx_date(posting.get("lastActive") or posting.get("createdAt")),
        "show_path": f"{YC}{posting['url']}" if posting.get("url") else None,
        "equity_range": posting.get("equityRange") or None,
        "visa": posting.get("visa"),
    }


def map_company(company: dict) -> dict:
    return {
        "id": company.get("id"),
        "name": company.get("name"),
        "slug": company.get("slug"),
        "batch": company.get("batch_name"),
        "team_size": company.get("team_size"),
        "location": company.get("location"),
        "logo_url": company.get("logo_url"),
        "small_logo_url": company.get("small_logo_url"),
        "website": company.get("website"),
        "one_liner": company.get("one_liner"),
        "primary_vertical": None,
    }


def fetch_company_jobs(slug: str, session: Optional[requests.Session] = None) -> Optional[dict]:
    """One company's postings in hiring_jobs shape, or None when the page can't be read."""
    http = session or requests
    try:
        resp = http.get(f"{YC}/companies/{slug}/jobs", headers={"User-Agent": USER_AGENT}, timeout=20)
    except requests.RequestException as e:
        logger.debug("YC jobs fetch failed for %s: %s", slug, e)
        return None
    if resp.status_code != 200:
        return None
    props = parse_page(resp.text)
    if not props or not props.get("company"):
        return None
    company = props["company"]
    return {
        "company": map_company(company),
        "jobs": [map_posting(p, company) for p in props.get("jobPostings") or [] if p.get("id")],
    }


def fetch_all(slugs: List[str], workers: int = 3, pause: float = 0.2) -> Dict[str, list]:
    """Walk companies politely (a few requests a second). Returns companies, jobs and counts."""
    companies, jobs, failed = [], [], 0
    session = requests.Session()

    def one(slug):
        time.sleep(pause)
        return fetch_company_jobs(slug, session)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        for result in pool.map(one, slugs):
            if result is None:
                failed += 1
                continue
            if result["jobs"]:
                companies.append(result["company"])
                jobs.extend(result["jobs"])
    logger.info("YC jobs: %d companies with %d jobs from %d pages (%d unreadable)",
                len(companies), len(jobs), len(slugs), failed)
    return {"companies": companies, "jobs": jobs, "pages": len(slugs), "failed": failed}
