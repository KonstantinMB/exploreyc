# ExploreYC Chrome Extension

Standalone Manifest V3 extension for instant startup intelligence across LinkedIn, Product Hunt, Hacker News, GitHub, and X — plus on-demand VC portfolio capture into ExploreYC.

## Install (Load Unpacked)

Works in **Chrome**, **Arc**, and **Brave**:

1. Open `chrome://extensions` (or `arc://extensions` / `brave://extensions`).
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `extension/` directory.
4. Pin **ExploreYC** from the extensions toolbar menu.

## Features

### 1. In-Page Startup Intelligence Pill
Automatically activates on:
- **LinkedIn** company pages (`linkedin.com/company/*`)
- **Product Hunt** posts (`producthunt.com/posts/*`)
- **Hacker News** items (`news.ycombinator.com/item*`, including `Show HN` / `Launch HN`)
- **GitHub** organization and repository pages (`github.com/*`)
- **X / Twitter** profiles (`x.com/*`, `twitter.com/*`)

When a matching company exists in ExploreYC, a dismissible floating pill appears in the bottom-right with Source badge, YC Batch, Hiring status, Team Size, Funding, **Compare / Profile**, and **Watch in Terminal**.

### 2. Search & Watchlist (Popup Tab 1)
- Instant search across all ExploreYC sources (`yc`, `a16z`, `hn`, `ph`, etc.).
- Star companies into your extension watchlist (`chrome.storage.local`) and open them directly in:
  - **Terminal** (`https://exploreyc.com/terminal?watch=...`)
  - **Compare** (`https://exploreyc.com/compare?ids=...`)
  - **World** (`https://exploreyc.com/world?ids=...`)

### 3. Capture VC Portfolios (Popup Tab 2)
1. Browse any portfolio page, such as:
   - `https://www.thetwentyminutevc.com/` (20VC)
   - `https://www.projecteurope.co/` (Project Europe)
   - `https://www.techstars.com/portfolio` (Techstars)
   - `https://a16z.com/portfolio/` / `https://speedrun.a16z.com/`
2. Open the extension popup and switch to **Capture Portfolio**.
3. Choose the **Portfolio Source** (e.g. `20vc`, `techstars`, `antler`, `speedrun`, `a16z`, `project_europe`, `sequoia`, or custom).
4. Click **Scan Current Tab** to extract outbound startup cards (`name`, `website`, `one_liner`, `logo_url`, `location`), filtering out social/nav/footer links.
5. Uncheck or edit any rows in the preview table.
6. Enter your **Admin / Cron Secret** (`X-Admin-Secret`) and click **Push to ExploreYC** (`POST /api/admin/ingest-capture`).

## Configure API & Admin Secret

Click the **⚙** button in the top-right of the popup to:
- Switch **API Base URL** between production (`https://api.exploreyc.com`) and local development (`http://localhost:8000`).
- Save your **Admin / Cron Secret** in `chrome.storage.local`.
