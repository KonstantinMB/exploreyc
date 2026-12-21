"""
Scraper service for background job processing
"""

import asyncio
import base64
import json
import logging
import re
import time
from typing import Callable, Dict, List, Optional
from urllib.parse import urlencode

import requests

from database import Database
from enhanced_geocoding import EXTENDED_LOCATION_COORDS

logger = logging.getLogger(__name__)


_SEASON_ORDER = {"winter": 0, "spring": 1, "summer": 2, "fall": 3}


def _batch_sort_key(batch: str) -> tuple:
    """'Fall 2026' -> (2026, 3); unknown labels sort oldest."""
    parts = (batch or "").split()
    if len(parts) == 2 and parts[1].isdigit() and parts[0].casefold() in _SEASON_ORDER:
        return int(parts[1]), _SEASON_ORDER[parts[0].casefold()]
    return -1, -1


class ScraperService:
    """Service to handle background scraping jobs"""

    DIRECTORY_URL = "https://www.ycombinator.com/companies"
    ALGOLIA_URL = "https://45bwzj1sgc-dsn.algolia.net/1/indexes/*/queries"
    APP_ID = "45BWZJ1SGC"
    # Fallback key only; YC rotates signed `validUntil` keys on DIRECTORY_URL.
    API_KEY = "NzllNTY5MzJiZGM2OTY2ZTQwMDEzOTNhYWZiZGRjODlhYzVkNjBmOGRjNzJiMWM4ZTU0ZDlhYTZjOTJiMjlhMWFuYWx5dGljc1RhZ3M9eWNkYyZyZXN0cmljdEluZGljZXM9WUNDb21wYW55X3Byb2R1Y3Rpb24lMkNZQ0NvbXBhbnlfQnlfTGF1bmNoX0RhdGVfcHJvZHVjdGlvbiZ0YWdGaWx0ZXJzPSU1QiUyMnljZGNfcHVibGljJTIyJTVE"

    # Use enhanced geocoding database with 150+ cities worldwide
    LOCATION_COORDS = EXTENDED_LOCATION_COORDS

    def __init__(self, db: Database):
        self.db = db
        self._live_api_key: Optional[str] = None
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Accept': 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
            'Origin': 'https://www.ycombinator.com',
            'Referer': 'https://www.ycombinator.com/'
        })

    @staticmethod
    def extract_algolia_key_from_html(html: str, now: Optional[float] = None) -> Optional[str]:
        """Extract the active YC Algolia Secured API key embedded in ycombinator.com/companies."""
        current_ts = int(now if now is not None else time.time())
        best_key: Optional[str] = None
        best_expiry = -1

        for cand in re.findall(r'[A-Za-z0-9+/]{80,}={0,2}', html or ''):
            try:
                padded = cand + '=' * (-len(cand) % 4)
                decoded = base64.b64decode(padded).decode('utf-8', 'ignore')
            except Exception:
                continue
            if 'YCCompany_production' not in decoded or 'ycdc_public' not in decoded:
                continue
            m = re.search(r'validUntil=(\d+)', decoded)
            expiry = int(m.group(1)) if m else current_ts + 3600
            if expiry <= current_ts + 60:
                continue
            if expiry > best_expiry:
                best_expiry = expiry
                best_key = cand

        return best_key

    def _fetch_live_algolia_key(self, force_refresh: bool = False) -> str:
        """Fetch and cache the current YC Algolia Secured API key from the public directory page."""
        if self._live_api_key and not force_refresh:
            return self._live_api_key
        try:
            resp = requests.get(
                self.DIRECTORY_URL,
                headers={'User-Agent': self.session.headers.get('User-Agent', 'Mozilla/5.0')},
                timeout=15,
            )
            resp.raise_for_status()
            extracted = self.extract_algolia_key_from_html(resp.text)
            if extracted:
                self._live_api_key = extracted
                return extracted
            logger.warning("Could not extract Algolia key from YC directory HTML; falling back to configured key.")
        except Exception as exc:
            logger.warning("Failed to fetch live YC Algolia key (%s); falling back to configured key.", exc)
        return self.API_KEY

    def _post_algolia_sync(self, request_body: Dict) -> Dict:
        """Execute an Algolia POST query, refreshing the YC secured key once on 403."""
        api_key = self._fetch_live_algolia_key()
        for attempt in range(2):
            url = (
                f"{self.ALGOLIA_URL}?x-algolia-agent=Algolia%20for%20JavaScript%20(3.35.1)"
                f"&x-algolia-application-id={self.APP_ID}&x-algolia-api-key={api_key}"
            )
            response = self.session.post(url, json=request_body, timeout=20)
            if response.status_code == 403 and attempt == 0:
                self._live_api_key = None
                api_key = self._fetch_live_algolia_key(force_refresh=True)
                continue
            response.raise_for_status()
            return response.json()
        response.raise_for_status()
        return {}

    def _build_facet_filters(self, filters: Dict[str, List[str]]) -> List:
        """Build facet filters for Algolia query"""
        facet_filters = []
        for key, values in filters.items():
            if values:
                facet_filters.append([f"{key}:{value}" for value in values])
        return facet_filters

    def _geocode_location(self, location: str) -> Optional[Dict]:
        """Simple geocoding using predefined coordinates"""
        if not location:
            return None

        location = location.strip()

        # Try exact match
        if location in self.LOCATION_COORDS:
            return self.LOCATION_COORDS[location]

        # Try partial match
        for city, coords in self.LOCATION_COORDS.items():
            if city.lower() in location.lower():
                return coords

        return None

    def _enrich_company_data(self, company: Dict) -> Dict:
        """Enrich company data with geocoding"""
        location = company.get('all_locations', '')

        if location:
            coords = self._geocode_location(location)
            if coords:
                company['latitude'] = coords['lat']
                company['longitude'] = coords['lng']
                company['country'] = coords['country']

        return company

    def _record_company(self, company: Dict) -> None:
        """Upsert a single company and log hiring/batch/creation changes."""
        enriched_company = self._enrich_company_data(company)
        company_id = enriched_company.get('id')
        if company_id:
            existing = self.db.get_company_by_id(company_id)
            self.db.insert_company(enriched_company)

            if existing is None:
                self.db.log_change(
                    company_id=company_id,
                    change_type='created',
                    new_value=enriched_company.get('name')
                )
            else:
                old_hiring = existing.get('is_hiring')
                new_hiring = enriched_company.get('isHiring')
                if old_hiring != new_hiring:
                    self.db.log_change(
                        company_id=company_id,
                        change_type='hiring_started' if new_hiring else 'hiring_stopped',
                        field_name='is_hiring',
                        old_value='true' if old_hiring else 'false',
                        new_value='true' if new_hiring else 'false',
                    )

                old_batch = existing.get('batch')
                new_batch = enriched_company.get('batch')
                if old_batch and new_batch and old_batch != new_batch:
                    self.db.log_change(
                        company_id=company_id,
                        change_type='batch_changed',
                        field_name='batch',
                        old_value=old_batch,
                        new_value=new_batch
                    )
        else:
            self.db.insert_company(enriched_company)

    async def _discover_batches(self, loop: asyncio.AbstractEventLoop, query: str, base_filters: Dict[str, List[str]]) -> List[str]:
        """Discover all live batch facet names so full scrapes bypass Algolia's 1,000-hit query window."""
        facet_filters = self._build_facet_filters(base_filters)
        params = {
            'facetFilters': json.dumps(facet_filters) if facet_filters else '',
            'facets': json.dumps(['batch']),
            'hitsPerPage': 0,
            'maxValuesPerFacet': 1000,
            'page': 0,
            'query': query,
            'analyticsTags': 'ycdc',
            'restrictIndices': 'YCCompany_production,YCCompany_By_Launch_Date_production',
            'tagFilters': '["ycdc_public"]',
        }
        body = {'requests': [{'indexName': 'YCCompany_production', 'params': urlencode(params)}]}
        data = await loop.run_in_executor(None, lambda: self._post_algolia_sync(body))
        results = data.get('results') or []
        if not results:
            return []
        batch_counts = (results[0].get('facets') or {}).get('batch') or {}
        # Newest batches first: if a run is cut short (deploy, timeout), the companies people
        # look for (the batch YC just announced) are already saved. Algolia orders by size,
        # which put 2021-2022 batches first and the new batch at the very end.
        return sorted(batch_counts.keys(), key=_batch_sort_key, reverse=True)

    async def scrape_companies(self,
                               job_id: int,
                               query: str = "",
                               batch: Optional[List[str]] = None,
                               industry: Optional[List[str]] = None,
                               region: Optional[List[str]] = None,
                               is_hiring: Optional[bool] = None,
                               top_company: Optional[bool] = None,
                               nonprofit: Optional[bool] = None,
                               hits_per_page: int = 1000,
                               max_pages: int = 10,
                               progress_callback: Optional[Callable] = None) -> int:
        """Scrape YC companies with filters (async).

        Algolia caps any single query window at 1,000 hits. When `batch` is omitted,
        we partition the scrape across each discovered `batch` facet (each <= ~400 hits)
        so all 6,400+ companies are refreshed instead of silently stopping at 1,000.
        """
        total_scraped = 0
        current_step = 0

        try:
            loop = asyncio.get_event_loop()

            base_filters: Dict[str, List[str]] = {}
            if industry:
                base_filters['industries'] = industry
            if region:
                base_filters['regions'] = region
            if is_hiring is not None:
                base_filters['isHiring'] = [str(is_hiring).lower()]
            if top_company is not None:
                base_filters['top_company'] = [str(top_company).lower()]
            if nonprofit is not None:
                base_filters['nonprofit'] = [str(nonprofit).lower()]

            batch_slices: List[Optional[List[str]]]
            if batch:
                batch_slices = [[b] for b in batch]
            else:
                discovered = await self._discover_batches(loop, query, base_filters)
                batch_slices = [[b] for b in discovered] if discovered else [None]

            seen_ids = set()

            for slice_batch in batch_slices:
                filters = dict(base_filters)
                if slice_batch:
                    filters['batch'] = slice_batch
                facet_filters = self._build_facet_filters(filters)

                page = 0
                while page < max_pages:
                    params = {
                        'facetFilters': json.dumps(facet_filters) if facet_filters else '',
                        'facets': json.dumps([
                            "app_answers", "app_video_public", "batch", "demo_day_video_public",
                            "industries", "isHiring", "nonprofit", "question_answers",
                            "regions", "subindustry", "top_company"
                        ]),
                        'hitsPerPage': hits_per_page,
                        'maxValuesPerFacet': 1000,
                        'page': page,
                        'query': query,
                        'analyticsTags': 'ycdc',
                        'restrictIndices': 'YCCompany_production,YCCompany_By_Launch_Date_production',
                        'tagFilters': '["ycdc_public"]'
                    }

                    request_body = {
                        "requests": [
                            {
                                "indexName": "YCCompany_production",
                                "params": urlencode(params)
                            }
                        ]
                    }

                    data = await loop.run_in_executor(None, lambda body=request_body: self._post_algolia_sync(body))
                    results = data.get('results') or []
                    if not results:
                        break

                    hits = results[0].get('hits', [])
                    if not hits:
                        break

                    fresh_hits = []
                    for company in hits:
                        cid = company.get('id')
                        if cid is not None:
                            if cid in seen_ids:
                                continue
                            seen_ids.add(cid)
                        fresh_hits.append(company)

                    current_step += 1
                    next_total = total_scraped + len(fresh_hits)

                    def _persist_batch(batch_hits=fresh_hits, next_count=next_total, step=current_step):
                        for item in batch_hits:
                            self._record_company(item)
                        self.db.update_scrape_job(job_id, 'running', next_count, step)

                    await loop.run_in_executor(None, _persist_batch)
                    total_scraped = next_total

                    if progress_callback:
                        await progress_callback({
                            'job_id': job_id,
                            'status': 'running',
                            'total_scraped': total_scraped,
                            'current_page': current_step
                        })

                    if len(hits) < hits_per_page:
                        break

                    page += 1
                    await asyncio.sleep(0.05)

            await loop.run_in_executor(None, lambda: self.db.update_scrape_job(job_id, 'completed', total_scraped, current_step))

            if progress_callback:
                await progress_callback({
                    'job_id': job_id,
                    'status': 'completed',
                    'total_scraped': total_scraped,
                    'current_page': current_step
                })

            return total_scraped

        except Exception as e:
            self.db.update_scrape_job(job_id, 'failed', total_scraped, current_step, str(e))

            if progress_callback:
                await progress_callback({
                    'job_id': job_id,
                    'status': 'failed',
                    'error': str(e),
                    'total_scraped': total_scraped,
                    'current_page': current_step
                })

            raise e
