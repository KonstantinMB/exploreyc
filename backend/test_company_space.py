from fastapi.testclient import TestClient
import main

def test_company_space_ranks_peers_and_skips_duplicates():
    rows = [
        dict(id=1, name="DeepMark", slug="deepmark", industry="B2B", subindustry="B2B -> Security", tags='["AI","Cybersecurity"]', batch="Fall 2026", small_logo_thumb_url="https://x/a.png", dedupe_key="deepmark.me"),
        dict(id=2, name="ShieldCo", slug="shield", industry="B2B", subindustry="B2B -> Security", tags=["Cybersecurity"], batch="Summer 2026", is_hiring=1, country="US", funding_total_usd=2e6, small_logo_thumb_url="https://x/b.png"),
        dict(id=3, name="NoLogo", slug="nologo", industry="B2B", subindustry="B2B -> Security", tags=["Cybersecurity"], batch="Winter 2026"),
        dict(id=4, name="Dup", slug="dup", source="producthunt", dedupe_key="deepmark.me", industry="B2B", subindustry="B2B -> Security"),
        dict(id=5, name="Other", slug="other", industry="Consumer", tags=["Games"]),
    ] + [dict(id=10+i, name=f"Sec{i}", slug=f"sec{i}", industry="B2B", subindustry="B2B -> Security", batch="Fall 2026") for i in range(4)]
    main.company_cache._build_cache(rows)
    c = TestClient(main.app)
    r = c.get("/api/companies/1/space"); d = r.json()

    names = [s["name"] for s in d["similar"]]

    assert "Dup" not in names and "Other" not in names and names[0] == "ShieldCo"
    assert d["yc_batches"][-1]["batch"] == "Fall 2026" and d["yc_batches"][0]["batch"] == "Winter 2026"
    assert c.get("/api/companies/999/space").status_code == 404
