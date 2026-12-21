# ExploreYC — Product Hunt launch #3 (draft)

Status: **draft created on Product Hunt, not scheduled** — launch id `1374210` under product `1219623`, editor: https://www.producthunt.com/posts/exploreyc-mcp/edit. Name `ExploreYC MCP`, tagline option 1, categories AI Agents / Investing / Data analysis, topics AI / Developer Tools / Venture Capital, MCP URL + open source set. Research pulled from the Product Hunt MCP on 2026-12-21.

## What the last two launches tell us

| Launch | Date | Tagline | Points | Rank |
|---|---|---|---|---|
| #1 `exploreyc` | Thu 2026-05-07 | Your data layer for Y Combinator's startup ecosystem | 166 | #5 of the day |
| #2 `exploreyc-2` | Wed 2026-07-08 | Open-source API for Y Combinator & a16z company data | 545 | #1 of the day |

Product page: `producthunt.com/products/yc-company-explorer` — 4.5★ (2 reviews), bootstrapped, ~1.5k followers.
Its product description is stale ("5,773+ Y Combinator companies") and the listing shows `has_mcp_server: false`, `open_source: false` — both wrong now.

**The 34 top-level comments on launch #2 asked, in order of frequency:**

1. **How fresh is the data?** (~10 separate comments — Henry Habib, Florent Berrez, Henry Jung, Hazy, Omri, Amjad, Kübra, Anthony…). We answered "daily" each time. → This launch must *show* freshness, not claim it. Startup Terminal's change feed is that proof.
2. **Entity resolution across sources** (Dipankar Sarkar, Luki, Chalermpon). We said "manual for now, will be hard with more sources." We now have 8 sources — need a real answer.
3. **Business model if it's free/open source?** (Ansari Adin — unanswered). We now have API plans, World plots and sponsor slots. Say so plainly.
4. **Is this authorized by YC / will YC shut it down?** (Chris Messina, Florian). The more sources we add, the less this is "a YC scraper" — lean into that.
5. **Expose the vector search to agents** (Akbar B). Shipped: the MCP server's `find_competitors` + `get_market_landscape`.
6. Bug: hiring job card → 404 (Grace Bennet, unanswered). Confirm fixed before launch.

## Competitive landscape (last 6 months on PH)

- **akta.pro** — "Private company data and signals API for the agent economy", MCP, **#1 of the day** (398 pts, Aug 25). Proves "company data for agents" can win a day.
- **Landbase** — "business data built for AI agents", MCP, #4 (Dec 2).
- **YC has it** — "describe your problem, get the YC startup", #5 (Jul 24).
- **Y Combinator now has an official MCP** (`api.ycombinator.com/v1/mcp`). → Do **not** pitch "YC data in Claude." Pitch *every accelerator and VC in one place*, which YC's own server can't do.

## Positioning

**One line:** The startup database for AI agents — YC, a16z, Speedrun, Antler and 20VC in one MCP server, with a live change feed and a 3D world map.

Lead with the MCP (it's the category that's winning days right now and it answers the "agent access" request from last launch). Freshness proof (Terminal) is the second beat. World map is the visual hook for the gallery, not the headline — no paid plots exist yet, so don't make them the story.

### Copy drafts (pick one tagline)

Taglines (≤60 chars):
- `Every accelerator's startups, inside Claude and ChatGPT` (55)
- `The startup database your AI agent can query` (44)
- `YC, a16z, Antler & 20VC startups — one MCP server` (50)

Launch name: `ExploreYC MCP` (launches under the existing product, so followers get notified).

Description (≤500 chars):
> ExploreYC is an open-source database of 8,000+ funded startups from Y Combinator, a16z, a16z Speedrun, Antler and 20VC, plus 55,000 Product Hunt and Hacker News launches. Connect it to Claude, ChatGPT or Cursor in one URL and ask things like "fintech startups hiring in Europe, compare the top 3". A live terminal shows what changed each day, and a 3D world map shows where it's all being built. Free to use, open source, with a paid API for heavy use.

### Maker's first comment (draft, his voice — edit freely)

> Hey PH, Konstantin here again 👋
>
> In July you took ExploreYC to #1 Product of the Day — thank you. Since then 2,099 people from 81 countries used it in the last 30 days alone. I read every comment, and the questions were pretty consistent. So this launch is my answer to them:
>
> **"Can my agent use it?"** Yes. ExploreYC is now an MCP server. Paste `https://api.exploreyc.com/mcp` into Claude, ChatGPT or Cursor and you get 11 tools: search, compare, find competitors, market landscape, hiring, founders, and a link that drops the results onto a world map.
>
> **"Is it only YC?"** Not anymore. YC, a16z, a16z Speedrun, Antler and 20VC — 8,000+ funded startups — plus 55k Product Hunt and HN launches.
>
> **"How fresh is the data?"** You asked this about ten times 😅 Instead of saying "daily" again, there's now a Startup Terminal that shows exactly what changed: new companies, hiring flips, batch moves. Set a watchlist and get an email or Slack ping.
>
> **"How do you make money?"** The data and code stay free and open source. There's a paid API tier for heavy use, and founders can pin their startup on the world map.
>
> Also new: side-by-side compare, and a Chrome extension that shows a startup's profile when you're on its site.
>
> Still a solo side project from Sofia. Tell me what to build next 🙏

### Gallery (6 images, in this order)

1. Claude answering a startup question via the ExploreYC MCP (with tool calls visible)
2. `/mcp` setup page — one URL, Claude / ChatGPT / Cursor / VS Code tabs
3. Startup Terminal — change feed + watchlist alert
4. `/compare` with 4 startups from different sources
5. World globe with country leaderboard
6. Source breakdown: YC / a16z / Speedrun / Antler / 20VC / PH / HN counts

Video (45s): Claude prompt → tool calls → compare link → terminal → globe → URL card.

### Social proof: the #1 badge + live audience

Reuse the homepage credential strip (`frontend/src/components/LiveTrafficBadge.tsx` beside the two PH badges): **"#1 Product of the Day · Product Hunt"** + the live counter ("Just you here right now / 2,099 visitors · 81 countries · 30 days", fed by `/api/world/audience`).

Where it goes:
- **Gallery image #1** — crop the Claude/MCP shot so the badge strip sits in the top corner. First thing people see on the launch card: "this already won once."
- **Gallery image #6** — pair it with the source counts: "#1 Product of the Day → now 8 sources, 63k records, 81 countries."
- **Maker comment** — one line: "Last launch hit #1 of the day; since then 2,099 people from 81 countries used it in the last 30 days."
- **Launch-day homepage** — keep the badge in the hero and add a "We're live on Product Hunt today" link to the new launch for the day (swap back after).
- **Video end card** — badge + `exploreyc.com`.

Refresh the numbers from `/api/world/audience` the day before launch; they move daily (2026-12-21: 2,099 visitors, 81 countries, 13,579 pageviews / 30d).

### Listing fields to set

- `mcpServerUrls`: `https://api.exploreyc.com/mcp` (puts us in PH's MCP directory — currently missing)
- `openSource`: true, `pricingType`: `free_options`, `bootstrapped`: true, `soloMaker`: true
- Categories: move from *Data visualization / Search* toward MCP / developer tools / investing (IDs come from `get_launch_context`, needs PH sign-in)
- Update the product page description (still says 5,773 YC companies)

## Must be true before booking a day

- [ ] Daily cron succeeds end to end (failed 2026-12-21 with Cloudflare 524 before PR #102 deployed). YC count back to ~6,400 — it's the #1 question, data must actually be fresh.
- [ ] Techstars shows 0 companies — either fix the adapter or keep it hidden everywhere.
- [ ] Hiring job links don't 404 (reported on launch #2, never answered).
- [ ] Terminal shows a populated feed on launch day.
- [ ] Decide what World shows with 0 paid plots — seed a handful of real founders or keep it out of the copy.
- [ ] Optional: Chrome Web Store listing approved (2–5 days review) — otherwise drop it from the comment.

## Timing

Launch #2 was 2026-07-08, so mid-January 2027 is ~6 months later. Candidates: **Tue 2027-01-12** or **Wed 2027-01-13** (both prior launches were Wed/Thu). Confirm with `suggest_launch_days` once the draft exists on PH.
