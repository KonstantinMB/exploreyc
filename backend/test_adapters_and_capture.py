import json
import zlib
from unittest.mock import MagicMock

import pytest

from capture_service import ingest_captured_companies
from database import Database
from ingestion import registry
from ingestion.antler import AntlerAdapter, sanity_image_url
from ingestion.speedrun import SpeedrunAdapter, geocode_location
from sources import SOURCE_ID_OFFSETS, SOURCES, from_global_id, to_global_id


# ---------------------------------------------------------------------------
# sources.py + registry.py
# ---------------------------------------------------------------------------

def test_sources_offsets_and_display_names():
    assert SOURCES["speedrun"]["display_name"] == "a16z Speedrun"
    assert SOURCES["antler"]["display_name"] == "Antler"
    assert SOURCES["20vc"]["display_name"] == "20VC"

    assert SOURCE_ID_OFFSETS["speedrun"] == 6_000_000_000
    assert SOURCE_ID_OFFSETS["antler"] == 7_000_000_000
    assert SOURCE_ID_OFFSETS["20vc"] == 8_000_000_000

    # Existing sources unchanged
    assert SOURCE_ID_OFFSETS["yc"] == 0
    assert SOURCE_ID_OFFSETS["a16z"] == 2_000_000_000
    assert SOURCE_ID_OFFSETS["hackernews"] == 3_000_000_000
    assert SOURCE_ID_OFFSETS["producthunt"] == 4_000_000_000
    assert SOURCE_ID_OFFSETS["techstars"] == 5_000_000_000

    assert to_global_id("speedrun", 42) == 6_000_000_042
    assert to_global_id("antler", 99) == 7_000_000_099
    assert to_global_id("20vc", 7) == 8_000_000_007
    assert from_global_id(6_000_000_042) == ("speedrun", 42)
    assert from_global_id(7_000_000_099) == ("antler", 99)
    assert from_global_id(8_000_000_007) == ("20vc", 7)


def test_registry_registers_speedrun_antler_and_20vc():
    for key in ("a16z", "hackernews", "producthunt", "techstars", "speedrun", "antler", "20vc"):
        assert registry.get_adapter(key) is not None


def test_geocode_location_exact_partial_and_short_code_safety():
    lat, lng, country = geocode_location("Palo Alto, California")
    assert (lat, lng, country) == (37.4419, -122.1430, "United States")

    # Dallas must not be hijacked by substring "la" ("LA")
    lat, lng, country = geocode_location("Dallas, TX")
    assert (lat, lng, country) == (32.7767, -96.7970, "United States")

    lat, lng, country = geocode_location("Greater London Area")
    assert country == "United Kingdom"

    assert geocode_location("") == (None, None, None)

    lat, lng, country = geocode_location("Sweden")
    assert country == "Sweden" and lat is not None and lng is not None

    lat, lng, country = geocode_location("UK")
    assert country == "United Kingdom" and lat is not None and lng is not None


# ---------------------------------------------------------------------------
# SpeedrunAdapter
# ---------------------------------------------------------------------------

def _make_next_data_html(companies, total):
    payload = {"props": {"pageProps": {"list": {"companies": companies, "total": total}}}}
    return f'<html><head><script id="__NEXT_DATA__" type="application/json">{json.dumps(payload)}</script></head></html>'


def test_speedrun_adapter_parses_and_paginates(monkeypatch):
    page1_companies = [
        {
            "slug": "abliteration",
            "name": "Abliteration.ai",
            "oneLiner": "Unrestricted LLMs for cybersecurity.",
            "industries": ["AI Models / Research", "Gov Tech / Defense"],
            "location": "Palo Alto, California",
            "cohort": "SR007",
            "logoUrl": "https://cdn.a16zspeedrun.com/logo1.jpg",
            "teamSize": 2,
        }
    ]
    page2_companies = [
        {
            "slug": "voxel-labs",
            "name": "Voxel Labs",
            "oneLiner": "3D world models.",
            "industries": ["AI"],
            "location": "London, UK",
            "cohort": "SR007",
            "logoUrl": "https://cdn.a16zspeedrun.com/logo2.jpg",
            "teamSize": 5,
        }
    ]

    seen_urls = []

    def fake_get(url, **kwargs):
        seen_urls.append(url)
        resp = MagicMock()
        resp.raise_for_status = MagicMock()
        if "page=2" in url:
            resp.text = _make_next_data_html(page2_companies, total=2)
        else:
            resp.text = _make_next_data_html(page1_companies, total=2)
        return resp

    monkeypatch.setattr("ingestion.speedrun.requests.get", fake_get)

    res = SpeedrunAdapter().fetch(cursor=None)
    assert len(seen_urls) == 2
    assert seen_urls[1].endswith("?page=2")
    assert len(res.rows) == 2
    assert res.removed_source_ids == []

    r0 = res.rows[0]
    expected_nid = zlib.crc32(b"abliteration") & 0x3FFFFFFF
    assert r0["id"] == to_global_id("speedrun", expected_nid)
    assert r0["source"] == "speedrun"
    assert r0["source_id"] == "abliteration"
    assert r0["source_url"] == "https://speedrun.a16z.com/companies/abliteration"
    assert r0["name"] == "Abliteration.ai"
    assert r0["slug"] == "abliteration"
    assert r0["one_liner"] == "Unrestricted LLMs for cybersecurity."
    assert r0["industries"] == ["AI Models / Research", "Gov Tech / Defense"]
    assert r0["industry"] == "AI Models / Research"
    assert r0["all_locations"] == "Palo Alto, California"
    assert r0["batch"] == "SR007"
    assert r0["team_size"] == 2
    assert r0["small_logo_thumb_url"] == "https://cdn.a16zspeedrun.com/logo1.jpg"
    assert r0["tags"] == ["a16z Speedrun"]
    assert r0["dedupe_key"] == "speedrun:abliteration"
    assert r0["country"] == "United States"
    assert r0["latitude"] == 37.4419

    r1 = res.rows[1]
    assert r1["country"] == "United Kingdom"
    assert r1["dedupe_key"] == "speedrun:voxel-labs"


def test_speedrun_adapter_missing_next_data_raises(monkeypatch):
    def fake_get(url, **kwargs):
        resp = MagicMock()
        resp.raise_for_status = MagicMock()
        resp.text = "<html><body>No data</body></html>"
        return resp

    monkeypatch.setattr("ingestion.speedrun.requests.get", fake_get)
    with pytest.raises(ValueError):
        SpeedrunAdapter().fetch(cursor=None)


# ---------------------------------------------------------------------------
# AntlerAdapter
# ---------------------------------------------------------------------------

def test_sanity_image_url_conversion():
    logo = {
        "_type": "image",
        "asset": {
            "_ref": "image-62f582110ff64efb583dfd6753de2c4a2bee6ab5-390x226-png",
            "_type": "reference",
        },
    }
    assert (
        sanity_image_url(logo)
        == "https://cdn.sanity.io/images/vto6131r/production/62f582110ff64efb583dfd6753de2c4a2bee6ab5-390x226.png"
    )
    assert sanity_image_url(None) is None


def test_antler_adapter_parses_sanity_groq_mock(monkeypatch):
    docs = [
        # Real Sanity schema shape (websiteLink + slug.current + logo.asset._ref)
        {
            "_id": "organisation-1",
            "name": "Lovable",
            "slug": {"_type": "slug", "current": "lovable"},
            "websiteLink": "https://lovable.dev/",
            "shortDescription": "No code AI software engineer",
            "location": "Stockholm, Sweden",
            "sectors": ["Enterprise Software & SaaS", "AI"],
            "logo": {
                "_type": "image",
                "asset": {"_ref": "image-abcdef123456-400x200-webp", "_type": "reference"},
            },
        },
        # Defensive alternate fields + duplicate slug handling
        {
            "_id": "organisation-2",
            "name": "Lovable",
            "url": "https://lovable-other.example.com",
            "oneLiner": "Duplicate named entry",
            "country": "Singapore",
            "industry": "Fintech",
        },
        # Missing name should be skipped
        {"_id": "organisation-bad", "name": "   "},
    ]

    def fake_get(url, **kwargs):
        resp = MagicMock()
        resp.raise_for_status = MagicMock()
        if "antler.co/portfolio" in url:
            resp.ok = False
            resp.text = ""
            return resp
        assert "vto6131r.apicdn.sanity.io" in url
        assert "query" in kwargs.get("params", {})
        resp.ok = True
        resp.json.return_value = {"result": docs}
        return resp

    monkeypatch.setattr("ingestion.antler.requests.get", fake_get)

    res = AntlerAdapter().fetch(cursor=None)
    assert len(res.rows) == 2

    r0 = res.rows[0]
    nid0 = zlib.crc32(b"lovable") & 0x3FFFFFFF
    assert r0["id"] == to_global_id("antler", nid0)
    assert r0["source"] == "antler"
    assert r0["source_id"] == "organisation-1"
    assert r0["website"] == "https://lovable.dev/"
    assert r0["dedupe_key"] == "lovable.dev"
    assert r0["one_liner"] == "No code AI software engineer"
    assert r0["industries"] == ["Enterprise Software & SaaS", "AI"]
    assert r0["industry"] == "Enterprise Software & SaaS"
    assert r0["country"] == "Sweden"
    assert r0["latitude"] == 59.3293
    assert r0["small_logo_thumb_url"] == "https://cdn.sanity.io/images/vto6131r/production/abcdef123456-400x200.webp"
    assert r0["tags"] == ["Antler"]

    r1 = res.rows[1]
    assert r1["slug"].startswith("lovable-")
    assert r1["dedupe_key"] == "lovable-other.example.com"
    assert r1["country"] == "Singapore"
    assert r1["industry"] == "Fintech"


# ---------------------------------------------------------------------------
# capture_service.py (real SQLite DB)
# ---------------------------------------------------------------------------

def test_ingest_captured_companies_sqlite(tmp_path):
    db = Database(str(tmp_path / "capture.db"))
    items = [
        {
            "name": "Acme Robotics",
            "website": "https://www.acmerobotics.io/about",
            "one_liner": "Autonomous warehouse bots",
            "location": "London, UK",
            "logo_url": "https://acmerobotics.io/logo.png",
            "batch": "2025",
            "industry": "Robotics",
            "source_url": "https://www.thetwentyminutevc.com/portfolio",
        },
        {
            "name": "Stealth Co",
            "source": "sequoia",  # unknown source -> fallback to default_source ("20vc") + tagged
        },
        {
            "name": "A16Z PortCo",
            "website": "https://portco.ai",
            "source": "a16z",  # known source -> uses a16z offset block
        },
        {
            "name": "",  # invalid -> skipped
            "website": "https://noname.com",
        },
    ]

    summary = ingest_captured_companies(db, items, default_source="20vc")
    assert summary["upserted"] == 3
    assert summary["skipped"] == 1
    assert summary["source"] == "20vc"
    assert len(summary["ids"]) == 3

    acme_id = to_global_id("20vc", zlib.crc32(b"acmerobotics.io") & 0x3FFFFFFF)
    stealth_id = to_global_id("20vc", zlib.crc32(b"stealth-co") & 0x3FFFFFFF)
    portco_id = to_global_id("a16z", zlib.crc32(b"portco.ai") & 0x3FFFFFFF)
    assert summary["ids"] == [acme_id, stealth_id, portco_id]

    acme = db.get_company_by_id(acme_id)
    assert acme is not None
    assert acme["source"] == "20vc"
    assert acme["dedupe_key"] == "acmerobotics.io"
    assert acme["country"] == "United Kingdom"
    assert acme["latitude"] == 51.5074
    assert acme["industry"] == "Robotics"
    assert acme["small_logo_thumb_url"] == "https://acmerobotics.io/logo.png"

    stealth = db.get_company_by_id(stealth_id)
    assert stealth is not None
    assert stealth["source"] == "20vc"
    assert stealth["dedupe_key"] == "20vc:stealth-co"
    assert "sequoia" in json.loads(stealth["tags"])

    portco = db.get_company_by_id(portco_id)
    assert portco is not None
    assert portco["source"] == "a16z"

    # Re-ingest updated one_liner -> updates same row cleanly
    res2 = ingest_captured_companies(
        db,
        [{"name": "Acme Robotics", "website": "https://acmerobotics.io", "one_liner": "Updated"}],
        default_source="20vc",
    )
    assert res2["upserted"] == 1
    assert res2["ids"] == [acme_id]
    assert db.get_company_by_id(acme_id)["one_liner"] == "Updated"


def test_ingest_captured_companies_unknown_default_source_and_bulk_path(tmp_path):
    # Unknown default_source falls back to 20vc block and tags cleanly
    db = Database(str(tmp_path / "capture2.db"))
    res = ingest_captured_companies(db, [{"name": "BenchCo"}], default_source="Benchmark")
    assert res["upserted"] == 1
    assert res["source"] == "20vc"
    row = db.get_company_by_id(res["ids"][0])
    assert "Benchmark" in json.loads(row["tags"])

    # Also verify bulk_insert_companies path when db supports it
    bulk_db = MagicMock()
    bulk_db.bulk_insert_companies = MagicMock(return_value=1)
    res_bulk = ingest_captured_companies(bulk_db, [{"name": "BulkCo", "website": "https://bulk.ai"}])
    assert res_bulk["upserted"] == 1
    bulk_db.bulk_insert_companies.assert_called_once()


def test_antler_adapter_parses_portfolio_html_cards(monkeypatch):
    html_sample = """
    <html><body>
      <article class="company_wrap"
        data-ph-capture-attribute-company="Lovable"
        data-ph-capture-attribute-company_id="lovable-123"
        data-filter-country="Sweden"
        data-filter-sectors="Enterprise Software &amp; SaaS|AI"
        data-filter-lastround="Series C"
        data-filter-year="2023"
        data-filter-fund="Nordics">
        <a class="company_visual" href="https://lovable.dev/">
          <div class="companypic_chipmark"><img src="/_vercel/image?url=logo.png" /></div>
        </a>
        <div class="company_content">
          <h3>Lovable</h3>
          <p><span class="line-clamp-3">Build software with AI.</span></p>
        </div>
      </article>
    </body></html>
    """

    def fake_get(url, **kwargs):
        resp = MagicMock()
        resp.ok = True
        resp.text = html_sample
        return resp

    monkeypatch.setattr("ingestion.antler.requests.get", fake_get)
    res = AntlerAdapter().fetch(cursor=None)
    assert len(res.rows) == 1
    row = res.rows[0]
    assert row["name"] == "Lovable"
    assert row["website"] == "https://lovable.dev/"
    assert row["country"] == "Sweden"
    assert row["stage"] == "Series C"
    assert row["batch"] == "Nordics 2023"
    assert row["one_liner"] == "Build software with AI."
    assert row["small_logo_thumb_url"] == "https://www.antler.co/_vercel/image?url=logo.png"


def test_admin_ingest_capture_and_terminal_alerts_endpoints(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    import main as app_main

    db = Database(str(tmp_path / "endpoints.db"))
    monkeypatch.setattr(app_main, "db", db)
    monkeypatch.setenv("CRON_SECRET", "top-secret-cron")

    client = TestClient(app_main.app)

    # Reject unauthenticated capture
    r_unauth = client.post(
        "/api/admin/ingest-capture",
        json={"source": "20vc", "companies": [{"name": "Linear", "website": "https://linear.app"}]},
    )
    assert r_unauth.status_code == 401

    # Accept X-Admin-Secret
    r_ok = client.post(
        "/api/admin/ingest-capture",
        headers={"X-Admin-Secret": "top-secret-cron"},
        json={"source": "20vc", "companies": [{"name": "Linear", "website": "https://linear.app", "location": "San Francisco"}]},
    )
    assert r_ok.status_code == 200
    body = r_ok.json()
    assert body["upserted"] == 1
    cid = body["ids"][0]

    # Subscribe to Terminal watchlist alert
    r_sub = client.post(
        "/api/terminal/alerts",
        json={"email": "founder@example.com", "company_ids": [cid]},
    )
    assert r_sub.status_code == 200
    token = r_sub.json()["subscription"]["unsubscribe_token"]

    r_unsub = client.get(f"/api/terminal/alerts/unsubscribe/{token}")
    assert r_unsub.status_code == 200
    assert r_unsub.json()["unsubscribed"] is True


def test_twentyvc_adapter_parses_framer_chunk_and_html_fallback(monkeypatch):
    import struct
    from ingestion.twentyvc import TwentyVCAdapter, extract_sector_map, parse_framer_chunk

    def encode_chunk(records):
        buf = bytearray(struct.pack(">I", len(records)))
        for rec in records:
            buf += struct.pack(">H", len(rec))
            for k, tag, val in rec:
                kb = k.encode("utf-8")
                buf += struct.pack(">I", len(kb)) + kb + bytes([tag])
                if tag == 2:
                    buf += bytes([1 if val else 0])
                elif tag in (5, 12):
                    vb = val.encode("utf-8")
                    buf += struct.pack(">I", len(vb)) + vb
                elif tag in (7, 10):
                    vb = json.dumps(val).encode("utf-8")
                    buf += struct.pack(">I", len(vb)) + vb
        return bytes(buf)

    chunk_bytes = encode_chunk([
        [
            ("TKx4vX3c1", 12, "Cognition"),
            ("GcgCCechW", 12, "cognition"),
            ("L4P02KUYE", 12, "Applied AI lab"),
            ("B3x6FmtlM", 7, "https://cognition.ai/"),
            ("uXmLpgANg", 5, "U12FpddaG"),
            ("ddOvyJHHr", 10, {"src": "https://cdn.example.com/cognition.png"}),
            ("ySEkzFtEM", 2, False),
        ]
    ])
    parsed = parse_framer_chunk(chunk_bytes)
    assert parsed[0]["TKx4vX3c1"] == "Cognition"

    sectors = extract_sector_map('case"U12FpddaG":return"Artificial Intelligence";')
    assert sectors["U12FpddaG"] == "Artificial Intelligence"

    def fake_get(url, **kwargs):
        resp = MagicMock()
        resp.ok = True
        if url.endswith("/portfolio"):
            resp.text = '<a href="https://framerusercontent.com/sites/test/page.mjs"></a>'
            resp.text += '<script type="module" src="https://framerusercontent.com/sites/test/page.mjs"></script>'
        elif url.endswith(".mjs"):
            resp.text = 'import"https://framerusercontent.com/modules/a/b/Mod.js"'
        elif url.endswith(".js"):
            resp.text = 'displayName:"Portfolio",chunks:["./Mod-chunk-default-0.framercms"],case"U12FpddaG":return"Artificial Intelligence"'
        else:
            resp.content = chunk_bytes
        return resp

    monkeypatch.setattr("ingestion.twentyvc.requests.get", fake_get)
    res = TwentyVCAdapter().fetch(cursor=None)
    assert len(res.rows) == 1
    row = res.rows[0]
    assert row["source"] == "20vc"
    assert row["name"] == "Cognition"
    assert row["industry"] == "Artificial Intelligence"
    assert row["dedupe_key"] == "cognition.ai"
    assert row["small_logo_thumb_url"] == "https://cdn.example.com/cognition.png"

    # Fallback HTML path when CMS discovery yields nothing
    fallback = TwentyVCAdapter()._rows_from_html(
        '<a href="https://www.airwallex.com/" target="_blank">'
        '<img src="https://cdn.example.com/awx.png">'
        '<p>Airwallex</p><p>Global payments</p><p>Fintech</p>'
        '</a>'
    )
    assert len(fallback) == 1
    assert fallback[0]["name"] == "Airwallex"
    assert fallback[0]["industry"] == "Fintech"
