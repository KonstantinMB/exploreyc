"""Offline, production-path MCP integration tests. No DB, API key or outbound HTTP."""
import asyncio
import json

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import ratelimit
from company_cache import CompanyCache

pytest.importorskip("mcp", reason="Install backend/requirements.txt to test the MCP connector")
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

from companies_mcp import create_mcp_router

URL = "https://api.exploreyc.com/mcp"


@pytest.fixture
def app(monkeypatch):
    monkeypatch.setattr(ratelimit, "_URL", None)
    monkeypatch.setattr(ratelimit, "_mem", {})
    cache = CompanyCache()
    cache._build_cache([
        dict(id=14, name="Reference", slug="reference", long_description="Uses DentalAI",
             country="Germany", batch="Winter 2024", industry="B2B", subindustry="Analytics",
             is_hiring=0, founders="Elena Vance", tags='["Enterprise", "Analytics"]'),
        dict(id=17, name="DentalAI", slug="dental-ai", country="Bulgaria", industry="Healthcare",
             subindustry="Dental Tech", batch="Winter 2024", team_size=4, is_hiring=1,
             latitude=42.7, longitude=23.3, website="https://dentalai.example",
             all_locations="Sofia, Bulgaria", stage="Seed",
             tags='["AI", "Clinical"]', founders="Ana Petrova, Ivo Georgiev",
             funding_total_usd=2_500_000,
             long_description="Clinical software " + ("x" * 4500),
             raw_json="SECRET", founder_email="SECRET", promoted=True, total_cents=999999),
        dict(id=4000000007, source="producthunt", name="New launch", slug="new-launch",
             industry="Healthcare", subindustry="Dental Tech", batch="Winter 2024",
             country="Bulgaria", is_hiring=1, tags=["AI", "Imaging"],
             one_liner="Clinical imaging copilot for dentists",
             founders_names=["Boris Nikolov"]),
        dict(id=5000000001, source="hackernews", name="MedAssist", slug="med-assist",
             industry="Healthcare", batch="Summer 2024", country="United States",
             is_hiring=0, one_liner="Clinical software workflow for clinics",
             funding_total_usd=500_000),
    ])
    api = FastAPI()
    api.include_router(create_mcp_router(cache))
    return api


@pytest.fixture
def client(app):
    with TestClient(app, headers={"Accept": "application/json, text/event-stream"}) as c:
        yield c


def call(client, name, **args):
    response = client.post(URL, json={
        "jsonrpc": "2.0", "id": 1, "method": "tools/call",
        "params": {"name": name, "arguments": args},
    })
    assert response.status_code == 200 and not response.history
    assert "SECRET" not in response.text
    result = response.json()["result"]
    if not result["isError"]:
        assert result["structuredContent"] == json.loads(result["content"][0]["text"])
    return result


def test_official_sdk_round_trip(app):
    async def check():
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app)) as client:
                async with streamable_http_client(URL, http_client=client) as (read, write, _):
                    async with ClientSession(read, write) as session:
                        info = (await session.initialize()).serverInfo
                        assert info.name == "ExploreYC"
                        assert info.icons and info.icons[0].src.startswith("https://exploreyc.com/favicon")
                        tools = (await session.list_tools()).tools
                        assert {tool.name for tool in tools} == {
                            "search", "fetch", "search_companies", "explore_map",
                            "compare_companies", "get_batch_insights",
                            "get_company", "find_competitors", "search_founders",
                            "get_hiring_companies", "get_market_landscape", "list_batches",
                        }
                        assert all(t.annotations.readOnlyHint and t.outputSchema for t in tools)
                        result = await session.call_tool("search", {"query": "dentalai"})
                        hit = result.structuredContent["results"][0]
                        assert hit == {"id": "17", "title": "DentalAI",
                                       "url": "https://exploreyc.com/company/dental-ai"}
                        doc = (await session.call_tool("fetch", {"id": hit["id"]})).structuredContent
                        assert doc["url"] == hit["url"]
                        assert "Clinical software" in doc["text"] and "SECRET" not in doc["text"]

    asyncio.run(asyncio.wait_for(check(), timeout=10))


def test_directory_and_globe(client):
    filters = dict(country="bulgaria", industry="healthcare", is_hiring=True)
    data = call(client, "search_companies", **filters)["structuredContent"]
    assert data["total_matches"] == 2 and data["mapped_in_results"] == 1
    assert data["map_url"] == "https://exploreyc.com/world?ids=4000000007,17"
    assert data["compare_url"] == "https://exploreyc.com/compare?ids=4000000007,17"
    globe = call(client, "explore_map", **filters, limit=1)["structuredContent"]
    assert globe["total_matches"] == 1
    assert globe["map_url"] == "https://exploreyc.com/world?ids=17"
    assert globe["compare_url"] is None
    missing = call(client, "explore_map", source="producthunt")["structuredContent"]
    assert missing["companies"] == [] and missing["map_url"] is None and missing["compare_url"] is None


def test_batch_and_comparison(client):
    data = call(client, "get_batch_insights", batch="winter 2024")["structuredContent"]
    assert data == {"batch": "Winter 2024", "companies": 2, "hiring": 1,
                    "top_industries": {"Healthcare": 1, "B2B": 1}}
    rows = call(client, "compare_companies", ids=["4000000007", "17"])["structuredContent"]
    assert [r["title"] for r in rows["companies"]] == ["New launch", "DentalAI"]
    assert rows["compare_url"] == "https://exploreyc.com/compare?ids=4000000007,17"


@pytest.mark.parametrize("tool,args", [
    ("search", {"query": " "}), ("search_companies", {"limit": 51}), ("search_companies", {"offset": -1}),
    ("fetch", {"id": "333"}), ("compare_companies", {"ids": ["14", "14"]}),
    ("get_batch_insights", {"batch": "Fake"}), ("unknown", {}),
    ("get_company", {}), ("get_company", {"id": "not-a-number"}),
    ("get_company", {"id": "999999"}), ("get_company", {"slug": "no-such-slug"}),
    ("find_competitors", {}), ("find_competitors", {"company_id": "999999"}),
    ("search_founders", {"query": " "}),
])
def test_bad_calls(client, tool, args):
    assert call(client, tool, **args)["isError"]


def test_get_company_by_id_and_slug(client):
    by_id = call(client, "get_company", id="17")["structuredContent"]
    assert by_id["title"] == "DentalAI"
    assert by_id["website"] == "https://dentalai.example"
    assert by_id["all_locations"] == "Sofia, Bulgaria"
    assert by_id["stage"] == "Seed"
    assert by_id["tags"] == ["AI", "Clinical"]
    assert by_id["founders"] == ["Ana Petrova", "Ivo Georgiev"]
    assert len(by_id["long_description"]) == 4000
    assert "promoted" not in by_id and "total_cents" not in by_id

    by_slug = call(client, "get_company", slug="DENTAL-AI")["structuredContent"]
    assert by_slug["id"] == "17"
    assert by_slug["founders"] == ["Ana Petrova", "Ivo Georgiev"]


def test_find_competitors(client):
    by_company = call(client, "find_competitors", company_id="17")["structuredContent"]
    ids = [c["id"] for c in by_company["companies"]]
    assert "17" not in ids  # seed company is excluded
    # New launch shares Healthcare + Dental Tech + AI tag -> top match
    assert ids[0] == "4000000007"
    assert "5000000001" in ids

    by_desc = call(client, "find_competitors", description="Clinical imaging dentists",
                   source="producthunt")["structuredContent"]
    assert [c["id"] for c in by_desc["companies"]] == ["4000000007"]


def test_search_founders(client):
    res = call(client, "search_founders", query="Ana Petrova")["structuredContent"]
    assert [c["id"] for c in res["companies"]] == ["17"]

    # Also searches founders_names and description/name, ranking founder metadata first
    boris = call(client, "search_founders", query="Boris Nikolov")["structuredContent"]
    assert [c["id"] for c in boris["companies"]] == ["4000000007"]

    dental_mention = call(client, "search_founders", query="DentalAI")["structuredContent"]
    # Exact company name match / bio mention still returned
    assert [c["id"] for c in dental_mention["companies"]] == ["17", "14"]


def test_get_hiring_companies(client):
    all_hiring = call(client, "get_hiring_companies")["structuredContent"]
    assert all_hiring["total_matches"] == 2
    assert {c["id"] for c in all_hiring["companies"]} == {"17", "4000000007"}
    assert all(c["is_hiring"] is True for c in all_hiring["companies"])

    yc_only = call(client, "get_hiring_companies", source="yc")["structuredContent"]
    assert [c["id"] for c in yc_only["companies"]] == ["17"]


def test_get_market_landscape_and_no_paid_bias(client):
    data = call(client, "get_market_landscape", industry="healthcare")["structuredContent"]
    assert data["industry"] == "healthcare"
    assert data["total_matches"] == 3
    assert data["by_source"] == {"yc": 1, "producthunt": 1, "hackernews": 1}
    assert data["top_countries"] == {"Bulgaria": 2, "United States": 1}
    assert data["hiring"] == 2
    assert data["funded"] == 2
    assert data["top_batches"] == {"Winter 2024": 2, "Summer 2024": 1}
    assert data["mapped_in_results"] == 1
    assert data["map_url"] == "https://exploreyc.com/world?ids=4000000007,5000000001,17"

    # Paid World fields never appear on MCP records and never override organic name-match ordering.
    res = call(client, "search_companies", query="Clinical")["structuredContent"]
    assert all("promoted" not in c and "total_cents" not in c for c in res["companies"])
    # New launch has a logo? Neither 17 nor 4000000007 has a logo; ordering is strictly organic cache order.
    name_res = call(client, "search_companies", query="Reference")["structuredContent"]
    assert [c["id"] for c in name_res["companies"]] == ["14"]


def test_http_guards(client, monkeypatch):
    ping = {"jsonrpc": "2.0", "id": 1, "method": "ping"}
    assert client.post(URL, json=ping, headers={"Origin": "https://outside.invalid"}).status_code == 403
    assert client.post(URL, json=ping, headers={"Host": "outside.invalid"}).status_code == 421
    assert client.post(URL, json={"data": "a" * 33000}).status_code == 413

    seen = []

    def _capture_rl(key, limit, window):
        seen.append((key, limit, window))
        return True, 0

    monkeypatch.setattr(ratelimit, "check_rate_limit", _capture_rl)
    assert client.post(URL, json=ping).status_code == 200
    assert client.post(URL, json=ping, headers={"X-API-Key": "eyc_test_123"}).status_code == 200
    assert client.post(URL, json=ping, headers={"Authorization": "Bearer eyc_test_456"}).status_code == 200
    assert seen[0][0].startswith("mcp:") and seen[0][1:] == (600, 60)
    # The test app has no key validator, so tokens never earn their own bucket.
    assert seen[1][0] == seen[0][0] and seen[2][0] == seen[0][0]

    monkeypatch.setattr(ratelimit, "check_rate_limit", lambda *args: (False, 32))
    response = client.post(URL, json=ping)
    assert response.status_code == 429 and response.headers["retry-after"] == "32"


def test_only_verified_keys_get_their_own_bucket(monkeypatch):
    monkeypatch.setattr(ratelimit, "_URL", None)
    cache = CompanyCache()
    api = FastAPI()
    api.include_router(create_mcp_router(
        cache, key_lookup=lambda raw: {"id": 1, "plan": "free"} if raw == "eyc_live_good" else None))
    seen = []
    monkeypatch.setattr(ratelimit, "check_rate_limit", lambda key, *a: (seen.append(key), (True, 0))[1])
    ping = {"jsonrpc": "2.0", "id": 1, "method": "ping"}
    with TestClient(api, headers={"Accept": "application/json, text/event-stream"}) as tc:
        tc.post(URL, json=ping)
        tc.post(URL, json=ping, headers={"Authorization": "Bearer made-up-1"})
        tc.post(URL, json=ping, headers={"Authorization": "Bearer made-up-2"})
        tc.post(URL, json=ping, headers={"X-API-Key": "eyc_live_good"})
    anon = seen[0]
    assert anon.startswith("mcp:") and not anon.startswith("mcp:key:")
    assert seen[1] == anon and seen[2] == anon  # fake tokens can't escape the IP bucket
    assert seen[3].startswith("mcp:key:")


def _batch_app(monkeypatch, rows):
    monkeypatch.setattr(ratelimit, "_URL", None)
    monkeypatch.setattr(ratelimit, "_mem", {})
    monkeypatch.setattr(ratelimit, "_counters", {})
    cache = CompanyCache()
    cache._build_cache(rows)
    api = FastAPI()
    api.include_router(create_mcp_router(cache))
    return api


def test_latest_batch_paging_and_usage_counts(monkeypatch):
    rows = [dict(id=i, name=f"Fall co {i}", slug=f"fall-{i}", batch="Fall 2026", industry="B2B")
            for i in range(1, 52)]
    rows += [dict(id=100, name="Rote", slug="rote", batch="Winter 2027", industry="Fintech"),
             dict(id=101, name="Old", slug="old", batch="Winter 2026", industry="B2B"),
             dict(id=102, name="Mid", slug="mid", batch="Summer 2026", industry="B2B")]
    api = _batch_app(monkeypatch, rows)
    with TestClient(api, headers={"Accept": "application/json, text/event-stream"}) as tc:
        # Chronological, not alphabetical: Winter 2027 > Fall 2026 > Summer 2026 > Winter 2026.
        listed = call(tc, "list_batches")["structuredContent"]["batches"]
        assert [b["batch"] for b in listed] == ["Winter 2027", "Fall 2026", "Summer 2026", "Winter 2026"]
        assert listed[1]["companies"] == 51
        # "latest" skips a just-announced batch with fewer than 10 records.
        assert call(tc, "get_batch_insights", batch="latest")["structuredContent"]["batch"] == "Fall 2026"

        # A 51-company batch comes back in two pages, nothing dropped.
        first = call(tc, "search_companies", batch="Fall 2026", limit=50)["structuredContent"]
        assert first["total_matches"] == 51 and len(first["companies"]) == 50 and first["next_offset"] == 50
        rest = call(tc, "search_companies", batch="fall 2026", limit=50, offset=50)["structuredContent"]
        assert len(rest["companies"]) == 1 and rest["next_offset"] is None
        seen_ids = {c["id"] for c in first["companies"]} | {c["id"] for c in rest["companies"]}
        assert len(seen_ids) == 51

    day = __import__("time").strftime("%Y-%m-%d", __import__("time").gmtime())
    counts = ratelimit.get_counters([f"mcpstat:{day}:list_batches", f"mcpstat:{day}:search_companies",
                                     f"mcpstat:{day}:get_batch_insights"])
    assert counts == {f"mcpstat:{day}:list_batches": 1, f"mcpstat:{day}:search_companies": 2,
                      f"mcpstat:{day}:get_batch_insights": 1}


def _metered_app(monkeypatch, quota_ok=True):
    monkeypatch.setattr(ratelimit, "_URL", None)
    monkeypatch.setattr(ratelimit, "_mem", {})
    monkeypatch.setattr(ratelimit, "_counters", {})
    cache = CompanyCache()
    cache._build_cache([dict(id=1, name="Acme", slug="acme", batch="Fall 2026", industry="B2B")])
    recorded, quota_calls = [], []

    def quota(account, n):
        quota_calls.append((account["id"], n))
        return quota_ok, 100

    api = FastAPI()
    api.include_router(create_mcp_router(
        cache,
        key_lookup=lambda raw: {"id": 7, "plan": "free"} if raw == "eyc_live_good" else None,
        quota=quota, record=lambda account, tools: recorded.append((account["id"], tools))))
    return api, recorded, quota_calls


def _tool(tc, url=URL, headers=None):
    body = {"jsonrpc": "2.0", "id": 5, "method": "tools/call",
            "params": {"name": "list_batches", "arguments": {}}}
    return tc.post(url, json=body, headers=headers or {}).json()


def test_keyed_tool_calls_count_toward_plan_and_key_works_in_url(monkeypatch):
    api, recorded, quota_calls = _metered_app(monkeypatch)
    with TestClient(api, headers={"Accept": "application/json, text/event-stream"}) as tc:
        assert "result" in _tool(tc, headers={"Authorization": "Bearer eyc_live_good"})
        assert "result" in _tool(tc, url=URL + "?key=eyc_live_good")
        # Handshake traffic is free; only tools/call is metered.
        tc.post(URL, json={"jsonrpc": "2.0", "id": 1, "method": "ping"}, headers={"X-API-Key": "eyc_live_good"})
    assert quota_calls == [(7, 1), (7, 1)]
    assert recorded == [(7, ["list_batches"]), (7, ["list_batches"])]


def test_keyed_over_quota_gets_readable_rpc_error(monkeypatch):
    api, recorded, _ = _metered_app(monkeypatch, quota_ok=False)
    with TestClient(api, headers={"Accept": "application/json, text/event-stream"}) as tc:
        res = _tool(tc, headers={"X-API-Key": "eyc_live_good"})
    assert res["id"] == 5 and "Daily limit reached" in res["error"]["message"]
    assert "exploreyc.com/pricing" in res["error"]["message"] and recorded == []


def test_anonymous_daily_cap_points_to_free_key(monkeypatch):
    import companies_mcp
    monkeypatch.setattr(companies_mcp, "ANON_DAILY_TOOL_CALLS", 2)
    api, recorded, quota_calls = _metered_app(monkeypatch)
    with TestClient(api, headers={"Accept": "application/json, text/event-stream"}) as tc:
        assert "result" in _tool(tc) and "result" in _tool(tc)
        # A made-up token is treated as anonymous, so it can't reset the cap.
        res = _tool(tc, headers={"Authorization": "Bearer made-up"})
    assert "Free MCP limit reached" in res["error"]["message"] and "?key=" in res["error"]["message"]
    assert recorded == [] and quota_calls == []


def test_anonymous_cap_is_off_by_default(monkeypatch):
    api, recorded, quota_calls = _metered_app(monkeypatch)
    with TestClient(api, headers={"Accept": "application/json, text/event-stream"}) as tc:
        assert all("result" in _tool(tc) for _ in range(5))
    assert recorded == [] and quota_calls == []


def test_client_ip_prefers_cloudflare_then_forwarding_headers():
    from types import SimpleNamespace
    def req(headers, host="10.0.0.9"):
        return SimpleNamespace(headers=headers, client=SimpleNamespace(host=host))
    assert ratelimit.client_ip(req({"cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2"})) == "1.1.1.1"
    assert ratelimit.client_ip(req({"x-real-ip": "3.3.3.3"})) == "3.3.3.3"
    assert ratelimit.client_ip(req({"x-forwarded-for": "4.4.4.4, 10.0.0.1"})) == "4.4.4.4"
    assert ratelimit.client_ip(req({})) == "10.0.0.9"
