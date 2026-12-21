"""Antler source adapter via Antler's public Sanity GROQ API."""

import html
import re
import time
import zlib
from typing import Any, Dict, List, Optional

import requests

from ingestion.base import FetchResult
from ingestion.normalize import dedupe_key, norm_domain, slugify
from ingestion.speedrun import geocode_location
from sources import to_global_id

PORTFOLIO_HTML_URL = "https://www.antler.co/portfolio"
SANITY_QUERY_URL = "https://vto6131r.apicdn.sanity.io/v2023-08-01/data/query/production"
GROQ_QUERY = (
    "*[_type=='organisation' && !(migrationMetadata.isDraft == true)]"
    "{_id, name, slug, websiteLink, website, url, link, description, "
    "shortDescription, oneLiner, location, country, sector, industry, "
    "sectors, industries, logo, migrationMetadata}"
)


def _first_str(*values: Any) -> Optional[str]:
    for val in values:
        if isinstance(val, str):
            s = val.strip()
            if s:
                return s
    return None


def sanity_image_url(logo: Any) -> Optional[str]:
    """Convert a Sanity image asset reference (`image-<hash>-<dims>-<ext>`) to CDN URL."""
    if isinstance(logo, str) and logo.startswith(("http://", "https://")):
        return logo.strip()
    if not isinstance(logo, dict):
        return None
    asset = logo.get("asset") or {}
    if isinstance(asset, dict) and isinstance(asset.get("url"), str) and asset["url"].strip():
        return asset["url"].strip()
    ref = asset.get("_ref") if isinstance(asset, dict) else logo.get("_ref")
    if not isinstance(ref, str) or not ref.startswith("image-"):
        return None
    body = ref[len("image-"):]
    if "-" not in body:
        return None
    stem, ext = body.rsplit("-", 1)
    if not stem or not ext:
        return None
    return f"https://cdn.sanity.io/images/vto6131r/production/{stem}.{ext}"


def _extract_location(doc: Dict[str, Any]) -> Optional[str]:
    loc = doc.get("location")
    if isinstance(loc, dict):
        loc = _first_str(loc.get("name"), loc.get("city"), loc.get("country"))
    elif not isinstance(loc, str):
        loc = None
    country = doc.get("country")
    if isinstance(country, dict):
        country = _first_str(country.get("name"), country.get("country"))
    elif not isinstance(country, str):
        country = None
    return _first_str(loc, country)


def _extract_industries(doc: Dict[str, Any]) -> List[str]:
    out: List[str] = []
    for key in ("sectors", "industries", "sector", "industry"):
        val = doc.get(key)
        if not val:
            continue
        items = val if isinstance(val, list) else [val]
        for item in items:
            if isinstance(item, str):
                s = item.strip()
            elif isinstance(item, dict):
                s = _first_str(item.get("name"), item.get("title"), item.get("label")) or ""
            else:
                s = ""
            if s and s not in out:
                out.append(s)
    return out


class AntlerAdapter:
    """Fetches Antler records from Sanity's public GROQ CDN endpoint."""

    key = "antler"
    display_name = "Antler"

    def _query_sanity(self) -> List[Dict[str, Any]]:
        resp = requests.get(
            SANITY_QUERY_URL,
            params={"query": GROQ_QUERY},
            headers={"Accept": "application/json"},
            timeout=30,
        )
        resp.raise_for_status()
        payload = resp.json()
        return list(payload.get("result") or [])

    def _to_row(self, doc: Dict[str, Any], seen_slugs: Optional[set] = None) -> Optional[Dict[str, Any]]:
        name = _first_str(doc.get("name"))
        if not name:
            return None

        raw_slug = doc.get("slug")
        if isinstance(raw_slug, dict):
            slug = _first_str(raw_slug.get("current"))
        elif isinstance(raw_slug, str):
            slug = _first_str(raw_slug)
        else:
            slug = None

        if not slug:
            mig = doc.get("migrationMetadata")
            if isinstance(mig, dict):
                slug = _first_str(mig.get("webflowSlug"))
        slug = slug or slugify(name) or _first_str(doc.get("_id"))
        if not slug:
            return None

        source_id = _first_str(doc.get("_id")) or slug
        if seen_slugs is not None:
            if slug in seen_slugs:
                suffix = f"{zlib.crc32(source_id.encode()) & 0xFFFF:04x}"
                slug = f"{slug}-{suffix}"
            seen_slugs.add(slug)

        website = _first_str(doc.get("websiteLink"), doc.get("website"), doc.get("url"), doc.get("link"))
        domain = norm_domain(website)
        one_liner = _first_str(doc.get("oneLiner"), doc.get("shortDescription"), doc.get("description"))
        location = _extract_location(doc)
        industries = _extract_industries(doc)
        lat, lng, country = geocode_location(location)
        if country is None and isinstance(doc.get("country"), str):
            country = doc["country"].strip() or None

        native_id = zlib.crc32(slug.encode()) & 0x3FFFFFFF

        return {
            "id": to_global_id("antler", native_id),
            "source": "antler",
            "source_id": source_id,
            "source_url": website or f"https://www.antler.co/portfolio/{slug}",
            "name": name,
            "slug": slug,
            "website": website,
            "one_liner": one_liner,
            "industries": industries,
            "industry": industries[0] if industries else None,
            "all_locations": location,
            "small_logo_thumb_url": sanity_image_url(doc.get("logo")),
            "tags": ["Antler"],
            "regions": [],
            "isHiring": False,
            "top_company": False,
            "nonprofit": False,
            "latitude": lat,
            "longitude": lng,
            "country": country,
            "dedupe_key": dedupe_key(domain, "antler", slug),
            "raw_json": doc,
        }

    def _parse_portfolio_html(self, html_text: str) -> List[Dict[str, Any]]:
        """Parse SSR `<article class="company_wrap">` startup cards from antler.co/portfolio."""
        cards = re.findall(
            r'<article[^>]*class="[^"]*company_wrap[^"]*"[^>]*>.*?</article>',
            html_text or "",
            re.S,
        )
        seen_slugs: set = set()
        rows: List[Dict[str, Any]] = []
        for card in cards:
            def _attr(name: str) -> Optional[str]:
                m = re.search(rf'{re.escape(name)}="([^"]*)"', card)
                return html.unescape(m.group(1)).strip() if m else None

            name = _attr("data-ph-capture-attribute-company")
            if not name:
                hm = re.search(r"<h3[^>]*>(.*?)</h3>", card, re.S)
                name = html.unescape(re.sub(r"<[^>]+>", "", hm.group(1))).strip() if hm else None
            if not name:
                continue

            raw_id = _attr("data-ph-capture-attribute-company_id") or slugify(name)
            slug = slugify(raw_id or name) or str(zlib.crc32(name.encode()))
            if slug in seen_slugs:
                slug = f"{slug}-{zlib.crc32((raw_id or name).encode()) & 0xFFFF:04x}"
            seen_slugs.add(slug)

            href_m = re.search(r'<a[^>]*class="[^"]*company_visual[^"]*"[^>]*href="([^"]*)"', card)
            website = html.unescape(href_m.group(1)).strip() if href_m else None
            if website and not website.startswith(("http://", "https://")):
                website = None
            domain = norm_domain(website)

            desc_m = re.search(r'<span[^>]*class="[^"]*line-clamp-3[^"]*"[^>]*>(.*?)</span>', card, re.S)
            one_liner = html.unescape(re.sub(r"<[^>]+>", "", desc_m.group(1))).strip() if desc_m else None

            logo_m = re.search(r'<div[^>]*class="[^"]*companypic_chipmark[^"]*"[^>]*>.*?<img[^>]*src="([^"]*)"', card, re.S)
            logo_url = None
            if logo_m:
                src = html.unescape(logo_m.group(1)).strip()
                if src.startswith("/"):
                    logo_url = f"https://www.antler.co{src}"
                elif src.startswith(("http://", "https://")):
                    logo_url = src

            country_raw = _attr("data-filter-country")
            if country_raw and country_raw.upper() == "DEFAULT":
                country_raw = None
            sectors_raw = _attr("data-filter-sectors") or ""
            industries = [s.strip() for s in sectors_raw.split("|") if s.strip()]
            year_raw = _attr("data-filter-year")
            last_round = _attr("data-filter-lastround")
            fund = _attr("data-filter-fund")
            year_founded = int(year_raw) if year_raw and year_raw.isdigit() else None

            lat, lng, country = geocode_location(country_raw)
            if country is None and country_raw:
                country = country_raw

            native_id = zlib.crc32(slug.encode()) & 0x3FFFFFFF
            rows.append({
                "id": to_global_id("antler", native_id),
                "source": "antler",
                "source_id": raw_id or slug,
                "source_url": website or f"https://www.antler.co/portfolio#{slug}",
                "name": name,
                "slug": slug,
                "website": website,
                "one_liner": one_liner,
                "batch": f"{fund} {year_raw}".strip() if (fund or year_raw) else None,
                "stage": last_round,
                "year_founded": year_founded,
                "industries": industries,
                "industry": industries[0] if industries else None,
                "all_locations": country_raw,
                "small_logo_thumb_url": logo_url,
                "tags": ["Antler"],
                "regions": [],
                "isHiring": False,
                "top_company": False,
                "nonprofit": False,
                "latitude": lat,
                "longitude": lng,
                "country": country,
                "dedupe_key": dedupe_key(domain, "antler", slug),
            })
        return rows

    def fetch(self, cursor: Optional[str], full: bool = False) -> FetchResult:
        rows: List[Dict[str, Any]] = []
        try:
            resp = requests.get(
                PORTFOLIO_HTML_URL,
                headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"},
                timeout=30,
            )
            if resp.ok:
                rows = self._parse_portfolio_html(resp.text)
        except Exception:
            rows = []

        if not rows:
            docs = self._query_sanity()
            seen_slugs: set = set()
            for doc in docs:
                row = self._to_row(doc, seen_slugs=seen_slugs)
                if row:
                    rows.append(row)

        new_cursor = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        return FetchResult(rows=rows, cursor=new_cursor, removed_source_ids=[])
