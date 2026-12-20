"""
ExploreYC Terminal — Watchlist Alerts (Email + Slack/HTTP Webhook).

Manages `terminal_alert_subscriptions` across SQLite and PostgreSQL, validates
email/HTTPS webhook targets with an SSRF guard, and dispatches matched company
change events from `company_changes`.
"""

from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import html
import inspect
import ipaddress
import json
import logging
import re
import secrets
import socket
from typing import Any, Callable, Dict, Iterable, List, Optional
from urllib.parse import urlsplit

import requests

from email_service import EmailService, HAS_RESEND, resend

logger = logging.getLogger(__name__)

MAX_WATCHLIST_ALERT_COMPANIES = 50
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "ip6-localhost",
    "ip6-loopback",
    "metadata.google.internal",
    "metadata",
}
_BLOCKED_SUFFIXES = (".localhost", ".local", ".internal", ".arpa")


@contextmanager
def _db_connection(db: Any):
    if hasattr(db, "get_connection"):
        with db.get_connection() as conn:
            yield conn
    else:
        yield db


def _is_postgres(db: Any, conn: Any = None) -> bool:
    if hasattr(db, "pool") or hasattr(db, "database_url"):
        return True
    if conn is not None:
        mod = type(conn).__module__
        if "psycopg" in mod:
            return True
        if mod.startswith("sqlite3"):
            return False
    return False


def _parse_utc_dt(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return None
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        try:
            dt = datetime.fromisoformat(raw)
        except ValueError:
            return None
        return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    return None


def _is_unsafe_ip(ip_obj: ipaddress._BaseAddress) -> bool:
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped is not None:
        ip_obj = ip_obj.ipv4_mapped
    return bool(
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
        or not ip_obj.is_global
    )


def validate_webhook_url(url: str) -> str:
    """Validate an HTTPS webhook URL and block private/loopback/link-local targets."""
    if not isinstance(url, str):
        raise ValueError("webhook_url must be a string")
    cleaned = url.strip()
    if not cleaned:
        raise ValueError("webhook_url cannot be empty")
    if any(ch.isspace() or ord(ch) < 32 for ch in cleaned):
        raise ValueError("webhook_url must not contain whitespace or control characters")

    try:
        parts = urlsplit(cleaned)
    except ValueError as exc:
        raise ValueError("webhook_url is not a valid URL") from exc

    if parts.scheme.lower() != "https" or not parts.netloc:
        raise ValueError("webhook_url must use https://")
    if parts.username or parts.password:
        raise ValueError("webhook_url must not embed credentials")

    hostname = (parts.hostname or "").rstrip(".").lower()
    if not hostname:
        raise ValueError("webhook_url must include a valid hostname")
    if hostname in _BLOCKED_HOSTNAMES or any(hostname.endswith(sfx) for sfx in _BLOCKED_SUFFIXES):
        raise ValueError("webhook_url cannot target a local or internal hostname")

    try:
        ip_literal = ipaddress.ip_address(hostname)
    except ValueError:
        ip_literal = None

    if ip_literal is not None:
        if _is_unsafe_ip(ip_literal):
            raise ValueError("webhook_url cannot target a private, loopback, or reserved IP")
        return cleaned

    port = parts.port or 443
    try:
        infos = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror:
        infos = []

    for info in infos:
        addr = info[4][0]
        try:
            resolved_ip = ipaddress.ip_address(addr.split("%")[0])
        except ValueError:
            continue
        if _is_unsafe_ip(resolved_ip):
            raise ValueError("webhook_url resolves to a private, loopback, or reserved IP")

    return cleaned


def validate_email(email: str) -> str:
    if not isinstance(email, str):
        raise ValueError("email must be a string")
    cleaned = email.strip().lower()
    if not cleaned or len(cleaned) > 254 or not _EMAIL_RE.match(cleaned):
        raise ValueError("Invalid email address")
    return cleaned


def validate_company_ids(company_ids: Iterable[Any]) -> List[int]:
    if company_ids is None or isinstance(company_ids, (str, bytes)):
        raise ValueError("company_ids must be a non-empty list of integers")
    unique_ids: List[int] = []
    seen = set()
    for raw in company_ids:
        if isinstance(raw, bool) or not isinstance(raw, int):
            raise ValueError("company_ids must contain integer IDs only")
        if raw <= 0:
            raise ValueError("company_ids must contain positive integers")
        if raw not in seen:
            seen.add(raw)
            unique_ids.append(raw)
    if not unique_ids:
        raise ValueError("Select at least one company to monitor")
    if len(unique_ids) > MAX_WATCHLIST_ALERT_COMPANIES:
        raise ValueError(f"Maximum {MAX_WATCHLIST_ALERT_COMPANIES} companies per alert subscription")
    return unique_ids


def ensure_terminal_alert_tables(db: Any) -> None:
    """Idempotently create `terminal_alert_subscriptions` for SQLite or PostgreSQL."""
    with _db_connection(db) as conn:
        is_pg = _is_postgres(db, conn)
        if is_pg:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS terminal_alert_subscriptions (
                        id SERIAL PRIMARY KEY,
                        email TEXT,
                        webhook_url TEXT,
                        company_ids_json TEXT NOT NULL DEFAULT '[]',
                        active BOOLEAN NOT NULL DEFAULT TRUE,
                        unsubscribe_token TEXT NOT NULL UNIQUE,
                        last_notified_at TIMESTAMPTZ,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    )
                    """
                )
                cur.execute(
                    """
                    CREATE INDEX IF NOT EXISTS idx_terminal_alert_subscriptions_active
                        ON terminal_alert_subscriptions (active)
                        WHERE active = TRUE
                    """
                )
        else:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS terminal_alert_subscriptions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT,
                    webhook_url TEXT,
                    company_ids_json TEXT NOT NULL DEFAULT '[]',
                    active INTEGER NOT NULL DEFAULT 1,
                    unsubscribe_token TEXT NOT NULL UNIQUE,
                    last_notified_at TEXT,
                    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_terminal_alert_subscriptions_active
                    ON terminal_alert_subscriptions (active)
                """
            )


def subscribe_terminal_alert(
    db: Any,
    email: Optional[str] = None,
    webhook_url: Optional[str] = None,
    company_ids: Optional[Iterable[Any]] = None,
) -> Dict[str, Any]:
    """Create a watchlist alert subscription for email and/or HTTPS webhook."""
    clean_email = validate_email(email) if email and email.strip() else None
    clean_webhook = validate_webhook_url(webhook_url) if webhook_url and webhook_url.strip() else None
    if not clean_email and not clean_webhook:
        raise ValueError("Provide an email address or an https:// webhook URL")

    clean_ids = validate_company_ids(company_ids)
    company_ids_json = json.dumps(clean_ids)
    token = secrets.token_urlsafe(24)

    ensure_terminal_alert_tables(db)

    with _db_connection(db) as conn:
        is_pg = _is_postgres(db, conn)
        if is_pg:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO terminal_alert_subscriptions
                        (email, webhook_url, company_ids_json, active, unsubscribe_token)
                    VALUES (%s, %s, %s, TRUE, %s)
                    RETURNING id
                    """,
                    (clean_email, clean_webhook, company_ids_json, token),
                )
                row = cur.fetchone()
                sub_id = row["id"] if isinstance(row, dict) else row[0]
        else:
            cur = conn.execute(
                """
                INSERT INTO terminal_alert_subscriptions
                    (email, webhook_url, company_ids_json, active, unsubscribe_token)
                VALUES (?, ?, ?, 1, ?)
                """,
                (clean_email, clean_webhook, company_ids_json, token),
            )
            sub_id = cur.lastrowid

    return {
        "id": int(sub_id),
        "email": clean_email,
        "webhook_url": clean_webhook,
        "company_ids": clean_ids,
        "active": True,
        "unsubscribe_token": token,
    }


def unsubscribe_terminal_alert(db: Any, token: str) -> bool:
    """Deactivate a subscription by its unsubscribe token."""
    if not token or not isinstance(token, str) or not token.strip():
        return False
    clean_token = token.strip()
    ensure_terminal_alert_tables(db)

    with _db_connection(db) as conn:
        is_pg = _is_postgres(db, conn)
        if is_pg:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE terminal_alert_subscriptions
                    SET active = FALSE
                    WHERE unsubscribe_token = %s AND active = TRUE
                    """,
                    (clean_token,),
                )
                return cur.rowcount > 0
        else:
            cur = conn.execute(
                """
                UPDATE terminal_alert_subscriptions
                SET active = 0
                WHERE unsubscribe_token = ? AND active = 1
                """,
                (clean_token,),
            )
            return cur.rowcount > 0


def _describe_change(change: Dict[str, Any]) -> str:
    ctype = change.get("change_type") or change.get("field_name") or "update"
    old_val = change.get("old_value")
    new_val = change.get("new_value")
    if ctype == "hiring_started" or (change.get("field_name") == "is_hiring" and str(new_val).lower() in ("1", "true")):
        return "started hiring"
    if ctype == "hiring_stopped" or (change.get("field_name") == "is_hiring" and str(new_val).lower() in ("0", "false")):
        return "paused hiring"
    if old_val is not None and new_val is not None:
        return f"{ctype}: {old_val} -> {new_val}"
    if new_val is not None:
        return f"{ctype}: {new_val}"
    return str(ctype)


def _serialize_change(change: Dict[str, Any]) -> Dict[str, Any]:
    changed_at = change.get("changed_at")
    if isinstance(changed_at, datetime):
        changed_at = changed_at.isoformat()
    return {
        "company_id": change.get("company_id"),
        "company_name": change.get("company_name"),
        "company_slug": change.get("company_slug"),
        "batch": change.get("batch"),
        "change_type": change.get("change_type"),
        "field_name": change.get("field_name"),
        "old_value": change.get("old_value"),
        "new_value": change.get("new_value"),
        "changed_at": changed_at,
        "summary": _describe_change(change),
    }


def _format_webhook_payload(changes: List[Dict[str, Any]]) -> Dict[str, Any]:
    serialized = [_serialize_change(c) for c in changes]
    lines = [f"ExploreYC Watchlist Alert ({len(serialized)} update{'s' if len(serialized) != 1 else ''}):"]
    for item in serialized[:15]:
        name = item.get("company_name") or f"Company #{item.get('company_id')}"
        batch = f" ({item['batch']})" if item.get("batch") else ""
        lines.append(f"• {name}{batch}: {item['summary']}")
    if len(serialized) > 15:
        lines.append(f"…and {len(serialized) - 15} more updates on exploreyc.com/terminal")
    return {"text": "\n".join(lines), "changes": serialized}


def _render_alert_email(changes: List[Dict[str, Any]], unsubscribe_url: str) -> str:
    rows_html = []
    for item in changes[:30]:
        name = html.escape(str(item.get("company_name") or f"Company #{item.get('company_id')}"))
        batch = html.escape(str(item.get("batch") or ""))
        summary = html.escape(_describe_change(item))
        badge = (
            f'<span style="display:inline-block;padding:2px 6px;background:#FB651E;color:#fff;'
            f'font-size:11px;border-radius:2px;margin-left:8px;">{batch}</span>'
            if batch
            else ""
        )
        rows_html.append(
            f'<div style="border:1px solid #e5e5e5;border-left:2px solid #FB651E;padding:12px 14px;'
            f'margin:0 0 10px 0;background:#ffffff;border-radius:2px;">'
            f'<div style="font-weight:700;color:#18181b;font-size:14px;">{name}{badge}</div>'
            f'<div style="color:#71717a;font-size:13px;margin-top:4px;">{summary}</div>'
            f"</div>"
        )
    return (
        '<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f8f8f6;'
        "font-family:'JetBrains Mono','IBM Plex Mono',ui-monospace,monospace;color:#18181b;\">"
        '<div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e5e5;border-radius:2px;">'
        '<div style="height:3px;background:#FB651E;"></div>'
        '<div style="padding:24px 28px 16px;border-bottom:1px solid #e5e5e5;">'
        f'<h1 style="margin:0;font-size:18px;font-weight:700;">Watchlist alert ({len(changes)} update'
        f'{"s" if len(changes) != 1 else ""})</h1>'
        "</div>"
        f'<div style="padding:20px 28px;">{"".join(rows_html)}</div>'
        '<div style="padding:16px 28px;border-top:1px solid #e5e5e5;font-size:12px;color:#71717a;text-align:center;">'
        f'<a href="{html.escape(unsubscribe_url)}" style="color:#71717a;">Unsubscribe from this alert</a>'
        "</div></div></body></html>"
    )


def _send_email_via_sender(
    email_sender: Optional[Any],
    to_email: str,
    changes: List[Dict[str, Any]],
    unsubscribe_token: str,
) -> bool:
    subject = f"[ExploreYC] Watchlist alert: {len(changes)} update{'s' if len(changes) != 1 else ''}"
    svc = EmailService()
    frontend_url = getattr(svc, "frontend_url", "https://exploreyc.com").rstrip("/")
    unsubscribe_url = f"{frontend_url}/terminal?unsubscribe={unsubscribe_token}"
    html_body = _render_alert_email(changes, unsubscribe_url)

    if email_sender is None:
        if not getattr(svc, "api_key", None) or not HAS_RESEND:
            logger.warning("Skipping terminal alert email to %s (Resend not configured)", to_email)
            return False
        resend.Emails.send(
            {
                "from": svc.from_email,
                "to": [to_email],
                "subject": subject,
                "html": html_body,
            }
        )
        return True

    if hasattr(email_sender, "send_terminal_alert"):
        res = email_sender.send_terminal_alert(to_email, changes, unsubscribe_token)
        return res is not False
    if hasattr(email_sender, "send_email"):
        res = email_sender.send_email(to_email, subject, html_body)
        return res is not False

    if callable(email_sender):
        try:
            sig = inspect.signature(email_sender)
            params = list(sig.parameters.values())
        except (TypeError, ValueError):
            params = []

        positional = [
            p for p in params
            if p.kind in (inspect.Parameter.POSITIONAL_ONLY, inspect.Parameter.POSITIONAL_OR_KEYWORD)
        ]
        if len(positional) == 2:
            res = email_sender(to_email, changes)
        elif len(positional) == 3 and positional[1].name in ("changes", "matched_changes", "items"):
            res = email_sender(to_email, changes, unsubscribe_token)
        else:
            res = email_sender(to_email, subject, html_body)
        return res is not False

    raise TypeError("email_sender must be callable or provide send_terminal_alert/send_email")


def dispatch_terminal_alerts(
    db: Any,
    email_sender: Optional[Callable[..., Any]] = None,
) -> Dict[str, Any]:
    """Check active subscriptions against recent changes and dispatch notifications."""
    ensure_terminal_alert_tables(db)

    now = datetime.now(timezone.utc)
    default_cutoff = now - timedelta(hours=24)

    with _db_connection(db) as conn:
        is_pg = _is_postgres(db, conn)
        if is_pg:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, email, webhook_url, company_ids_json, unsubscribe_token, last_notified_at
                    FROM terminal_alert_subscriptions
                    WHERE active = TRUE
                    ORDER BY id ASC
                    """
                )
                sub_rows = cur.fetchall()
        else:
            sub_rows = conn.execute(
                """
                SELECT id, email, webhook_url, company_ids_json, unsubscribe_token, last_notified_at
                FROM terminal_alert_subscriptions
                WHERE active = 1
                ORDER BY id ASC
                """
            ).fetchall()

    subs: List[Dict[str, Any]] = []
    for row in sub_rows:
        if isinstance(row, dict):
            subs.append(dict(row))
        else:
            subs.append(
                {
                    "id": row[0],
                    "email": row[1],
                    "webhook_url": row[2],
                    "company_ids_json": row[3],
                    "unsubscribe_token": row[4],
                    "last_notified_at": row[5],
                }
            )

    checked = len(subs)
    notified_email = 0
    notified_webhook = 0
    errors: List[str] = []

    if not subs:
        return {
            "checked": 0,
            "notified_email": 0,
            "notified_webhook": 0,
            "errors": [],
        }

    recent_changes = db.get_recent_changes(hours=48, limit=500) or []
    parsed_changes: List[tuple[Optional[datetime], Dict[str, Any]]] = [
        (_parse_utc_dt(ch.get("changed_at")), ch) for ch in recent_changes
    ]

    notified_sub_ids: List[int] = []
    for sub in subs:
        sub_id = int(sub["id"])
        try:
            company_ids = set(json.loads(sub.get("company_ids_json") or "[]"))
        except (TypeError, ValueError):
            errors.append(f"sub:{sub_id}: invalid company_ids_json")
            continue

        if not company_ids:
            continue

        last_notified = _parse_utc_dt(sub.get("last_notified_at"))
        matched: List[Dict[str, Any]] = []
        for changed_dt, ch in parsed_changes:
            if ch.get("company_id") not in company_ids:
                continue
            if changed_dt is None:
                continue
            if last_notified is not None:
                if changed_dt <= last_notified:
                    continue
            elif changed_dt < default_cutoff:
                continue
            matched.append(ch)

        if not matched:
            continue

        delivered = False

        if sub.get("email"):
            try:
                ok = _send_email_via_sender(
                    email_sender,
                    sub["email"],
                    matched,
                    sub["unsubscribe_token"],
                )
                if ok:
                    notified_email += 1
                    delivered = True
            except Exception as exc:
                errors.append(f"sub:{sub_id}:email:{exc}")

        if sub.get("webhook_url"):
            try:
                safe_url = validate_webhook_url(sub["webhook_url"])
                payload = _format_webhook_payload(matched)
                resp = requests.post(
                    safe_url,
                    json=payload,
                    timeout=10,
                    allow_redirects=False,
                )
                if 200 <= resp.status_code < 300:
                    notified_webhook += 1
                    delivered = True
                else:
                    errors.append(f"sub:{sub_id}:webhook:HTTP {resp.status_code}")
            except Exception as exc:
                errors.append(f"sub:{sub_id}:webhook:{exc}")

        if delivered:
            notified_sub_ids.append(sub_id)

    if notified_sub_ids:
        notified_iso = now.isoformat()
        with _db_connection(db) as conn:
            is_pg = _is_postgres(db, conn)
            if is_pg:
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE terminal_alert_subscriptions SET last_notified_at = %s WHERE id = ANY(%s)",
                        (now, notified_sub_ids),
                    )
            else:
                placeholders = ",".join("?" for _ in notified_sub_ids)
                conn.execute(
                    f"UPDATE terminal_alert_subscriptions SET last_notified_at = ? WHERE id IN ({placeholders})",
                    [notified_iso, *notified_sub_ids],
                )

    return {
        "checked": checked,
        "notified_email": notified_email,
        "notified_webhook": notified_webhook,
        "errors": errors,
    }
