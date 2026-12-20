const DEFAULT_API_BASE = "https://api.exploreyc.com";
const WEB_BASE = "https://exploreyc.com";
const STORAGE_KEYS = {
  API_BASE: "exploreyc_api_base",
  ADMIN_SECRET: "exploreyc_admin_secret",
  WATCHLIST: "exploreyc_watchlist",
};

const LOOKUP_CACHE_TTL_MS = 5 * 60 * 1000;
const LOOKUP_CACHE_MAX = 200;
const lookupCache = new Map();

function normalizeApiBase(url) {
  const raw = (url || "").trim();
  if (!raw) return DEFAULT_API_BASE;
  return raw.replace(/\/+$/, "");
}

function normalizeDomain(input) {
  if (!input || typeof input !== "string") return "";
  let s = input.trim().toLowerCase();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) {
    s = "https://" + s;
  }
  try {
    const parsed = new URL(s);
    return parsed.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return input
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .split("?")[0];
  }
}

function normalizeName(input) {
  if (!input || typeof input !== "string") return "";
  return input
    .toLowerCase()
    .replace(/&amp;/g, "&")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function stripCorporateSuffix(normName) {
  return normName
    .replace(/\b(inc|incorporated|llc|ltd|limited|corp|corporation|gmbh|plc|co|hq)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function slugifyName(input) {
  if (!input || typeof input !== "string") return "";
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function getSettings() {
  const res = await chrome.storage.local.get([
    STORAGE_KEYS.API_BASE,
    STORAGE_KEYS.ADMIN_SECRET,
  ]);
  return {
    apiBaseUrl: normalizeApiBase(res[STORAGE_KEYS.API_BASE]),
    adminSecret: (res[STORAGE_KEYS.ADMIN_SECRET] || "").trim(),
  };
}

async function saveSettings({ apiBaseUrl, adminSecret }) {
  const payload = {};
  if (typeof apiBaseUrl === "string") {
    payload[STORAGE_KEYS.API_BASE] = normalizeApiBase(apiBaseUrl);
  }
  if (typeof adminSecret === "string") {
    payload[STORAGE_KEYS.ADMIN_SECRET] = adminSecret.trim();
  }
  await chrome.storage.local.set(payload);
  lookupCache.clear();
  return getSettings();
}

function buildTerminalWatchUrl(watchlist) {
  const ids = (watchlist || [])
    .map((item) => (typeof item === "object" && item !== null ? item.id : item))
    .filter((id) => id !== undefined && id !== null && id !== "");
  if (!ids.length) return `${WEB_BASE}/terminal`;
  return `${WEB_BASE}/terminal?watch=${encodeURIComponent(ids.join(","))}`;
}

async function getWatchlist() {
  const res = await chrome.storage.local.get([STORAGE_KEYS.WATCHLIST]);
  const list = Array.isArray(res[STORAGE_KEYS.WATCHLIST])
    ? res[STORAGE_KEYS.WATCHLIST]
    : [];
  return {
    watchlist: list,
    deepLink: buildTerminalWatchUrl(list),
  };
}

function compactCompanyForWatchlist(company) {
  if (!company || typeof company !== "object") return null;
  return {
    id: company.id,
    name: company.name || "",
    slug: company.slug || "",
    batch: company.batch || "",
    source: company.source || "yc",
    one_liner: company.one_liner || "",
    website: company.website || "",
    is_hiring: Boolean(company.is_hiring),
    team_size: company.team_size || company.employee_count || null,
    funding_total_usd: company.funding_total_usd || null,
    small_logo_thumb_url: company.small_logo_thumb_url || "",
  };
}

async function toggleWatch({ company, id }) {
  const targetId = company?.id ?? id;
  if (targetId === undefined || targetId === null) {
    throw new Error("Missing company id for watchlist toggle");
  }
  const { watchlist } = await getWatchlist();
  const exists = watchlist.some((item) => item.id === targetId);
  let next;
  if (exists) {
    next = watchlist.filter((item) => item.id !== targetId);
  } else {
    const entry = compactCompanyForWatchlist(company) || { id: targetId };
    next = [entry, ...watchlist];
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.WATCHLIST]: next });
  return {
    watchlist: next,
    watched: !exists,
    deepLink: buildTerminalWatchUrl(next),
  };
}

async function fetchCompanies(apiBaseUrl, searchQuery, limit = 3) {
  const response = await fetch(`${apiBaseUrl}/api/companies`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      search: searchQuery,
      source: "all",
      limit,
    }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`API ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

function pickBestMatch(candidates, { query, domain, name }) {
  if (!Array.isArray(candidates) || !candidates.length) return null;

  const targetDomain = normalizeDomain(domain);
  const targetName = normalizeName(name || query);
  const targetStripped = stripCorporateSuffix(targetName);
  const targetSlug = slugifyName(name || query);

  let best = null;
  let bestScore = 0;

  for (const c of candidates) {
    let score = 0;
    const cDomain = normalizeDomain(c.website);
    const cName = normalizeName(c.name);
    const cStripped = stripCorporateSuffix(cName);
    const cSlug = (c.slug || "").toLowerCase();

    if (targetDomain && cDomain && cDomain === targetDomain) {
      score = 100;
    } else if (targetDomain && cDomain && (cDomain.endsWith("." + targetDomain) || targetDomain.endsWith("." + cDomain))) {
      score = 90;
    } else if (targetName && cName && cName === targetName) {
      score = 85;
    } else if (targetSlug && cSlug && cSlug === targetSlug) {
      score = 80;
    } else if (targetStripped && cStripped && targetStripped.length >= 2 && cStripped === targetStripped) {
      score = 75;
    }

    // Slight tie-breaker preference for YC canonical records or ones with logos
    if (score > 0 && (c.source || "yc") === "yc") {
      score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return bestScore >= 75 ? best : null;
}

function getCached(cacheKey) {
  const hit = lookupCache.get(cacheKey);
  if (!hit) return null;
  if (Date.now() - hit.ts > LOOKUP_CACHE_TTL_MS) {
    lookupCache.delete(cacheKey);
    return null;
  }
  return hit.value;
}

function setCached(cacheKey, value) {
  if (lookupCache.size >= LOOKUP_CACHE_MAX) {
    const oldestKey = lookupCache.keys().next().value;
    if (oldestKey !== undefined) lookupCache.delete(oldestKey);
  }
  lookupCache.set(cacheKey, { ts: Date.now(), value });
}

async function handleLookupCompany(payload) {
  const { apiBaseUrl } = await getSettings();
  const domain = normalizeDomain(payload?.domain || "");
  const name = (payload?.name || "").trim();
  const query = (payload?.query || domain || name || "").trim();

  if (!query) {
    return { match: null, candidates: [] };
  }

  const cacheKey = `${apiBaseUrl}::${query.toLowerCase()}::${domain}::${name.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const queriesToTry = [];
  if (domain) queriesToTry.push(domain);
  if (name && name.toLowerCase() !== domain) queriesToTry.push(name);
  if (query && !queriesToTry.includes(query)) queriesToTry.push(query);

  let match = null;
  let lastCandidates = [];

  for (const q of queriesToTry) {
    const data = await fetchCompanies(apiBaseUrl, q, 3);
    const candidates = Array.isArray(data?.companies) ? data.companies : [];
    if (!lastCandidates.length) lastCandidates = candidates;
    match = pickBestMatch(candidates, { query: q, domain, name });
    if (match) {
      lastCandidates = candidates;
      break;
    }
  }

  const result = { match, candidates: lastCandidates };
  setCached(cacheKey, result);
  return result;
}

async function handleSearchCompanies(payload) {
  const { apiBaseUrl } = await getSettings();
  const query = (payload?.query || "").trim();
  const limit = Math.min(Math.max(Number(payload?.limit) || 10, 1), 25);
  const data = await fetchCompanies(apiBaseUrl, query, limit);
  return {
    companies: Array.isArray(data?.companies) ? data.companies : [],
    total: Number(data?.total) || 0,
  };
}

async function handleIngestCapture(payload) {
  const settings = await getSettings();
  const apiBaseUrl = normalizeApiBase(payload?.apiBaseUrl || settings.apiBaseUrl);
  const adminSecret =
    typeof payload?.adminSecret === "string"
      ? payload.adminSecret.trim()
      : settings.adminSecret;

  const source = (payload?.source || "").trim();
  const companies = Array.isArray(payload?.companies) ? payload.companies : [];

  if (!source) {
    throw new Error("Source is required");
  }
  if (!companies.length) {
    throw new Error("No companies selected to push");
  }

  const headers = { "Content-Type": "application/json" };
  if (adminSecret) {
    headers["X-Admin-Secret"] = adminSecret;
  }

  const response = await fetch(`${apiBaseUrl}/api/admin/ingest-capture`, {
    method: "POST",
    headers,
    body: JSON.stringify({ source, companies }),
  });

  const text = await response.text().catch(() => "");
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!response.ok) {
    const detail = data?.detail || data?.error || text || response.statusText;
    throw new Error(`HTTP ${response.status}: ${detail}`);
  }

  return data;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const type = message?.type;
  const payload = message?.payload || {};

  (async () => {
    switch (type) {
      case "GET_SETTINGS":
        return await getSettings();
      case "SAVE_SETTINGS":
        return await saveSettings(payload);
      case "LOOKUP_COMPANY":
        return await handleLookupCompany(payload);
      case "SEARCH_COMPANIES":
        return await handleSearchCompanies(payload);
      case "GET_WATCHLIST":
        return await getWatchlist();
      case "TOGGLE_WATCH":
        return await toggleWatch(payload);
      case "INGEST_CAPTURE":
        return await handleIngestCapture(payload);
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  })()
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));

  return true;
});
