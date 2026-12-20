"""
Tests for World 7d/30d per-plot daily analytics (`world_analytics.py`) and
Terminal Watchlist Alerts (`terminal_alerts.py`).

Run:
    python -m pytest test_world_analytics_and_alerts.py
"""

from datetime import date, datetime, timedelta, timezone
import json
import socket
from types import SimpleNamespace

import pytest

from database import Database
import terminal_alerts
from terminal_alerts import (
    dispatch_terminal_alerts,
    ensure_terminal_alert_tables,
    subscribe_terminal_alert,
    unsubscribe_terminal_alert,
    validate_webhook_url,
)
from world_analytics import (
    _is_postgres,
    ensure_world_analytics_tables,
    get_plot_analytics_summary,
    record_daily_plot_metric,
)


@pytest.fixture
def db(tmp_path):
    return Database(str(tmp_path / "analytics_alerts_test.db"))


def _seed_company(db: Database, company_id: int, name: str, slug: str, batch: str = "W25") -> None:
    db.insert_company(
        {
            "id": company_id,
            "name": name,
            "slug": slug,
            "batch": batch,
            "industry": "B2B",
            "is_hiring": True,
        }
    )


def _insert_change(
    db: Database,
    company_id: int,
    change_type: str,
    old_value: str,
    new_value: str,
    changed_at: datetime,
    field_name: str = "is_hiring",
) -> None:
    ts = changed_at.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    with db.get_connection() as conn:
        conn.execute(
            """
            INSERT INTO company_changes
                (company_id, change_type, field_name, old_value, new_value, changed_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (company_id, change_type, field_name, old_value, new_value, ts),
        )


# ---------------------------------------------------------------------------
# World Analytics tests
# ---------------------------------------------------------------------------


def test_world_analytics_tables_idempotent_and_db_detection(db):
    ensure_world_analytics_tables(db)
    ensure_world_analytics_tables(db)
    assert _is_postgres(db) is False
    assert _is_postgres(SimpleNamespace(database_url="postgres://x")) is True
    assert _is_postgres(SimpleNamespace(pool=object())) is True


def test_world_analytics_rollups_and_zero_filled_series(db):
    anchor = date(2026, 12, 20)

    # Out-of-window day (8 days before anchor, outside 7d window, inside 30d window)
    record_daily_plot_metric(db, 42, "view", day=anchor - timedelta(days=10))
    record_daily_plot_metric(db, 42, "impression", day=anchor - timedelta(days=10))

    # Inside 7d window with deliberate gaps
    d_minus_5 = anchor - timedelta(days=5)
    d_minus_2 = anchor - timedelta(days=2)
    record_daily_plot_metric(db, 42, "impression", day=d_minus_5)
    record_daily_plot_metric(db, 42, "impression", day=d_minus_5)
    record_daily_plot_metric(db, 42, "view", day=d_minus_5)
    record_daily_plot_metric(db, 42, "view", day=d_minus_2)
    record_daily_plot_metric(db, 42, "view", day=d_minus_2)
    record_daily_plot_metric(db, 42, "click", day=d_minus_2)
    record_daily_plot_metric(db, 42, "impression", day=anchor)
    record_daily_plot_metric(db, 42, "view", day=anchor)

    # Another plot should not pollute plot 42
    record_daily_plot_metric(db, 99, "click", day=anchor)

    summary_7d = get_plot_analytics_summary(db, 42, days=7, end_day=anchor)
    assert summary_7d["plot_id"] == 42
    assert summary_7d["days"] == 7
    assert len(summary_7d["daily"]) == 7
    assert [row["day"] for row in summary_7d["daily"]] == [
        (anchor - timedelta(days=6 - i)).isoformat() for i in range(7)
    ]
    assert summary_7d["impressions_period"] == 3
    assert summary_7d["views_period"] == 4
    assert summary_7d["clicks_period"] == 1
    assert summary_7d["ctr_period"] == 25.0

    # Zero-filled day check
    gap_day = summary_7d["daily"][0]
    assert gap_day == {"day": (anchor - timedelta(days=6)).isoformat(), "views": 0, "clicks": 0, "impressions": 0}

    # 30d window includes the day 10 days back
    summary_30d = get_plot_analytics_summary(db, 42, days=30, end_day=anchor)
    assert len(summary_30d["daily"]) == 30
    assert summary_30d["views_period"] == 5
    assert summary_30d["impressions_period"] == 4
    assert summary_30d["clicks_period"] == 1
    assert summary_30d["ctr_period"] == 20.0


def test_world_analytics_empty_plot_and_validation(db):
    summary = get_plot_analytics_summary(db, 777, days=7)
    assert summary["views_period"] == 0
    assert summary["clicks_period"] == 0
    assert summary["impressions_period"] == 0
    assert summary["ctr_period"] == 0.0
    assert len(summary["daily"]) == 7

    with pytest.raises(ValueError):
        record_daily_plot_metric(db, 1, "hover")
    with pytest.raises(ValueError):
        record_daily_plot_metric(db, 0, "view")
    with pytest.raises(ValueError):
        get_plot_analytics_summary(db, 1, days=0)


# ---------------------------------------------------------------------------
# Terminal Watchlist Alerts tests
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "bad_url",
    [
        "http://hooks.slack.com/services/T00/B00/XXX",
        "https://localhost/hook",
        "https://sub.localhost/hook",
        "https://myservice.local/hook",
        "https://metadata.google.internal/computeMetadata/v1/",
        "https://127.0.0.1/hook",
        "https://10.0.0.5/hook",
        "https://172.16.0.1/hook",
        "https://192.168.1.10/hook",
        "https://169.254.169.254/latest/meta-data/",
        "https://0.0.0.0/hook",
        "https://[::1]/hook",
        "https://[::ffff:127.0.0.1]/hook",
        "https://user:pass@hooks.slack.com/services/T00/B00/XXX",
        "https://hooks.slack.com/bad\nheader",
    ],
)
def test_ssrf_webhook_guard_rejects_unsafe_urls(bad_url):
    with pytest.raises(ValueError):
        validate_webhook_url(bad_url)


def test_ssrf_webhook_guard_rejects_dns_resolving_to_private_ip(monkeypatch):
    def fake_getaddrinfo(host, port, type=0):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", port))]

    monkeypatch.setattr(terminal_alerts.socket, "getaddrinfo", fake_getaddrinfo)
    with pytest.raises(ValueError, match="private, loopback"):
        validate_webhook_url("https://rebind.example.com/webhook")


def test_subscribe_validation_and_unsubscribe(db):
    ensure_terminal_alert_tables(db)
    ensure_terminal_alert_tables(db)

    with pytest.raises(ValueError):
        subscribe_terminal_alert(db, email=None, webhook_url=None, company_ids=[1])

    with pytest.raises(ValueError):
        subscribe_terminal_alert(db, email="not-an-email", company_ids=[1])

    with pytest.raises(ValueError):
        subscribe_terminal_alert(db, email="a@b.com", company_ids=[])

    with pytest.raises(ValueError):
        subscribe_terminal_alert(db, email="a@b.com", company_ids=list(range(1, 52)))

    with pytest.raises(ValueError):
        subscribe_terminal_alert(db, email="a@b.com", company_ids=[True])  # type: ignore[list-item]

    with pytest.raises(ValueError):
        subscribe_terminal_alert(db, webhook_url="https://127.0.0.1/hook", company_ids=[1])

    sub = subscribe_terminal_alert(
        db,
        email="Founder@Example.com ",
        webhook_url="https://hooks.slack.com/services/T00/B00/XXX",
        company_ids=[10, 20, 10],
    )
    assert sub["id"] > 0
    assert sub["email"] == "founder@example.com"
    assert sub["webhook_url"] == "https://hooks.slack.com/services/T00/B00/XXX"
    assert sub["company_ids"] == [10, 20]
    assert sub["active"] is True
    assert len(sub["unsubscribe_token"]) >= 20

    assert unsubscribe_terminal_alert(db, sub["unsubscribe_token"]) is True
    assert unsubscribe_terminal_alert(db, sub["unsubscribe_token"]) is False
    assert unsubscribe_terminal_alert(db, "nonexistent-token") is False


def test_dispatch_terminal_alerts_filters_and_updates_cursor(db, monkeypatch):
    _seed_company(db, 101, "Alpha AI", "alpha-ai", batch="W25")
    _seed_company(db, 102, "Beta Bio", "beta-bio", batch="S24")
    _seed_company(db, 103, "Gamma Cloud", "gamma-cloud", batch="W24")

    now = datetime.now(timezone.utc)
    # Relevant recent change (2h ago)
    _insert_change(db, 101, "hiring_started", "0", "1", now - timedelta(hours=2))
    # Too old for first-time 24h cutoff (30h ago)
    _insert_change(db, 102, "team_size", "5", "9", now - timedelta(hours=30), field_name="team_size")
    # Unwatched company recent change (1h ago)
    _insert_change(db, 103, "hiring_started", "0", "1", now - timedelta(hours=1))

    sub_both = subscribe_terminal_alert(
        db,
        email="ops@alpha.ai",
        webhook_url="https://hooks.slack.com/services/T1/B1/SEC",
        company_ids=[101, 102],
    )
    sub_unsub = subscribe_terminal_alert(
        db,
        email="muted@gamma.io",
        company_ids=[103],
    )
    assert unsubscribe_terminal_alert(db, sub_unsub["unsubscribe_token"]) is True

    sent_emails = []
    sent_webhooks = []

    def fake_email_sender(to_email, changes, unsubscribe_token):
        sent_emails.append((to_email, changes, unsubscribe_token))
        return True

    def fake_post(url, json=None, timeout=None, allow_redirects=None):
        sent_webhooks.append((url, json, timeout, allow_redirects))
        return SimpleNamespace(status_code=200)

    monkeypatch.setattr(terminal_alerts.requests, "post", fake_post)

    res1 = dispatch_terminal_alerts(db, email_sender=fake_email_sender)
    assert res1 == {
        "checked": 1,
        "notified_email": 1,
        "notified_webhook": 1,
        "errors": [],
    }
    assert len(sent_emails) == 1
    assert sent_emails[0][0] == "ops@alpha.ai"
    assert [c["company_id"] for c in sent_emails[0][1]] == [101]
    assert sent_emails[0][2] == sub_both["unsubscribe_token"]

    assert len(sent_webhooks) == 1
    wh_url, wh_payload, wh_timeout, wh_redirects = sent_webhooks[0]
    assert wh_url == "https://hooks.slack.com/services/T1/B1/SEC"
    assert wh_redirects is False
    assert wh_timeout == 10
    assert "Alpha AI" in wh_payload["text"]
    assert len(wh_payload["changes"]) == 1
    assert wh_payload["changes"][0]["company_id"] == 101

    # Immediate second dispatch should not re-notify for the already-sent change
    res2 = dispatch_terminal_alerts(db, email_sender=fake_email_sender)
    assert res2 == {
        "checked": 1,
        "notified_email": 0,
        "notified_webhook": 0,
        "errors": [],
    }
    assert len(sent_emails) == 1
    assert len(sent_webhooks) == 1

    # Add a fresh change strictly after last_notified_at -> should trigger again
    _insert_change(db, 102, "team_size", "9", "14", datetime.now(timezone.utc) + timedelta(seconds=2), field_name="team_size")
    res3 = dispatch_terminal_alerts(db, email_sender=fake_email_sender)
    assert res3["notified_email"] == 1
    assert res3["notified_webhook"] == 1
    assert len(sent_emails) == 2
    assert [c["company_id"] for c in sent_emails[1][1]] == [102]


def test_dispatch_handles_webhook_failure_and_db_ssrf_row(db, monkeypatch):
    _seed_company(db, 201, "Delta Labs", "delta-labs")
    now = datetime.now(timezone.utc)
    _insert_change(db, 201, "hiring_started", "0", "1", now - timedelta(minutes=10))

    subscribe_terminal_alert(
        db,
        webhook_url="https://hooks.slack.com/services/T2/B2/FAIL",
        company_ids=[201],
    )

    # Inject a private URL directly into DB to verify dispatch-time SSRF guard too
    ensure_terminal_alert_tables(db)
    with db.get_connection() as conn:
        conn.execute(
            """
            INSERT INTO terminal_alert_subscriptions
                (webhook_url, company_ids_json, active, unsubscribe_token)
            VALUES (?, ?, 1, ?)
            """,
            ("https://169.254.169.254/latest", json.dumps([201]), "direct-ssrf-token"),
        )

    def fake_post(url, json=None, timeout=None, allow_redirects=None):
        return SimpleNamespace(status_code=500)

    monkeypatch.setattr(terminal_alerts.requests, "post", fake_post)

    res = dispatch_terminal_alerts(db)
    assert res["checked"] == 2
    assert res["notified_email"] == 0
    assert res["notified_webhook"] == 0
    assert len(res["errors"]) == 2
    assert any("HTTP 500" in err for err in res["errors"])
    assert any("private, loopback" in err for err in res["errors"])
