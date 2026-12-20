"""Orchestrates incremental multi-source sync.

For each registered adapter: read its cursor, fetch the delta, upsert rows
(existing insert_company handles dedup on id / (source, source_id)), record the
new cursor, and soft-remove upstream-removed rows. Embedding backfill + cache
refresh are triggered by the caller (cron endpoint) after run_sync.
"""

import logging

from ingestion import registry

logger = logging.getLogger(__name__)


def run_sync(db, sources=None, full=False):
    """Run the given sources (default: all registered). Returns per-source summary."""
    keys = sources if sources else list(registry.ADAPTERS.keys())
    results = {}
    for key in keys:
        adapter = registry.get_adapter(key)
        if adapter is None:
            results[key] = {"upserted": 0, "cursor": None, "status": "error",
                            "error": "unknown source"}
            continue
        try:
            cursor = db.get_sync_cursor(key)
            result = adapter.fetch(cursor, full=full)
            # Per-row resilience: a single bad row (e.g. an unexpected constraint
            # violation) is skipped and logged, never aborting the whole source or
            # losing the cursor progress.
            upserted, failed = 0, 0
            rows = list(result.rows)
            if rows and hasattr(db, "bulk_insert_companies"):
                chunk_size = 250
                for start in range(0, len(rows), chunk_size):
                    chunk = rows[start:start + chunk_size]
                    try:
                        db.bulk_insert_companies(chunk, batch_size=chunk_size)
                        upserted += len(chunk)
                    except Exception as chunk_err:  # noqa: BLE001 — isolate poison row within chunk
                        logger.warning("sync %s: bulk chunk failed (%s), falling back per-row", key, chunk_err)
                        for row in chunk:
                            try:
                                db.insert_company(row)
                                upserted += 1
                            except Exception as row_err:  # noqa: BLE001
                                failed += 1
                                logger.warning(
                                    "sync %s: skipped row source_id=%s slug=%s: %s",
                                    key, row.get("source_id"), row.get("slug"), row_err,
                                )
            else:
                for row in rows:
                    try:
                        db.insert_company(row)
                        upserted += 1
                    except Exception as row_err:  # noqa: BLE001
                        failed += 1
                        logger.warning(
                            "sync %s: skipped row source_id=%s slug=%s: %s",
                            key, row.get("source_id"), row.get("slug"), row_err,
                        )
            _soft_remove(db, key, result.removed_source_ids)
            db.save_sync_state(key, result.cursor, "ok", upserted)
            results[key] = {"upserted": upserted, "failed": failed,
                            "cursor": result.cursor, "status": "ok"}
            logger.info("sync %s: upserted %d, failed %d, cursor %s",
                        key, upserted, failed, result.cursor)
        except Exception as e:  # noqa: BLE001 — one bad source must not sink the rest
            db.save_sync_state(key, None, "error", 0, str(e))
            results[key] = {"upserted": 0, "cursor": None, "status": "error", "error": str(e)}
            logger.error("sync %s failed: %s", key, e)
    return results


def _soft_remove(db, source, source_ids):
    """Soft-delete rows whose upstream source record disappeared (never a hard delete)."""
    if not source_ids or not hasattr(db, "mark_companies_removed"):
        return
    try:
        db.mark_companies_removed(source, source_ids)
    except Exception as e:  # noqa: BLE001
        logger.warning("soft-remove for %s skipped: %s", source, e)


def refresh_founder_stats(db):
    """Recompute derived founder_stats (matview in PG, table in SQLite).

    Called at the end of a company sync so founder leaderboards reflect the latest
    funding/valuation/exit fields. The founder sync (founder_scraper_service.sync_founders)
    also refreshes this itself after upserting founders + edges. No-op if the founder
    tables aren't present yet (migration not applied).
    """
    if not hasattr(db, "refresh_founder_stats"):
        return 0
    try:
        return db.refresh_founder_stats()
    except Exception as e:  # noqa: BLE001
        logger.warning("refresh_founder_stats skipped: %s", e)
        return 0


def embed_missing(db, limit=2000):
    """Embed any rows (all sources) missing an embedding. No-op on SQLite."""
    if not hasattr(db, "get_companies_for_embedding"):
        return 0
    from embedding_service import get_embedding_service
    from idea_filter import get_search_text_for_embedding

    missing = db.get_companies_for_embedding(only_missing=True, limit=limit)
    if not missing:
        return 0
    svc = get_embedding_service()
    texts = [get_search_text_for_embedding(db.build_company_embedding_text(c)) for c in missing]
    vectors = svc.generate_embeddings_batch(texts)
    return db.update_company_embeddings_batch([(c["id"], v) for c, v in zip(missing, vectors)])
