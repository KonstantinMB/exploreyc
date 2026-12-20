(() => {
  const BLOCKED_HOSTS = new Set([
    "twitter.com",
    "x.com",
    "linkedin.com",
    "youtube.com",
    "youtu.be",
    "instagram.com",
    "facebook.com",
    "fb.com",
    "tiktok.com",
    "threads.net",
    "podcasts.apple.com",
    "open.spotify.com",
    "spotify.com",
    "linktr.ee",
    "discord.gg",
    "discord.com",
    "t.me",
    "pinterest.com",
    "vimeo.com",
    "apps.apple.com",
    "play.google.com",
    "t.co",
  ]);

  const GENERIC_LINK_TEXT = new Set([
    "visit",
    "website",
    "site",
    "learn more",
    "read more",
    "view",
    "open",
    "link",
    "more",
    "company",
    "portfolio",
    "home",
    "→",
    "↗",
    "↗",
  ]);

  const selfHost = window.location.hostname.replace(/^www\./, "").toLowerCase();

  function cleanText(str) {
    return (str || "").replace(/\s+/g, " ").trim();
  }

  function hostMatchesBlocked(host) {
    if (!host) return true;
    if (host === selfHost || host.endsWith("." + selfHost)) return true;
    for (const blocked of BLOCKED_HOSTS) {
      if (host === blocked || host.endsWith("." + blocked)) return true;
    }
    return false;
  }

  function isInChromeChrome(el) {
    const navAncestor = el.closest('nav, footer, [role="navigation"], [role="contentinfo"]');
    if (navAncestor) return true;
    const banner = el.closest('[role="banner"]');
    if (banner && !banner.closest("article")) return true;
    const topHeader = el.closest("body > header, #header, .site-header, .navbar");
    if (topHeader) return true;
    return false;
  }

  function domainToDisplayName(host) {
    const core = host.split(".")[0] || host;
    return core
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  function countDistinctExternalHosts(container) {
    const seen = new Set();
    const links = container.querySelectorAll('a[href^="http"]');
    for (const a of links) {
      try {
        const u = new URL(a.href);
        const h = u.hostname.replace(/^www\./, "").toLowerCase();
        if (!hostMatchesBlocked(h)) {
          seen.add(h);
          if (seen.size > 3) return seen.size;
        }
      } catch {
        // ignore
      }
    }
    return seen.size;
  }

  function findCardContainer(linkEl, rootEl) {
    const preferred = linkEl.closest(
      'article, li, tr, [class*="card" i], [class*="portfolio" i], [class*="company" i], [class*="startup" i], [class*="item" i]'
    );
    if (preferred && preferred !== rootEl && countDistinctExternalHosts(preferred) <= 3) {
      return preferred;
    }

    let cur = linkEl.parentElement;
    let best = linkEl;
    for (let depth = 0; depth < 5 && cur && cur !== rootEl && cur !== document.body; depth++) {
      if (countDistinctExternalHosts(cur) > 2) break;
      best = cur;
      cur = cur.parentElement;
    }
    return best;
  }

  function extractName(linkEl, cardEl, host) {
    const headingSelectors = [
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      '[class*="name" i]',
      '[class*="title" i]',
      "strong",
    ];
    for (const sel of headingSelectors) {
      const el = cardEl.querySelector(sel);
      if (el) {
        const txt = cleanText(el.textContent);
        if (txt && txt.length >= 2 && txt.length <= 70) {
          return txt;
        }
      }
    }

    const img = cardEl.querySelector("img[alt]");
    if (img) {
      const alt = cleanText(img.getAttribute("alt")).replace(/\s*(logo|icon|mark)$/i, "").trim();
      if (alt && alt.length >= 2 && alt.length <= 60) {
        return alt;
      }
    }

    const linkText = cleanText(linkEl.textContent);
    if (
      linkText &&
      linkText.length >= 2 &&
      linkText.length <= 60 &&
      !GENERIC_LINK_TEXT.has(linkText.toLowerCase()) &&
      !/^https?:\/\//i.test(linkText)
    ) {
      return linkText;
    }

    return domainToDisplayName(host);
  }

  function extractOneLiner(cardEl, name) {
    const descSelectors = [
      '[class*="desc" i]',
      '[class*="summary" i]',
      '[class*="tagline" i]',
      '[class*="one-liner" i]',
      '[class*="oneliner" i]',
      '[class*="bio" i]',
      "p",
    ];
    const normName = (name || "").toLowerCase();
    for (const sel of descSelectors) {
      const els = cardEl.querySelectorAll(sel);
      for (const el of els) {
        const txt = cleanText(el.textContent);
        if (
          txt &&
          txt.length >= 10 &&
          txt.length <= 320 &&
          txt.toLowerCase() !== normName
        ) {
          return txt.slice(0, 240);
        }
      }
    }
    return "";
  }

  function extractLogo(cardEl) {
    const imgs = cardEl.querySelectorAll("img");
    for (const img of imgs) {
      const src = img.getAttribute("src") || img.getAttribute("data-src") || "";
      if (!src || src.startsWith("data:image/svg+xml")) continue;
      if (img.naturalWidth === 1 && img.naturalHeight === 1) continue;
      try {
        const resolved = new URL(src, window.location.href).href;
        if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
          return resolved;
        }
      } catch {
        // ignore
      }
    }
    return "";
  }

  function extractLocation(cardEl) {
    const locSelectors = [
      '[class*="location" i]',
      '[class*="city" i]',
      '[class*="country" i]',
      '[class*="region" i]',
      '[class*="hq" i]',
    ];
    for (const sel of locSelectors) {
      const el = cardEl.querySelector(sel);
      if (el) {
        const txt = cleanText(el.textContent);
        if (txt && txt.length >= 2 && txt.length <= 80) {
          return txt;
        }
      }
    }
    return "";
  }

  const root = document.querySelector("main") || document.body;
  const links = root ? Array.from(root.querySelectorAll('a[href^="http"]')) : [];
  const byHost = new Map();

  for (const link of links) {
    const rawHref = link.getAttribute("href") || "";
    if (/^(mailto:|tel:|javascript:)/i.test(rawHref)) continue;
    if (isInChromeChrome(link)) continue;

    let parsed;
    try {
      parsed = new URL(link.href);
    } catch {
      continue;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;

    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (hostMatchesBlocked(host)) continue;

    if (byHost.has(host)) continue;

    const card = findCardContainer(link, root);
    const name = extractName(link, card, host);
    const one_liner = extractOneLiner(card, name);
    const logo_url = extractLogo(card);
    const location = extractLocation(card);

    byHost.set(host, {
      name,
      website: `${parsed.protocol}//${parsed.hostname}${parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : ""}`,
      one_liner,
      logo_url,
      location,
    });

    if (byHost.size >= 500) break;
  }

  return {
    pageUrl: window.location.href,
    pageTitle: document.title || "",
    companies: Array.from(byHost.values()),
  };
})();
