"""Idempotent additive World schema helper (uses DIRECT_DATABASE_URL when available)."""
import logging
import os
from contextlib import closing

logger = logging.getLogger(__name__)


def migrate():
    url = os.environ.get("DIRECT_DATABASE_URL") or os.environ.get("DATABASE_URL")
    if not url:
        return  # SQLite installs columns through Database.init_db
    import psycopg2
    with closing(psycopg2.connect(url, connect_timeout=10)) as conn:
        with conn, conn.cursor() as cur:
            needed = [
                ("world_plots", "founding", "BOOLEAN NOT NULL DEFAULT FALSE"),
                ("world_plots", "views_count", "INTEGER NOT NULL DEFAULT 0"),
                ("world_plots", "outbound_clicks", "INTEGER NOT NULL DEFAULT 0"),
                ("world_promotions", "impressions_count", "INTEGER NOT NULL DEFAULT 0"),
                ("world_promotions", "clicks_count", "INTEGER NOT NULL DEFAULT 0"),
            ]
            missing = []
            for table, col, ddl in needed:
                cur.execute(
                    """
                    SELECT EXISTS (
                        SELECT 1 FROM information_schema.columns
                        WHERE table_schema='public' AND table_name=%s AND column_name=%s
                    )
                    """,
                    (table, col),
                )
                if not cur.fetchone()[0]:
                    missing.append((table, col, ddl))

            if not missing:
                return

            for table, col, ddl in missing:
                cur.execute(f"ALTER TABLE public.{table} ADD COLUMN IF NOT EXISTS {col} {ddl}")
                if table == "world_plots" and col == "founding":
                    cur.execute(
                        """CREATE UNIQUE INDEX IF NOT EXISTS uq_world_plots_founding_user
                           ON public.world_plots (user_id) WHERE founding"""
                    )
                    cur.execute(
                        """CREATE INDEX IF NOT EXISTS idx_world_plots_founding
                           ON public.world_plots (founding) WHERE founding"""
                    )


if __name__ == "__main__":
    try:
        migrate()
    except Exception as exc:
        logger.warning("migrate_world skipped: %s", exc)
