/**
 * Build-time per-route SEO, AEO & GEO prerender.
 *
 * Non-JS crawlers and AI search bots (GPTBot, OAI-SearchBot, PerplexityBot,
 * ClaudeBot, Bingbot) read static HTML before or without running JS. This script
 * writes `dist/<route>/index.html` (and enriches `dist/index.html`) with:
 *   1. Exact <title>, <meta name="description">, canonical, OG/Twitter tags
 *   2. BreadcrumbList + page-specific JSON-LD schema
 *   3. Clean semantic SSR HTML inside `<div id="root">` (H1, citable factual
 *      summary, data sources table/list, navigation links, and FAQ on `/`),
 *      which React cleanly replaces on client mount (`createRoot().render()`).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const ORIGIN = 'https://exploreyc.com';
const REPO = 'https://github.com/KonstantinMB/exploreyc';

const FAQS = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'faqs.json'), 'utf8'),
);

function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function setMetaByName(html, name, content) {
  const re = new RegExp(`<meta\\b[^>]*\\bname="${name}"[^>]*>`, 'i');
  return html.replace(re, `<meta name="${name}" content="${escAttr(content)}">`);
}

function setMetaByProp(html, prop, content) {
  const re = new RegExp(`<meta\\b[^>]*\\bproperty="${prop}"[^>]*>`, 'i');
  return html.replace(re, `<meta property="${prop}" content="${escAttr(content)}">`);
}

function setTitle(html, title) {
  return html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escAttr(title)}</title>`);
}

function setCanonical(html, url) {
  const re = /<link\b[^>]*\brel="canonical"[^>]*>/i;
  const tag = `<link rel="canonical" href="${escAttr(url)}">`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

function appendJsonLd(html, obj) {
  const tag = `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
  return html.replace('</head>', `    ${tag}\n  </head>`);
}

function breadcrumbJsonLd(path, name) {
  if (path === '/') return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ExploreYC', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name, item: `${ORIGIN}${path}` },
    ],
  };
}

function injectRootShell(html, route, includeFaqs = false) {
  const navLinks = [
    ['/', 'Home'],
    ['/database', 'Startup Database (YC Data & All Sources)'],
    ['/world', 'ExploreYC World (3D Globe)'],
    ['/terminal', 'Startup Terminal'],
    ['/compare', 'Compare Startups'],
    ['/analytics', 'Analytics & Insights'],
    ['/analytics/batches', 'YC Batch Analytics'],
    ['/funding', 'Funding Leaderboard'],
    ['/hiring', 'Hiring Board'],
    ['/tools', 'Founder Tools'],
    ['/validator', 'Idea Validator'],
    ['/api-docs', 'REST API Docs'],
    ['/mcp', 'MCP Server (Claude & ChatGPT)'],
    ['/pricing', 'Pricing'],
  ]
    .map(([href, label]) => `<li><a href="${href}">${escHtml(label)}</a></li>`)
    .join('');

  const faqHtml = includeFaqs
    ? `<section aria-label="Frequently Asked Questions"><h2>FAQ — YC Data, Startup Database &amp; Free API</h2>${FAQS.map(
        ({ q, a }) => `<article><h3>${escHtml(q)}</h3><p>${escHtml(a)}</p></article>`,
      ).join('')}</section>`
    : '';

  const shell = `<main style="max-width:58rem;margin:0 auto;padding:2rem 1rem;font-family:system-ui,-apple-system,sans-serif;line-height:1.6">
  <header>
    <h1>${escHtml(route.h1 || route.title)}</h1>
    <p>${escHtml(route.summary || route.description)}</p>
  </header>
  ${route.details ? `<section><p>${escHtml(route.details)}</p></section>` : ''}
  <section aria-label="Indexed data sources">
    <h2>Data sources indexed on ExploreYC</h2>
    <ul>
      <li><strong>Y Combinator (YC Data):</strong> Full batch directory, funding, team size, founders, hiring and geo locations.</li>
      <li><strong>Andreessen Horowitz (a16z) &amp; a16z Speedrun:</strong> Portfolio companies, stages, sectors and exits.</li>
      <li><strong>Antler, 20VC &amp; Techstars:</strong> Global early-stage cohorts and regional hubs.</li>
      <li><strong>Product Hunt &amp; Hacker News:</strong> Launches, maker visibility and community startups.</li>
    </ul>
  </section>
  ${faqHtml}
  <nav aria-label="ExploreYC Directory"><h2>Explore ExploreYC</h2><ul>${navLinks}</ul></nav>
  <footer>
    <p>Free and open-source (MIT license): <a href="${REPO}">${REPO}</a> · REST API: <a href="https://api.exploreyc.com/api/v1/companies">api.exploreyc.com/api/v1</a> · MCP: <a href="${ORIGIN}/mcp">${ORIGIN}/mcp</a></p>
  </footer>
</main>`;

  return html.replace('<div id="root"></div>', `<div id="root">${shell}</div>`);
}

function applyMeta(baseHtml, m) {
  let html = baseHtml;
  const url = `${ORIGIN}${m.path}`;
  html = setTitle(html, m.title);
  html = setMetaByName(html, 'description', m.description);
  html = setCanonical(html, url);
  html = setMetaByProp(html, 'og:title', m.ogTitle || m.title);
  html = setMetaByProp(html, 'og:description', m.ogDescription || m.description);
  html = setMetaByProp(html, 'og:url', url);
  html = setMetaByName(html, 'twitter:title', m.ogTitle || m.title);
  html = setMetaByName(html, 'twitter:description', m.ogDescription || m.description);
  html = setMetaByName(html, 'twitter:url', url);
  if (m.ogImage) {
    const img = m.ogImage.startsWith('http') ? m.ogImage : `${ORIGIN}${m.ogImage}`;
    html = setMetaByProp(html, 'og:image', img);
    html = setMetaByName(html, 'twitter:image', img);
    if (m.ogImageAlt) html = setMetaByProp(html, 'og:image:alt', m.ogImageAlt);
  }
  const bc = breadcrumbJsonLd(m.path, m.h1 || m.title);
  if (bc) html = appendJsonLd(html, bc);
  if (m.jsonLd) html = appendJsonLd(html, m.jsonLd);
  html = injectRootShell(html, m, false);
  return html;
}

const ALL_SOURCES_STR = 'Y Combinator, a16z, a16z Speedrun, Antler, 20VC, Product Hunt, Hacker News & Techstars';

const ROUTES = [
  {
    path: '/database',
    h1: 'Startup Database — Free YC Data & Multi-Source Company Directory',
    title: 'Startup Database — Free YC Data, a16z, Antler, 20VC & Product Hunt | ExploreYC',
    description:
      `Searchable, free open-source database of 60,000+ startups and YC data across ${ALL_SOURCES_STR}. Filter by source, batch, industry, country, funding & hiring.`,
    summary:
      `ExploreYC Database aggregates over 60,000 startup records across ${ALL_SOURCES_STR}. Search founders, industries, funding totals, hiring status, and batch cohorts for free or pull structured JSON via the open-source API.`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'ExploreYC YC Data & Multi-Source Startup Database',
      alternateName: ['YC Data', 'Y Combinator Startup Dataset', 'ExploreYC Company Database'],
      description:
        `A free, open-source dataset of 60,000+ startups from ${ALL_SOURCES_STR}, with company name, batch, industry, country, team size, hiring status, founders and funding.`,
      url: `${ORIGIN}/database`,
      license: 'https://opensource.org/licenses/MIT',
      isAccessibleForFree: true,
      keywords: ['YC data', 'Y Combinator dataset', 'a16z', 'Speedrun', 'Antler', '20VC', 'Product Hunt', 'Hacker News', 'startups', 'open source API'],
      creator: { '@type': 'Organization', name: 'ExploreYC', url: `${ORIGIN}/` },
      distribution: {
        '@type': 'DataDownload',
        encodingFormat: 'application/json',
        contentUrl: 'https://api.exploreyc.com/api/v1/companies',
      },
    },
  },
  {
    path: '/api-docs',
    h1: 'ExploreYC Free REST API — YC Data & Startup Datasets',
    title: 'Free YC Data & Startup REST API — JSON over HTTPS (Open Source) | ExploreYC',
    description:
      `Free, open-source REST API for YC data and startup intelligence across ${ALL_SOURCES_STR}. Endpoints for companies, search, stats, batches and maps.`,
    ogTitle: 'Free YC Data & Multi-Source Startup REST API | ExploreYC',
    ogDescription:
      `Public REST API over ${ALL_SOURCES_STR} company data. JSON over HTTPS, API-key auth, free tier, MIT open source.`,
    summary:
      `Pull structured JSON for 60,000+ startups across ${ALL_SOURCES_STR} without writing web scrapers. Includes full-text search, source/batch/industry filters, founder leaderboards, and geocoded map coordinates.`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'ExploreYC API',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      url: `${ORIGIN}/api-docs`,
      description:
        `Free, open-source REST API for startup data across ${ALL_SOURCES_STR}. Companies, search, stats, batches, industries, countries and maps.`,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  },
  {
    path: '/world',
    h1: 'ExploreYC World — Interactive 3D Startup Globe',
    title: 'ExploreYC World — Interactive 3D Map of Global Startups | ExploreYC',
    description:
      `Interactive 3D globe mapping startups from ${ALL_SOURCES_STR} — density hotspots, source & industry filters, hiring overlay, and startup spotlight placements.`,
    ogTitle: 'ExploreYC World — Interactive 3D Startup Map',
    ogDescription:
      `Explore startups from YC, Antler, Speedrun, Techstars, Product Hunt & Hacker News on one 3D globe. Feature your startup from $5.`,
    ogImage: '/og-world.png',
    ogImageAlt: 'ExploreYC World — an interactive 3D globe of global startups',
    summary:
      `Explore thousands of geolocated startups across ${ALL_SOURCES_STR} on an interactive 3D globe. Filter pins by data source, cohort, industry, and hiring status, or spotlight your company in any country.`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'ExploreYC World',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Any',
      url: `${ORIGIN}/world`,
      description:
        `Interactive 3D globe of mapped startups across ${ALL_SOURCES_STR}, with source/industry/hiring filters and country leaderboards.`,
      keywords: ['startup map', '3D globe', 'YC data map', 'Antler startups', 'Speedrun', 'startup hubs'],
      offers: { '@type': 'Offer', price: '5', priceCurrency: 'USD' },
    },
  },
  {
    path: '/mcp',
    h1: 'ExploreYC MCP Server for Claude, ChatGPT, Cursor & VS Code',
    title: 'ExploreYC MCP — Startup Data & YC Data for Claude & ChatGPT | ExploreYC',
    description:
      `Connect Claude, ChatGPT, Cursor and VS Code to 60,000+ startups via the free hosted ExploreYC MCP server at api.exploreyc.com/mcp. 11 read-only research tools.`,
    ogTitle: 'ExploreYC MCP Server for Claude, ChatGPT & Cursor',
    ogDescription:
      `Connect your AI assistant to 60,000+ startups across ${ALL_SOURCES_STR} via Streamable HTTP MCP.`,
    summary:
      `Query live YC data and multi-source startup intelligence directly inside Claude, ChatGPT, Cursor, or VS Code using Streamable HTTP at https://api.exploreyc.com/mcp with zero API key required for public tools.`,
  },
  {
    path: '/analytics',
    h1: 'Startup Database Analytics — Industries, Geography, Cohorts & Hiring',
    title: 'Startup Analytics & YC Data Trends — Industries, Cohorts & Hiring | ExploreYC',
    description:
      `Charts, distributions and benchmarks across 60,000+ startups from ${ALL_SOURCES_STR}: active statuses, sectors, countries, batches and hiring trends.`,
    summary:
      `Analyze sector breakdown, geographic concentration, Y Combinator batch growth, company status ratios, and active hiring demand across the multi-source startup database.`,
  },
  {
    path: '/analytics/batches',
    h1: 'Y Combinator Batch Analytics — Cohort Trends from S05 to Today',
    title: 'YC Batch Analytics — Cohort Size, Sectors & Hiring Trends | ExploreYC',
    description:
      'Compare every Y Combinator batch chronologically: cohort size, AI & B2B sector share, active hiring rate, and top hubs.',
    summary:
      'Full chronological analytics across 45+ Y Combinator cohorts, tracking startup volume, industry shifts, team size distribution, and hiring velocity.',
  },
  {
    path: '/terminal',
    h1: 'Startup Terminal — Bloomberg-Style Watchlist & Live Signals',
    title: 'Startup Terminal — Watchlist & Live Startup Signals | ExploreYC',
    description:
      `Screen 60,000+ startups across ${ALL_SOURCES_STR}, monitor your watchlist, and spot live hiring, team size, status, and funding changes.`,
    summary:
      'High-density screening console built for founders, operators, and investors to track startups across all indexed sources with keyboard shortcuts and real-time diff alerts.',
  },
  {
    path: '/compare',
    h1: 'Compare Startups Side by Side',
    title: 'Compare Startups Side by Side — Funding, Team & Hiring | ExploreYC',
    description:
      `Compare startups side by side across ${ALL_SOURCES_STR} — funding, team size, hiring status, cohort, and HQ location.`,
    summary:
      'Side-by-side comparison matrix for any startups in ExploreYC, covering funding raised, headcount, hiring status, cohort history, and headquarters.',
  },
  {
    path: '/pricing',
    h1: 'ExploreYC Pricing — Free Data Explorer, MCP & API Plans',
    title: 'Pricing — Free YC Data, MCP Access & API Quotas | ExploreYC',
    description:
      'Browse 60,000+ startups, Terminal monitoring, World globe, and the public MCP connector for free. Upgrade only if you need higher daily REST API volume.',
    summary:
      'Web search, AI tools, World globe, and public MCP are free. Developer REST API tiers start at $0/month (5 requests/day) with Pro ($50/mo) and Max ($500/mo) options.',
  },
  {
    path: '/advertise',
    h1: 'Advertise on ExploreYC — Native Sponsor Placements & World Listings',
    title: 'Advertise on ExploreYC — Reach Founders & Developers | ExploreYC',
    description:
      'Sponsor placements across ExploreYC Homepage, Startup Database, Company profiles, REST API docs, and World country leaderboards.',
    summary:
      'Put dev tools, infrastructure, AI platforms, and early-stage products in front of founders, engineers, and investors researching startups on ExploreYC.',
  },
  {
    path: '/hiring',
    h1: 'Startup Hiring Board — Open Roles & Hiring Companies',
    title: 'Startup Hiring Board — Live Jobs & Hiring Startups | ExploreYC',
    description:
      'Browse open engineering, product, and GTM jobs alongside hiring startups across our database. Filter by role, salary, remote status, cohort and location.',
    summary:
      'Live startup job openings and actively hiring companies across engineering, product, design, operations, and growth — updated daily.',
  },
  {
    path: '/hiring/analytics',
    h1: 'Startup Hiring & Salary Market Analytics',
    title: 'Startup Hiring Analytics — Salary Benchmarks & Open Role Trends | ExploreYC',
    description:
      'Real-time compensation benchmarks, remote vs. on-site ratios, and hiring demand across venture-backed startups.',
    summary:
      'Data-backed hiring analytics showing salary bands, top hiring roles, remote share, and fastest-hiring startup sectors.',
  },
  {
    path: '/funding',
    h1: 'Startup Funding Leaderboard — Top Funded Startups & Investors',
    title: 'Startup Funding Leaderboard — Top Funded Companies & Rounds | ExploreYC',
    description:
      'Interactive ranking and investor network graph of top funded startups by total capital raised, last round stage, and valuation signals.',
    summary:
      'Explore top funded startups, total capital raised, round stages, and co-investor networks in an interactive leaderboard.',
  },
  {
    path: '/founders',
    h1: 'For Founders — Paul Graham Essays, YC News & Accelerator Updates',
    title: 'For Founders — PG Essays & Startup Resources | ExploreYC',
    description:
      'Curated startup founder reading room featuring Paul Graham essays, live Y Combinator updates, and founder leaderboards.',
    summary:
      'Founder library bringing together canonical startup essays, live accelerator updates, and links to top Y Combinator alumni leaderboards.',
  },
  {
    path: '/founders/leaderboard',
    h1: 'Y Combinator Founder Leaderboards',
    title: 'Founder Leaderboards — Top YC Founders by Funding & Exits | ExploreYC',
    description:
      'Ranked leaderboards of Y Combinator founders — serial builders, most funded founders, biggest exits, and unicorn creators.',
    summary:
      'Discover Y Combinator alumni ranked across serial company counts, aggregate capital raised, acquisitions, IPOs, and unicorn companies built.',
  },
  {
    path: '/tools',
    h1: 'Free Startup Tools — Idea Validator, Predictor, Compare & Funding',
    title: 'Free Startup Tools — Idea Validator & Success Predictor | ExploreYC',
    description:
      `Free tools powered by multi-source startup intelligence (${ALL_SOURCES_STR}): AI idea validator, success predictor, funding tracker, and batch wrapped.`,
    summary:
      'Suite of free research tools using semantic embeddings and live portfolio data to benchmark startup ideas, analyze competition, and explore funding.',
  },
  {
    path: '/validator',
    h1: 'Startup Idea Validator — Semantic Competitor Search Across 60,000+ Startups',
    title: 'Startup Idea Validator — Check Competitors Across Startups | ExploreYC',
    description:
      `Check if your startup idea already exists across ${ALL_SOURCES_STR} using AI semantic similarity search. Instant market crowding & sector breakdown.`,
    summary:
      'Enter any startup concept to match against 60,000+ existing startups using semantic vector search, surfacing competitors, cohort timelines, and sector concentration.',
  },
  {
    path: '/success-predictor',
    h1: 'Startup Success Predictor',
    title: 'Startup Success Predictor — AI Market & Benchmark Scoring | ExploreYC',
    description:
      'Benchmark your startup concept and team profile against historical startup cohorts across our multi-source company database.',
    summary:
      'Evaluate market crowding, idea novelty, and team execution signals against thousands of venture-backed startups.',
  },
  {
    path: '/research',
    h1: 'AI Company Research — Deep Intelligence on Any Startup',
    title: 'AI Company Research — Startup Dossiers & Signals | ExploreYC',
    description:
      `Generate live competitive research, traction signals, news summaries, and investor briefs for startups across ${ALL_SOURCES_STR}.`,
    summary:
      'Run instant company intelligence dossiers combining multi-source firmographics, hiring signals, funding rounds, and live web research.',
  },
  {
    path: '/research-hub',
    h1: 'AI Startup Research Hub',
    title: 'Startup Research Hub — Shared AI Briefs & Market Deep Dives | ExploreYC',
    description:
      'Browse AI-assisted deep research memos, competitive landscapes, and recent market lookups generated on ExploreYC.',
    summary:
      'Public archive of AI-assisted startup intelligence briefs covering competitors, product positioning, traction, and recent news.',
  },
  {
    path: '/share',
    h1: 'Share Startup Cards, Charts & Market Snapshots',
    title: 'Share Startup Trading Cards & Cohort Highlights | ExploreYC',
    description:
      'Export clean, shareable startup trading cards and batch analytics visualizations across Y Combinator, a16z, Speedrun, Antler, and 20VC.',
    summary:
      'Generate crisp social cards and data snapshots for any startup or cohort on ExploreYC.',
  },
  {
    path: '/roadmap',
    h1: 'ExploreYC Product Roadmap — Open-Source Startup Intelligence',
    title: 'Product Roadmap — ExploreYC Open-Source Startup Platform | ExploreYC',
    description:
      'Public roadmap for ExploreYC — multi-source scrapers, World 3D globe, MCP integrations, Terminal alerts, and open-source API.',
    summary:
      'See shipped milestones and upcoming features for the MIT-licensed open-source ExploreYC startup intelligence platform.',
  },
];

function main() {
  const base = readFileSync(join(DIST, 'index.html'), 'utf8');

  // Homepage: bake FAQPage JSON-LD + semantic SSR body inside #root for bots
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
  const homeRoute = {
    path: '/',
    h1: 'ExploreYC — Free YC Data, Open-Source Startup Database, REST API & MCP',
    summary:
      `ExploreYC is a free, open-source (MIT) platform for exploring YC data and 60,000+ startups across ${ALL_SOURCES_STR}. Search founders, batches, funding, hiring roles, and geographic hubs in the web database, Terminal, REST API, or MCP server for Claude and ChatGPT.`,
    details:
      `Looking for YC data or a unified venture startup dataset? Browse every Y Combinator cohort from S05 to today alongside a16z, a16z Speedrun, Antler, 20VC, Techstars, Product Hunt, and Hacker News without paywalls or mandatory signup.`,
  };
  let homeHtml = appendJsonLd(base, faqSchema);
  homeHtml = injectRootShell(homeHtml, homeRoute, true);
  writeFileSync(join(DIST, 'index.html'), homeHtml);

  let count = 0;
  for (const m of ROUTES) {
    const html = applyMeta(base, m);
    const dir = join(DIST, m.path.replace(/^\//, ''));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
    count++;
  }
  console.log(`prerender-seo: wrote ${count} route HTML files + homepage SSR shell & FAQ schema`);
}

main();
