import React from 'react';
import { useLocation } from 'react-router-dom';

const BRAND = 'ExploreYC';
const DEFAULT_TITLE = `${BRAND} — Free YC Data, Startup Database, REST API & MCP`;

const EXACT: Record<string, string> = {
  '/': DEFAULT_TITLE,
  '/analytics': 'Startup Insights — Industries, Cohorts & Hiring',
  '/database': 'Startup Database — Free YC Data, a16z, Antler & 20VC',
  '/world': 'ExploreYC World — Interactive 3D Map of Global Startups',
  '/map': 'ExploreYC World — Interactive 3D Map of Global Startups',
  '/terminal': 'Startup Terminal — Watchlist & Live Startup Signals',
  '/mcp': 'ExploreYC MCP — Startup & YC Data for Claude & ChatGPT',
  '/pricing': 'Pricing — Free YC Data, MCP Access & API Quotas',
  '/advertise': 'Advertise on ExploreYC — Reach Founders & Developers',
  '/founders/leaderboard': 'Founder Leaderboard — Top YC Founders Ranked',
  '/idea': 'Startup Idea Breakdown — Similar Companies & Sectors',
  '/analytics/batches': 'YC Batch Analytics — Cohort Trends from S05 to Today',
  '/funding': 'Startup Funding Leaderboard — Top Funded Companies',
  '/tools': 'Free Startup Tools — Idea Validator & Success Predictor',
  '/hiring': 'Startup Hiring Board — Live Jobs & Hiring Startups',
  '/hiring/analytics': 'Startup Hiring Analytics — Salary & Role Trends',
  '/founders': 'For Founders — PG Essays & Startup Intelligence',
  '/roadmap': 'Product Roadmap — Open-Source Startup Platform',
  '/share': 'Share Startup Cards & Visualizations — Founder Hub',
  '/validator': 'Startup Idea Validator — Compare Against Startups',
  '/success-predictor': 'Startup Success Predictor — AI Market Scoring',
  '/research': 'AI Company Research — Live Startup Intelligence',
  '/research-hub': 'Startup Research Hub — Shared AI Market Memos',
  '/admin': 'Admin Dashboard — Startup Directory Operations',
  '/verify-email': 'Verify Email — Daily Startup Digest Subscription',
  '/explore': DEFAULT_TITLE,
  '/api-docs': 'Free YC Data & Startup REST API Reference Docs',
  '/dashboard': 'Developer Dashboard — API Keys & Usage Quotas',
  '/login': 'Developer Login — ExploreYC REST API & MCP',
  '/signup': 'Create Developer Account — Free Startup API Key',
};

function titleForPath(pathname: string): string {
  const exact = EXACT[pathname];
  if (exact) return exact === DEFAULT_TITLE ? exact : `${exact} | ${BRAND}`;

  // Dynamic routes — match by prefix / pattern.
  if (pathname.startsWith('/world/')) return `Startup Hub & Country Profile | ExploreYC World`;
  if (pathname.startsWith('/founder/')) return `Y Combinator Founder Profile & Portfolio | ${BRAND}`;
  if (pathname.startsWith('/company/')) return `Startup Company Profile, Funding & Hiring | ${BRAND}`;
  if (pathname.startsWith('/share/company')) return `Shareable Startup Trading Card Generator | ${BRAND}`;
  if (pathname.match(/^\/batch\/.+\/wrapped$/)) return `YC Batch Wrapped — Cohort Analytics & Stats | ${BRAND}`;

  // Unknown route — NotFoundPage sets its own title via Helmet, but provide
  // a sensible default in case the title manager fires first.
  return `Page Not Found — Free Startup Database & API | ${BRAND}`;
}

export function PageTitleManager() {
  const location = useLocation();
  React.useLayoutEffect(() => {
    const path = location.pathname.replace(/\/+$/, '') || '/';
    const isDynamic =
      path.startsWith('/world/') ||
      path.startsWith('/founder/') ||
      path.startsWith('/company/') ||
      path.startsWith('/share/company') ||
      /^\/batch\/.+\/wrapped$/.test(path);
    if (isDynamic && document.querySelector('title[data-rh="true"]')) {
      return;
    }
    document.title = titleForPath(path);
  }, [location.pathname]);
  return null;
}
