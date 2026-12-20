"""Backend service for Chrome Extension VC portfolio capture ingestion."""

import logging
import zlib
from typing import Any, Dict, List, Optional, Tuple

from ingestion.normalize import dedupe_key, norm_domain, slugify
from ingestion.speedrun import geocode_location
from sources import SOURCES, is_known_source, to_global_id

logger = logging.getLogger(__name__)


def _clean_str(val: Any) -> Optional[str]:
    if isinstance(val, str):
        s = val.strip()
        return s or None
    return None


def _resolve_source(item_source: Optional[str], default_source: str) -> Tuple[str, Optional[str]]:
    """Resolve canonical source key in SOURCES and optional custom tag for unknown labels."""
    default_clean = (default_source or "20vc").strip().lower()
    fallback = default_clean if is_known_source(default_clean) else "20vc"

    if isinstance(item_source, str) and item_source.strip():
        candidate = item_source.strip().lower()
        if is_known_source(candidate):
            return candidate, None
        return fallback, item_source.strip()

    if is_known_source(default_clean):
        return default_clean, None
    return fallback, _clean_str(default_source)


def _build_row(
    item: Dict[str, Any],
    default_source: str,
    seen_slugs: Dict[Tuple[str, str], int],
) -> Optional[Dict[str, Any]]:
    if not isinstance(item, dict):
        return None

    name = _clean_str(item.get("name"))
    if not name:
        return None

    row_source, custom_tag = _resolve_source(item.get("source"), default_source)
    website = _clean_str(item.get("website"))
    domain = norm_domain(website)

    base_slug = slugify(_clean_str(item.get("slug")) or name) or slugify(domain or "") or "company"
    identity_key = domain or base_slug
    native_id = zlib.crc32(identity_key.encode()) & 0x3FFFFFFF
    global_id = to_global_id(row_source, native_id)

    slug = base_slug
    prev_id = seen_slugs.get((row_source, slug))
    if prev_id is not None and prev_id != global_id:
        slug = f"{base_slug}-{native_id & 0xFFFF:04x}"
    seen_slugs[(row_source, slug)] = global_id

    location = _clean_str(item.get("location"))
    lat, lng, country = geocode_location(location)
    if country is None:
        country = _clean_str(item.get("country"))

    industry = _clean_str(item.get("industry"))
    raw_industries = item.get("industries")
    if isinstance(raw_industries, list):
        industries = [s for s in (_clean_str(x) for x in raw_industries) if s]
    elif industry:
        industries = [industry]
    else:
        industries = []

    tags: List[str] = [SOURCES[row_source]["display_name"]]
    if custom_tag and custom_tag not in tags:
        tags.append(custom_tag)
    if isinstance(item.get("tags"), list):
        for t in item["tags"]:
            ts = _clean_str(t)
            if ts and ts not in tags:
                tags.append(ts)

    logo_url = _clean_str(item.get("logo_url")) or _clean_str(item.get("small_logo_thumb_url"))

    return {
        "id": global_id,
        "source": row_source,
        "source_id": identity_key,
        "source_url": _clean_str(item.get("source_url")) or website,
        "name": name,
        "slug": slug,
        "website": website,
        "one_liner": _clean_str(item.get("one_liner")),
        "long_description": _clean_str(item.get("long_description")),
        "batch": _clean_str(item.get("batch")),
        "industry": industry or (industries[0] if industries else None),
        "industries": industries,
        "all_locations": location,
        "small_logo_thumb_url": logo_url,
        "tags": tags,
        "regions": [],
        "isHiring": bool(item.get("isHiring") or item.get("is_hiring") or False),
        "top_company": False,
        "nonprofit": False,
        "latitude": lat,
        "longitude": lng,
        "country": country,
        "dedupe_key": dedupe_key(domain, row_source, slug),
        "raw_json": item,
    }


def ingest_captured_companies(
    db: Any,
    companies: List[Dict[str, Any]],
    default_source: str = "20vc",
) -> Dict[str, Any]:
    """Validate, normalize, geocode, and upsert captured VC portfolio companies."""
    rows: List[Dict[str, Any]] = []
    skipped = 0
    seen_slugs: Dict[Tuple[str, str], int] = {}

    for item in companies or []:
        row = _build_row(item, default_source=default_source, seen_slugs=seen_slugs)
        if row is None:
            skipped += 1
        else:
            rows.append(row)

    upserted = 0
    ids: List[int] = []

    if rows and hasattr(db, "bulk_insert_companies"):
        try:
            db.bulk_insert_companies(rows)
            upserted = len(rows)
            ids = [r["id"] for r in rows]
        except Exception as bulk_err:  # noqa: BLE001
            logger.warning("capture bulk_insert_companies failed (%s), falling back per-row", bulk_err)
            for row in rows:
                try:
                    db.insert_company(row)
                    upserted += 1
                    ids.append(row["id"])
                except Exception as row_err:  # noqa: BLE001
                    skipped += 1
                    logger.warning("capture skipped row %s: %s", row.get("name"), row_err)
    else:
        for row in rows:
            try:
                db.insert_company(row)
                upserted += 1
                ids.append(row["id"])
            except Exception as row_err:  # noqa: BLE001
                skipped += 1
                logger.warning("capture skipped row %s: %s", row.get("name"), row_err)

    resolved_default, _ = _resolve_source(None, default_source)
    unique_sources = {r["source"] for r in rows}
    top_source = next(iter(unique_sources)) if len(unique_sources) == 1 else resolved_default

    return {
        "upserted": upserted,
        "skipped": skipped,
        "source": top_source,
        "ids": ids,
    }
