# ExploreYC 3.0 — Product Hunt launch plan

Updated 2026-12-20 for the ExploreYC 3.0 relaunch: **ExploreYC World + MCP for Claude & ChatGPT + Startup Terminal**.

| | |
|---|---|
| Companies in database | **29,589** |
| Companies on the globe | **5,591** |
| Previous PH launches | **#1 Product of the Day** (567 upvotes), **#2 Product of the Week** (API) |
| Product Hunt followers | **~1,500** |
| Visitors, last 30 days | **2,159+** across **81+** countries |

---

## 1. Core Positioning

**ExploreYC 3.0** — *The startup intelligence platform for humans and AI agents.*

Discover startups on an interactive 3D globe, monitor watchlists in a Bloomberg-style Startup Terminal, or connect the live dataset directly inside **Claude** and **ChatGPT** via MCP.

- **Tagline (60 chars):** `Startup intelligence on a 3D globe & in Claude/ChatGPT`
- **Pitch:** Research 29,000+ startups across Y Combinator, a16z, Product Hunt and Hacker News — explore them on a 3D globe, track changes in Terminal, or connect our read-only MCP server (`https://api.exploreyc.com/mcp`) to Claude and ChatGPT. Founders can put their startup on the globe (first 20 founding plots free, paid listings from $5).

---

## 2. Launch-Readiness Checklist

1. **Seed 20 real founding startups onto World** across multiple continents so the globe looks active from every angle.
2. **Test live Stripe checkout** end-to-end ($5 standard plot + $19/wk Featured + $49/mo Featured Plus) before launch.
3. **Verify MCP connector in both Claude and ChatGPT** (`https://api.exploreyc.com/mcp`) with real demo prompts:
   - Search YC fintech startups hiring in Europe
   - Find competitors and compare companies side by side
   - Open matching startups on `exploreyc.com/world?ids=...`
4. **Produce 45–60s demo video + 6 screenshots**:
   1. Claude/ChatGPT querying ExploreYC MCP and opening results on the 3D globe
   2. ExploreYC World 3D globe + country panel with founder listings
   3. Startup Terminal (Bloomberg-style watchlist & live change feed)
   4. Database & Company intelligence view
   5. `/mcp` one-click setup page
   6. `/advertise` & World placement performance dashboard
5. **Verify mobile checkout & Core Web Vitals** (`npm run lint`, `npm run build`, Playwright smoke checks).

---

## 3. World & Sponsorship Pricing

| Offering | Price | Placement & Benefit |
|---|---|---|
| Founding startup | Free | First 20 approved startups on the globe |
| Standard listing | $5 once | Logo, link, tagline and shareable plot page |
| Featured | $19/week | Prominent country placement (7 days) |
| Featured Plus | $49/month | Extended featured visibility (30 days) |
| Country sponsor | $99/month | Dedicated country page sponsorship |
| Global sponsor | $249/month | Native sponsor strip across Homepage, Database, Company profiles, API docs & World |

Paid placements and sponsorships are always clearly labeled (`Sponsored` / `Promoted`) and **never** influence organic search results or MCP responses.

---

## 4. Launch-Day Playbook

- **T-0 (00:01 PT):** Publish under the existing Product Hunt listing (retaining follower notifications & history), post the founder first comment immediately explaining the free open-source dataset + MCP + World monetization transparently.
- **T+0 → T+2h:** Reply to every comment quickly; share the live demo clip showing Claude -> World -> Startup Terminal -> Put your startup on the map.
- **Track:** Search queries, MCP tool calls, Terminal watchlist adds, founding/paid plot checkouts, and sponsor clicks.
