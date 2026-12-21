"""20VC portfolio source adapter via 20vc.fund Framer CMS binary feed + HTML fallback."""

import html
import json
import re
import struct
import time
import zlib
from typing import Any, Dict, List, Optional, Tuple

import requests

from ingestion.base import FetchResult
from ingestion.normalize import dedupe_key, norm_domain, slugify
from sources import to_global_id

PORTFOLIO_URL = "https://20vc.fund/portfolio"
_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,*/*",
}

# Known Framer enum ID -> display sector name from 20vc.fund's Portfolio schema.
_DEFAULT_SECTORS: Dict[str, str] = {
    "U12FpddaG": "Artificial Intelligence",
    "oYtgVWPzW": "Fintech",
    "t3iIS2FiO": "Consumer",
    "vQD95ulpa": "Deep-tech",
    "sXMeIDar_": "Deep-tech",
}

_EXCLUDED_DOMAINS = (
    "20vc",
    "thetwentyminutevc",
    "framer",
    "spotify",
    "apple.com",
    "youtube",
    "linkedin",
    "twitter",
    "facebook",
    "instagram",
    "w3.org",
)


def parse_framer_chunk(data: bytes) -> List[Dict[str, Any]]:
    """Decode a Framer `.framercms` binary collection chunk into row dicts."""
    pos = 0
    total_len = len(data)

    def u8() -> int:
        nonlocal pos
        if pos + 1 > total_len:
            raise ValueError("Unexpected EOF reading uint8")
        v = data[pos]
        pos += 1
        return v

    def u16() -> int:
        nonlocal pos
        if pos + 2 > total_len:
            raise ValueError("Unexpected EOF reading uint16")
        v = struct.unpack(">H", data[pos : pos + 2])[0]
        pos += 2
        return v

    def u32() -> int:
        nonlocal pos
        if pos + 4 > total_len:
            raise ValueError("Unexpected EOF reading uint32")
        v = struct.unpack(">I", data[pos : pos + 4])[0]
        pos += 4
        return v

    def i64() -> int:
        nonlocal pos
        if pos + 8 > total_len:
            raise ValueError("Unexpected EOF reading int64")
        v = struct.unpack(">q", data[pos : pos + 8])[0]
        pos += 8
        return v

    def f64() -> float:
        nonlocal pos
        if pos + 8 > total_len:
            raise ValueError("Unexpected EOF reading float64")
        v = struct.unpack(">d", data[pos : pos + 8])[0]
        pos += 8
        return v

    def rstr() -> str:
        n = u32()
        nonlocal pos
        if pos + n > total_len:
            raise ValueError("Unexpected EOF reading string")
        s = data[pos : pos + n].decode("utf-8")
        pos += n
        return s

    def rval() -> Any:
        tag = u8()
        if tag == 0:
            return None
        if tag == 1:
            return [rval() for _ in range(u16())]
        if tag == 2:
            return u8() != 0
        if tag in (3, 5, 6, 12):
            return rstr()
        if tag == 4:
            return i64()
        if tag in (7, 10):
            return json.loads(rstr())
        if tag == 8:
            return f64()
        if tag == 9:
            return {rstr(): rval() for _ in range(u16())}
        if tag == 11:
            return rstr()
        if tag == 13:
            return u32()
        raise ValueError(f"Unsupported Framer value tag 0x{tag:02x}")

    count = u32()
    rows: List[Dict[str, Any]] = []
    for _ in range(count):
        nfields = u16()
        rows.append({rstr(): rval() for _ in range(nfields)})
    return rows


def extract_sector_map(module_js: str) -> Dict[str, str]:
    """Extract Framer enum code -> readable sector name from the CMS JS wrapper."""
    mapping = dict(_DEFAULT_SECTORS)
    for code, label in re.findall(r'case"([A-Za-z0-9_-]+)":return"([^"]+)"', module_js or ""):
        if label and label != "None":
            mapping[code] = label
    return mapping


class TwentyVCAdapter:
    """Fetches portfolio companies from https://20vc.fund/portfolio."""

    key = "20vc"
    display_name = "20VC"

    def _discover_chunk(self, html_text: str) -> Tuple[Optional[str], Dict[str, str]]:
        mjs_urls = set(
            re.findall(r"https://framerusercontent\.com/sites/[^\"'\s<>]+\.mjs", html_text or "")
        )
        for mjs_url in mjs_urls:
            resp = requests.get(mjs_url, headers=_HEADERS, timeout=20)
            if not resp.ok:
                continue
            mod_urls = set(
                re.findall(r"https://framerusercontent\.com/modules/[^\"'\s<>]+\.js", resp.text)
            )
            for mod_url in mod_urls:
                mod_resp = requests.get(mod_url, headers=_HEADERS, timeout=20)
                if not mod_resp.ok:
                    continue
                mod_js = mod_resp.text
                if "Portfolio" in mod_js and "-chunk-default-0.framercms" in mod_js:
                    m = re.search(r"([A-Za-z0-9_-]+-chunk-default-0\.framercms)", mod_js)
                    if m:
                        base = mod_url.rsplit("/", 1)[0].replace("/modules/", "/cms/")
                        return f"{base}/{m.group(1)}", extract_sector_map(mod_js)
        return None, dict(_DEFAULT_SECTORS)

    def _to_row(
        self,
        *,
        name: str,
        slug: str,
        website: Optional[str],
        one_liner: Optional[str],
        industries: List[str],
        logo_url: Optional[str],
        exited: bool,
        raw: Dict[str, Any],
    ) -> Dict[str, Any]:
        domain = norm_domain(website)
        native_id = zlib.crc32(slug.encode()) & 0x3FFFFFFF
        return {
            "id": to_global_id("20vc", native_id),
            "source": "20vc",
            "source_id": slug,
            "source_url": website or PORTFOLIO_URL,
            "name": name,
            "slug": slug,
            "website": website,
            "one_liner": one_liner,
            "industries": industries,
            "industry": industries[0] if industries else None,
            "small_logo_thumb_url": logo_url,
            "status": "Exited" if exited else "Active",
            "tags": ["20VC"],
            "regions": [],
            "isHiring": False,
            "top_company": False,
            "nonprofit": False,
            "batch": None,
            "dedupe_key": dedupe_key(domain, "20vc", slug),
            "raw_json": raw,
        }

    def _rows_from_cms(self, records: List[Dict[str, Any]], sectors: Dict[str, str]) -> List[Dict[str, Any]]:
        rows: List[Dict[str, Any]] = []
        seen_slugs: set = set()
        for rec in records:
            name = (rec.get("TKx4vX3c1") or "").strip()
            if not name:
                continue
            slug = (rec.get("GcgCCechW") or "").strip() or slugify(name)
            if not slug:
                continue
            if slug in seen_slugs:
                slug = f"{slug}-{zlib.crc32(name.encode()) & 0xFFFF:04x}"
            seen_slugs.add(slug)

            raw_url = rec.get("B3x6FmtlM")
            website = raw_url.strip() if isinstance(raw_url, str) and raw_url.strip() else None
            one_liner = (rec.get("L4P02KUYE") or "").strip() or None

            img = rec.get("ddOvyJHHr")
            logo_url = img.get("src").strip() if isinstance(img, dict) and isinstance(img.get("src"), str) else None

            industries: List[str] = []
            for key in ("uXmLpgANg", "ArFbVUqSa"):
                code = rec.get(key)
                label = sectors.get(code) if isinstance(code, str) else None
                if label and label not in industries:
                    industries.append(label)

            exited = bool(rec.get("ySEkzFtEM"))
            rows.append(
                self._to_row(
                    name=name,
                    slug=slug,
                    website=website,
                    one_liner=one_liner,
                    industries=industries,
                    logo_url=logo_url,
                    exited=exited,
                    raw=rec,
                )
            )
        return rows

    def _rows_from_html(self, html_text: str) -> List[Dict[str, Any]]:
        """Fallback parser reading SSR portfolio anchor cards when CMS discovery fails."""
        cards = re.findall(
            r'<a[^>]*href="(https?://[^"]+)"[^>]*target="_blank"[^>]*>(.*?)</a>',
            html_text or "",
            re.S,
        )
        rows: List[Dict[str, Any]] = []
        seen_slugs: set = set()
        for website, body in cards:
            low_url = website.lower()
            if any(bad in low_url for bad in _EXCLUDED_DOMAINS):
                continue
            texts = [html.unescape(t.strip()) for t in re.findall(r">([^<]+)<", body) if t.strip()]
            if not texts:
                continue
            name = texts[0]
            exited = any(t.lower() == "exit" for t in texts[1:])
            non_exit = [t for t in texts[1:] if t.lower() != "exit"]
            one_liner = non_exit[0] if non_exit else None
            industries = [non_exit[-1]] if len(non_exit) >= 2 else []
            slug = slugify(name)
            if not slug or slug in seen_slugs:
                continue
            seen_slugs.add(slug)
            img_m = re.search(r'<img[^>]*src="([^"]+)"', body)
            logo_url = html.unescape(img_m.group(1)).strip() if img_m else None
            rows.append(
                self._to_row(
                    name=name,
                    slug=slug,
                    website=website,
                    one_liner=one_liner,
                    industries=industries,
                    logo_url=logo_url,
                    exited=exited,
                    raw={"name": name, "website": website, "texts": texts},
                )
            )
        return rows

    def fetch(self, cursor: Optional[str], full: bool = False) -> FetchResult:
        page_resp = requests.get(PORTFOLIO_URL, headers=_HEADERS, timeout=30)
        page_resp.raise_for_status()
        html_text = page_resp.text

        rows: List[Dict[str, Any]] = []
        chunk_url, sectors = self._discover_chunk(html_text)
        if chunk_url:
            try:
                chunk_resp = requests.get(chunk_url, headers=_HEADERS, timeout=30)
                chunk_resp.raise_for_status()
                records = parse_framer_chunk(chunk_resp.content)
                rows = self._rows_from_cms(records, sectors)
            except Exception:
                rows = []

        if not rows:
            rows = self._rows_from_html(html_text)

        new_cursor = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        return FetchResult(rows=rows, cursor=new_cursor, removed_source_ids=[])
