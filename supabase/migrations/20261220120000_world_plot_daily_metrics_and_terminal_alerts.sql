-- ExploreYC World 7d/30d per-plot daily analytics + Terminal Watchlist Alerts.
--
-- Additive and idempotent. Mirrored for local SQLite and Postgres in
-- backend/world_analytics.py and backend/terminal_alerts.py.

CREATE TABLE IF NOT EXISTS world_plot_daily_metrics (
    plot_id BIGINT NOT NULL,
    day DATE NOT NULL DEFAULT CURRENT_DATE,
    views INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (plot_id, day)
);

CREATE INDEX IF NOT EXISTS idx_world_plot_daily_metrics_day
    ON world_plot_daily_metrics (day);

CREATE TABLE IF NOT EXISTS terminal_alert_subscriptions (
    id SERIAL PRIMARY KEY,
    email TEXT,
    webhook_url TEXT,
    company_ids_json TEXT NOT NULL DEFAULT '[]',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    unsubscribe_token TEXT NOT NULL UNIQUE,
    last_notified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_terminal_alert_subscriptions_active
    ON terminal_alert_subscriptions (active)
    WHERE active = TRUE;
