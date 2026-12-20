(() => {
  const PILL_ID = "exploreyc-ext-pill";
  const WEB_BASE = "https://exploreyc.com";
  const GITHUB_RESERVED = new Set([
    "about", "account", "apps", "codespaces", "collections", "contact",
    "customer-stories", "dashboard", "enterprise", "events", "explore",
    "features", "gist", "import", "issues", "join", "login", "logout",
    "marketplace", "new", "notifications", "organizations", "orgs",
    "pricing", "pulls", "readme", "search", "security", "sessions",
    "settings", "signup", "site", "solutions", "sponsors", "stars",
    "team", "topics", "trending", "users", "watching",
  ]);
  const X_RESERVED = new Set([
    "compose", "explore", "home", "i", "intent", "login", "messages",
    "notifications", "privacy", "search", "settings", "share", "signup",
    "tos",
  ]);
  const SOCIAL_HOSTS = new Set([
    "linkedin.com", "www.linkedin.com", "producthunt.com", "www.producthunt.com",
    "news.ycombinator.com", "twitter.com", "x.com", "github.com",
    "youtube.com", "www.youtube.com", "instagram.com", "www.instagram.com",
    "facebook.com", "www.facebook.com", "t.co",
  ]);

  let lastProcessedUrl = "";
  let dismissedUrls = new Set();
  let pendingTimer = null;
  let activeLookupToken = 0;

  function safeHostname(href) {
    if (!href) return "";
    try {
      const u = new URL(href, window.location.origin);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      const host = u.hostname.replace(/^www\./, "").toLowerCase();
      if (!host || SOCIAL_HOSTS.has(host) || SOCIAL_HOSTS.has("www." + host)) {
        return "";
      }
      return host;
    } catch {
      return "";
    }
  }

  function cleanTitle(raw, suffixes) {
    if (!raw) return "";
    let s = raw.trim();
    for (const suf of suffixes) {
      const idx = s.lastIndexOf(suf);
      if (idx > 0) {
        s = s.slice(0, idx).trim();
      }
    }
    return s;
  }

  function textOf(selector) {
    const el = document.querySelector(selector);
    return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  function extractLinkedIn() {
    if (!/^\/company\/[^/]+/.test(window.location.pathname)) return null;
    const slugMatch = window.location.pathname.match(/^\/company\/([^/]+)/);
    const slugHint = slugMatch ? decodeURIComponent(slugMatch[1]).replace(/-/g, " ") : "";

    const rawName =
      textOf(".org-top-card-summary__title") ||
      textOf("main h1") ||
      cleanTitle(document.title, ["| LinkedIn", "- LinkedIn"]) ||
      slugHint;

    let domain = "";
    const websiteSelectors = [
      'a[data-test-id="about-us__website"]',
      '.org-top-card-primary-actions__inner a[href^="http"]',
      'main a[href^="http"][target="_blank"]',
    ];
    for (const sel of websiteSelectors) {
      const links = document.querySelectorAll(sel);
      for (const a of links) {
        const host = safeHostname(a.href);
        if (host) {
          domain = host;
          break;
        }
      }
      if (domain) break;
    }

    if (!rawName && !domain) return null;
    return { name: rawName, domain, query: domain || rawName };
  }

  function extractProductHunt() {
    if (!/^\/posts\/[^/]+/.test(window.location.pathname)) return null;
    const rawName =
      textOf("main h1") ||
      textOf("h1") ||
      cleanTitle(
        document.querySelector('meta[property="og:title"]')?.getAttribute("content") || document.title,
        [" - Product Hunt", " | Product Hunt"]
      );
    // Strip trailing tagline after " - " or " — " if present in og:title
    const name = rawName.split(/\s+[—–-]\s+/)[0].trim();

    let domain = "";
    const candidates = document.querySelectorAll(
      'a[data-test="post-visit-button"], a[href*="ref=producthunt"], main a[target="_blank"][href^="http"]'
    );
    for (const a of candidates) {
      const host = safeHostname(a.href);
      if (host) {
        domain = host;
        break;
      }
    }

    if (!name && !domain) return null;
    return { name, domain, query: domain || name };
  }

  function extractHackerNews() {
    if (!window.location.pathname.startsWith("/item")) return null;
    const titleLink = document.querySelector(".titleline > a");
    if (!titleLink) return null;

    const rawTitle = (titleLink.textContent || "").trim();
    const href = titleLink.getAttribute("href") || "";
    const domain = safeHostname(href);

    const showMatch = rawTitle.match(/^(?:Show|Launch)\s+HN:\s*(.+)$/i);
    if (!showMatch && !domain) return null;

    let name = "";
    if (showMatch) {
      const rest = showMatch[1].trim();
      name = rest.split(/\s+[–—-]\s+|:\s+|\s+\|\s+|\s+\(/)[0].trim();
    } else if (domain) {
      name = domain.split(".")[0];
    }

    if (!name && !domain) return null;
    return { name, domain, query: domain || name };
  }

  function extractGitHub() {
    const parts = window.location.pathname.split("/").filter(Boolean);
    if (!parts.length) return null;
    const owner = parts[0];
    if (!owner || GITHUB_RESERVED.has(owner.toLowerCase())) return null;

    // Skip deep non-org/repo utility tabs beyond owner/repo
    const isRepo = parts.length >= 2;
    const repo = isRepo ? parts[1] : "";

    let domain = "";
    const linkSelectors = isRepo
      ? ['.Layout-sidebar a[href^="http"]', 'a[rel~="nofollow"][href^="http"]']
      : ['a[itemprop="url"][href^="http"]', 'header a[rel~="nofollow"][href^="http"]'];
    for (const sel of linkSelectors) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        const host = safeHostname(el.href);
        if (host && !host.endsWith("github.io")) {
          domain = host;
          break;
        }
      }
      if (domain) break;
    }

    const orgHeading = !isRepo ? textOf("h1") : "";
    const name = orgHeading || owner;
    const query = domain || name;

    return {
      name,
      domain,
      query,
      fallbackName: isRepo ? repo : "",
    };
  }

  function extractX() {
    const parts = window.location.pathname.split("/").filter(Boolean);
    if (!parts.length) return null;
    const handle = parts[0];
    if (!handle || X_RESERVED.has(handle.toLowerCase())) return null;
    if (parts.length > 1 && parts[1] === "status") return null;

    let name = "";
    const userNameBox = document.querySelector('[data-testid="UserName"]');
    if (userNameBox) {
      const spans = userNameBox.querySelectorAll("span");
      for (const sp of spans) {
        const t = (sp.textContent || "").trim();
        if (t && !t.startsWith("@") && t.length <= 60) {
          name = t;
          break;
        }
      }
    }
    if (!name) {
      name = cleanTitle(document.title, [" / X", " / Twitter"]).replace(/\s*\(@[^)]+\)\s*$/, "").trim();
    }

    let domain = "";
    const urlEl = document.querySelector('[data-testid="UserUrl"]');
    if (urlEl) {
      const displayText = (urlEl.textContent || "").trim();
      domain = safeHostname(displayText.startsWith("http") ? displayText : "https://" + displayText);
    }

    if (!name && !domain) return null;
    return { name: name || handle, domain, query: domain || name || handle };
  }

  function extractCompanySignal() {
    const host = window.location.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "linkedin.com") return extractLinkedIn();
    if (host === "producthunt.com") return extractProductHunt();
    if (host === "news.ycombinator.com") return extractHackerNews();
    if (host === "github.com") return extractGitHub();
    if (host === "x.com" || host === "twitter.com") return extractX();
    return null;
  }

  function isHostPageLight() {
    try {
      const bg = window.getComputedStyle(document.body || document.documentElement).backgroundColor;
      const m = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (m) {
        const alpha = m[4] === undefined ? 1 : parseFloat(m[4]);
        if (alpha > 0.1) {
          const r = Number(m[1]);
          const g = Number(m[2]);
          const b = Number(m[3]);
          const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          return luminance > 0.6;
        }
      }
    } catch {
      // ignore
    }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
  }

  function formatUsd(amount) {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return "";
    if (n >= 1e9) return `$${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
    if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
    return `$${Math.round(n)}`;
  }

  function formatFunding(company) {
    const total = formatUsd(company.funding_total_usd);
    if (total) return `${total} raised`;
    const lastRound = formatUsd(company.funding_last_round_usd);
    if (lastRound) return `${lastRound} round`;
    const val = formatUsd(company.valuation_usd);
    if (val) return `${val} val`;
    if (company.stage) return company.stage;
    return "";
  }

  function removePill() {
    const existing = document.getElementById(PILL_ID);
    if (existing) existing.remove();
  }

  function sendMessage(type, payload) {
    return new Promise((resolve, reject) => {
      if (!chrome?.runtime?.id) {
        reject(new Error("Extension context invalidated"));
        return;
      }
      chrome.runtime.sendMessage({ type, payload }, (resp) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!resp || !resp.ok) {
          reject(new Error(resp?.error || "Request failed"));
          return;
        }
        resolve(resp.data);
      });
    });
  }

  function renderPill(company, initialWatched, initialDeepLink) {
    removePill();
    if (!company || dismissedUrls.has(window.location.href)) return;

    const pill = document.createElement("aside");
    pill.id = PILL_ID;
    pill.setAttribute("role", "complementary");
    pill.setAttribute("aria-label", `ExploreYC intelligence for ${company.name}`);
    if (isHostPageLight()) {
      pill.classList.add("eyc-theme-light");
    }

    // Header
    const header = document.createElement("div");
    header.className = "eyc-header";

    const brand = document.createElement("div");
    brand.className = "eyc-brand";

    const dot = document.createElement("span");
    dot.className = "eyc-dot";
    brand.appendChild(dot);

    const brandName = document.createElement("span");
    brandName.className = "eyc-brand-name";
    brandName.textContent = "ExploreYC";
    brand.appendChild(brandName);

    const srcKey = (company.source || "yc").toUpperCase();
    const srcBadge = document.createElement("span");
    srcBadge.className = "eyc-badge eyc-badge-source";
    srcBadge.textContent = srcKey;
    brand.appendChild(srcBadge);

    if (company.batch) {
      const batchBadge = document.createElement("span");
      batchBadge.className = "eyc-badge eyc-badge-batch";
      batchBadge.textContent = company.batch;
      brand.appendChild(batchBadge);
    }

    if (company.is_hiring) {
      const hiringBadge = document.createElement("span");
      hiringBadge.className = "eyc-badge eyc-badge-hiring";
      hiringBadge.textContent = "HIRING";
      brand.appendChild(hiringBadge);
    }

    const closeBtn = document.createElement("button");
    closeBtn.className = "eyc-close";
    closeBtn.type = "button";
    closeBtn.title = "Dismiss";
    closeBtn.setAttribute("aria-label", "Dismiss ExploreYC pill");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => {
      dismissedUrls.add(window.location.href);
      removePill();
    });

    header.appendChild(brand);
    header.appendChild(closeBtn);
    pill.appendChild(header);

    // Title row
    const titleRow = document.createElement("div");
    titleRow.className = "eyc-title-row";

    if (company.small_logo_thumb_url) {
      const logo = document.createElement("img");
      logo.className = "eyc-logo";
      logo.src = company.small_logo_thumb_url;
      logo.alt = "";
      logo.addEventListener("error", () => logo.remove());
      titleRow.appendChild(logo);
    }

    const companyName = document.createElement("div");
    companyName.className = "eyc-company-name";
    companyName.textContent = company.name || "Startup";
    titleRow.appendChild(companyName);
    pill.appendChild(titleRow);

    if (company.one_liner) {
      const oneLiner = document.createElement("p");
      oneLiner.className = "eyc-oneliner";
      oneLiner.textContent = company.one_liner;
      pill.appendChild(oneLiner);
    }

    // Metrics
    const team = company.team_size || company.employee_count;
    const fundingText = formatFunding(company);
    if (team || fundingText) {
      const metrics = document.createElement("div");
      metrics.className = "eyc-metrics";

      if (team) {
        const chip = document.createElement("span");
        chip.className = "eyc-metric-chip";
        const label = document.createElement("span");
        label.className = "eyc-metric-label";
        label.textContent = "Team";
        const val = document.createElement("span");
        val.textContent = String(team);
        chip.appendChild(label);
        chip.appendChild(val);
        metrics.appendChild(chip);
      }

      if (fundingText) {
        const chip = document.createElement("span");
        chip.className = "eyc-metric-chip";
        const label = document.createElement("span");
        label.className = "eyc-metric-label";
        label.textContent = "Funding";
        const val = document.createElement("span");
        val.textContent = fundingText;
        chip.appendChild(label);
        chip.appendChild(val);
        metrics.appendChild(chip);
      }

      pill.appendChild(metrics);
    }

    // Actions
    const actions = document.createElement("div");
    actions.className = "eyc-actions";

    const profileLink = document.createElement("a");
    profileLink.className = "eyc-btn eyc-btn-primary";
    profileLink.href = company.slug
      ? `${WEB_BASE}/company/${encodeURIComponent(company.slug)}`
      : `${WEB_BASE}/database`;
    profileLink.target = "_blank";
    profileLink.rel = "noopener noreferrer";
    profileLink.textContent = "Compare / Profile";
    actions.appendChild(profileLink);

    let isWatched = Boolean(initialWatched);
    let deepLink = initialDeepLink || `${WEB_BASE}/terminal`;

    const watchBtn = document.createElement("button");
    watchBtn.type = "button";
    watchBtn.className = "eyc-btn eyc-btn-secondary" + (isWatched ? " eyc-watched" : "");
    watchBtn.textContent = isWatched ? "Watched · Open →" : "Watch in Terminal";

    watchBtn.addEventListener("click", async () => {
      if (isWatched) {
        window.open(deepLink, "_blank", "noopener,noreferrer");
        return;
      }
      watchBtn.disabled = true;
      try {
        const res = await sendMessage("TOGGLE_WATCH", { company });
        isWatched = Boolean(res.watched);
        deepLink = res.deepLink || deepLink;
        watchBtn.className = "eyc-btn eyc-btn-secondary" + (isWatched ? " eyc-watched" : "");
        watchBtn.textContent = isWatched ? "Watched · Open →" : "Watch in Terminal";
      } catch {
        // ignore transient error
      } finally {
        watchBtn.disabled = false;
      }
    });

    actions.appendChild(watchBtn);
    pill.appendChild(actions);

    document.documentElement.appendChild(pill);
  }

  async function runCheck(attempt = 0) {
    const currentUrl = window.location.href;
    if (dismissedUrls.has(currentUrl)) {
      removePill();
      return;
    }

    const token = ++activeLookupToken;
    const signal = extractCompanySignal();

    if (!signal || (!signal.query && !signal.domain && !signal.name)) {
      if (attempt < 2) {
        pendingTimer = setTimeout(() => runCheck(attempt + 1), 800);
      } else {
        removePill();
      }
      return;
    }

    try {
      const [lookupRes, watchRes] = await Promise.all([
        sendMessage("LOOKUP_COMPANY", signal),
        sendMessage("GET_WATCHLIST", {}),
      ]);

      if (token !== activeLookupToken || window.location.href !== currentUrl) return;

      let match = lookupRes?.match || null;
      if (!match && signal.fallbackName) {
        const fbRes = await sendMessage("LOOKUP_COMPANY", {
          name: signal.fallbackName,
          query: signal.fallbackName,
          domain: signal.domain,
        });
        if (token !== activeLookupToken || window.location.href !== currentUrl) return;
        match = fbRes?.match || null;
      }

      if (!match) {
        removePill();
        return;
      }

      const watchlist = Array.isArray(watchRes?.watchlist) ? watchRes.watchlist : [];
      const watched = watchlist.some((item) => item.id === match.id);
      renderPill(match, watched, watchRes?.deepLink);
    } catch {
      // Fail silently on host pages
    }
  }

  function scheduleCheck(force = false) {
    const currentUrl = window.location.href;
    if (!force && currentUrl === lastProcessedUrl) return;
    lastProcessedUrl = currentUrl;
    removePill();
    if (pendingTimer) clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => runCheck(0), 450);
  }

  // Watch SPA route changes cleanly
  const origPushState = history.pushState;
  history.pushState = function (...args) {
    const ret = origPushState.apply(this, args);
    scheduleCheck(false);
    return ret;
  };
  const origReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    const ret = origReplaceState.apply(this, args);
    scheduleCheck(false);
    return ret;
  };
  window.addEventListener("popstate", () => scheduleCheck(false));

  // Initial check
  scheduleCheck(true);
})();
