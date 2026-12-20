-- ExploreYC World: plot and promotion analytics (views, impressions, outbound clicks).
--
-- Additive and idempotent; mirrored inline in backend/database.py for local
-- SQLite and in backend/migrate_world.py for Railway pre-deploy.

ALTER TABLE world_plots
    ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS outbound_clicks INTEGER NOT NULL DEFAULT 0;

ALTER TABLE world_promotions
    ADD COLUMN IF NOT EXISTS impressions_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS clicks_count INTEGER NOT NULL DEFAULT 0;
