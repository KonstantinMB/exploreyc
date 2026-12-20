"""
ExploreYC World — 7d/30d per-plot daily analytics rollups.

Stores daily counters (`views`, `clicks`, `impressions`) per `plot_id` in
`world_plot_daily_metrics` on both SQLite (local dev/tests) and PostgreSQL
(Supabase production), and returns zero-filled contiguous time-series windows
for the owner analytics card.
"""

from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

_METRIC_COLUMNS = {
    "view": "views",
    "click": "clicks",
    "impression": "impressions",
}

_MAX_WINDOW_DAYS = 90


@contextmanager
def _db_connection(db: Any):
    """Yield a DB connection whether `db` is a Database wrapper or raw connection."""
    if hasattr(db, "get_connection"):
        with db.get_connection() as conn:
            yield conn
    else:
        yield db


def _is_postgres(db: Any, conn: Any = None) -> bool:
    """Detect PostgreSQL (`psycopg2` / `DatabasePostgres`) vs SQLite (`Database`)."""
    if hasattr(db, "pool") or hasattr(db, "database_url"):
        return True
    if conn is not None:
        mod = type(conn).__module__
        if "psycopg" in mod:
            return True
        if mod.startswith("sqlite3"):
            return False
    return False


def _day_to_iso(value: Any) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return str(value)[:10]


def ensure_world_analytics_tables(db: Any) -> None:
    """Idempotently create `world_plot_daily_metrics` for SQLite or PostgreSQL."""
    with _db_connection(db) as conn:
        is_pg = _is_postgres(db, conn)
        if is_pg:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS world_plot_daily_metrics (
                        plot_id BIGINT NOT NULL,
                        day DATE NOT NULL DEFAULT CURRENT_DATE,
                        views INTEGER NOT NULL DEFAULT 0,
                        clicks INTEGER NOT NULL DEFAULT 0,
                        impressions INTEGER NOT NULL DEFAULT 0,
                        PRIMARY KEY (plot_id, day)
                    )
                    """
                )
                cur.execute(
                    """
                    CREATE INDEX IF NOT EXISTS idx_world_plot_daily_metrics_day
                        ON world_plot_daily_metrics (day)
                    """
                )
        else:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS world_plot_daily_metrics (
                    plot_id INTEGER NOT NULL,
                    day TEXT NOT NULL DEFAULT (DATE('now')),
                    views INTEGER NOT NULL DEFAULT 0,
                    clicks INTEGER NOT NULL DEFAULT 0,
                    impressions INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (plot_id, day)
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_world_plot_daily_metrics_day
                    ON world_plot_daily_metrics (day)
                """
            )


def record_daily_plot_metric(
    db: Any,
    plot_id: int,
    metric: str,
    day: Optional[date] = None,
) -> None:
    """Increment today's (or `day`'s) counter for `'view' | 'click' | 'impression'`."""
    col = _METRIC_COLUMNS.get(metric)
    if not col:
        raise ValueError(
            f"Unsupported plot metric: {metric!r} (expected one of {sorted(_METRIC_COLUMNS)})"
        )
    pid = int(plot_id)
    if pid <= 0:
        raise ValueError("plot_id must be a positive integer")

    target_day = (day or datetime.now(timezone.utc).date()).isoformat()
    ensure_world_analytics_tables(db)

    with _db_connection(db) as conn:
        is_pg = _is_postgres(db, conn)
        if is_pg:
            with conn.cursor() as cur:
                cur.execute(
                    f"""
                    INSERT INTO world_plot_daily_metrics (plot_id, day, {col})
                    VALUES (%s, %s, 1)
                    ON CONFLICT (plot_id, day) DO UPDATE
                        SET {col} = world_plot_daily_metrics.{col} + 1
                    """,
                    (pid, target_day),
                )
        else:
            conn.execute(
                f"""
                INSERT INTO world_plot_daily_metrics (plot_id, day, {col})
                VALUES (?, ?, 1)
                ON CONFLICT (plot_id, day) DO UPDATE
                    SET {col} = world_plot_daily_metrics.{col} + 1
                """,
                (pid, target_day),
            )


def get_plot_analytics_summary(
    db: Any,
    plot_id: int,
    days: int = 7,
    end_day: Optional[date] = None,
) -> Dict[str, Any]:
    """Return period totals, CTR, and a contiguous zero-filled daily series."""
    pid = int(plot_id)
    if pid <= 0:
        raise ValueError("plot_id must be a positive integer")
    window = int(days)
    if window < 1:
        raise ValueError("days must be >= 1")
    window = min(window, _MAX_WINDOW_DAYS)

    last_day = end_day or datetime.now(timezone.utc).date()
    first_day = last_day - timedelta(days=window - 1)
    first_iso = first_day.isoformat()
    last_iso = last_day.isoformat()

    ensure_world_analytics_tables(db)

    by_day: Dict[str, Dict[str, int]] = {}
    with _db_connection(db) as conn:
        is_pg = _is_postgres(db, conn)
        if is_pg:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT day, views, clicks, impressions
                    FROM world_plot_daily_metrics
                    WHERE plot_id = %s AND day >= %s AND day <= %s
                    ORDER BY day ASC
                    """,
                    (pid, first_iso, last_iso),
                )
                rows = cur.fetchall()
            for row in rows:
                if isinstance(row, dict):
                    d_iso = _day_to_iso(row["day"])
                    by_day[d_iso] = {
                        "views": int(row["views"] or 0),
                        "clicks": int(row["clicks"] or 0),
                        "impressions": int(row["impressions"] or 0),
                    }
                else:
                    d_iso = _day_to_iso(row[0])
                    by_day[d_iso] = {
                        "views": int(row[1] or 0),
                        "clicks": int(row[2] or 0),
                        "impressions": int(row[3] or 0),
                    }
        else:
            rows = conn.execute(
                """
                SELECT day, views, clicks, impressions
                FROM world_plot_daily_metrics
                WHERE plot_id = ? AND day >= ? AND day <= ?
                ORDER BY day ASC
                """,
                (pid, first_iso, last_iso),
            ).fetchall()
            for row in rows:
                d_iso = _day_to_iso(row[0])
                by_day[d_iso] = {
                    "views": int(row[1] or 0),
                    "clicks": int(row[2] or 0),
                    "impressions": int(row[3] or 0),
                }

    daily: List[Dict[str, Any]] = []
    for offset in range(window):
        d_iso = (first_day + timedelta(days=offset)).isoformat()
        counts = by_day.get(d_iso)
        daily.append(
            {
                "day": d_iso,
                "views": counts["views"] if counts else 0,
                "clicks": counts["clicks"] if counts else 0,
                "impressions": counts["impressions"] if counts else 0,
            }
        )

    views_period = sum(item["views"] for item in daily)
    clicks_period = sum(item["clicks"] for item in daily)
    impressions_period = sum(item["impressions"] for item in daily)
    ctr_period = round((clicks_period / views_period) * 100.0, 2) if views_period > 0 else 0.0

    return {
        "plot_id": pid,
        "days": window,
        "views_period": views_period,
        "clicks_period": clicks_period,
        "impressions_period": impressions_period,
        "ctr_period": ctr_period,
        "daily": daily,
    }
