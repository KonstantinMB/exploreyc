"""
PostgreSQL database adapter for YC Company Scraper (Supabase)
Uses DATABASE_URL environment variable (Supabase connection string)
"""

import os
import json
from typing import List, Dict, Optional, Any
from contextlib import contextmanager

from world_constants import FOUNDING_CLAIM_LOCK_KEY

try:
    import psycopg2
    from psycopg2.extras import RealDictCursor, execute_values
    HAS_PSYCOPG2 = True
except ImportError:
    HAS_PSYCOPG2 = False
    execute_values = None


class DatabasePostgres:
    """PostgreSQL database for YC companies (Supabase)"""

    def __init__(self):
        self.database_url = os.environ.get("DATABASE_URL")
        if not self.database_url:
            raise ValueError("DATABASE_URL environment variable is required for PostgreSQL")
        if not HAS_PSYCOPG2:
            raise ImportError("psycopg2-binary is required. Install with: pip install psycopg2-binary")
        self._ensure_tables()

    @contextmanager
    def get_connection(self):
        conn = psycopg2.connect(self.database_url)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _ensure_tables(self):
        """Tables should be created via Supabase migration - this is a no-op for production"""
        pass

    def _row_to_dict(self, row) -> Dict:
        if hasattr(row, "keys"):
            return dict(row)
        return dict(zip([c[0] for c in row.cursor_description], row))

    def insert_company(self, company: Dict[str, Any]) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    INSERT INTO companies
                    (id, source, source_id, name, slug, website, one_liner, long_description, team_size,
                     batch, status, industry, subindustry, all_locations, is_hiring,
                     top_company, nonprofit, stage, small_logo_thumb_url, tags, regions,
                     industries, latitude, longitude, country,
                     founders, year_founded, exit_type, acquirer, ticker_symbol, funded_date, source_url,
                     dedupe_key, raw_json, updated_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
                    ON CONFLICT (id) DO UPDATE SET
                        source = EXCLUDED.source,
                        source_id = EXCLUDED.source_id,
                        name = EXCLUDED.name,
                        slug = EXCLUDED.slug,
                        website = EXCLUDED.website,
                        one_liner = EXCLUDED.one_liner,
                        long_description = EXCLUDED.long_description,
                        team_size = EXCLUDED.team_size,
                        batch = EXCLUDED.batch,
                        status = EXCLUDED.status,
                        industry = EXCLUDED.industry,
                        subindustry = EXCLUDED.subindustry,
                        all_locations = EXCLUDED.all_locations,
                        is_hiring = EXCLUDED.is_hiring,
                        top_company = EXCLUDED.top_company,
                        nonprofit = EXCLUDED.nonprofit,
                        stage = EXCLUDED.stage,
                        small_logo_thumb_url = EXCLUDED.small_logo_thumb_url,
                        tags = EXCLUDED.tags,
                        regions = EXCLUDED.regions,
                        industries = EXCLUDED.industries,
                        latitude = EXCLUDED.latitude,
                        longitude = EXCLUDED.longitude,
                        country = EXCLUDED.country,
                        founders = EXCLUDED.founders,
                        year_founded = EXCLUDED.year_founded,
                        exit_type = EXCLUDED.exit_type,
                        acquirer = EXCLUDED.acquirer,
                        ticker_symbol = EXCLUDED.ticker_symbol,
                        funded_date = EXCLUDED.funded_date,
                        source_url = EXCLUDED.source_url,
                        dedupe_key = COALESCE(EXCLUDED.dedupe_key, companies.dedupe_key),
                        raw_json = EXCLUDED.raw_json,
                        updated_at = NOW()
                """, (
                    company.get("id"),
                    company.get("source", "yc"),
                    company.get("source_id") if company.get("source_id") is not None else str(company.get("id")),
                    company.get("name"),
                    company.get("slug"),
                    company.get("website"),
                    company.get("one_liner"),
                    company.get("long_description"),
                    company.get("team_size"),
                    company.get("batch"),
                    company.get("status"),
                    company.get("industry"),
                    company.get("subindustry"),
                    company.get("all_locations"),
                    company.get("isHiring"),
                    company.get("top_company"),
                    company.get("nonprofit"),
                    company.get("stage"),
                    company.get("small_logo_thumb_url"),
                    json.dumps(company.get("tags", [])),
                    json.dumps(company.get("regions", [])),
                    json.dumps(company.get("industries", [])),
                    company.get("latitude"),
                    company.get("longitude"),
                    company.get("country"),
                    company.get("founders"),
                    company.get("year_founded"),
                    company.get("exit_type"),
                    company.get("acquirer"),
                    company.get("ticker_symbol"),
                    company.get("funded_date"),
                    company.get("source_url"),
                    company.get("dedupe_key"),
                    json.dumps(company) if company else None,
                ))
                return cur.rowcount

    def bulk_insert_companies(self, companies: List[Dict[str, Any]], batch_size: int = 500) -> int:
        """Bulk insert companies (upsert). Use for migration/seeding. Returns count inserted."""
        if not companies:
            return 0
        if not execute_values:
            raise ImportError("psycopg2.extras.execute_values required for bulk insert")

        def _row(company: Dict) -> tuple:
            def _json(val):
                if val is None:
                    return "[]"
                if isinstance(val, str):
                    return val
                return json.dumps(val)

            def _bool(val):
                if val is None:
                    return False
                return bool(val) if not isinstance(val, bool) else val

            is_hiring = company.get("is_hiring") if company.get("is_hiring") is not None else company.get("isHiring")
            return (
                company.get("id"),
                company.get("source", "yc"),
                company.get("source_id") if company.get("source_id") is not None else str(company.get("id")),
                company.get("name"),
                company.get("slug"),
                company.get("website"),
                company.get("one_liner"),
                company.get("long_description"),
                company.get("team_size"),
                company.get("batch"),
                company.get("status"),
                company.get("industry"),
                company.get("subindustry"),
                company.get("all_locations"),
                _bool(is_hiring),
                _bool(company.get("top_company")),
                _bool(company.get("nonprofit")),
                company.get("stage"),
                company.get("small_logo_thumb_url"),
                _json(company.get("tags")),
                _json(company.get("regions")),
                _json(company.get("industries")),
                company.get("latitude"),
                company.get("longitude"),
                company.get("country"),
                company.get("founders"),
                company.get("year_founded"),
                company.get("exit_type"),
                company.get("acquirer"),
                company.get("ticker_symbol"),
                company.get("funded_date"),
                company.get("source_url"),
                company.get("dedupe_key"),
                json.dumps(company) if company else None,
            )

        total = 0
        cols = "(id, source, source_id, name, slug, website, one_liner, long_description, team_size, batch, status, industry, subindustry, all_locations, is_hiring, top_company, nonprofit, stage, small_logo_thumb_url, tags, regions, industries, latitude, longitude, country, founders, year_founded, exit_type, acquirer, ticker_symbol, funded_date, source_url, dedupe_key, raw_json)"
        upsert_sql = f"""
            INSERT INTO companies {cols}
            VALUES %s
            ON CONFLICT (id) DO UPDATE SET
                source = EXCLUDED.source, source_id = EXCLUDED.source_id,
                name = EXCLUDED.name, slug = EXCLUDED.slug, website = EXCLUDED.website,
                one_liner = EXCLUDED.one_liner, long_description = EXCLUDED.long_description,
                team_size = EXCLUDED.team_size, batch = EXCLUDED.batch, status = EXCLUDED.status,
                industry = EXCLUDED.industry, subindustry = EXCLUDED.subindustry,
                all_locations = EXCLUDED.all_locations, is_hiring = EXCLUDED.is_hiring,
                top_company = EXCLUDED.top_company, nonprofit = EXCLUDED.nonprofit,
                stage = EXCLUDED.stage, small_logo_thumb_url = EXCLUDED.small_logo_thumb_url,
                tags = EXCLUDED.tags, regions = EXCLUDED.regions, industries = EXCLUDED.industries,
                latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, country = EXCLUDED.country,
                founders = EXCLUDED.founders, year_founded = EXCLUDED.year_founded,
                exit_type = EXCLUDED.exit_type, acquirer = EXCLUDED.acquirer,
                ticker_symbol = EXCLUDED.ticker_symbol, funded_date = EXCLUDED.funded_date,
                source_url = EXCLUDED.source_url,
                dedupe_key = COALESCE(EXCLUDED.dedupe_key, companies.dedupe_key),
                raw_json = EXCLUDED.raw_json, updated_at = NOW()
        """
        rows = [_row(c) for c in companies]
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                execute_values(cur, upsert_sql, rows, page_size=batch_size)
                total = cur.rowcount
        return total

    # ========== MULTI-SOURCE SYNC: cursor + dedupe_key ==========

    def get_sync_cursor(self, source: str) -> Optional[str]:
        """Return the stored incremental cursor for a source (None if never run)."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT last_cursor FROM sync_state WHERE source = %s", (source,))
                row = cur.fetchone()
                return row[0] if row else None

    def save_sync_state(self, source: str, cursor_value: Optional[str], status: str,
                        records_upserted: int, error: Optional[str] = None) -> None:
        """Upsert the per-source sync bookkeeping row."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO sync_state
                    (source, last_run_at, last_cursor, last_status, records_upserted, error, updated_at)
                    VALUES (%s, NOW(), %s, %s, %s, %s, NOW())
                    ON CONFLICT (source) DO UPDATE SET
                        last_run_at = NOW(), last_cursor = EXCLUDED.last_cursor,
                        last_status = EXCLUDED.last_status,
                        records_upserted = EXCLUDED.records_upserted,
                        error = EXCLUDED.error, updated_at = NOW()
                    """,
                    (source, cursor_value, status, records_upserted, error),
                )
                conn.commit()

    def set_dedupe_key(self, company_id: int, key: str) -> None:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE companies SET dedupe_key = %s WHERE id = %s", (key, company_id)
                )
                conn.commit()

    def backfill_dedupe_keys(self) -> int:
        """Populate dedupe_key for any rows missing one, using the shared normalizer."""
        from ingestion.normalize import norm_domain, dedupe_key
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT id, source, slug, website FROM companies WHERE dedupe_key IS NULL"
                )
                rows = cur.fetchall()
            with conn.cursor() as cur:
                for r in rows:
                    key = dedupe_key(
                        norm_domain(r["website"]), r["source"] or "yc",
                        r["slug"] or str(r["id"]),
                    )
                    cur.execute(
                        "UPDATE companies SET dedupe_key = %s WHERE id = %s", (key, r["id"])
                    )
            conn.commit()
        return len(rows)

    def delete_source_companies_with_batch(self, sources=("hackernews", "producthunt")) -> int:
        """Delete rows from the given non-YC sources that carry a YC batch (e.g. a
        Launch HN advertising '(YC W26)'). A batch means the company is a YC company
        that already exists as the canonical source='yc' row, so the duplicate is
        removed. Never touches source='yc'. Safe to run repeatedly / on a schedule."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM companies "
                    "WHERE source = ANY(%s) AND source <> 'yc' "
                    "AND batch IS NOT NULL AND batch <> ''",
                    (list(sources),),
                )
                n = cur.rowcount
            conn.commit()
        return n

    def clear_broken_logos(self) -> int:
        """Null out known-broken logo URLs (Clearbit fallbacks that mostly 404'd)
        so they stop rendering as broken images and don't count as a logo. Safe to
        run repeatedly / on a schedule."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE companies SET small_logo_thumb_url = NULL "
                    "WHERE small_logo_thumb_url ILIKE '%clearbit.com%'"
                )
                n = cur.rowcount
            conn.commit()
        return n

    def get_companies(
        self,
        limit: int = 100,
        offset: int = 0,
        batch: Optional[str] = None,
        is_hiring: Optional[bool] = None,
        industry: Optional[str] = None,
        country: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                query = "SELECT * FROM companies WHERE 1=1"
                params = []
                if batch:
                    query += " AND batch = %s"
                    params.append(batch)
                if is_hiring is not None:
                    query += " AND is_hiring = %s"
                    params.append(is_hiring)
                if industry:
                    query += " AND industry = %s"
                    params.append(industry)
                if country:
                    query += " AND country = %s"
                    params.append(country)
                if search:
                    query += " AND (name ILIKE %s OR one_liner ILIKE %s OR long_description ILIKE %s)"
                    search_term = f"%{search}%"
                    params.extend([search_term, search_term, search_term])
                query += " ORDER BY created_at DESC LIMIT %s OFFSET %s"
                params.extend([limit, offset])
                cur.execute(query, params)
                return [dict(row) for row in cur.fetchall()]

    def get_company_by_id(self, company_id: int) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM companies WHERE id = %s", (company_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_company_by_slug(self, slug: str) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM companies WHERE slug = %s", (slug,))
                row = cur.fetchone()
                return dict(row) if row else None

    def count_companies(
        self,
        batch: Optional[str] = None,
        is_hiring: Optional[bool] = None,
        industry: Optional[str] = None,
        country: Optional[str] = None,
        search: Optional[str] = None,
    ) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                query = "SELECT COUNT(*) FROM companies WHERE 1=1"
                params = []
                if batch:
                    query += " AND batch = %s"
                    params.append(batch)
                if is_hiring is not None:
                    query += " AND is_hiring = %s"
                    params.append(is_hiring)
                if industry:
                    query += " AND industry = %s"
                    params.append(industry)
                if country:
                    query += " AND country = %s"
                    params.append(country)
                if search:
                    query += " AND (name ILIKE %s OR one_liner ILIKE %s OR long_description ILIKE %s)"
                    search_term = f"%{search}%"
                    params.extend([search_term, search_term, search_term])
                cur.execute(query, params)
                return cur.fetchone()[0]

    def get_stats(self) -> Dict:
        """Single-query stats for fast initial load"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                # One query for totals
                cur.execute("""
                    SELECT
                        COUNT(*) as total,
                        COUNT(*) FILTER (WHERE is_hiring = TRUE) as hiring
                    FROM companies
                """)
                row = cur.fetchone()
                total = row[0]
                hiring = row[1]
                # Batch counts
                cur.execute(
                    "SELECT batch, COUNT(*) as count FROM companies GROUP BY batch ORDER BY count DESC"
                )
                by_batch = dict(cur.fetchall())
                # Industry (top 10)
                cur.execute(
                    "SELECT industry, COUNT(*) as count FROM companies WHERE industry IS NOT NULL GROUP BY industry ORDER BY count DESC LIMIT 10"
                )
                by_industry = dict(cur.fetchall())
                # Country (top 10)
                cur.execute(
                    "SELECT country, COUNT(*) as count FROM companies WHERE country IS NOT NULL GROUP BY country ORDER BY count DESC LIMIT 10"
                )
                by_country = dict(cur.fetchall())
                # Status
                cur.execute("SELECT status, COUNT(*) as count FROM companies GROUP BY status")
                by_status = dict(cur.fetchall())
                return {
                    "total_companies": total,
                    "hiring": hiring,
                    "by_batch": by_batch,
                    "by_industry": by_industry,
                    "by_country": by_country,
                    "by_status": by_status,
                }

    def get_recent_batch_names(self, n: int = 4) -> List[str]:
        """Get N most recent batch names (for limiting initial map payload)"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT DISTINCT batch FROM companies
                    WHERE batch IS NOT NULL
                    ORDER BY batch DESC
                    LIMIT %s
                    """,
                    (n,),
                )
                return [row[0] for row in cur.fetchall()]

    def get_total_map_companies(self) -> int:
        """Count of companies with geo coordinates (for 'Show all' button)"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT COUNT(*) FROM companies WHERE latitude IS NOT NULL AND longitude IS NOT NULL"
                )
                return cur.fetchone()[0]

    def get_companies_for_map(
        self,
        batch: Optional[str] = None,
        is_hiring: Optional[bool] = None,
        recent_batches: Optional[int] = None,
    ) -> List[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                query = """
                    SELECT id, name, slug, website, one_liner, batch, is_hiring,
                           top_company, small_logo_thumb_url,
                           latitude, longitude, country, all_locations
                    FROM companies
                    WHERE latitude IS NOT NULL AND longitude IS NOT NULL
                """
                params: List[Any] = []
                if batch:
                    query += " AND batch = %s"
                    params.append(batch)
                if is_hiring is not None:
                    query += " AND is_hiring = %s"
                    params.append(is_hiring)
                if recent_batches is not None and recent_batches > 0:
                    query += """
                        AND batch IN (
                            SELECT batch FROM (
                                SELECT DISTINCT batch FROM companies
                                WHERE batch IS NOT NULL
                                ORDER BY batch DESC
                                LIMIT %s
                            ) recent
                        )
                    """
                    params.append(recent_batches)
                cur.execute(query, params)
                return [dict(row) for row in cur.fetchall()]

    def create_scrape_job(self, filters: Dict) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO scrape_jobs (status, filters) VALUES (%s, %s) RETURNING id",
                    ("pending", json.dumps(filters)),
                )
                return cur.fetchone()[0]

    def update_scrape_job(
        self,
        job_id: int,
        status: str,
        total_scraped: int,
        current_page: int,
        error: Optional[str] = None,
    ):
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE scrape_jobs
                    SET status = %s, total_scraped = %s, current_page = %s, error = %s, updated_at = NOW()
                    WHERE id = %s
                    """,
                    (status, total_scraped, current_page, error, job_id),
                )

    def get_scrape_job(self, job_id: int) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM scrape_jobs WHERE id = %s", (job_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_unique_batches(self) -> List[str]:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT DISTINCT batch FROM companies WHERE batch IS NOT NULL ORDER BY batch DESC"
                )
                return [row[0] for row in cur.fetchall()]

    def get_unique_industries(self) -> List[str]:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT DISTINCT industry FROM companies WHERE industry IS NOT NULL ORDER BY industry"
                )
                return [row[0] for row in cur.fetchall()]

    def get_unique_countries(self) -> List[str]:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT DISTINCT country FROM companies WHERE country IS NOT NULL ORDER BY country"
                )
                return [row[0] for row in cur.fetchall()]

    def get_all_companies(self) -> List[Dict]:
        """Get all companies for snapshot creation"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("""
                    SELECT id, batch, is_hiring, team_size, status, industry
                    FROM companies
                """)
                return [dict(row) for row in cur.fetchall()]

    def get_all_companies_full(self) -> List[Dict]:
        """Get all companies with full columns for in-memory cache hydration."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM companies")
                return [dict(row) for row in cur.fetchall()]

    # ============================================================================
    # EMAIL SUBSCRIPTION METHODS
    # ============================================================================

    def create_subscription(
        self, email: str, verification_token: str, unsubscribe_token: str, preferences: Dict = None
    ) -> int:
        """Create a new email subscription"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO email_subscriptions (email, verification_token, unsubscribe_token, preferences)
                    VALUES (%s, %s, %s, %s)
                    ON CONFLICT (email) DO UPDATE SET
                        verification_token = EXCLUDED.verification_token,
                        is_active = FALSE,
                        verified_at = NULL,
                        updated_at = NOW()
                    RETURNING id
                    """,
                    (email, verification_token, unsubscribe_token, json.dumps(preferences or {})),
                )
                return cur.fetchone()[0]

    def verify_email(self, verification_token: str) -> bool:
        """Verify an email subscription"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE email_subscriptions
                    SET verified_at = NOW(), is_active = TRUE, verification_token = NULL
                    WHERE verification_token = %s AND verified_at IS NULL
                    RETURNING id
                    """,
                    (verification_token,),
                )
                return cur.fetchone() is not None

    def unsubscribe(self, unsubscribe_token: str) -> bool:
        """Unsubscribe using token"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE email_subscriptions SET is_active = FALSE WHERE unsubscribe_token = %s RETURNING id",
                    (unsubscribe_token,),
                )
                return cur.fetchone() is not None

    def get_subscription(self, email: str) -> Optional[Dict]:
        """Get subscription by email"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM email_subscriptions WHERE email = %s", (email,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_subscription_by_verification_token(self, token: str) -> Optional[Dict]:
        """Get subscription by verification token (before verify clears it)"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT * FROM email_subscriptions WHERE verification_token = %s AND verified_at IS NULL",
                    (token,),
                )
                row = cur.fetchone()
                return dict(row) if row else None

    def get_active_subscriptions(self) -> List[Dict]:
        """Get all active and verified subscriptions"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """
                    SELECT * FROM email_subscriptions
                    WHERE is_active = TRUE AND verified_at IS NOT NULL
                    ORDER BY created_at DESC
                    """
                )
                return [dict(row) for row in cur.fetchall()]

    def update_subscription_preferences(self, email: str, preferences: Dict) -> bool:
        """Update subscription preferences"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE email_subscriptions SET preferences = %s WHERE email = %s RETURNING id",
                    (json.dumps(preferences), email),
                )
                return cur.fetchone() is not None

    # ============================================================================
    # COMPANY SNAPSHOT METHODS
    # ============================================================================

    def create_snapshot(self, snapshot_date: str, companies: List[Dict]) -> int:
        """Create a daily snapshot of all companies"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                # Batch insert snapshots (companies from get_all_companies use is_hiring)
                values = [
                    (
                        snapshot_date,
                        c.get("id"),
                        c.get("batch"),
                        c.get("is_hiring") or c.get("isHiring", False),
                        c.get("team_size"),
                        c.get("status"),
                        c.get("industry"),
                    )
                    for c in companies
                ]

                cur.executemany(
                    """
                    INSERT INTO company_snapshots
                    (snapshot_date, company_id, batch, is_hiring, team_size, status, industry)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (snapshot_date, company_id) DO UPDATE SET
                        batch = EXCLUDED.batch,
                        is_hiring = EXCLUDED.is_hiring,
                        team_size = EXCLUDED.team_size,
                        status = EXCLUDED.status,
                        industry = EXCLUDED.industry
                    """,
                    values,
                )
                return len(values)

    def get_snapshot(self, snapshot_date: str) -> Dict[int, Dict]:
        """Get all companies for a specific snapshot date"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT * FROM company_snapshots WHERE snapshot_date = %s", (snapshot_date,)
                )
                rows = cur.fetchall()
                return {row["company_id"]: dict(row) for row in rows}

    def get_latest_snapshot_date(self) -> Optional[str]:
        """Get the date of the most recent snapshot"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT MAX(snapshot_date) FROM company_snapshots")
                result = cur.fetchone()
                return result[0] if result and result[0] else None

    def snapshot_exists(self, snapshot_date: str) -> bool:
        """Check if a snapshot exists for the given date (has at least one row)"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT 1 FROM company_snapshots WHERE snapshot_date = %s LIMIT 1",
                    (snapshot_date,),
                )
                return cur.fetchone() is not None

    def compare_snapshots(self, old_date: str, new_date: str) -> Dict:
        """Compare two snapshots and find differences"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                # Find new companies (in new snapshot but not in old)
                cur.execute(
                    """
                    SELECT c.*, s_new.* FROM companies c
                    JOIN company_snapshots s_new ON c.id = s_new.company_id
                    LEFT JOIN company_snapshots s_old ON c.id = s_old.company_id AND s_old.snapshot_date = %s
                    WHERE s_new.snapshot_date = %s AND s_old.company_id IS NULL
                    """,
                    (old_date, new_date),
                )
                new_companies = [dict(row) for row in cur.fetchall()]

                # Find companies that started hiring
                cur.execute(
                    """
                    SELECT c.*, s_new.* FROM companies c
                    JOIN company_snapshots s_new ON c.id = s_new.company_id
                    JOIN company_snapshots s_old ON c.id = s_old.company_id AND s_old.snapshot_date = %s
                    WHERE s_new.snapshot_date = %s
                    AND s_new.is_hiring = TRUE AND s_old.is_hiring = FALSE
                    """,
                    (old_date, new_date),
                )
                newly_hiring = [dict(row) for row in cur.fetchall()]

                # Find batch changes
                cur.execute(
                    """
                    SELECT c.*, s_new.batch as new_batch, s_old.batch as old_batch FROM companies c
                    JOIN company_snapshots s_new ON c.id = s_new.company_id
                    JOIN company_snapshots s_old ON c.id = s_old.company_id AND s_old.snapshot_date = %s
                    WHERE s_new.snapshot_date = %s
                    AND s_new.batch != s_old.batch
                    """,
                    (old_date, new_date),
                )
                batch_changes = [dict(row) for row in cur.fetchall()]

                return {
                    "new_companies": new_companies,
                    "newly_hiring": newly_hiring,
                    "batch_changes": batch_changes,
                }

    def cleanup_old_snapshots(self, days_to_keep: int = 90):
        """Delete snapshots older than specified days"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM company_snapshots WHERE snapshot_date < NOW() - INTERVAL '%s days'",
                    (days_to_keep,),
                )
                return cur.rowcount

    # ============================================================================
    # ROADMAP VOTING METHODS
    # ============================================================================

    def add_vote(self, feature_id: str, user_identifier: str) -> bool:
        """Add a vote for a feature"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                try:
                    cur.execute(
                        "INSERT INTO roadmap_votes (feature_id, user_identifier) VALUES (%s, %s)",
                        (feature_id, user_identifier),
                    )
                    # Refresh materialized view
                    cur.execute("SELECT refresh_vote_counts()")
                    return True
                except psycopg2.errors.UniqueViolation:
                    # Already voted
                    return False

    def remove_vote(self, feature_id: str, user_identifier: str) -> bool:
        """Remove a vote for a feature"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM roadmap_votes WHERE feature_id = %s AND user_identifier = %s RETURNING id",
                    (feature_id, user_identifier),
                )
                result = cur.fetchone()
                if result:
                    # Refresh materialized view
                    cur.execute("SELECT refresh_vote_counts()")
                    return True
                return False

    def get_vote_counts(self) -> Dict[str, int]:
        """Get vote counts for all features"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT feature_id, vote_count FROM roadmap_vote_counts")
                return {row[0]: row[1] for row in cur.fetchall()}

    def get_user_votes(self, user_identifier: str) -> List[str]:
        """Get list of feature IDs the user has voted for"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT feature_id FROM roadmap_votes WHERE user_identifier = %s",
                    (user_identifier,),
                )
                return [row[0] for row in cur.fetchall()]

    def has_voted(self, feature_id: str, user_identifier: str) -> bool:
        """Check if user has voted for a feature"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT 1 FROM roadmap_votes WHERE feature_id = %s AND user_identifier = %s",
                    (feature_id, user_identifier),
                )
                return cur.fetchone() is not None

    # ========== FEATURE INTEREST METHODS ==========

    def record_feature_interest(self, feature: str, user_identifier: Optional[str] = None,
                                email: Optional[str] = None) -> Dict:
        """Record interest in a currently-unavailable feature.

        Deduped per (feature, user_identifier). Returns {"created": bool, "count": int}.
        The CREATE TABLE is defensive so the endpoint works even if the Supabase
        migration hasn't been applied yet (idempotent, cheap).
        """
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS feature_requests (
                        id BIGSERIAL PRIMARY KEY,
                        feature TEXT NOT NULL,
                        user_identifier TEXT,
                        email TEXT,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                        UNIQUE (feature, user_identifier)
                    )
                    """
                )
                cur.execute(
                    """
                    INSERT INTO feature_requests (feature, user_identifier, email)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (feature, user_identifier)
                    DO UPDATE SET email = COALESCE(EXCLUDED.email, feature_requests.email)
                    RETURNING (xmax = 0) AS inserted
                    """,
                    (feature, user_identifier, email),
                )
                row = cur.fetchone()
                created = bool(row[0]) if row else False
                cur.execute(
                    "SELECT COUNT(*) FROM feature_requests WHERE feature = %s", (feature,)
                )
                count = cur.fetchone()[0]
                return {"created": created, "count": count}

    def get_feature_interest_count(self, feature: str) -> int:
        """Return the number of distinct interest registrations for a feature."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT COUNT(*) FROM feature_requests WHERE feature = %s", (feature,)
                )
                return cur.fetchone()[0] or 0

    # ========== STARTUP IDEA VALIDATOR METHODS ==========

    def get_yc_company_count(self) -> int:
        """Return total number of source='yc' companies (denominator for market_size_percentage)."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM companies WHERE source = 'yc'")
                return cur.fetchone()[0]

    def get_total_company_count(self) -> int:
        """Return total companies across ALL sources (all-source hero denominator)."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM companies")
                return cur.fetchone()[0]

    def count_companies_with_embeddings(self) -> int:
        """Return number of companies that have embeddings (for validator setup check)"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT COUNT(*) FROM companies WHERE embedding IS NOT NULL"
                )
                return cur.fetchone()[0] or 0

    def get_companies_without_embeddings(self, limit: int = 100) -> List[Dict]:
        """
        Get companies that don't have embeddings yet

        Args:
            limit: Maximum number of companies to return

        Returns:
            List of company dictionaries with id, name, one_liner, long_description
        """
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("""
                    SELECT id, name, one_liner, long_description
                    FROM companies
                    WHERE embedding IS NULL
                        AND (one_liner IS NOT NULL OR long_description IS NOT NULL)
                    ORDER BY id DESC
                    LIMIT %s
                """, (limit,))
                return [dict(row) for row in cur.fetchall()]

    @staticmethod
    def build_company_embedding_text(company: dict) -> str:
        """Assemble the document text that gets embedded for a company.

        Order matters less than coverage: include every field that carries
        semantic signal about *what the company does*. The result MUST be run
        through get_search_text_for_embedding() by the caller before embedding,
        exactly like the user's query, to preserve query/document symmetry.
        """
        def _join(v):
            if isinstance(v, (list, tuple)):
                return " ".join(str(x) for x in v if x)
            return str(v) if v else ""
        parts = [
            company.get("name") or "",
            company.get("one_liner") or "",
            company.get("long_description") or "",
            company.get("industry") or "",
            company.get("subindustry") or "",
            _join(company.get("tags")),
            _join(company.get("industries")),
        ]
        return " ".join(p for p in (s.strip() for s in parts) if p)

    def get_companies_for_embedding(self, only_missing: bool = True, limit: int = 10000) -> List[Dict]:
        """Return companies for (re-)embedding.

        Args:
            only_missing: When True, returns only rows where embedding IS NULL.
                          When False, returns all source='yc' rows.
            limit: Maximum number of rows to return.

        Returns:
            List of dicts with id, name, one_liner, long_description,
            industry, subindustry, tags, industries.

        Covers ALL sources (not just YC) so vector search spans the full corpus.
        """
        where = "WHERE embedding IS NULL" if only_missing else "WHERE TRUE"
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    f"""
                    SELECT id, name, one_liner, long_description,
                           industry, subindustry, tags, industries
                    FROM companies
                    {where}
                    ORDER BY id DESC
                    LIMIT %s
                    """,
                    (limit,),
                )
                return [dict(r) for r in cur.fetchall()]

    def update_company_embedding(self, company_id: int, embedding: List[float]) -> bool:
        """
        Update the embedding vector for a company

        Args:
            company_id: Company ID
            embedding: Embedding vector (1536 dimensions)

        Returns:
            True if successful, False otherwise
        """
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cur:
                    # Convert Python list to PostgreSQL vector format
                    embedding_str = '[' + ','.join(map(str, embedding)) + ']'

                    cur.execute("""
                        UPDATE companies
                        SET embedding = %s::vector
                        WHERE id = %s
                    """, (embedding_str, company_id))

                    conn.commit()
                    return True
        except Exception as e:
            logger.error(f"Failed to update embedding for company {company_id}: {e}")
            return False

    def update_company_embeddings_batch(self, pairs) -> int:
        if not pairs:
            return 0
        rows = [("[" + ",".join(map(str, emb)) + "]", cid) for cid, emb in pairs]
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.executemany(
                    "UPDATE companies SET embedding = %s::vector WHERE id = %s", rows
                )
            conn.commit()
        return len(rows)

    def update_company_funding(self, company_id: int, data: Dict[str, Any]) -> None:
        """Write Perplexity-sourced funding onto a company + its provenance.

        Funding is now web-sourced (Perplexity sonar-pro), so we stamp funding_source,
        funding_enriched_at, the cited source URLs, and a confidence signal. COALESCE
        keeps any existing value when `data` supplies a NULL for that field, so a
        partial enrichment never wipes a previously known number.
        """
        citations = data.get("funding_citations")
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    UPDATE companies SET
                        funding_total_usd       = COALESCE(%s, funding_total_usd),
                        valuation_usd           = COALESCE(%s, valuation_usd),
                        employee_count          = COALESCE(%s, employee_count),
                        funding_last_round_usd  = COALESCE(%s, funding_last_round_usd),
                        funding_last_round_name = COALESCE(%s, funding_last_round_name),
                        exit_type               = COALESCE(%s, exit_type),
                        acquirer                = COALESCE(%s, acquirer),
                        funding_source          = 'perplexity',
                        funding_enriched_at     = NOW(),
                        funding_citations       = %s::jsonb,
                        funding_confidence      = COALESCE(%s, funding_confidence),
                        updated_at              = NOW()
                    WHERE id = %s
                """, (
                    data.get("funding_total_usd"),
                    data.get("valuation_usd"),
                    data.get("employee_count"),
                    data.get("funding_last_round_usd"),
                    data.get("funding_last_round_name"),
                    data.get("exit_type"),
                    data.get("acquirer"),
                    json.dumps(citations) if citations is not None else None,
                    data.get("funding_confidence"),
                    company_id,
                ))
            conn.commit()

    def find_similar_companies_by_embedding(
        self,
        embedding: List[float],
        limit: int = 10,
        min_similarity: float = 0.5,
        source_filter: Optional[str] = None,
    ) -> List[Dict]:
        """
        Find companies similar to the given embedding vector using cosine similarity.

        Args:
            embedding: The embedding vector (1536 dimensions)
            limit: Maximum number of results to return
            min_similarity: Minimum similarity score (0-1, where 1 is identical)
            source_filter:
                - a source key (e.g. 'yc') -> restrict to that source. The hero
                  idea-validator passes 'yc' so its market-size % / "N YC companies
                  overlap" verdict stays YC-scoped and unchanged.
                - None -> search ALL sources, deduped by dedupe_key so a company
                  present in several sources appears once (all-source semantic search).

        Returns:
            List of companies with similarity scores, ordered by similarity (highest first)
        """
        cols = ("id, name, slug, website, one_liner, long_description, "
                "industry, subindustry, tags, industries, batch, is_hiring, "
                "team_size, all_locations, country, small_logo_thumb_url, source, dedupe_key")
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                # Convert Python list to PostgreSQL vector format
                embedding_str = '[' + ','.join(map(str, embedding)) + ']'

                # Raise HNSW index recall (no-op for IVFFlat indexes)
                cur.execute("SET LOCAL hnsw.ef_search = 60")

                # <=> is the cosine distance operator in pgvector; 1 - dist = similarity
                if source_filter:
                    cur.execute(f"""
                        SELECT {cols},
                            (1 - (embedding <=> %s::vector)) AS similarity_score
                        FROM companies
                        WHERE embedding IS NOT NULL
                            AND source = %s
                            AND (1 - (embedding <=> %s::vector)) >= %s
                        ORDER BY embedding <=> %s::vector
                        LIMIT %s
                    """, (embedding_str, source_filter, embedding_str, min_similarity,
                          embedding_str, limit))
                else:
                    # All sources: keep one row per company (dedupe by domain), then rank.
                    cur.execute(f"""
                        SELECT * FROM (
                            SELECT DISTINCT ON (COALESCE(dedupe_key, id::text))
                                {cols},
                                (1 - (embedding <=> %s::vector)) AS similarity_score
                            FROM companies
                            WHERE embedding IS NOT NULL
                                AND (1 - (embedding <=> %s::vector)) >= %s
                            ORDER BY COALESCE(dedupe_key, id::text), embedding <=> %s::vector
                        ) sub
                        ORDER BY similarity_score DESC
                        LIMIT %s
                    """, (embedding_str, embedding_str, min_similarity, embedding_str, limit))

                companies = [dict(row) for row in cur.fetchall()]

                # Round similarity scores to 3 decimal places for readability
                for company in companies:
                    if 'similarity_score' in company:
                        company['similarity_score'] = round(float(company['similarity_score']), 3)

                return companies

    def find_companies_by_text_search(
        self,
        idea: str,
        limit: int = 10,
        source_filter: Optional[str] = None,
    ) -> List[Dict]:
        """
        Fallback: find companies by text match when embedding search returns nothing.
        Useful when user pastes a company description - finds companies whose
        one_liner or long_description overlaps with the pasted text.

        source_filter mirrors find_similar_companies_by_embedding: 'yc' restricts to
        YC (hero verdict), None searches all sources deduped by dedupe_key.
        """
        if not idea or len(idea.strip()) < 10:
            return []
        text = idea.strip()
        # Search: companies whose one_liner/long_description contains a phrase from the pasted text
        # When user pastes a company description, first 60 chars often match one_liner
        phrase = text[:60].strip()
        if len(phrase) < 10:
            return []
        search_term = f"%{phrase}%"
        src_clause = "AND source = %s" if source_filter else ""
        params = [search_term, search_term]
        if source_filter:
            params.append(source_filter)
        params.extend([search_term, limit])
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(f"""
                    SELECT
                        id, name, slug, website, one_liner, long_description,
                        industry, subindustry, tags, industries, batch, is_hiring,
                        team_size, all_locations, country, small_logo_thumb_url, source, dedupe_key
                    FROM companies
                    WHERE (one_liner ILIKE %s OR long_description ILIKE %s)
                        {src_clause}
                        AND (one_liner IS NOT NULL OR long_description IS NOT NULL)
                    ORDER BY CASE WHEN one_liner ILIKE %s THEN 0 ELSE 1 END
                    LIMIT %s
                """, params)
                companies = [dict(row) for row in cur.fetchall()]
                # When searching all sources, keep one row per company (dedupe by domain).
                if not source_filter:
                    seen, deduped = set(), []
                    for c in companies:
                        key = c.get("dedupe_key") or f'id:{c.get("id")}'
                        if key in seen:
                            continue
                        seen.add(key)
                        deduped.append(c)
                    companies = deduped
                for c in companies:
                    c["similarity_score"] = 0.65  # Placeholder for text match
                return companies

    def get_industry_stats(self, industry: str) -> Dict:
        """
        Get statistics for a specific industry

        Args:
            industry: The industry name

        Returns:
            Dictionary with stats: total_companies, hiring_count, avg_team_size, etc.
        """
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                # Get total companies in industry
                cur.execute(
                    "SELECT COUNT(*) FROM companies WHERE industry = %s AND source = 'yc'",
                    (industry,)
                )
                total_companies = cur.fetchone()[0]

                # Get hiring count
                cur.execute(
                    "SELECT COUNT(*) FROM companies WHERE industry = %s AND is_hiring = TRUE AND source = 'yc'",
                    (industry,)
                )
                hiring_count = cur.fetchone()[0]

                # Get average team size
                cur.execute(
                    "SELECT AVG(team_size) FROM companies WHERE industry = %s AND team_size IS NOT NULL AND source = 'yc'",
                    (industry,)
                )
                avg_team_size_result = cur.fetchone()[0]
                avg_team_size = round(float(avg_team_size_result), 1) if avg_team_size_result else 0

                # Get top batches for this industry
                cur.execute("""
                    SELECT batch, COUNT(*) as count
                    FROM companies
                    WHERE industry = %s AND batch IS NOT NULL AND source = 'yc'
                    GROUP BY batch
                    ORDER BY count DESC
                    LIMIT 5
                """, (industry,))
                top_batches = [{"batch": row[0], "count": row[1]} for row in cur.fetchall()]

                return {
                    "industry": industry,
                    "total_companies": total_companies,
                    "hiring_count": hiring_count,
                    "hiring_percentage": round((hiring_count / total_companies * 100), 1) if total_companies > 0 else 0,
                    "avg_team_size": avg_team_size,
                    "top_batches": top_batches
                }

    def get_market_analysis(self, similar_companies: List[Dict]) -> Dict:
        """
        Analyze the market based on similar companies found

        Args:
            similar_companies: List of similar companies from find_similar_companies_by_embedding

        Returns:
            Dictionary with market analysis metrics
        """
        if not similar_companies:
            return {
                "total_similar": 0,
                "market_indicator": "green",
                "market_analysis": "No similar companies found in the startup database. First mover advantage!",
                "industry_breakdown": {},
                "batch_timeline": [],
                "market_size_percentage": 0
            }

        total_similar = len(similar_companies)

        # Determine market indicator based on number of similar companies
        if total_similar <= 3:
            indicator = "green"
            analysis = f"Found {total_similar} similar companies. Green light - relatively uncrowded space with room to differentiate."
        elif total_similar <= 10:
            indicator = "yellow"
            analysis = f"Found {total_similar} similar companies. Competitive but viable - focus on differentiation and unique value proposition."
        else:
            indicator = "crowded"
            analysis = f"Found {total_similar} similar companies. Crowded space - you'll need strong differentiation or a unique angle to stand out."

        # Industry breakdown
        industry_breakdown = {}
        for company in similar_companies:
            industry = company.get('industry', 'Unknown')
            if industry:
                industry_breakdown[industry] = industry_breakdown.get(industry, 0) + 1

        # Sort by count
        industry_breakdown = dict(sorted(industry_breakdown.items(), key=lambda x: x[1], reverse=True))

        # Batch timeline
        batch_counts = {}
        for company in similar_companies:
            batch = company.get('batch')
            if batch:
                batch_counts[batch] = batch_counts.get(batch, 0) + 1

        # Sort batches chronologically (most recent first)
        batch_timeline = [{"batch": batch, "count": count} for batch, count in sorted(batch_counts.items(), reverse=True)]

        # Market size percentage (compared to total startup database)
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM companies")
                total_companies = cur.fetchone()[0]
                market_size_percentage = round((total_similar / total_companies * 100), 2) if total_companies > 0 else 0

        return {
            "total_similar": total_similar,
            "market_indicator": indicator,
            "market_analysis": analysis,
            "industry_breakdown": industry_breakdown,
            "batch_timeline": batch_timeline,
            "market_size_percentage": market_size_percentage
        }

    def get_batch_wrapped_stats(self, batch: str) -> Dict:
        """Generate comprehensive Wrapped-style stats for a batch"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                # Get total companies in batch
                cur.execute("""
                    SELECT COUNT(*) as total
                    FROM companies
                    WHERE batch = %s
                """, (batch,))
                total_result = cur.fetchone()
                total_companies = total_result['total'] if total_result else 0

                if total_companies == 0:
                    return None

                # Get hiring stats
                cur.execute("""
                    SELECT COUNT(*) as hiring_count
                    FROM companies
                    WHERE batch = %s AND is_hiring = true
                """, (batch,))
                hiring_result = cur.fetchone()
                hiring_count = hiring_result['hiring_count'] if hiring_result else 0
                hiring_percentage = round((hiring_count / total_companies * 100), 1) if total_companies > 0 else 0

                # Get top 5 industries with counts and percentages
                cur.execute("""
                    SELECT industry, COUNT(*) as count
                    FROM companies
                    WHERE batch = %s AND industry IS NOT NULL AND industry != ''
                    GROUP BY industry
                    ORDER BY count DESC
                    LIMIT 5
                """, (batch,))
                industries_raw = cur.fetchall()
                top_industries = [
                    {
                        "name": row['industry'],
                        "count": row['count'],
                        "percentage": round((row['count'] / total_companies * 100), 1)
                    }
                    for row in industries_raw
                ]

                # Get top 5 countries with counts and percentages
                cur.execute("""
                    SELECT country, COUNT(*) as count
                    FROM companies
                    WHERE batch = %s AND country IS NOT NULL AND country != ''
                    GROUP BY country
                    ORDER BY count DESC
                    LIMIT 5
                """, (batch,))
                countries_raw = cur.fetchall()
                top_countries = [
                    {
                        "name": row['country'],
                        "count": row['count'],
                        "percentage": round((row['count'] / total_companies * 100), 1)
                    }
                    for row in countries_raw
                ]

                # Get average team size
                cur.execute("""
                    SELECT AVG(team_size) as avg_team_size
                    FROM companies
                    WHERE batch = %s AND team_size IS NOT NULL AND team_size > 0
                """, (batch,))
                team_size_result = cur.fetchone()
                avg_team_size = round(team_size_result['avg_team_size'], 1) if team_size_result and team_size_result['avg_team_size'] else None

                # Get a sample of notable companies (highest team size or hiring)
                cur.execute("""
                    SELECT name, team_size, is_hiring, industry
                    FROM companies
                    WHERE batch = %s
                    ORDER BY team_size DESC NULLS LAST, is_hiring DESC
                    LIMIT 3
                """, (batch,))
                notable_companies = [dict(row) for row in cur.fetchall()]

                # Generate fun fact
                fun_fact = self._generate_fun_fact(
                    total_companies,
                    hiring_percentage,
                    top_industries,
                    top_countries,
                    avg_team_size
                )

                return {
                    "batch": batch,
                    "total_companies": total_companies,
                    "hiring_count": hiring_count,
                    "hiring_percentage": hiring_percentage,
                    "top_industries": top_industries,
                    "top_countries": top_countries,
                    "avg_team_size": avg_team_size,
                    "notable_companies": notable_companies,
                    "fun_fact": fun_fact
                }

    def _generate_fun_fact(
        self,
        total: int,
        hiring_pct: float,
        industries: List[Dict],
        countries: List[Dict],
        avg_team: float
    ) -> str:
        """Generate an interesting fun fact about the batch"""
        facts = []

        if hiring_pct >= 50:
            facts.append(f"{hiring_pct}% of companies are actively hiring!")

        if industries and len(industries) > 0:
            top_industry = industries[0]
            if top_industry['percentage'] >= 20:
                facts.append(f"{top_industry['name']} dominates with {top_industry['percentage']}% of companies")
            else:
                facts.append(f"Most diverse batch with {len(industries)} major industries represented")

        if countries and len(countries) > 0:
            if countries[0]['name'] == 'United States':
                us_pct = countries[0]['percentage']
                if us_pct < 50:
                    facts.append(f"Truly global: {100 - us_pct}% of companies are outside the US")

        if avg_team and avg_team > 20:
            facts.append(f"Scaling fast: average team size is {avg_team} people")
        elif avg_team and avg_team < 5:
            facts.append(f"Lean startups: average team size is just {avg_team} people")

        if total >= 200:
            facts.append(f"Massive batch with {total} companies!")

        return facts[0] if facts else f"This batch has {total} amazing companies"

    # ============================================================================
    # COMPANY CHANGES LOG METHODS (replaces snapshots)
    # ============================================================================

    def log_change(
        self,
        company_id: int,
        change_type: str,
        old_value: Optional[str] = None,
        new_value: Optional[str] = None,
        field_name: Optional[str] = None
    ) -> int:
        """
        Log a company change to the change log table

        Args:
            company_id: ID of the company
            change_type: Type of change (created, hiring_started, hiring_stopped, batch_changed, funding_updated)
            old_value: Previous value (optional)
            new_value: New value (optional)
            field_name: Name of field that changed (optional)

        Returns:
            ID of the inserted change record
        """
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO company_changes (company_id, change_type, field_name, old_value, new_value)
                    VALUES (%s, %s, %s, %s, %s)
                    ON CONFLICT (company_id, change_type, changed_at) DO NOTHING
                    RETURNING id
                    """,
                    (company_id, change_type, field_name, old_value, new_value)
                )
                result = cur.fetchone()
                return result[0] if result else 0

    def get_recent_changes(
        self,
        hours: int = 24,
        change_types: Optional[List[str]] = None,
        limit: Optional[int] = None,
    ) -> List[Dict]:
        """
        Get recent changes from the change log

        Args:
            hours: Number of hours to look back (default: 24)
            change_types: Optional list of change types to filter by
            limit: Optional maximum number of rows to return

        Returns:
            List of change records with company details
        """
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                query = """
                    SELECT
                        cc.id,
                        cc.company_id,
                        c.name as company_name,
                        c.slug as company_slug,
                        c.batch,
                        c.industry,
                        c.is_hiring,
                        c.small_logo_thumb_url as logo,
                        cc.change_type,
                        cc.field_name,
                        cc.old_value,
                        cc.new_value,
                        cc.changed_at
                    FROM company_changes cc
                    JOIN companies c ON c.id = cc.company_id
                    WHERE cc.changed_at >= NOW() - (%s * INTERVAL '1 hour')
                """
                params = [hours]

                if change_types:
                    query += " AND cc.change_type = ANY(%s)"
                    params.append(change_types)

                query += " ORDER BY cc.changed_at DESC"
                if limit is not None:
                    query += " LIMIT %s"
                    params.append(int(limit))

                cur.execute(query, params)
                return [dict(row) for row in cur.fetchall()]

    def get_changes_by_type(
        self,
        change_type: str,
        hours: int = 24,
        limit: int = 100
    ) -> List[Dict]:
        """
        Get changes of a specific type from the last N hours

        Args:
            change_type: Type of change to get
            hours: Number of hours to look back
            limit: Maximum number of results

        Returns:
            List of change records with company details
        """
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """
                    SELECT
                        cc.id,
                        cc.company_id,
                        c.name as company_name,
                        c.slug as company_slug,
                        c.batch,
                        c.industry,
                        c.one_liner,
                        c.website,
                        c.small_logo_thumb_url as logo,
                        c.team_size,
                        c.all_locations,
                        cc.old_value,
                        cc.new_value,
                        cc.changed_at
                    FROM company_changes cc
                    JOIN companies c ON c.id = cc.company_id
                    WHERE cc.change_type = %s
                        AND cc.changed_at >= NOW() - INTERVAL '%s hours'
                    ORDER BY cc.changed_at DESC
                    LIMIT %s
                    """,
                    (change_type, hours, limit)
                )
                return [dict(row) for row in cur.fetchall()]

    def cleanup_old_changes(self, days_to_keep: int = 90) -> int:
        """
        Delete change log entries older than specified days

        Args:
            days_to_keep: Number of days to retain (default: 90)

        Returns:
            Number of rows deleted
        """
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM company_changes WHERE changed_at < NOW() - INTERVAL '%s days'",
                    (days_to_keep,)
                )
                return cur.rowcount

    def get_change_stats(self, days: int = 7) -> Dict:
        """
        Get statistics about changes over the last N days

        Args:
            days: Number of days to analyze

        Returns:
            Dictionary with change statistics
        """
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """
                    SELECT
                        DATE(changed_at) as date,
                        change_type,
                        COUNT(*) as count
                    FROM company_changes
                    WHERE changed_at >= NOW() - INTERVAL '%s days'
                    GROUP BY DATE(changed_at), change_type
                    ORDER BY date DESC, change_type
                    """,
                    (days,)
                )
                results = [dict(row) for row in cur.fetchall()]

                # Organize by date
                stats_by_date = {}
                for row in results:
                    date_str = str(row['date'])
                    if date_str not in stats_by_date:
                        stats_by_date[date_str] = {}
                    stats_by_date[date_str][row['change_type']] = row['count']

                return {
                    'by_date': stats_by_date,
                    'raw': results
                }

    def get_hiring_board(self) -> Dict[str, Any]:
        """Get all hiring companies and jobs from database"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                # Get companies
                cur.execute('SELECT * FROM hiring_companies ORDER BY updated_at DESC')
                companies = [dict(row) for row in cur.fetchall()]

                # Get jobs
                cur.execute('SELECT * FROM hiring_jobs ORDER BY pretty_updated_at DESC NULLS LAST')
                jobs = []
                for row in cur.fetchall():
                    job = dict(row)
                    # Parse locations JSON
                    try:
                        if job.get('locations') and isinstance(job['locations'], str):
                            job['locations'] = json.loads(job['locations'])
                        elif job.get('locations') is None:
                            job['locations'] = []
                    except (json.JSONDecodeError, TypeError):
                        job['locations'] = []
                    jobs.append(job)

                return {
                    "companies": companies,
                    "jobs": jobs
                }

    def prune_hiring_board(self, keep_job_ids: List[int]) -> int:
        """Delete closed postings (ids not in keep_job_ids) and companies left with no jobs."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM hiring_jobs WHERE NOT (id = ANY(%s))", (list(keep_job_ids),))
                removed = cur.rowcount
                cur.execute("DELETE FROM hiring_companies WHERE id NOT IN (SELECT DISTINCT company_id FROM hiring_jobs WHERE company_id IS NOT NULL)")
                return removed

    def count_hiring_jobs(self) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM hiring_jobs")
                row = cur.fetchone()
                return int(row[0] if not isinstance(row, dict) else list(row.values())[0])

    def update_hiring_board(self, data: Dict[str, Any]) -> bool:
        """Update hiring companies and jobs in database"""
        try:
            with self.get_connection() as conn:
                with conn.cursor() as cur:
                    companies = data.get("companies", [])
                    jobs = data.get("jobs", [])

                    # Upsert companies
                    for company in companies:
                        cur.execute('''
                            INSERT INTO hiring_companies
                            (id, name, slug, batch, team_size, location, logo_url, small_logo_url, website, one_liner, primary_vertical, raw_json, updated_at)
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
                            ON CONFLICT (id) DO UPDATE SET
                                name = EXCLUDED.name,
                                slug = EXCLUDED.slug,
                                batch = EXCLUDED.batch,
                                team_size = EXCLUDED.team_size,
                                location = EXCLUDED.location,
                                logo_url = EXCLUDED.logo_url,
                                small_logo_url = EXCLUDED.small_logo_url,
                                website = EXCLUDED.website,
                                one_liner = EXCLUDED.one_liner,
                                primary_vertical = EXCLUDED.primary_vertical,
                                raw_json = EXCLUDED.raw_json,
                                updated_at = NOW()
                        ''', (
                            company.get('id'),
                            company.get('name'),
                            company.get('slug'),
                            company.get('batch'),
                            company.get('team_size'),
                            company.get('location'),
                            company.get('logo_url'),
                            company.get('small_logo_url'),
                            company.get('website'),
                            company.get('one_liner'),
                            company.get('primary_vertical'),
                            json.dumps(company)
                        ))

                    # Upsert jobs
                    for job in jobs:
                        locations_json = json.dumps(job.get('locations', []))
                        cur.execute('''
                            INSERT INTO hiring_jobs
                            (id, company_id, title, description, pretty_role, salary_min, salary_max,
                             job_type, remote, locations, pretty_location_or_remote, pretty_job_type,
                             pretty_min_experience, pretty_updated_at, show_path, raw_json, updated_at)
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
                            ON CONFLICT (id) DO UPDATE SET
                                title = EXCLUDED.title,
                                description = EXCLUDED.description,
                                pretty_role = EXCLUDED.pretty_role,
                                salary_min = EXCLUDED.salary_min,
                                salary_max = EXCLUDED.salary_max,
                                job_type = EXCLUDED.job_type,
                                remote = EXCLUDED.remote,
                                locations = EXCLUDED.locations,
                                pretty_location_or_remote = EXCLUDED.pretty_location_or_remote,
                                pretty_job_type = EXCLUDED.pretty_job_type,
                                pretty_min_experience = EXCLUDED.pretty_min_experience,
                                pretty_updated_at = EXCLUDED.pretty_updated_at,
                                show_path = EXCLUDED.show_path,
                                raw_json = EXCLUDED.raw_json,
                                updated_at = NOW()
                        ''', (
                            job.get('id'),
                            job.get('company_id'),
                            job.get('title'),
                            job.get('description'),
                            job.get('pretty_role'),
                            job.get('salary_min'),
                            job.get('salary_max'),
                            job.get('job_type'),
                            job.get('remote'),
                            locations_json,
                            job.get('pretty_location_or_remote'),
                            job.get('pretty_job_type'),
                            job.get('pretty_min_experience'),
                            job.get('pretty_updated_at'),
                            job.get('show_path'),
                            json.dumps(job)
                        ))

                    return True

        except Exception as e:
            import logging
            logging.error(f"Error updating hiring board: {e}")
            return False

    # ============================================================================
    # GAMIFICATION & PREDICTION METHODS
    # ============================================================================

    def store_prediction(self, idea_description, team_info, industry, location, market_type,
                        idea_score, team_score, market_score, combined_score, percentile, tier,
                        top_matches, achievements, challenges):
        """Store a prediction result in the database."""
        import json
        import uuid

        try:
            prediction_id = str(uuid.uuid4())

            with self.get_connection() as conn:
                cur = conn.cursor()
                cur.execute("""
                    INSERT INTO predictions (
                        id, idea_description, team_info, industry, location, market_type,
                        idea_score, team_score, market_score, combined_score, percentile, tier,
                        top_matches, achievements, challenges, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
                """, (
                    prediction_id,
                    idea_description,
                    json.dumps(team_info) if team_info else None,
                    industry,
                    location,
                    market_type,
                    idea_score,
                    team_score,
                    market_score,
                    combined_score,
                    percentile,
                    tier,
                    json.dumps(top_matches),
                    json.dumps(achievements),
                    json.dumps(challenges)
                ))
                conn.commit()

            return prediction_id
        except Exception as e:
            import logging
            logging.error(f"Error storing prediction: {e}")
            return None

    def get_all_company_success_scores(self):
        """Get success scores for all YC companies for percentile calculation."""
        try:
            with self.get_connection() as conn:
                cur = conn.cursor()
                cur.execute("""
                    SELECT
                        CASE
                            WHEN funding_total_usd >= 1000000000 THEN 95
                            WHEN funding_total_usd >= 100000000 THEN 85
                            WHEN funding_total_usd >= 50000000 THEN 75
                            WHEN funding_total_usd >= 10000000 THEN 65
                            ELSE 50
                        END as success_score
                    FROM companies
                    WHERE funding_total_usd IS NOT NULL AND source = 'yc'
                    ORDER BY funding_total_usd DESC
                """)
                scores = [row[0] for row in cur.fetchall()]
                return scores if scores else [50] * 100
        except Exception as e:
            import logging
            logging.error(f"Error getting company success scores: {e}")
            return [50] * 100

    def get_prediction_leaderboard_position(self, combined_score):
        """Get leaderboard position for a given score."""
        try:
            with self.get_connection() as conn:
                cur = conn.cursor()
                cur.execute("""
                    SELECT COUNT(*) + 1 FROM predictions
                    WHERE combined_score > %s AND is_public = true
                """, (combined_score,))
                position = cur.fetchone()[0]
                return position if position else 0
        except Exception as e:
            import logging
            logging.error(f"Error getting leaderboard position: {e}")
            return 0

    def get_leaderboard(self, industry=None, timeframe="all-time", limit=100):
        """Get the leaderboard of predictions."""
        import json
        from datetime import datetime, timedelta

        try:
            with self.get_connection() as conn:
                cur = conn.cursor()

                # Build WHERE clause based on timeframe
                where_clauses = ["is_public = true"]

                if timeframe == "this-week":
                    where_clauses.append(f"created_at >= NOW() - INTERVAL '7 days'")
                elif timeframe == "this-month":
                    where_clauses.append(f"created_at >= NOW() - INTERVAL '30 days'")

                if industry:
                    where_clauses.append(f"industry = %s")

                where_sql = " AND ".join(where_clauses)

                query = f"""
                    SELECT id, idea_description, combined_score, tier, industry, achievements, created_at
                    FROM predictions
                    WHERE {where_sql}
                    ORDER BY combined_score DESC
                    LIMIT %s
                """

                params = []
                if industry:
                    params.append(industry)
                params.append(limit)

                cur.execute(query, tuple(params))
                results = cur.fetchall()

                return [
                    {
                        "id": row[0],
                        "idea_description": row[1],
                        "combined_score": row[2],
                        "tier": row[3],
                        "industry": row[4],
                        "achievements": json.loads(row[5]) if row[5] else [],
                        "created_at": row[6].isoformat() if row[6] else None,
                        "rank": idx + 1
                    }
                    for idx, row in enumerate(results)
                ]
        except Exception as e:
            import logging
            logging.error(f"Error getting leaderboard: {e}")
            return []

    def get_prediction(self, prediction_id):
        """Get a specific prediction by ID."""
        import json

        try:
            with self.get_connection() as conn:
                cur = conn.cursor()
                cur.execute("""
                    SELECT id, idea_description, team_info, industry, location, market_type,
                           idea_score, team_score, market_score, combined_score, percentile, tier,
                           top_matches, achievements, challenges, created_at
                    FROM predictions
                    WHERE id = %s
                """, (prediction_id,))
                row = cur.fetchone()

                if row:
                    return {
                        "id": row[0],
                        "idea_description": row[1],
                        "team_info": json.loads(row[2]) if row[2] else None,
                        "industry": row[3],
                        "location": row[4],
                        "market_type": row[5],
                        "idea_score": row[6],
                        "team_score": row[7],
                        "market_score": row[8],
                        "combined_score": row[9],
                        "percentile": row[10],
                        "tier": row[11],
                        "top_matches": json.loads(row[12]) if row[12] else [],
                        "achievements": json.loads(row[13]) if row[13] else [],
                        "challenges": json.loads(row[14]) if row[14] else [],
                        "created_at": row[15].isoformat() if row[15] else None
                    }
                return None
        except Exception as e:
            import logging
            logging.error(f"Error getting prediction: {e}")
            return None

    def update_prediction_sharing(self, prediction_id, is_public):
        """Update prediction sharing status."""
        try:
            with self.get_connection() as conn:
                cur = conn.cursor()
                cur.execute("""
                    UPDATE predictions
                    SET is_public = %s, updated_at = NOW()
                    WHERE id = %s
                """, (is_public, prediction_id))
                conn.commit()
                return True
        except Exception as e:
            import logging
            logging.error(f"Error updating prediction sharing: {e}")
            return False

    def set_prediction_share_token(self, prediction_id, share_token):
        """Set share token for a prediction."""
        try:
            with self.get_connection() as conn:
                cur = conn.cursor()
                cur.execute("""
                    UPDATE predictions
                    SET share_token = %s, updated_at = NOW()
                    WHERE id = %s
                """, (share_token, prediction_id))
                conn.commit()
                return True
        except Exception as e:
            import logging
            logging.error(f"Error setting share token: {e}")
            return False

    def get_prediction_by_share_token(self, share_token):
        """Get prediction by share token."""
        import json

        try:
            with self.get_connection() as conn:
                cur = conn.cursor()
                cur.execute("""
                    SELECT id, idea_description, team_info, industry, location, market_type,
                           idea_score, team_score, market_score, combined_score, percentile, tier,
                           top_matches, achievements, challenges, created_at
                    FROM predictions
                    WHERE share_token = %s AND is_public = true
                """, (share_token,))
                row = cur.fetchone()

                if row:
                    return {
                        "id": row[0],
                        "idea_description": row[1],
                        "team_info": json.loads(row[2]) if row[2] else None,
                        "industry": row[3],
                        "location": row[4],
                        "market_type": row[5],
                        "idea_score": row[6],
                        "team_score": row[7],
                        "market_score": row[8],
                        "combined_score": row[9],
                        "percentile": row[10],
                        "tier": row[11],
                        "top_matches": json.loads(row[12]) if row[12] else [],
                        "achievements": json.loads(row[13]) if row[13] else [],
                        "challenges": json.loads(row[14]) if row[14] else [],
                        "created_at": row[15].isoformat() if row[15] else None
                    }
                return None
        except Exception as e:
            import logging
            logging.error(f"Error getting prediction by share token: {e}")
            return None

    def get_cached_research(self, query: str) -> Optional[Dict]:
        """Get cached research result for a query"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT * FROM research_cache WHERE LOWER(query) = LOWER(%s) LIMIT 1",
                    (query,)
                )
                row = cur.fetchone()
                if row:
                    # Parse JSON fields - handle both string and already-parsed data
                    response_data = row["response_data"]
                    if isinstance(response_data, str):
                        response_data = json.loads(response_data)

                    parsed_sections = row["parsed_sections"]
                    if parsed_sections and isinstance(parsed_sections, str):
                        parsed_sections = json.loads(parsed_sections)

                    citations = row["citations"]
                    if citations:
                        if isinstance(citations, str):
                            citations = json.loads(citations)
                    else:
                        citations = []

                    return {
                        "id": row["id"],
                        "query": row["query"],
                        "query_type": row["query_type"],
                        "response_data": response_data,
                        "parsed_sections": parsed_sections,
                        "citations": citations,
                        "view_count": row["view_count"],
                        "search_count": row["search_count"],
                        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
                        "updated_at": row["updated_at"].isoformat() if row["updated_at"] else None,
                        "cached": True
                    }
                return None

    def store_research(self, query: str, query_type: str, response_data: Dict, parsed_sections: Optional[Dict] = None) -> int:
        """Store research result in cache"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                citations = response_data.get("citations", [])

                # Ensure citations is properly JSON encoded
                if isinstance(citations, str):
                    citations_json = citations
                else:
                    citations_json = json.dumps(citations) if citations else json.dumps([])

                # Make a clean copy of response_data with serializable citations
                clean_response_data = response_data.copy()
                clean_response_data["citations"] = json.loads(citations_json)  # Ensure it's a list

                try:
                    cur.execute('''
                        INSERT INTO research_cache
                        (query, query_type, response_data, parsed_sections, citations, updated_at)
                        VALUES (%s, %s, %s, %s, %s, NOW())
                        ON CONFLICT (query) DO UPDATE SET
                            response_data = EXCLUDED.response_data,
                            parsed_sections = EXCLUDED.parsed_sections,
                            citations = EXCLUDED.citations,
                            updated_at = NOW()
                        RETURNING id
                    ''', (
                        query,
                        query_type,
                        json.dumps(clean_response_data),
                        json.dumps(parsed_sections) if parsed_sections else None,
                        citations_json
                    ))
                    result = cur.fetchone()
                    return result[0] if result else 0
                except Exception as e:
                    import logging
                    logging.error(f"Error storing research: {e}")
                    raise

    def increment_research_view_count(self, query: str) -> None:
        """Increment view count for cached research"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE research_cache SET view_count = view_count + 1, search_count = search_count + 1, updated_at = NOW() WHERE LOWER(query) = LOWER(%s)",
                    (query,)
                )

    def get_all_research_history(self, limit: int = 50, offset: int = 0, sort_by: str = "recent") -> List[Dict]:
        """Get all research history with optional sorting"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                order_by = "updated_at DESC"  # default: recent
                if sort_by == "popular":
                    order_by = "view_count DESC"
                elif sort_by == "oldest":
                    order_by = "created_at ASC"

                cur.execute(f'''
                    SELECT id, query, query_type, response_data, citations, view_count, search_count, created_at, updated_at
                    FROM research_cache
                    ORDER BY {order_by}
                    LIMIT %s OFFSET %s
                ''', (limit, offset))

                results = []
                for row in cur.fetchall():
                    # Parse JSON fields - handle both string and already-parsed data
                    response_data = row["response_data"]
                    if isinstance(response_data, str):
                        response_data = json.loads(response_data)

                    citations = row["citations"]
                    if citations:
                        if isinstance(citations, str):
                            citations = json.loads(citations)
                    else:
                        citations = []

                    results.append({
                        "id": row["id"],
                        "query": row["query"],
                        "query_type": row["query_type"],
                        "response_data": response_data,
                        "citations": citations,
                        "view_count": row["view_count"],
                        "search_count": row["search_count"],
                        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
                        "updated_at": row["updated_at"].isoformat() if row["updated_at"] else None
                    })
                return results

    def get_popular_research(self, limit: int = 10) -> List[Dict]:
        """Get most popular research queries"""
        return self.get_all_research_history(limit=limit, sort_by="popular")

    def search_research_history(self, search_query: str, limit: int = 20) -> List[Dict]:
        """Search research history by company name or query"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                search_pattern = f"%{search_query}%"

                cur.execute('''
                    SELECT id, query, query_type, response_data, citations, view_count, search_count, created_at, updated_at
                    FROM research_cache
                    WHERE query ILIKE %s OR response_data::text ILIKE %s
                    ORDER BY view_count DESC, updated_at DESC
                    LIMIT %s
                ''', (search_pattern, search_pattern, limit))

                results = []
                for row in cur.fetchall():
                    # Parse JSON fields - handle both string and already-parsed data
                    response_data = row["response_data"]
                    if isinstance(response_data, str):
                        response_data = json.loads(response_data)

                    citations = row["citations"]
                    if citations:
                        if isinstance(citations, str):
                            citations = json.loads(citations)
                    else:
                        citations = []

                    results.append({
                        "id": row["id"],
                        "query": row["query"],
                        "query_type": row["query_type"],
                        "response_data": response_data,
                        "citations": citations,
                        "view_count": row["view_count"],
                        "search_count": row["search_count"],
                        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
                        "updated_at": row["updated_at"].isoformat() if row["updated_at"] else None
                    })
                return results

    # ========================================================================
    # PUBLIC API: developer accounts, keys, usage, sessions
    # ========================================================================

    def create_api_user(self, email, password_hash, company_name=None, verification_token=None) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    'INSERT INTO api_users (email, password_hash, company_name, verification_token) '
                    'VALUES (%s, %s, %s, %s) RETURNING id',
                    (email, password_hash, company_name, verification_token))
                return cur.fetchone()[0]

    def get_api_user_by_email(self, email) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('SELECT * FROM api_users WHERE email = %s', (email,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_api_user_by_id(self, user_id) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('SELECT * FROM api_users WHERE id = %s', (user_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def verify_api_user_email(self, token) -> bool:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    'UPDATE api_users SET email_verified = TRUE, verification_token = NULL, updated_at = NOW() '
                    'WHERE verification_token = %s', (token,))
                return cur.rowcount > 0

    def set_api_user_plan(self, user_id, plan) -> bool:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('UPDATE api_users SET plan = %s, updated_at = NOW() WHERE id = %s', (plan, user_id))
                return cur.rowcount > 0

    def set_api_user_status(self, user_id, status) -> bool:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('UPDATE api_users SET status = %s, updated_at = NOW() WHERE id = %s', (status, user_id))
                return cur.rowcount > 0

    def set_api_user_stripe_customer(self, user_id, customer_id) -> bool:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('UPDATE api_users SET stripe_customer_id = %s, updated_at = NOW() WHERE id = %s',
                            (customer_id, user_id))
                return cur.rowcount > 0

    def set_api_user_subscription(self, user_id, subscription_id, status) -> bool:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('UPDATE api_users SET stripe_subscription_id = %s, subscription_status = %s, '
                            'updated_at = NOW() WHERE id = %s', (subscription_id, status, user_id))
                return cur.rowcount > 0

    def get_api_user_by_stripe_customer(self, customer_id) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('SELECT * FROM api_users WHERE stripe_customer_id = %s', (customer_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def update_api_user_profile(self, user_id, company_name=None, avatar_url=None) -> bool:
        sets, params = [], []
        if company_name is not None:
            sets.append('company_name = %s'); params.append(company_name)
        if avatar_url is not None:
            sets.append('avatar_url = %s'); params.append(avatar_url)
        if not sets:
            return False
        params.append(user_id)
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(f"UPDATE api_users SET {', '.join(sets)}, updated_at = NOW() WHERE id = %s", params)
                return cur.rowcount > 0

    def list_api_users(self) -> List[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('''
                    SELECT u.id, u.email, u.company_name, u.plan, u.status, u.email_verified, u.created_at,
                           (SELECT COUNT(*) FROM api_keys k WHERE k.user_id = u.id AND k.is_active = TRUE) AS active_keys
                    FROM api_users u ORDER BY u.created_at DESC''')
                return [dict(r) for r in cur.fetchall()]

    def create_api_key(self, user_id, key_prefix, key_hash, name=None) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('INSERT INTO api_keys (user_id, key_prefix, key_hash, name) '
                            'VALUES (%s, %s, %s, %s) RETURNING id', (user_id, key_prefix, key_hash, name))
                return cur.fetchone()[0]

    def get_api_key_by_hash(self, key_hash) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('''
                    SELECT k.id, k.user_id, k.is_active, u.plan, u.status AS user_status
                    FROM api_keys k JOIN api_users u ON u.id = k.user_id
                    WHERE k.key_hash = %s''', (key_hash,))
                row = cur.fetchone()
                return dict(row) if row else None

    def list_api_keys_for_user(self, user_id) -> List[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('''
                    SELECT k.id, k.key_prefix, k.name, k.is_active, k.revoked_at, k.created_at,
                           (SELECT MAX(created_at) FROM api_usage WHERE api_key_id = k.id) AS last_used_at
                    FROM api_keys k WHERE k.user_id = %s ORDER BY k.created_at DESC''', (user_id,))
                return [dict(r) for r in cur.fetchall()]

    def revoke_api_key(self, key_id, user_id=None) -> bool:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                if user_id is not None:
                    cur.execute('UPDATE api_keys SET is_active = FALSE, revoked_at = NOW() WHERE id = %s AND user_id = %s',
                                (key_id, user_id))
                else:
                    cur.execute('UPDATE api_keys SET is_active = FALSE, revoked_at = NOW() WHERE id = %s', (key_id,))
                return cur.rowcount > 0

    def list_all_api_keys(self) -> List[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('''
                    SELECT k.id, k.user_id, u.email, k.key_prefix, k.name, k.is_active, k.revoked_at, k.created_at,
                           (SELECT MAX(created_at) FROM api_usage WHERE api_key_id = k.id) AS last_used_at
                    FROM api_keys k JOIN api_users u ON u.id = k.user_id ORDER BY k.created_at DESC''')
                return [dict(r) for r in cur.fetchall()]

    def log_api_usage(self, api_key_id, endpoint, status_code) -> None:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('INSERT INTO api_usage (api_key_id, endpoint, status_code) VALUES (%s, %s, %s)',
                            (api_key_id, endpoint, status_code))

    def count_api_usage_since(self, api_key_id, since):
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('SELECT COUNT(*), MIN(created_at) FROM api_usage WHERE api_key_id = %s AND created_at > %s',
                            (api_key_id, since))
                row = cur.fetchone()
                return (row[0] or 0, row[1])

    def create_api_session(self, user_id, token_hash, expires_at) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('INSERT INTO api_sessions (user_id, token_hash, expires_at) '
                            'VALUES (%s, %s, %s) RETURNING id', (user_id, token_hash, expires_at))
                return cur.fetchone()[0]

    def get_api_session(self, token_hash) -> Optional[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('''
                    SELECT s.user_id, s.expires_at, u.email, u.company_name, u.plan, u.status AS user_status
                    FROM api_sessions s JOIN api_users u ON u.id = s.user_id
                    WHERE s.token_hash = %s AND s.expires_at > NOW()''', (token_hash,))
                row = cur.fetchone()
                return dict(row) if row else None

    def delete_api_session(self, token_hash) -> None:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('DELETE FROM api_sessions WHERE token_hash = %s', (token_hash,))

    def delete_expired_api_sessions(self) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('DELETE FROM api_sessions WHERE expires_at < NOW()')
                return cur.rowcount

    def cleanup_api_usage(self, older_than) -> int:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute('DELETE FROM api_usage WHERE created_at < %s', (older_than,))
                return cur.rowcount

    def get_api_usage_timeseries(self, user_id, since) -> List[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('''
                    SELECT to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*) AS count
                    FROM api_usage u JOIN api_keys k ON k.id = u.api_key_id
                    WHERE k.user_id = %s AND u.created_at > %s
                    GROUP BY 1 ORDER BY 1''', (user_id, since))
                return [dict(r) for r in cur.fetchall()]

    def get_api_usage_by_endpoint(self, user_id, since, limit=10) -> List[Dict]:
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute('''
                    SELECT u.endpoint AS endpoint, COUNT(*) AS count
                    FROM api_usage u JOIN api_keys k ON k.id = u.api_key_id
                    WHERE k.user_id = %s AND u.created_at > %s
                    GROUP BY u.endpoint ORDER BY count DESC LIMIT %s''', (user_id, since, limit))
                return [dict(r) for r in cur.fetchall()]

    def get_research_stats(self) -> Dict:
        """Get research statistics"""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM research_cache")
                total_searches = cur.fetchone()[0]

                cur.execute("SELECT COALESCE(SUM(view_count), 0) FROM research_cache")
                total_views = cur.fetchone()[0] or 0

                cur.execute("SELECT COALESCE(AVG(view_count), 0) FROM research_cache")
                avg_views = cur.fetchone()[0] or 0

                return {
                    "total_searches": total_searches,
                    "total_views": total_views,
                    "avg_views_per_search": round(float(avg_views), 2)
                }

    # ============================================================================
    # IDEA ANSWER CACHE METHODS
    # ============================================================================

    def get_idea_answer_cache(self, query_key: str):
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT answer_json FROM idea_answer_cache "
                    "WHERE query_key = %s AND expires_at > NOW()", (query_key,))
                row = cur.fetchone()
                if not row:
                    return None
                cur.execute("UPDATE idea_answer_cache SET hit_count = hit_count + 1 WHERE query_key = %s", (query_key,))
                conn.commit()
                return row["answer_json"]

    def set_idea_answer_cache(self, query_key: str, answer_json: dict, ttl_hours: int = 24, prose: str = None) -> None:
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO idea_answer_cache (query_key, answer_json, prose, expires_at)
                    VALUES (%s, %s, %s, NOW() + (%s || ' hours')::interval)
                    ON CONFLICT (query_key) DO UPDATE
                      SET answer_json = EXCLUDED.answer_json, prose = EXCLUDED.prose,
                          expires_at = EXCLUDED.expires_at, created_at = NOW()
                    """,
                    (query_key, json.dumps(answer_json), prose, str(ttl_hours)))
                conn.commit()

    # ========================================================================
    # FOUNDER LEADERBOARDS (authoritative dataset + derived stats)
    # ========================================================================

    # Metric -> founder_stats sort column for the leaderboards.
    _FOUNDER_METRIC_COLUMNS = {
        "serial": "companies_count",
        "funded": "total_funding_usd",
        "exits": "max_valuation_usd",
        "unicorns": "max_valuation_usd",
    }

    def upsert_founder(self, founder: Dict[str, Any]) -> int:
        """Insert or update a founder, deduped on yc_user_id. Returns founder_id."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    INSERT INTO founders
                        (yc_user_id, full_name, slug, bio, avatar_url, linkedin_url,
                         twitter_url, is_active, updated_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW())
                    ON CONFLICT (yc_user_id) DO UPDATE SET
                        full_name = EXCLUDED.full_name,
                        slug = COALESCE(EXCLUDED.slug, founders.slug),
                        bio = EXCLUDED.bio,
                        avatar_url = EXCLUDED.avatar_url,
                        linkedin_url = EXCLUDED.linkedin_url,
                        twitter_url = EXCLUDED.twitter_url,
                        is_active = EXCLUDED.is_active,
                        updated_at = NOW()
                    RETURNING id
                """, (
                    founder.get("yc_user_id"),
                    founder.get("full_name") or "Unknown",
                    founder.get("slug"),
                    founder.get("bio"),
                    founder.get("avatar_url"),
                    founder.get("linkedin_url"),
                    founder.get("twitter_url"),
                    founder.get("is_active"),
                ))
                founder_id = cur.fetchone()[0]
            conn.commit()
            return founder_id

    def link_company_founder(self, company_id: int, founder_id: int,
                             title: Optional[str] = None, source: str = "yc") -> None:
        """Insert (or update the title of) a founder <-> company edge."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    INSERT INTO company_founders (company_id, founder_id, title, source)
                    VALUES (%s, %s, %s, %s)
                    ON CONFLICT (company_id, founder_id) DO UPDATE SET
                        title = COALESCE(EXCLUDED.title, company_founders.title),
                        source = EXCLUDED.source
                """, (company_id, founder_id, title, source))
            conn.commit()

    def refresh_founder_stats(self) -> int:
        """Refresh the founder_stats materialized view (CONCURRENTLY when possible)."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                try:
                    # CONCURRENTLY needs its own transaction and the unique index.
                    conn.autocommit = True
                    cur.execute("REFRESH MATERIALIZED VIEW CONCURRENTLY founder_stats")
                    conn.autocommit = False
                except Exception:
                    conn.autocommit = False
                    conn.rollback()
                    cur.execute("REFRESH MATERIALIZED VIEW founder_stats")
                    conn.commit()
                cur.execute("SELECT COUNT(*) FROM founder_stats")
                return cur.fetchone()[0]

    @staticmethod
    def _founder_batches_list(raw) -> List[str]:
        if not raw:
            return []
        if isinstance(raw, list):
            return [b for b in raw if b]
        return [b for b in str(raw).split(",") if b]

    def _normalize_founder_stats(self, s: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "companies_count": s.get("companies_count") or 0,
            "batches": self._founder_batches_list(s.get("batches")),
            "latest_batch": s.get("latest_batch"),
            "total_funding_usd": float(s["total_funding_usd"]) if s.get("total_funding_usd") is not None else 0,
            "max_valuation_usd": float(s["max_valuation_usd"]) if s.get("max_valuation_usd") is not None else 0,
            "has_unicorn": bool(s.get("has_unicorn")),
            "best_exit_type": s.get("best_exit_type"),
            "best_exit_acquirer": s.get("best_exit_acquirer"),
            "total_employee_count": s.get("total_employee_count") or 0,
            "is_repeat_founder": bool(s.get("is_repeat_founder")),
        }

    def get_founder_by_slug(self, slug: str) -> Optional[Dict]:
        """Founder profile: fields, derived stats, companies, ranks, enrichment."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM founders WHERE slug = %s", (slug,))
                frow = cur.fetchone()
                if not frow:
                    return None
                founder = dict(frow)
                founder_id = founder["id"]

                cur.execute("SELECT * FROM founder_stats WHERE founder_id = %s", (founder_id,))
                srow = cur.fetchone()
                stats = self._normalize_founder_stats(dict(srow) if srow else {})

                cur.execute("""
                    SELECT c.slug, c.name, c.batch, cf.title, c.one_liner, c.status,
                           c.funding_total_usd, c.team_size, c.all_locations AS location
                    FROM company_founders cf
                    JOIN companies c ON c.id = cf.company_id
                    WHERE cf.founder_id = %s
                    ORDER BY COALESCE(c.funding_total_usd, 0) DESC
                """, (founder_id,))
                companies = [dict(r) for r in cur.fetchall()]

                ranks = self._get_founder_ranks(cur, founder_id)
                enrichment = self._get_founder_enrichment(cur, founder_id)

            return {
                "founder": {
                    "id": founder_id,
                    "slug": founder.get("slug"),
                    "full_name": founder.get("full_name"),
                    "title": companies[0]["title"] if companies else None,
                    "avatar_url": founder.get("avatar_url"),
                    "linkedin_url": founder.get("linkedin_url"),
                    "twitter_url": founder.get("twitter_url"),
                    "bio": founder.get("bio"),
                },
                "stats": stats,
                "companies": companies,
                "ranks": ranks,
                "enrichment": enrichment,
            }

    def _get_founder_ranks(self, cur, founder_id: int) -> List[Dict]:
        ranks = []
        for metric, column in self._FOUNDER_METRIC_COLUMNS.items():
            where = ""
            if metric == "serial":
                where = "WHERE companies_count > 1"
            elif metric == "unicorns":
                where = "WHERE has_unicorn = TRUE"
            cur.execute(f"""
                SELECT rank FROM (
                    SELECT founder_id,
                           ROW_NUMBER() OVER (ORDER BY {column} DESC, founder_id ASC) AS rank
                    FROM founder_stats {where}
                ) t WHERE founder_id = %s
            """, (founder_id,))
            row = cur.fetchone()
            if row:
                rank = row["rank"] if isinstance(row, dict) else row[0]
                ranks.append({"metric": metric, "rank": rank})
        return ranks

    def _get_founder_enrichment(self, cur, founder_id: int) -> Optional[Dict]:
        cur.execute("SELECT * FROM founder_enrichment WHERE founder_id = %s", (founder_id,))
        row = cur.fetchone()
        if not row:
            return None
        # RealDictCursor already returns JSONB columns as parsed Python objects.
        return dict(row)

    def get_founder_leaderboard(self, metric: str, batch: Optional[str] = None,
                                industry: Optional[str] = None, limit: int = 50,
                                offset: int = 0) -> Dict[str, Any]:
        """Ranked founders for an authoritative metric. Returns {total, results}."""
        column = self._FOUNDER_METRIC_COLUMNS.get(metric)
        if column is None:
            raise ValueError(f"unknown metric: {metric}")

        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                filters = []
                params: List[Any] = []
                if metric == "serial":
                    filters.append("fs.companies_count > 1")
                elif metric == "unicorns":
                    filters.append("fs.has_unicorn = TRUE")

                # Batch/industry filter via EXISTS (not a JOIN): a join to
                # company_founders multiplies rows per founder, which would force a
                # GROUP BY — and Postgres rejects bare fs.* stat columns under GROUP BY
                # because founder_stats is a matview with no PRIMARY KEY (no functional
                # dependency). EXISTS keeps one row per founder, so no GROUP BY needed.
                if batch or industry:
                    exists_conds = []
                    if batch:
                        exists_conds.append("c.batch = %s")
                        params.append(batch)
                    if industry:
                        exists_conds.append("c.industry = %s")
                        params.append(industry)
                    filters.append(
                        "EXISTS (SELECT 1 FROM company_founders cf "
                        "JOIN companies c ON c.id = cf.company_id "
                        "WHERE cf.founder_id = fs.founder_id AND "
                        + " AND ".join(exists_conds) + ")"
                    )

                where = ("WHERE " + " AND ".join(filters)) if filters else ""

                cur.execute(f"SELECT COUNT(*) AS n FROM founder_stats fs {where}", params)
                total = cur.fetchone()["n"]

                cur.execute(f"""
                    SELECT fs.founder_id,
                           fs.companies_count, fs.batches, fs.latest_batch,
                           fs.total_funding_usd, fs.max_valuation_usd, fs.has_unicorn,
                           fs.best_exit_type, fs.best_exit_acquirer,
                           fs.total_employee_count, fs.is_repeat_founder,
                           f.slug, f.full_name, f.avatar_url, f.linkedin_url, f.twitter_url,
                           (SELECT cf2.title FROM company_founders cf2
                              JOIN companies c2 ON c2.id = cf2.company_id
                              WHERE cf2.founder_id = fs.founder_id
                              ORDER BY COALESCE(c2.funding_total_usd, 0) DESC LIMIT 1) AS title
                    FROM founder_stats fs
                    JOIN founders f ON f.id = fs.founder_id
                    {where}
                    ORDER BY {column} DESC, fs.founder_id ASC
                    LIMIT %s OFFSET %s
                """, params + [limit, offset])
                rows = cur.fetchall()

            results = []
            for r in rows:
                d = dict(r)
                results.append({
                    "founder": {
                        "id": d["founder_id"],
                        "slug": d["slug"],
                        "full_name": d["full_name"],
                        "title": d.get("title"),
                        "avatar_url": d["avatar_url"],
                        "linkedin_url": d["linkedin_url"],
                        "twitter_url": d["twitter_url"],
                    },
                    "stats": self._normalize_founder_stats(d),
                })

            return {"total": total, "results": results}

    def get_founders_for_enrichment(self, limit: int = 25, stale_days: int = 30,
                                    include_all: bool = False) -> List[Dict]:
        """Prioritized founders to enrich; skips fresh rows unless include_all."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                ttl_clause = "" if include_all else (
                    "AND (e.enriched_at IS NULL OR "
                    "e.enriched_at < NOW() - (%s || ' days')::interval)"
                )
                params: List[Any] = []
                if not include_all:
                    params.append(str(stale_days))
                params.append(limit)
                cur.execute(f"""
                    SELECT f.id, f.yc_user_id, f.full_name, f.slug,
                           fs.latest_batch, fs.total_funding_usd, fs.max_valuation_usd,
                           fs.companies_count,
                           (SELECT c.name FROM company_founders cf
                              JOIN companies c ON c.id = cf.company_id
                              WHERE cf.founder_id = f.id
                              ORDER BY COALESCE(c.funding_total_usd, 0) DESC LIMIT 1) AS company_name
                    FROM founders f
                    LEFT JOIN founder_stats fs ON fs.founder_id = f.id
                    LEFT JOIN founder_enrichment e ON e.founder_id = f.id
                    WHERE 1=1 {ttl_clause}
                    ORDER BY COALESCE(fs.total_funding_usd, 0) DESC,
                             COALESCE(fs.max_valuation_usd, 0) DESC,
                             COALESCE(fs.companies_count, 0) DESC
                    LIMIT %s
                """, params)
                return [dict(r) for r in cur.fetchall()]

    def get_companies_for_funding_enrichment(self, limit: int = 50, stale_days: int = 30,
                                              include_all: bool = False) -> List[Dict]:
        """Prioritized YC companies to enrich funding for (Perplexity-sourced).

        Founder-linked companies come first (they feed the Founder Leaderboards),
        then by known funding size. Rows enriched within stale_days are skipped
        unless include_all (a deliberate full backfill).
        """
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                ttl_clause = "" if include_all else (
                    "AND (c.funding_enriched_at IS NULL OR "
                    "c.funding_enriched_at < NOW() - (%s || ' days')::interval)"
                )
                params: List[Any] = []
                if not include_all:
                    params.append(str(stale_days))
                params.append(limit)
                cur.execute(f"""
                    SELECT c.id, c.name, c.slug, c.batch, c.one_liner,
                           (SELECT COUNT(*) FROM company_founders cf
                              WHERE cf.company_id = c.id) AS founder_count
                    FROM companies c
                    WHERE LOWER(COALESCE(c.source, 'yc')) = 'yc'
                      AND c.slug IS NOT NULL AND c.slug <> ''
                      {ttl_clause}
                    ORDER BY founder_count DESC,
                             COALESCE(c.funding_total_usd, 0) DESC,
                             c.id DESC
                    LIMIT %s
                """, params)
                return [dict(r) for r in cur.fetchall()]

    def upsert_founder_enrichment(self, founder_id: int, data: Dict[str, Any]) -> None:
        """Upsert supplementary enrichment for a founder (doubles as the TTL cache)."""
        def _j(v):
            return json.dumps(v) if v is not None else None
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    INSERT INTO founder_enrichment (
                        founder_id, twitter_followers, linkedin_followers, education,
                        awards, notable_exits, angel_investments_count, notable_prior_roles,
                        bio_long, citations, confidence, model, raw_response, enriched_at
                    ) VALUES (%s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s, %s::jsonb,
                              %s, %s::jsonb, %s::jsonb, %s, %s::jsonb, NOW())
                    ON CONFLICT (founder_id) DO UPDATE SET
                        twitter_followers = EXCLUDED.twitter_followers,
                        linkedin_followers = EXCLUDED.linkedin_followers,
                        education = EXCLUDED.education,
                        awards = EXCLUDED.awards,
                        notable_exits = EXCLUDED.notable_exits,
                        angel_investments_count = EXCLUDED.angel_investments_count,
                        notable_prior_roles = EXCLUDED.notable_prior_roles,
                        bio_long = EXCLUDED.bio_long,
                        citations = EXCLUDED.citations,
                        confidence = EXCLUDED.confidence,
                        model = EXCLUDED.model,
                        raw_response = EXCLUDED.raw_response,
                        enriched_at = NOW()
                """, (
                    founder_id,
                    data.get("twitter_followers"),
                    data.get("linkedin_followers"),
                    _j(data.get("education")),
                    _j(data.get("awards")),
                    _j(data.get("notable_exits")),
                    data.get("angel_investments_count"),
                    _j(data.get("notable_prior_roles")),
                    data.get("bio_long"),
                    _j(data.get("citations")),
                    _j(data.get("confidence")),
                    data.get("model"),
                    _j(data.get("raw_response")),
                ))
            conn.commit()

    def get_yc_company_slugs(self) -> List[Dict]:
        """source='yc' companies with a slug — the founder scraper's input set."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("""
                    SELECT id, slug FROM companies
                    WHERE LOWER(COALESCE(source, 'yc')) = 'yc'
                      AND slug IS NOT NULL AND slug <> ''
                """)
                return [dict(r) for r in cur.fetchall()]

    def get_unsourced_yc_company_slugs(self, limit: int) -> List[Dict]:
        """YC companies never sourced for founders yet (no company_founders rows).

        Bounded incremental input for the nightly founder-sourcing cron: returns up to
        ``limit`` source='yc' companies with a slug that have zero founder edges, most
        notable first (top_company, then largest team) so marquee companies get founders
        before the long tail. Drains the backlog over successive runs without re-scraping
        every company each night.
        """
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("""
                    SELECT c.id, c.slug FROM companies c
                    WHERE LOWER(COALESCE(c.source, 'yc')) = 'yc'
                      AND c.slug IS NOT NULL AND c.slug <> ''
                      AND NOT EXISTS (
                          SELECT 1 FROM company_founders cf WHERE cf.company_id = c.id
                      )
                    ORDER BY (c.top_company IS TRUE) DESC, c.team_size DESC NULLS LAST, c.id DESC
                    LIMIT %s
                """, (limit,))
                return [dict(r) for r in cur.fetchall()]

    def get_company_id_by_slug(self, slug: str) -> Optional[int]:
        """Resolve a YC company slug to its internal id (for edge insertion)."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id FROM companies WHERE slug = %s "
                    "AND LOWER(COALESCE(source,'yc')) = 'yc' LIMIT 1",
                    (slug,),
                )
                row = cur.fetchone()
                return row[0] if row else None

    # ============================================================================
    # EXPLOREYC WORLD (plots, payments, boards, promotions)
    # Signatures are identical in database.py (SQLite) — keep them in lockstep.
    # Schema: supabase/migrations/20260909100000_world.sql
    # ============================================================================

    #: Columns a plot owner may edit via update_world_plot. `status` is included
    #: so moderation can flip active/pending; money fields never appear here.
    WORLD_PLOT_EDITABLE_FIELDS = frozenset({
        "name", "url", "tagline", "founder_name", "founder_title",
        "founder_link", "logo_url", "status", "city_id",
    })

    @staticmethod
    def _world_ts(value):
        """Parity shim with the SQLite backend — psycopg2 adapts datetimes
        natively, so values pass through unchanged."""
        return value

    def seed_world_reference_data(self, data_dir: Optional[str] = None) -> Dict[str, int]:
        """Idempotently load world_countries + world_cities from backend/data/.

        ON CONFLICT DO NOTHING keyed on the primary keys, so re-running never
        touches a plot or payment. Skips entirely when row counts already
        match the files (startup fast path). Returns {'countries': n,
        'cities': n} counts now present in the DB.
        """
        base = data_dir or os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
        with open(os.path.join(base, "world_countries.json")) as f:
            countries = json.load(f)["countries"]
        with open(os.path.join(base, "world_cities.json")) as f:
            cities = json.load(f)["cities"]
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM world_countries")
                have_countries = cur.fetchone()[0]
                cur.execute("SELECT COUNT(*) FROM world_cities")
                have_cities = cur.fetchone()[0]
                if have_countries < len(countries):
                    execute_values(cur,
                        """INSERT INTO world_countries
                           (iso2, iso3, name, flag_emoji, centroid_lat, centroid_lng)
                           VALUES %s ON CONFLICT (iso2) DO NOTHING""",
                        [(c["iso2"], c["iso3"], c["name"], c["flag_emoji"],
                          c["centroid_lat"], c["centroid_lng"]) for c in countries])
                if have_cities < len(cities):
                    execute_values(cur,
                        """INSERT INTO world_cities
                           (id, name, country_iso, lat, lng, population)
                           VALUES %s ON CONFLICT (id) DO NOTHING""",
                        [(c["id"], c["name"], c["country_iso"], c["lat"],
                          c["lng"], c["population"]) for c in cities])
                cur.execute("SELECT COUNT(*) FROM world_countries")
                n_countries = cur.fetchone()[0]
                cur.execute("SELECT COUNT(*) FROM world_cities")
                n_cities = cur.fetchone()[0]
                return {"countries": n_countries, "cities": n_cities}

    def get_world_country(self, iso2: str) -> Optional[Dict]:
        """Reference row for a country (iso2/iso3/name/flag/centroid), or None."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM world_countries WHERE iso2 = %s",
                            (iso2.upper(),))
                row = cur.fetchone()
                return dict(row) if row else None

    def list_world_countries(self) -> List[Dict]:
        """All country reference rows, ordered by iso2."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM world_countries ORDER BY iso2")
                return [dict(r) for r in cur.fetchall()]

    def get_world_city(self, city_id: int) -> Optional[Dict]:
        """Reference row for a city (name/country_iso/lat/lng/population), or None."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM world_cities WHERE id = %s", (city_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def list_world_cities(self) -> List[Dict]:
        """All city reference rows (id, name, country_iso, lat, lng,
        population), biggest population first. Feeds the globe's city-label
        layer via GET /api/world/cities."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT id, name, country_iso, lat, lng, population
                       FROM world_cities ORDER BY population DESC, id""")
                return [dict(r) for r in cur.fetchall()]

    def get_world_cities_in_bbox(self, min_lat: float, max_lat: float,
                                 min_lng: float, max_lng: float,
                                 limit: int = 256) -> List[Dict]:
        """Cities inside a bounding box, biggest population first.

        Prefilter for the nearest-city snap: the caller haversines the result.
        When min_lng > max_lng the box wraps the antimeridian and matches
        (lng >= min_lng OR lng <= max_lng).
        """
        lng_clause = "(lng >= %s AND lng <= %s)" if min_lng <= max_lng else "(lng >= %s OR lng <= %s)"
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    f"""SELECT * FROM world_cities
                        WHERE lat >= %s AND lat <= %s AND {lng_clause}
                        ORDER BY population DESC LIMIT %s""",
                    (min_lat, max_lat, min_lng, max_lng, limit))
                return [dict(r) for r in cur.fetchall()]

    def create_world_plot(self, plot: Dict[str, Any]) -> int:
        """Insert a plot and return its id.

        Required keys: user_id, name, lat, lng, country_iso. Optional:
        company_id, url, tagline, founder_name, founder_title, founder_link,
        logo_url, city_id, total_cents, status ('active'|'pending').
        """
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """INSERT INTO world_plots
                       (user_id, company_id, name, url, tagline, founder_name,
                        founder_title, founder_link, logo_url, lat, lng,
                        country_iso, city_id, total_cents, status)
                       VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                               %s, %s, %s, %s)
                       RETURNING id""",
                    (plot["user_id"], plot.get("company_id"), plot["name"],
                     plot.get("url"), plot.get("tagline"), plot.get("founder_name"),
                     plot.get("founder_title"), plot.get("founder_link"),
                     plot.get("logo_url"), plot["lat"], plot["lng"],
                     plot["country_iso"].upper(), plot.get("city_id"),
                     plot.get("total_cents", 0), plot.get("status", "active")))
                return cur.fetchone()[0]

    # ---- founding plots: the capped, zero-stake launch promotion -----------
    # Twin of the SQLite block; read that one for the policy. The only thing
    # that differs is HOW the cap is made race-safe: SQLite serializes writers
    # at the database level, so a single conditional INSERT is enough, while
    # Postgres runs concurrent transactions on MVCC snapshots — two of them
    # would each count 19 and each insert the 20th. pg_advisory_xact_lock puts
    # them in a queue for the duration of the transaction; it is released on
    # COMMIT or ROLLBACK, and it is only ever taken on this one path.

    def count_world_founding_plots(self) -> int:
        """How many founding (free) plots have been claimed, any status.

        Pending ones count: a listing held for moderation still consumed a
        slot, and releasing it back would let the cap be walked past by
        submitting something that trips the denylist."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM world_plots WHERE founding")
                return cur.fetchone()[0]

    def get_world_founding_plot_for_user(self, user_id: int) -> Optional[Dict]:
        """The user's founding plot, or None. One per account, by index."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT * FROM world_plots WHERE founding AND user_id = %s",
                    (user_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def claim_world_founding_plot(self, plot: Dict[str, Any], limit: int) -> Dict:
        """Atomically claim one of `limit` free founding plots.

        Same required/optional keys as create_world_plot, except total_cents,
        which is always 0 here and is not read from `plot`.

        Returns {'id', 'created', 'reason'} where reason is None on success,
        'cap' when all `limit` slots are gone, or 'already_claimed' when this
        account already holds one (then 'id' is the existing plot's).
        """
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT pg_advisory_xact_lock(%s)",
                            (FOUNDING_CLAIM_LOCK_KEY,))
                cur.execute(
                    """INSERT INTO world_plots
                         (user_id, company_id, name, url, tagline, founder_name,
                          founder_title, founder_link, logo_url, lat, lng,
                          country_iso, city_id, total_cents, status, founding)
                       SELECT %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                              %s, 0, %s, TRUE
                       WHERE (SELECT COUNT(*) FROM world_plots WHERE founding) < %s
                         AND NOT EXISTS (SELECT 1 FROM world_plots
                                         WHERE founding AND user_id = %s)
                       RETURNING id""",
                    (plot["user_id"], plot.get("company_id"), plot["name"],
                     plot.get("url"), plot.get("tagline"), plot.get("founder_name"),
                     plot.get("founder_title"), plot.get("founder_link"),
                     plot.get("logo_url"), plot["lat"], plot["lng"],
                     plot["country_iso"].upper(), plot.get("city_id"),
                     plot.get("status", "active"), limit, plot["user_id"]))
                row = cur.fetchone()
                if row:
                    return {"id": row[0], "created": True, "reason": None}
                cur.execute(
                    "SELECT id FROM world_plots WHERE founding AND user_id = %s",
                    (plot["user_id"],))
                existing = cur.fetchone()
                if existing:
                    return {"id": existing[0], "created": False,
                            "reason": "already_claimed"}
                return {"id": None, "created": False, "reason": "cap"}

    def get_world_plot(self, plot_id: int) -> Optional[Dict]:
        """Full plot row plus country_name, city_name, company_slug and a
        `promoted` flag (active featured promotion). None when missing."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT p.*, wc.name AS country_name, ci.name AS city_name,
                              co.slug AS company_slug,
                              EXISTS(SELECT 1 FROM world_promotions pr
                                     WHERE pr.plot_id = p.id AND pr.kind = 'featured'
                                       AND pr.status = 'active'
                                       AND pr.ends_at > NOW()) AS promoted
                       FROM world_plots p
                       JOIN world_countries wc ON wc.iso2 = p.country_iso
                       LEFT JOIN world_cities ci ON ci.id = p.city_id
                       LEFT JOIN companies co ON co.id = p.company_id
                       WHERE p.id = %s""", (plot_id,))
                row = cur.fetchone()
                if not row:
                    return None
                plot = dict(row)
                plot["promoted"] = bool(plot["promoted"])
                plot["founding"] = bool(plot.get("founding"))
                return plot

    def get_world_plot_by_company(self, company_id: int) -> Optional[Dict]:
        """The plot that claimed a seed company, or None if still unclaimed."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM world_plots WHERE company_id = %s",
                            (company_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_world_plots_for_globe(self) -> List[Dict]:
        """All active plots for globe rendering: id, lat, lng, name,
        total_cents, country_iso, company_slug, logo_url and promoted flag.

        `logo_url` is the plot's own mark, falling back to the linked company's
        thumbnail — the same precedence the boards use. See the SQLite twin for
        why it rides on the globe payload rather than a per-plot read."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT p.id, p.lat, p.lng, p.name, p.total_cents,
                              p.country_iso, p.company_id, p.founding,
                              co.slug AS company_slug,
                              COALESCE(NULLIF(p.logo_url, ''),
                                       NULLIF(co.small_logo_thumb_url, '')) AS logo_url,
                              EXISTS(SELECT 1 FROM world_promotions pr
                                     WHERE pr.plot_id = p.id AND pr.kind = 'featured'
                                       AND pr.status = 'active'
                                       AND pr.ends_at > NOW()) AS promoted
                       FROM world_plots p
                       LEFT JOIN companies co ON co.id = p.company_id
                       WHERE p.status = 'active'""")
                out = []
                for r in cur.fetchall():
                    d = dict(r)
                    d["promoted"] = bool(d["promoted"])
                    d["founding"] = bool(d["founding"])
                    out.append(d)
                return out

    def get_world_seed_companies(self) -> List[Dict]:
        """Geo-located companies not yet claimed as plots — the virtual seed
        pins. Excluded automatically once a plot row references the company.

        Columns: id, name, slug, lat, lng, batch, industry, is_hiring,
        team_size, top_company, logo_url, all_locations. Everything past lng
        exists so the merged globe can FILTER and RENDER the imported layer
        without a second round trip — industry and all_locations in particular
        are what computeHubs() needs to name a hub something better than
        'Unknown'. Blank logo strings collapse to NULL so the client never has
        to distinguish '' from absent.

        The pins are serialized to a compact columnar shape in world.py
        (_encode_seed_layer); this method stays row-shaped and boring."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT c.id, c.name, c.slug,
                              COALESCE(c.source, 'yc') AS source,
                              c.latitude AS lat, c.longitude AS lng,
                              c.batch, c.industry, c.is_hiring, c.team_size,
                              c.top_company, c.all_locations,
                              NULLIF(c.small_logo_thumb_url, '') AS logo_url
                       FROM companies c
                       WHERE c.latitude IS NOT NULL AND c.longitude IS NOT NULL
                         AND NOT EXISTS (SELECT 1 FROM world_plots p
                                         WHERE p.company_id = c.id)""")
                return [dict(r) for r in cur.fetchall()]

    def update_world_plot(self, plot_id: int, fields: Dict[str, Any]) -> bool:
        """Update whitelisted identity fields (WORLD_PLOT_EDITABLE_FIELDS) and
        bump updated_at. Unknown keys are ignored. Returns True when a row
        changed. Money (total_cents) is never editable here — use
        credit_world_plot."""
        safe = {k: v for k, v in fields.items() if k in self.WORLD_PLOT_EDITABLE_FIELDS}
        if not safe:
            return False
        sets = ", ".join(f"{k} = %s" for k in safe)
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"UPDATE world_plots SET {sets}, updated_at = NOW() WHERE id = %s",
                    (*safe.values(), plot_id))
                return cur.rowcount > 0

    def credit_world_plot(self, plot_id: int, amount_cents: int) -> bool:
        """Atomically add to a plot's stake via SQL increment (never
        read-modify-write). Returns True when the plot exists."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """UPDATE world_plots
                       SET total_cents = total_cents + %s, updated_at = NOW()
                       WHERE id = %s""", (amount_cents, plot_id))
                return cur.rowcount > 0

    def delete_world_plot_if_unreferenced(self, plot_id: int) -> bool:
        """Delete a plot only when no payment and no promotion reference it.

        Exists for exactly one caller: webhook-redelivery cleanup of an orphan
        row that lost the insert_world_payment race — a row whose id was never
        returned to anyone. The guards make it a no-op on any plot that ever
        took money, so it can never destroy a paid listing."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """DELETE FROM world_plots WHERE id = %s
                       AND NOT EXISTS (SELECT 1 FROM world_payments WHERE plot_id = %s)
                       AND NOT EXISTS (SELECT 1 FROM world_promotions WHERE plot_id = %s)""",
                    (plot_id, plot_id, plot_id))
                return cur.rowcount > 0

    def insert_world_payment(self, plot_id: int, user_id: int,
                             stripe_session_id: str, amount_cents: int) -> Dict:
        """Record a completed checkout. stripe_session_id UNIQUE is the
        idempotency key: a duplicate insert is reported as
        {'id': existing_id, 'already_processed': True} so webhook retries
        never double-credit."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """INSERT INTO world_payments
                       (plot_id, user_id, stripe_session_id, amount_cents)
                       VALUES (%s, %s, %s, %s)
                       ON CONFLICT (stripe_session_id) DO NOTHING
                       RETURNING id""",
                    (plot_id, user_id, stripe_session_id, amount_cents))
                row = cur.fetchone()
                if row:
                    return {"id": row[0], "already_processed": False}
                cur.execute(
                    "SELECT id FROM world_payments WHERE stripe_session_id = %s",
                    (stripe_session_id,))
                existing = cur.fetchone()
                return {"id": existing[0] if existing else None,
                        "already_processed": True}

    def get_world_payment_by_session(self, stripe_session_id: str) -> Optional[Dict]:
        """Payment row for a Stripe checkout session id, or None (used by the
        post-checkout /claimed poll)."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT * FROM world_payments WHERE stripe_session_id = %s",
                    (stripe_session_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_world_country_board(self, kind: str, limit: int = 100) -> List[Dict]:
        """World-scope country leaderboard with joint ranks over the FULL set.

        kind: 'richest' (sum of stakes), 'planted' (plot count) or 'rising'
        (sum of payments in the trailing 24h; delta_cents carries the sum).
        Rows: rank, iso, name, flag_emoji, total_cents, plots_count,
        delta_cents (None unless rising), logo_url (always None — a country is
        not a company; the UI renders flag_emoji). Only active plots count, so
        virtual seeds can never appear."""
        if kind == "rising":
            sql = """
                SELECT c.iso2 AS iso, c.name, c.flag_emoji,
                       agg.delta_cents, tot.total_cents, tot.plots_count,
                       NULL::text AS logo_url,
                       rank() OVER (ORDER BY agg.delta_cents DESC) AS rank
                FROM (SELECT p.country_iso, SUM(pay.amount_cents) AS delta_cents
                      FROM world_payments pay
                      JOIN world_plots p ON p.id = pay.plot_id
                      WHERE p.status = 'active'
                        AND pay.created_at >= NOW() - INTERVAL '24 hours'
                      GROUP BY p.country_iso) agg
                JOIN world_countries c ON c.iso2 = agg.country_iso
                LEFT JOIN (SELECT country_iso, SUM(total_cents) AS total_cents,
                                  COUNT(*) AS plots_count
                           FROM world_plots WHERE status = 'active'
                           GROUP BY country_iso) tot
                       ON tot.country_iso = agg.country_iso
                ORDER BY rank, c.iso2 LIMIT %s"""
        else:
            metric = "agg.total_cents" if kind == "richest" else "agg.plots_count"
            sql = f"""
                SELECT c.iso2 AS iso, c.name, c.flag_emoji,
                       agg.total_cents, agg.plots_count, NULL AS delta_cents,
                       NULL::text AS logo_url,
                       rank() OVER (ORDER BY {metric} DESC) AS rank
                FROM (SELECT country_iso, SUM(total_cents) AS total_cents,
                             COUNT(*) AS plots_count
                      FROM world_plots WHERE status = 'active'
                      GROUP BY country_iso) agg
                JOIN world_countries c ON c.iso2 = agg.country_iso
                ORDER BY rank, c.iso2 LIMIT %s"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(sql, (limit,))
                return [dict(r) for r in cur.fetchall()]

    def get_world_plot_board(self, kind: str, country_iso: Optional[str] = None,
                             city_id: Optional[int] = None,
                             limit: int = 100,
                             exclude_unstaked: bool = False) -> List[Dict]:
        """Plot leaderboard, optionally scoped to a country or a city.

        kind: 'richest' (stake desc), 'planted' (earliest first) or 'rising'
        (payments in trailing 24h, delta_cents carries the sum). Joint ranks
        via rank() over the full filtered set. Rows: rank, plot_id, name, iso,
        total_cents, founding, delta_cents (None unless rising), created_at,
        logo_url.

        exclude_unstaked drops rows whose total_cents is 0 — i.e. the free
        founding plots. Set it on a MONEY-ranked board and nowhere else; see
        the SQLite twin for why.

        logo_url is the plot's own logo, falling back to the linked company's
        small_logo_thumb_url (one LEFT JOIN, never a per-row lookup). Blank
        strings collapse to None so a missing logo stays honestly absent.
        tagline resolves the same way over p.tagline -> co.one_liner, and is
        what lets a ranked list say who each plot is rather than only what it
        paid."""
        where, params = ["p.status = 'active'"], []
        if exclude_unstaked:
            where.append("p.total_cents > 0")
        if country_iso:
            where.append("p.country_iso = %s")
            params.append(country_iso.upper())
        if city_id is not None:
            where.append("p.city_id = %s")
            params.append(city_id)
        where_sql = " AND ".join(where)
        logo_sql = ("COALESCE(NULLIF(p.logo_url, ''), "
                    "NULLIF(co.small_logo_thumb_url, '')) AS logo_url, "
                    "COALESCE(NULLIF(p.tagline, ''), "
                    "NULLIF(co.one_liner, '')) AS tagline")
        if kind == "rising":
            sql = f"""
                SELECT p.id AS plot_id, p.name, p.country_iso AS iso,
                       p.total_cents, p.founding, agg.delta_cents, p.created_at,
                       {logo_sql},
                       rank() OVER (ORDER BY agg.delta_cents DESC) AS rank
                FROM (SELECT plot_id, SUM(amount_cents) AS delta_cents
                      FROM world_payments
                      WHERE created_at >= NOW() - INTERVAL '24 hours'
                      GROUP BY plot_id) agg
                JOIN world_plots p ON p.id = agg.plot_id
                LEFT JOIN companies co ON co.id = p.company_id
                WHERE {where_sql}
                ORDER BY rank, p.id LIMIT %s"""
        elif kind == "planted":
            sql = f"""
                SELECT p.id AS plot_id, p.name, p.country_iso AS iso,
                       p.total_cents, p.founding, NULL AS delta_cents, p.created_at,
                       {logo_sql},
                       rank() OVER (ORDER BY p.created_at ASC) AS rank
                FROM world_plots p
                LEFT JOIN companies co ON co.id = p.company_id
                WHERE {where_sql}
                ORDER BY rank, p.id LIMIT %s"""
        else:
            sql = f"""
                SELECT p.id AS plot_id, p.name, p.country_iso AS iso,
                       p.total_cents, p.founding, NULL AS delta_cents, p.created_at,
                       {logo_sql},
                       rank() OVER (ORDER BY p.total_cents DESC) AS rank
                FROM world_plots p
                LEFT JOIN companies co ON co.id = p.company_id
                WHERE {where_sql}
                ORDER BY rank, p.id LIMIT %s"""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(sql, (*params, limit))
                rows = [dict(r) for r in cur.fetchall()]
        for r in rows:
            r["founding"] = bool(r.get("founding"))
        return rows

    def get_world_founder_board(self, kind: str, limit: int = 100) -> List[Dict]:
        """Founder leaderboard over active plots that carry a founder_name.

        kind: 'staked' (stake desc) or 'pioneers' (earliest plant first).
        Rows: rank, founder_name, plot_id, name, total_cents, created_at,
        logo_url (plot logo, else the linked company's thumb, else None)."""
        order = "p.created_at ASC" if kind == "pioneers" else "p.total_cents DESC"
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    f"""SELECT rank() OVER (ORDER BY {order}) AS rank,
                               p.founder_name, p.id AS plot_id, p.name,
                               p.total_cents, p.founding, p.created_at,
                               COALESCE(NULLIF(p.logo_url, ''),
                                        NULLIF(co.small_logo_thumb_url, '')) AS logo_url
                        FROM world_plots p
                        LEFT JOIN companies co ON co.id = p.company_id
                        WHERE p.status = 'active' AND p.founder_name IS NOT NULL
                          AND p.founder_name <> ''
                        ORDER BY rank, p.id LIMIT %s""", (limit,))
                out = [dict(r) for r in cur.fetchall()]
                for r in out:
                    r["founding"] = bool(r.get("founding"))
                return out

    def get_company_brief(self, company_id: int) -> Optional[Dict]:
        """The handful of company columns the World detail card renders.

        Returns slug, name, logo_url (small_logo_thumb_url, blank -> None),
        batch, one_liner, industry, team_size, is_hiring — or None when the id
        matches no row. Missing values stay None; nothing is invented."""
        if company_id is None:
            return None
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT slug, name,
                              NULLIF(small_logo_thumb_url, '') AS logo_url,
                              batch, one_liner, industry, team_size, is_hiring
                       FROM companies WHERE id = %s""", (company_id,))
                row = cur.fetchone()
                if not row:
                    return None
                brief = dict(row)
                brief["is_hiring"] = bool(brief.get("is_hiring"))
                brief["team_size"] = (int(brief["team_size"])
                                      if brief.get("team_size") is not None else None)
                return brief

    def get_world_country_stats(self, iso2: str) -> Optional[Dict]:
        """Country reference row + aggregates: total_cents, plots_count,
        rank_richest, rank_planted (joint ranks over all countries with
        active plots; None while the country has no plots)."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT c.iso2, c.iso3, c.name, c.flag_emoji,
                              c.centroid_lat, c.centroid_lng,
                              ranked.total_cents, ranked.plots_count,
                              ranked.rank_richest, ranked.rank_planted
                       FROM world_countries c
                       LEFT JOIN (SELECT country_iso, total_cents, plots_count,
                                         rank() OVER (ORDER BY total_cents DESC) AS rank_richest,
                                         rank() OVER (ORDER BY plots_count DESC) AS rank_planted
                                  FROM (SELECT country_iso,
                                               SUM(total_cents) AS total_cents,
                                               COUNT(*) AS plots_count
                                        FROM world_plots WHERE status = 'active'
                                        GROUP BY country_iso) agg) ranked
                              ON ranked.country_iso = c.iso2
                       WHERE c.iso2 = %s""", (iso2.upper(),))
                row = cur.fetchone()
                if not row:
                    return None
                stats = dict(row)
                if stats["total_cents"] is None:
                    stats["total_cents"] = 0
                    stats["plots_count"] = 0
                return stats

    def get_world_country_cities(self, iso2: str, limit: int = 50) -> List[Dict]:
        """Cities of a country that have active plots, richest first:
        id, name, total_cents, plots_count, top_plot_id, top_plot_name,
        top_plot_total_cents."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT ci.id, ci.name, agg.total_cents, agg.plots_count,
                              top.plot_id AS top_plot_id, top.plot_name AS top_plot_name,
                              top.plot_total_cents AS top_plot_total_cents
                       FROM (SELECT city_id, SUM(total_cents) AS total_cents,
                                    COUNT(*) AS plots_count
                             FROM world_plots
                             WHERE status = 'active' AND country_iso = %s
                               AND city_id IS NOT NULL
                             GROUP BY city_id) agg
                       JOIN world_cities ci ON ci.id = agg.city_id
                       LEFT JOIN (SELECT city_id, id AS plot_id, name AS plot_name,
                                         total_cents AS plot_total_cents
                                  FROM (SELECT city_id, id, name, total_cents,
                                               row_number() OVER (PARTITION BY city_id
                                                                  ORDER BY total_cents DESC, id) AS rn
                                        FROM world_plots
                                        WHERE status = 'active' AND country_iso = %s
                                          AND city_id IS NOT NULL) ranked
                                  WHERE rn = 1) top
                              ON top.city_id = ci.id
                       ORDER BY agg.total_cents DESC, ci.id LIMIT %s""",
                    (iso2.upper(), iso2.upper(), limit))
                return [dict(r) for r in cur.fetchall()]

    def get_world_pulse(self, limit: int = 30) -> List[Dict]:
        """Recent activity feed, newest first. Rows: type ('plant' when the
        payment is the plot's first, 'topup' otherwise, or 'promotion'),
        name, country_iso, amount_cents, at."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT * FROM (
                           SELECT CASE WHEN pay.rn = 1 THEN 'plant' ELSE 'topup' END AS type,
                                  p.name, p.country_iso, pay.amount_cents,
                                  pay.created_at AS at
                           FROM (SELECT id, plot_id, amount_cents, created_at,
                                        row_number() OVER (PARTITION BY plot_id
                                                           ORDER BY created_at, id) AS rn
                                 FROM world_payments) pay
                           JOIN world_plots p ON p.id = pay.plot_id
                           WHERE p.status = 'active'
                           UNION ALL
                           SELECT 'promotion' AS type,
                                  COALESCE(pl.name, pr.label) AS name,
                                  COALESCE(pr.country_iso, pl.country_iso) AS country_iso,
                                  pr.amount_cents, pr.created_at AS at
                           FROM world_promotions pr
                           LEFT JOIN world_plots pl ON pl.id = pr.plot_id
                           WHERE pr.status = 'active' AND pr.kind = 'featured'
                       ) events ORDER BY at DESC LIMIT %s""", (limit,))
                return [dict(r) for r in cur.fetchall()]

    def create_world_promotion(self, promo: Dict[str, Any]) -> Dict:
        """Insert a promotion. Required: kind ('featured'|'sponsor'), ends_at.
        Optional: plot_id, user_id, label, url, logo_url, country_iso
        (None = global), starts_at, amount_cents, stripe_session_id, status.
        stripe_session_id UNIQUE gives webhook idempotency: duplicates return
        {'id': existing_id, 'already_processed': True}."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """INSERT INTO world_promotions
                       (kind, plot_id, user_id, label, url, logo_url, country_iso,
                        starts_at, ends_at, amount_cents, stripe_session_id, status)
                       VALUES (%s, %s, %s, %s, %s, %s, %s,
                               COALESCE(%s, NOW()), %s, %s, %s, %s)
                       ON CONFLICT (stripe_session_id) DO NOTHING
                       RETURNING id""",
                    (promo["kind"], promo.get("plot_id"), promo.get("user_id"),
                     promo.get("label"), promo.get("url"), promo.get("logo_url"),
                     (promo.get("country_iso") or None) and promo["country_iso"].upper(),
                     self._world_ts(promo.get("starts_at")),
                     self._world_ts(promo["ends_at"]),
                     promo.get("amount_cents", 0), promo.get("stripe_session_id"),
                     promo.get("status", "active")))
                row = cur.fetchone()
                if row:
                    return {"id": row[0], "already_processed": False}
                cur.execute(
                    "SELECT id FROM world_promotions WHERE stripe_session_id = %s",
                    (promo.get("stripe_session_id"),))
                existing = cur.fetchone()
                return {"id": existing[0] if existing else None,
                        "already_processed": True}

    def get_world_promotion(self, promo_id: int) -> Optional[Dict]:
        """Promotion row by id, or None."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM world_promotions WHERE id = %s",
                            (promo_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_world_promotion_by_session(self, stripe_session_id: str) -> Optional[Dict]:
        """Promotion row for a Stripe checkout session id, or None."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    "SELECT * FROM world_promotions WHERE stripe_session_id = %s",
                    (stripe_session_id,))
                row = cur.fetchone()
                return dict(row) if row else None

    def get_active_world_promotions(self, country_iso: Optional[str] = None,
                                    include_global: bool = True) -> List[Dict]:
        """Currently-running promotions (status active, inside their window),
        joined with plot name/logo for featured ones. country_iso=None returns
        the global pool only; a country returns its pool, plus the global pool
        when include_global is True."""
        params: list = []
        if country_iso:
            scope = "(pr.country_iso = %s" + (" OR pr.country_iso IS NULL)" if include_global else ")")
            params.append(country_iso.upper())
        else:
            scope = "pr.country_iso IS NULL"
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    f"""SELECT pr.*, pl.name AS plot_name, pl.logo_url AS plot_logo_url
                        FROM world_promotions pr
                        LEFT JOIN world_plots pl ON pl.id = pr.plot_id
                        WHERE pr.status = 'active'
                          AND pr.starts_at <= NOW()
                          AND pr.ends_at > NOW()
                          AND {scope}
                        ORDER BY pr.ends_at ASC""", params)
                return [dict(r) for r in cur.fetchall()]

    def count_active_featured(self, country_iso: Optional[str]) -> int:
        """How many 'featured' promotions are currently active in a country's
        pool (None = the global pool, which counts separately). Used to
        enforce MAX_ACTIVE_FEATURED_PER_COUNTRY at checkout time."""
        iso = country_iso.upper() if country_iso else None
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """SELECT COUNT(*) FROM world_promotions
                       WHERE kind = 'featured' AND status = 'active'
                         AND ends_at > NOW()
                         AND ((country_iso IS NULL AND %s::text IS NULL)
                              OR country_iso = %s)""", (iso, iso))
                return cur.fetchone()[0]

    def expire_world_promotions(self) -> int:
        """Hygiene: flip status to 'expired' on active promotions whose window
        has passed (queries already filter on ends_at). Returns rows changed."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """UPDATE world_promotions SET status = 'expired'
                       WHERE status = 'active' AND ends_at <= NOW()""")
                return cur.rowcount

    def revoke_world_promotion(self, promo_id: int) -> bool:
        """Admin removal: set status 'revoked'. Returns True when a row changed."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE world_promotions SET status = 'revoked' WHERE id = %s",
                    (promo_id,))
                return cur.rowcount > 0

    def increment_world_plot_metric(self, plot_id: int, metric: str) -> bool:
        """Atomically increment views_count ('view') or outbound_clicks ('click') on a plot."""
        col = {"view": "views_count", "click": "outbound_clicks"}.get(metric)
        if not col:
            raise ValueError(f"Unsupported plot metric: {metric!r}")
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"UPDATE world_plots SET {col} = {col} + 1 WHERE id = %s",
                    (plot_id,))
                return cur.rowcount > 0

    def increment_world_promotion_metric(self, promo_id: int, metric: str) -> bool:
        """Atomically increment impressions_count ('view') or clicks_count ('click') on a promotion."""
        col = {"view": "impressions_count", "click": "clicks_count"}.get(metric)
        if not col:
            raise ValueError(f"Unsupported promotion metric: {metric!r}")
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"UPDATE world_promotions SET {col} = {col} + 1 WHERE id = %s",
                    (promo_id,))
                return cur.rowcount > 0

    def list_world_promotions(self, limit: int = 100) -> List[Dict]:
        """Active and recent promotions/sponsors across all pools for admin inspection."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT pr.*, pl.name AS plot_name, pl.logo_url AS plot_logo_url
                       FROM world_promotions pr
                       LEFT JOIN world_plots pl ON pl.id = pr.plot_id
                       ORDER BY pr.created_at DESC, pr.id DESC
                       LIMIT %s""", (int(limit),))
                return [dict(r) for r in cur.fetchall()]

    def get_world_plots_for_user(self, user_id: int) -> List[Dict]:
        """All plots owned by a user (any status), newest first, with
        country_name and city_name attached."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT p.*, wc.name AS country_name, ci.name AS city_name
                       FROM world_plots p
                       JOIN world_countries wc ON wc.iso2 = p.country_iso
                       LEFT JOIN world_cities ci ON ci.id = p.city_id
                       WHERE p.user_id = %s
                       ORDER BY p.created_at DESC, p.id DESC""", (user_id,))
                out = [dict(r) for r in cur.fetchall()]
                for r in out:
                    r["founding"] = bool(r.get("founding"))
                return out

    def get_world_promotions_for_user(self, user_id: int) -> List[Dict]:
        """A user's promotions (any status), newest first, with plot names."""
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(
                    """SELECT pr.*, pl.name AS plot_name
                       FROM world_promotions pr
                       LEFT JOIN world_plots pl ON pl.id = pr.plot_id
                       WHERE pr.user_id = %s
                       ORDER BY pr.created_at DESC, pr.id DESC""", (user_id,))
                return [dict(r) for r in cur.fetchall()]

    # ---- audience: platform reach (cached) + live presence -----------------
    # See world_audience.py for the policy these five methods serve. The short
    # version: reach is fetched on a schedule and only ever READ from here, and
    # presence is two columns of anonymous, short-lived rows.
    # Schema: supabase/migrations/20260912090000_world_audience.sql

    def save_world_audience(self, payload: Dict[str, Any]) -> None:
        """Replace the single cached reach row. Only ever called with a payload
        that came back from a SUCCESSFUL Vercel read — a failed fetch leaves the
        previous row alone, because a real old number beats no number."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """INSERT INTO world_audience_cache
                       (id, visitors_30d, pageviews_30d, countries_count,
                        countries_capped, top_countries, window_days, source,
                        measured_at, updated_at)
                       VALUES (1, %s, %s, %s, %s, %s::jsonb, %s, %s, %s, NOW())
                       ON CONFLICT (id) DO UPDATE SET
                           visitors_30d = EXCLUDED.visitors_30d,
                           pageviews_30d = EXCLUDED.pageviews_30d,
                           countries_count = EXCLUDED.countries_count,
                           countries_capped = EXCLUDED.countries_capped,
                           top_countries = EXCLUDED.top_countries,
                           window_days = EXCLUDED.window_days,
                           source = EXCLUDED.source,
                           measured_at = EXCLUDED.measured_at,
                           updated_at = NOW()""",
                    (payload.get("visitors_30d"), payload.get("pageviews_30d"),
                     payload.get("countries_count"),
                     bool(payload.get("countries_capped")),
                     json.dumps(payload.get("top_countries") or []),
                     payload.get("window_days"), payload.get("source"),
                     payload.get("measured_at")))

    def get_world_audience(self) -> Optional[Dict]:
        """The cached reach row, or None when nothing has ever been measured.

        None is not zero. The endpoint turns it into null traffic fields and the
        UI omits the line entirely.
        """
        with self.get_connection() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("SELECT * FROM world_audience_cache WHERE id = 1")
                row = cur.fetchone()
                if not row:
                    return None
                out = dict(row)
                out["countries_capped"] = bool(out.get("countries_capped"))
                # jsonb comes back already decoded; the guard is for a column
                # that predates the cast, never for inventing a value.
                value = out.get("top_countries")
                if isinstance(value, str):
                    try:
                        value = json.loads(value)
                    except (TypeError, ValueError):
                        value = []
                out["top_countries"] = value if isinstance(value, list) else []
                return out

    def record_world_presence(self, session_id: str) -> None:
        """One heartbeat. Upsert on the id, so a returning session moves its own
        row rather than adding one — which is what makes the count DISTINCT
        sessions rather than distinct requests."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """INSERT INTO world_presence (session_id, last_seen)
                       VALUES (%s, NOW())
                       ON CONFLICT (session_id) DO UPDATE SET last_seen = NOW()""",
                    (session_id,))

    def count_world_presence(self, window_seconds: int = 60) -> int:
        """Distinct sessions that beat inside the window. Stale rows are excluded
        by the WHERE clause whether or not they have been pruned yet, so the
        figure never depends on when the last prune ran."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """SELECT COUNT(*) FROM world_presence
                       WHERE last_seen > NOW() - make_interval(secs => %s)""",
                    (int(window_seconds),))
                return cur.fetchone()[0]

    def prune_world_presence(self, older_than_seconds: int = 300) -> int:
        """Delete heartbeats older than the cutoff. Returns rows removed."""
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """DELETE FROM world_presence
                       WHERE last_seen <= NOW() - make_interval(secs => %s)""",
                    (int(older_than_seconds),))
                return cur.rowcount
