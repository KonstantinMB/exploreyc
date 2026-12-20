"""a16z portfolio source adapter for multi-source incremental sync."""

import time

from a16z_scraper_service import A16ZScraperService
from ingestion.base import FetchResult
from ingestion.normalize import dedupe_key, norm_domain


class A16zAdapter:
    key = "a16z"
    display_name = "Andreessen Horowitz (a16z)"

    def fetch(self, cursor, full=False):
        svc = A16ZScraperService(db=None)
        html_text = svc.fetch_html()
        entries = svc.parse_entries(html_text)
        rows = svc.map_all(entries)
        for row in rows:
            domain = norm_domain(row.get("website"))
            row["dedupe_key"] = dedupe_key(domain, "a16z", row.get("slug") or str(row["id"]))
            # Ensure a16z entries always carry explicit source_id
            if not row.get("source_id"):
                row["source_id"] = str(row["id"])
        new_cursor = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        return FetchResult(rows=rows, cursor=new_cursor, removed_source_ids=[])
