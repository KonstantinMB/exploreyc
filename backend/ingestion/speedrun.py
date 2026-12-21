"""a16z Speedrun portfolio source adapter."""

import json
import re
import time
import zlib
from typing import Any, Dict, List, Optional, Tuple

import requests

from enhanced_geocoding import EXTENDED_LOCATION_COORDS
from ingestion.base import FetchResult
from ingestion.normalize import dedupe_key, norm_domain, slugify
from sources import to_global_id

SPEEDRUN_URL = "https://speedrun.a16z.com/companies"
_MAX_PAGES = 20

_NEXT_DATA_RE = re.compile(
    r'<script[^>]+id=["\']__NEXT_DATA__["\'][^>]*>(.*?)</script>',
    re.DOTALL | re.IGNORECASE,
)

# Precompute lookup tables for fast, collision-safe geocoding against EXTENDED_LOCATION_COORDS.
_COORDS_LOWER = {city.lower(): coords for city, coords in EXTENDED_LOCATION_COORDS.items()}
_COORDS_BY_LEN = sorted(EXTENDED_LOCATION_COORDS.items(), key=lambda kv: len(kv[0]), reverse=True)

# Country-level hub fallbacks for sources (e.g. Antler) that publish country names rather than cities.
_COUNTRY_FALLBACK_COORDS = {
    "australia": {"lat": -33.8688, "lng": 151.2093, "country": "Australia"},
    "austria": {"lat": 48.2082, "lng": 16.3738, "country": "Austria"},
    "belgium": {"lat": 50.8503, "lng": 4.3517, "country": "Belgium"},
    "brazil": {"lat": -23.5505, "lng": -46.6333, "country": "Brazil"},
    "bulgaria": {"lat": 42.6977, "lng": 23.3219, "country": "Bulgaria"},
    "canada": {"lat": 43.6532, "lng": -79.3832, "country": "Canada"},
    "chile": {"lat": -33.4489, "lng": -70.6693, "country": "Chile"},
    "colombia": {"lat": 4.7110, "lng": -74.0721, "country": "Colombia"},
    "denmark": {"lat": 55.6761, "lng": 12.5683, "country": "Denmark"},
    "egypt": {"lat": 30.0444, "lng": 31.2357, "country": "Egypt"},
    "estonia": {"lat": 59.4370, "lng": 24.7536, "country": "Estonia"},
    "finland": {"lat": 60.1699, "lng": 24.9384, "country": "Finland"},
    "france": {"lat": 48.8566, "lng": 2.3522, "country": "France"},
    "germany": {"lat": 52.5200, "lng": 13.4050, "country": "Germany"},
    "india": {"lat": 12.9716, "lng": 77.5946, "country": "India"},
    "indonesia": {"lat": -6.2088, "lng": 106.8456, "country": "Indonesia"},
    "ireland": {"lat": 53.3498, "lng": -6.2603, "country": "Ireland"},
    "israel": {"lat": 32.0853, "lng": 34.7818, "country": "Israel"},
    "italy": {"lat": 45.4642, "lng": 9.1900, "country": "Italy"},
    "japan": {"lat": 35.6762, "lng": 139.6503, "country": "Japan"},
    "kenya": {"lat": -1.2864, "lng": 36.8172, "country": "Kenya"},
    "korea": {"lat": 37.5665, "lng": 126.9780, "country": "South Korea"},
    "south korea": {"lat": 37.5665, "lng": 126.9780, "country": "South Korea"},
    "malaysia": {"lat": 3.1390, "lng": 101.6869, "country": "Malaysia"},
    "mexico": {"lat": 19.4326, "lng": -99.1332, "country": "Mexico"},
    "netherlands": {"lat": 52.3676, "lng": 4.9041, "country": "Netherlands"},
    "nigeria": {"lat": 6.5244, "lng": 3.3792, "country": "Nigeria"},
    "norway": {"lat": 59.9139, "lng": 10.7522, "country": "Norway"},
    "philippines": {"lat": 14.5995, "lng": 120.9842, "country": "Philippines"},
    "poland": {"lat": 52.2297, "lng": 21.0122, "country": "Poland"},
    "portugal": {"lat": 38.7223, "lng": -9.1393, "country": "Portugal"},
    "saudi arabia": {"lat": 24.7136, "lng": 46.6753, "country": "Saudi Arabia"},
    "singapore": {"lat": 1.3521, "lng": 103.8198, "country": "Singapore"},
    "south africa": {"lat": -33.9249, "lng": 18.4241, "country": "South Africa"},
    "spain": {"lat": 40.4168, "lng": -3.7038, "country": "Spain"},
    "sweden": {"lat": 59.3293, "lng": 18.0686, "country": "Sweden"},
    "switzerland": {"lat": 47.3769, "lng": 8.5417, "country": "Switzerland"},
    "thailand": {"lat": 13.7563, "lng": 100.5018, "country": "Thailand"},
    "uae": {"lat": 25.2048, "lng": 55.2708, "country": "United Arab Emirates"},
    "united arab emirates": {"lat": 25.2048, "lng": 55.2708, "country": "United Arab Emirates"},
    "uk": {"lat": 51.5074, "lng": -0.1278, "country": "United Kingdom"},
    "united kingdom": {"lat": 51.5074, "lng": -0.1278, "country": "United Kingdom"},
    "us": {"lat": 37.7749, "lng": -122.4194, "country": "United States"},
    "usa": {"lat": 37.7749, "lng": -122.4194, "country": "United States"},
    "united states": {"lat": 37.7749, "lng": -122.4194, "country": "United States"},
    "vietnam": {"lat": 10.8231, "lng": 106.6297, "country": "Vietnam"},
}


def geocode_location(location: Optional[str]) -> Tuple[Optional[float], Optional[float], Optional[str]]:
    """Geocode a location string using EXTENDED_LOCATION_COORDS, falling back to country hubs."""
    if not location or not isinstance(location, str):
        return None, None, None
    loc = location.strip()
    if not loc:
        return None, None, None

    # 1. Exact match on full string or comma/semicolon-separated segments
    candidates = [loc]
    for seg in re.split(r"[;,]", loc):
        s = seg.strip()
        if s and s not in candidates:
            candidates.append(s)
    for cand in candidates:
        coords = _COORDS_LOWER.get(cand.lower())
        if coords:
            return coords["lat"], coords["lng"], coords["country"]

    # 2. Partial match ordered longest city name first; require word boundaries for short codes
    loc_lower = loc.lower()
    for city, coords in _COORDS_BY_LEN:
        city_lower = city.lower()
        if len(city_lower) <= 3:
            if re.search(rf"\b{re.escape(city_lower)}\b", loc_lower):
                return coords["lat"], coords["lng"], coords["country"]
        elif city_lower in loc_lower:
            return coords["lat"], coords["lng"], coords["country"]

    # 3. Country-level fallback (used when upstream gives e.g. "Sweden" or "UK")
    for cand in candidates:
        coords = _COUNTRY_FALLBACK_COORDS.get(cand.lower())
        if coords:
            return coords["lat"], coords["lng"], coords["country"]

    return None, None, None


def _extract_next_data(html_text: str) -> Dict[str, Any]:
    """Parse Next.js __NEXT_DATA__ JSON payload from HTML."""
    m = _NEXT_DATA_RE.search(html_text or "")
    if not m:
        raise ValueError("__NEXT_DATA__ script tag not found on speedrun.a16z.com/companies")
    return json.loads(m.group(1))


class SpeedrunAdapter:
    """Fetches portfolio companies from https://speedrun.a16z.com/companies."""

    key = "speedrun"
    display_name = "a16z Speedrun"

    def _fetch_page(self, page: int = 1) -> str:
        url = SPEEDRUN_URL if page <= 1 else f"{SPEEDRUN_URL}?page={page}"
        resp = requests.get(
            url,
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
                ),
                "Accept": "text/html,application/xhtml+xml",
            },
            timeout=30,
        )
        resp.raise_for_status()
        return resp.text

    def _to_row(self, item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        name = (item.get("name") or "").strip()
        if not name:
            return None

        slug = (item.get("slug") or "").strip() or slugify(name)
        if not slug:
            return None

        native_id = zlib.crc32(slug.encode()) & 0x3FFFFFFF
        industries = [i.strip() for i in (item.get("industries") or []) if isinstance(i, str) and i.strip()]
        location = (item.get("location") or "").strip() or None
        lat, lng, country = geocode_location(location)

        website = (item.get("website") or "").strip() or None
        domain = norm_domain(website)

        team_size_raw = item.get("teamSize") if item.get("teamSize") is not None else item.get("team_size")
        try:
            team_size = int(team_size_raw) if team_size_raw not in (None, "") else None
        except (TypeError, ValueError):
            team_size = None

        return {
            "id": to_global_id("speedrun", native_id),
            "source": "speedrun",
            "source_id": slug,
            "source_url": f"https://speedrun.a16z.com/companies/{slug}",
            "name": name,
            "slug": slug,
            "website": website,
            "one_liner": (item.get("oneLiner") or item.get("one_liner") or "").strip() or None,
            "industries": industries,
            "industry": industries[0] if industries else None,
            "all_locations": location,
            "batch": (item.get("cohort") or item.get("batch") or "").strip() or None,
            "team_size": team_size,
            "small_logo_thumb_url": (item.get("logoUrl") or item.get("logo_url") or "").strip() or None,
            "tags": ["a16z Speedrun"],
            "regions": [],
            "isHiring": False,
            "top_company": False,
            "nonprofit": False,
            "latitude": lat,
            "longitude": lng,
            "country": country,
            "dedupe_key": dedupe_key(domain, "speedrun", slug),
            "raw_json": item,
        }

    def fetch(self, cursor: Optional[str], full: bool = False) -> FetchResult:
        html_text = self._fetch_page(1)
        payload = _extract_next_data(html_text)
        list_data = ((payload.get("props") or {}).get("pageProps") or {}).get("list") or {}
        companies: List[Dict[str, Any]] = list(list_data.get("companies") or [])
        total = int(list_data.get("total") or len(companies))

        seen_slugs = {c.get("slug") for c in companies if c.get("slug")}
        page = 2
        while len(companies) < total and page <= _MAX_PAGES:
            try:
                next_html = self._fetch_page(page)
                next_payload = _extract_next_data(next_html)
                next_list = ((next_payload.get("props") or {}).get("pageProps") or {}).get("list") or {}
                next_companies = list(next_list.get("companies") or [])
            except Exception:
                break
            if not next_companies:
                break
            added = 0
            for c in next_companies:
                s = c.get("slug")
                if s and s in seen_slugs:
                    continue
                if s:
                    seen_slugs.add(s)
                companies.append(c)
                added += 1
            if added == 0:
                break
            page += 1

        rows = []
        for item in companies:
            row = self._to_row(item)
            if row:
                rows.append(row)

        new_cursor = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        return FetchResult(rows=rows, cursor=new_cursor, removed_source_ids=[])
