"""
In-memory cache for companies data. Loads at startup, serves read-heavy endpoints,
refreshes when scrapes complete. Excludes upvotes, subscriptions, embedding search.
"""

from typing import Dict, List, Optional, Any


class CompanyCache:
    """In-memory cache for companies and derived data."""

    def __init__(self):
        self._companies: List[Dict] = []
        self._companies_by_id: Dict[int, Dict] = {}
        self._map_companies: List[Dict] = []
        self._stats: Dict = {}
        self._batches: List[str] = []
        self._industries: List[str] = []
        self._countries: List[str] = []
        self._source_counts: Dict[str, int] = {}
        self.version = 0  # bumps on every rebuild so derived caches know when to reset
        self._loaded = False

    def load(self, db) -> None:
        """Load all companies from DB, build indices, compute stats."""
        companies = db.get_all_companies_full()
        self._build_cache(companies)

    def refresh(self, db) -> None:
        """Reload cache from DB (call after scrape completes)."""
        self.load(db)

    @staticmethod
    def _interleave_by_source(rows: List[Dict]) -> List[Dict]:
        """Keep usable-logo rows ahead of logo-less rows, while interleaving
        sources round-robin inside each tier so mixed views never drown non-YC
        sources behind 5,800+ YC entries."""
        source_order = tuple(CompanyCache._SOURCE_PRIORITY)
        out: List[Dict] = []
        for has_logo in (True, False):
            buckets: Dict[str, List[Dict]] = {}
            for row in rows:
                if CompanyCache._has_usable_logo(row) is not has_logo:
                    continue
                src = row.get("source") or "yc"
                buckets.setdefault(src, []).append(row)
            if not buckets:
                continue
            ordered_keys = sorted(
                buckets,
                key=lambda k: (CompanyCache._SOURCE_PRIORITY.get(k, len(source_order)), k),
            )
            max_len = max(len(buckets[k]) for k in ordered_keys)
            for idx in range(max_len):
                for k in ordered_keys:
                    if idx < len(buckets[k]):
                        out.append(buckets[k][idx])
        return out

    def _build_cache(self, companies: List[Dict]) -> None:
        """Build indices and derived data from company list."""
        self.version += 1
        # Order: companies WITH a real logo first, then newest-first, interleaved
        # across sources within each logo tier so multi-source feeds lead evenly.
        sorted_rows = sorted(companies, key=self._priority_sort_key, reverse=True)
        self._companies = self._interleave_by_source(sorted_rows)
        self._companies_by_id = {c["id"]: c for c in companies if c.get("id") is not None}

        # Source breakdown (all sources) for /api/filters/sources
        self._source_counts: Dict[str, int] = {}
        for c in companies:
            s = c.get("source") or "yc"
            self._source_counts[s] = self._source_counts.get(s, 0) + 1

        # Stats and YC-facing filter lists are computed over Y Combinator rows only
        # (additive & opt-in): a16z / other sources never pollute YC-shaped views.
        yc = [c for c in companies if (c.get("source") or "yc") == "yc"]

        # Map subset: companies with geo coordinates (a16z has none, so naturally excluded)
        map_cols = {
            "id", "name", "slug", "source", "website", "one_liner", "batch", "is_hiring",
            "top_company", "small_logo_thumb_url", "industry", "team_size",
            "latitude", "longitude", "country", "all_locations"
        }
        self._map_companies = [
            {k: c.get(k) for k in map_cols if k in c}
            for c in companies
            if c.get("latitude") is not None and c.get("longitude") is not None
        ]

        # Stats: keep YC keys for batch/YC views while exposing all-source aggregates alongside them.
        yc_hiring = sum(1 for c in yc if c.get("is_hiring"))
        by_batch: Dict[str, int] = {}
        for c in yc:
            b = c.get("batch")
            if b:
                by_batch[b] = by_batch.get(b, 0) + 1
        by_batch = dict(sorted(by_batch.items(), key=lambda x: -x[1]))

        by_industry: Dict[str, int] = {}
        by_country: Dict[str, int] = {}
        by_status: Dict[str, int] = {}
        hiring_all = 0
        for c in companies:
            if c.get("is_hiring"):
                hiring_all += 1
            ind = c.get("industry")
            if ind:
                by_industry[ind] = by_industry.get(ind, 0) + 1
            cnt = c.get("country")
            if cnt:
                by_country[cnt] = by_country.get(cnt, 0) + 1
            st = c.get("status") or "unknown"
            by_status[st] = by_status.get(st, 0) + 1
        by_industry = dict(sorted(by_industry.items(), key=lambda x: -x[1])[:10])
        by_country = dict(sorted(by_country.items(), key=lambda x: -x[1])[:10])

        by_batch_industry: Dict[str, Dict[str, int]] = {}
        for c in yc:
            b = c.get("batch")
            ind = c.get("industry")
            if b and ind:
                if b not in by_batch_industry:
                    by_batch_industry[b] = {}
                by_batch_industry[b][ind] = by_batch_industry[b].get(ind, 0) + 1

        self._stats = {
            "total_companies": len(companies),        # All sources across the startup database
            "total_all_companies": len(companies),    # Explicit alias preserved for clients
            "yc_companies": len(yc),                  # Y Combinator-specific count
            "hiring": hiring_all,                     # All-source hiring count
            "yc_hiring": yc_hiring,
            "by_source": dict(self._source_counts),
            "by_batch": by_batch,
            "by_industry": by_industry,
            "by_country": by_country,
            "by_status": by_status,
            "by_batch_industry": by_batch_industry,
        }

        # Filter lists across ALL sources so multi-source filtering works cleanly
        self._batches = sorted(
            {c.get("batch") for c in yc if c.get("batch")},
            reverse=True
        )
        self._industries = sorted(
            {c.get("industry") for c in companies if c.get("industry")}
        )
        self._countries = sorted(
            {c.get("country") for c in companies if c.get("country")}
        )

        self._loaded = True

    def is_loaded(self) -> bool:
        return self._loaded

    def _matches_search(self, company: Dict, search: str) -> bool:
        """Case-insensitive substring match on name, one_liner, long_description."""
        if not search or not search.strip():
            return True
        s = search.strip().lower()
        for field in ("name", "one_liner", "long_description"):
            val = company.get(field)
            if val and s in str(val).lower():
                return True
        return False

    @staticmethod
    def _source_matches(company: Dict, source: Optional[str]) -> bool:
        """Source semantics: None -> YC-only (default, no regressions),
        'all' -> every source, otherwise that exact source key."""
        csrc = company.get("source") or "yc"
        if source is None:
            return csrc == "yc"
        if source == "all":
            return True
        return csrc == source

    # Primary-row priority when merging the same company across sources
    # (richest / most-geocoded first).
    _SOURCE_PRIORITY = {
        "yc": 0, "a16z": 1, "speedrun": 2, "antler": 3,
        "20vc": 4, "techstars": 5, "producthunt": 6, "hackernews": 7,
    }

    @staticmethod
    def _created_sort_key(c: Dict):
        created = c.get("created_at")
        if created is None:
            return ""
        return str(created) if not hasattr(created, "isoformat") else created.isoformat()

    @staticmethod
    def _has_usable_logo(c: Dict) -> bool:
        """True only when the company has a real, renderable logo. Clearbit URLs
        are treated as no-logo: they were a fallback that mostly 404'd (broken
        images), so they must not count as a logo for sorting/filtering."""
        url = (c.get("small_logo_thumb_url") or "").strip()
        return bool(url) and "clearbit.com" not in url

    @staticmethod
    def _priority_sort_key(c: Dict):
        """Sort key (used with reverse=True): companies with a real logo first,
        then newest-first, so image-rich companies lead every list view."""
        return (1 if CompanyCache._has_usable_logo(c) else 0, CompanyCache._created_sort_key(c))

    @staticmethod
    def _merge_group(rows: List[Dict]) -> Dict:
        """Collapse rows sharing a dedupe_key into one canonical presentation:
        the highest-priority source is the primary; missing display fields are
        gap-filled from other rows; is_hiring is OR-ed; merged_sources lists all."""
        primary = min(
            rows, key=lambda r: CompanyCache._SOURCE_PRIORITY.get(r.get("source") or "yc", 99)
        )
        merged = dict(primary)
        # Prefer a real (non-Clearbit) logo from ANY source in the group.
        if not CompanyCache._has_usable_logo(merged):
            for r in rows:
                if CompanyCache._has_usable_logo(r):
                    merged["small_logo_thumb_url"] = r["small_logo_thumb_url"]
                    break
        for field in ("one_liner", "long_description", "country", "all_locations", "website"):
            if not merged.get(field):
                for r in rows:
                    if r.get(field):
                        merged[field] = r[field]
                        break
        merged["is_hiring"] = any(r.get("is_hiring") for r in rows)
        merged["merged_sources"] = [
            {"key": r.get("source") or "yc", "source_url": r.get("source_url")}
            for r in sorted(rows, key=lambda r: CompanyCache._SOURCE_PRIORITY.get(
                r.get("source") or "yc", 99))
        ]
        return merged

    def _apply_merge(self, filtered: List[Dict]) -> List[Dict]:
        """Group filtered rows by dedupe_key and merge each group. Rows without a
        dedupe_key stand alone (keyed by id). Preserves created_at DESC ordering."""
        groups: Dict[str, List[Dict]] = {}
        for c in filtered:
            key = c.get("dedupe_key") or f'id:{c.get("id")}'
            groups.setdefault(key, []).append(c)
        merged = [self._merge_group(g) for g in groups.values()]
        merged.sort(key=self._priority_sort_key, reverse=True)
        return self._interleave_by_source(merged)

    def _filter_companies(
        self,
        batch: Optional[str] = None,
        is_hiring: Optional[bool] = None,
        industry: Optional[str] = None,
        country: Optional[str] = None,
        search: Optional[str] = None,
        top_company: Optional[bool] = None,
        source: Optional[str] = None,
        has_logo: bool = False,
    ) -> List[Dict]:
        """Apply filters to companies list."""
        result = [c for c in self._companies if self._source_matches(c, source)]
        if batch:
            result = [c for c in result if c.get("batch") == batch]
        if is_hiring is not None:
            result = [c for c in result if c.get("is_hiring") == is_hiring]
        if industry:
            result = [c for c in result if c.get("industry") == industry]
        if country:
            result = [c for c in result if c.get("country") == country]
        if search:
            result = [c for c in result if self._matches_search(c, search)]
        if top_company is not None:
            result = [c for c in result if c.get("top_company") == top_company]
        if has_logo:
            result = [c for c in result if self._has_usable_logo(c)]
        return result

    def get_companies(
        self,
        limit: int = 100,
        offset: int = 0,
        batch: Optional[str] = None,
        is_hiring: Optional[bool] = None,
        industry: Optional[str] = None,
        country: Optional[str] = None,
        search: Optional[str] = None,
        top_company: Optional[bool] = None,
        source: Optional[str] = None,
        merged: bool = False,
        has_logo: bool = False,
    ) -> List[Dict]:
        """Get companies with filters and pagination.

        When merged=True, rows sharing a dedupe_key are collapsed into one
        canonical entry (with a merged_sources badge cluster) before pagination.
        has_logo=True keeps only companies with a real, renderable logo (applied
        after merge so a merged card inherits a logo from any of its sources).
        """
        filtered = self._filter_companies(
            batch, is_hiring, industry, country, search, top_company, source,
            has_logo=has_logo and not merged,
        )
        if merged:
            filtered = self._apply_merge(filtered)
            if has_logo:
                filtered = [c for c in filtered if self._has_usable_logo(c)]
        return filtered[offset : offset + limit]

    def count_companies(
        self,
        batch: Optional[str] = None,
        is_hiring: Optional[bool] = None,
        industry: Optional[str] = None,
        country: Optional[str] = None,
        search: Optional[str] = None,
        top_company: Optional[bool] = None,
        source: Optional[str] = None,
        merged: bool = False,
        has_logo: bool = False,
    ) -> int:
        """Count companies matching filters (post-merge count when merged=True)."""
        filtered = self._filter_companies(
            batch, is_hiring, industry, country, search, top_company, source,
            has_logo=has_logo and not merged,
        )
        if merged:
            filtered = self._apply_merge(filtered)
            if has_logo:
                filtered = [c for c in filtered if self._has_usable_logo(c)]
        return len(filtered)

    def get_company_by_id(self, company_id: int) -> Optional[Dict]:
        """Get single company by ID."""
        return self._companies_by_id.get(company_id)

    def get_stats(self) -> Dict:
        """Return precomputed stats."""
        return self._stats.copy()

    def get_companies_for_map(
        self,
        batch: Optional[str] = None,
        is_hiring: Optional[bool] = None,
        recent_batches: Optional[int] = None,
    ) -> List[Dict]:
        """Get companies with geo coordinates for map."""
        result = self._map_companies
        if batch:
            result = [c for c in result if c.get("batch") == batch]
        if is_hiring is not None:
            result = [c for c in result if c.get("is_hiring") == is_hiring]
        if recent_batches is not None and recent_batches > 0:
            batches_set = set(self._batches[:recent_batches])
            result = [c for c in result if c.get("batch") in batches_set]
        return result

    def get_total_map_companies(self) -> int:
        """Count of companies with geo coordinates."""
        return len(self._map_companies)

    def get_sources(self) -> List[Dict]:
        """Available sources with display names and company counts (all sources)."""
        from sources import SOURCES
        keys = list({**{k: None for k in SOURCES}, **self._source_counts})
        return [
            {
                "key": k,
                "display_name": SOURCES.get(k, {}).get("display_name", k),
                "count": self._source_counts.get(k, 0),
            }
            for k in keys
        ]

    def get_unique_batches(self) -> List[str]:
        return list(self._batches)

    def get_unique_industries(self) -> List[str]:
        return list(self._industries)

    def get_unique_countries(self) -> List[str]:
        return list(self._countries)

    def get_all_companies(self) -> List[Dict]:
        """Get minimal company data for snapshot creation (id, batch, is_hiring, team_size, status, industry)."""
        cols = ("id", "batch", "is_hiring", "team_size", "status", "industry")
        return [
            {k: c.get(k) for k in cols}
            for c in self._companies
        ]
