"""Security hardening & Supabase RLS lockdown regression tests."""

from pathlib import Path
from fastapi.testclient import TestClient

from database import Database
import main as app_main


def test_sensitive_admin_and_subscription_routes_require_auth(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "sec.db"))
    monkeypatch.setattr(app_main, "db", db)
    client = TestClient(app_main.app)

    assert client.post("/api/scrape", json={"source": "yc"}).status_code == 401
    assert client.get("/api/scrape/status/1").status_code == 401
    assert client.post("/api/hiring/upload-from-browser", json={"companies": [{"id": 1}], "jobs": []}).status_code == 401
    assert client.get("/api/subscription/victim@example.com").status_code == 401
    assert client.put("/api/subscription/victim@example.com/preferences", json={"daily": False}).status_code == 401


def test_logo_proxy_blocks_ssrf_and_domain_substring_bypass():
    client = TestClient(app_main.app)

    assert client.get("/api/logo-proxy", params={"url": "http://ycombinator.com/logo.png"}).status_code == 400
    assert client.get("/api/logo-proxy", params={"url": "https://yc.co.attacker.com/evil.png"}).status_code == 400
    assert client.get("/api/logo-proxy", params={"url": "https://user@yc.co/evil.png"}).status_code == 400
    assert client.get("/api/logo-proxy", params={"url": "https://yc.co:8443/evil.png"}).status_code == 400


def test_admin_login_rate_limits_bruteforce(monkeypatch):
    monkeypatch.setenv("ADMIN_USERNAME", "admin")
    monkeypatch.setenv("ADMIN_PASSWORD", "strong-secret-password")
    app_main.admin_auth_limiter.requests.clear()
    client = TestClient(app_main.app)

    for _ in range(10):
        resp = client.post("/api/admin/login", json={"username": "admin", "password": "wrong"})
        assert resp.status_code == 401

    blocked = client.post("/api/admin/login", json={"username": "admin", "password": "wrong"})
    assert blocked.status_code == 429


def test_rls_lockdown_migration_covers_all_sensitive_tables():
    sql = (
        Path(__file__).resolve().parents[1]
        / "supabase/migrations/20261220140000_enable_rls_lockdown.sql"
    ).read_text()

    for tbl in (
        "api_keys",
        "api_sessions",
        "api_usage",
        "api_users",
        "email_subscriptions",
        "terminal_alert_subscriptions",
        "world_payments",
        "world_promotions",
        "world_plots",
        "world_plot_daily_metrics",
        "companies",
        "hiring_jobs",
    ):
        assert f"'{tbl}'" in sql
    assert "ENABLE ROW LEVEL SECURITY" in sql
    assert "REVOKE ALL ON TABLE" in sql
