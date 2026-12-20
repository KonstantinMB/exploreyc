"""Railway pre-deploy step for additive World schema migrations."""
import os
from contextlib import closing


def migrate():
    url = os.environ.get("DATABASE_URL")
    if not url:
        return  # SQLite installs the column through Database.init_db
    import psycopg2
    with closing(psycopg2.connect(url, connect_timeout=10)) as conn:
        with conn, conn.cursor() as cur:
            cur.execute("SET LOCAL lock_timeout = '5s'")
            cur.execute("SELECT user_id FROM public.world_plots LIMIT 0")
            cur.execute("""
                SELECT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='world_plots'
                  AND column_name='founding' AND data_type='boolean')
            """)
            if not cur.fetchone()[0]:
                cur.execute("ALTER TABLE public.world_plots ADD COLUMN founding BOOLEAN NOT NULL DEFAULT FALSE")
            cur.execute("""CREATE UNIQUE INDEX IF NOT EXISTS uq_world_plots_founding_user
                           ON public.world_plots (user_id) WHERE founding""")
            cur.execute("""CREATE INDEX IF NOT EXISTS idx_world_plots_founding
                           ON public.world_plots (founding) WHERE founding""")
            cur.execute("SELECT founding FROM public.world_plots LIMIT 0")

            # Analytics columns (views, impressions, outbound clicks)
            for table, col in (
                ("world_plots", "views_count"),
                ("world_plots", "outbound_clicks"),
                ("world_promotions", "impressions_count"),
                ("world_promotions", "clicks_count"),
            ):
                cur.execute("""
                    SELECT EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema='public' AND table_name=%s AND column_name=%s)
                """, (table, col))
                if not cur.fetchone()[0]:
                    cur.execute(
                        f"ALTER TABLE public.{table} ADD COLUMN {col} INTEGER NOT NULL DEFAULT 0"
                    )
            cur.execute("SELECT views_count, outbound_clicks FROM public.world_plots LIMIT 0")
            cur.execute("SELECT impressions_count, clicks_count FROM public.world_promotions LIMIT 0")


if __name__ == "__main__":
    migrate()
