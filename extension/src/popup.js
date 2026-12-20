(() => {
  const WEB_BASE = "https://exploreyc.com";

  // Elements
  const settingsToggle = document.getElementById("settings-toggle");
  const settingsDrawer = document.getElementById("settings-drawer");
  const apiEnvLabel = document.getElementById("api-env-label");
  const apiBaseInput = document.getElementById("api-base-input");
  const settingsSecretInput = document.getElementById("settings-secret-input");
  const saveSettingsBtn = document.getElementById("save-settings-btn");
  const settingsStatus = document.getElementById("settings-status");

  const tabBtns = document.querySelectorAll(".tab-btn");
  const panelSearch = document.getElementById("panel-search");
  const panelCapture = document.getElementById("panel-capture");

  const searchInput = document.getElementById("search-input");
  const searchBtn = document.getElementById("search-btn");
  const searchSection = document.getElementById("search-section");
  const searchCountLabel = document.getElementById("search-count-label");
  const searchResultsEl = document.getElementById("search-results");
  const clearSearchBtn = document.getElementById("clear-search-btn");

  const watchlistCountLabel = document.getElementById("watchlist-count-label");
  const watchlistListEl = document.getElementById("watchlist-list");
  const watchlistActionsEl = document.getElementById("watchlist-actions");
  const openTerminalLink = document.getElementById("open-terminal-link");
  const openCompareLink = document.getElementById("open-compare-link");
  const openWorldLink = document.getElementById("open-world-link");

  const captureSourceSelect = document.getElementById("capture-source");
  const customSourceRow = document.getElementById("custom-source-row");
  const customSourceInput = document.getElementById("custom-source-input");
  const scanTabBtn = document.getElementById("scan-tab-btn");
  const captureTableWrap = document.getElementById("capture-table-wrap");
  const captureEmpty = document.getElementById("capture-empty");
  const selectAllCapture = document.getElementById("select-all-capture");
  const captureSelectedLabel = document.getElementById("capture-selected-label");
  const capturePageHost = document.getElementById("capture-page-host");
  const captureRowsEl = document.getElementById("capture-rows");
  const captureSecretInput = document.getElementById("capture-secret-input");
  const pushCaptureBtn = document.getElementById("push-capture-btn");
  const captureBanner = document.getElementById("capture-banner");

  let watchlist = [];
  let searchResults = [];
  let capturedItems = [];
  let sourceManuallyChanged = false;
  let searchTimer = null;

  function sendMessage(type, payload) {
    return new Promise((resolve, reject) => {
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

  function updateEnvPill(apiBaseUrl) {
    if (!apiBaseUrl || apiBaseUrl.includes("api.exploreyc.com")) {
      apiEnvLabel.textContent = "prod";
    } else if (apiBaseUrl.includes("localhost") || apiBaseUrl.includes("127.0.0.1")) {
      apiEnvLabel.textContent = "local";
    } else {
      apiEnvLabel.textContent = "custom";
    }
  }

  async function loadSettings() {
    const s = await sendMessage("GET_SETTINGS", {});
    apiBaseInput.value = s.apiBaseUrl || "https://api.exploreyc.com";
    settingsSecretInput.value = s.adminSecret || "";
    captureSecretInput.value = s.adminSecret || "";
    updateEnvPill(apiBaseInput.value);
  }

  async function persistSettings(apiBaseUrl, adminSecret) {
    const saved = await sendMessage("SAVE_SETTINGS", { apiBaseUrl, adminSecret });
    apiBaseInput.value = saved.apiBaseUrl;
    settingsSecretInput.value = saved.adminSecret;
    captureSecretInput.value = saved.adminSecret;
    updateEnvPill(saved.apiBaseUrl);
    return saved;
  }

  // Settings drawer events
  settingsToggle.addEventListener("click", () => {
    const open = settingsDrawer.classList.toggle("open");
    settingsToggle.classList.toggle("active", open);
    settingsStatus.textContent = "";
  });

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      apiBaseInput.value = btn.getAttribute("data-preset") || "";
    });
  });

  saveSettingsBtn.addEventListener("click", async () => {
    saveSettingsBtn.disabled = true;
    try {
      await persistSettings(apiBaseInput.value, settingsSecretInput.value);
      settingsStatus.textContent = "Saved";
    } catch (err) {
      settingsStatus.textContent = err.message;
    } finally {
      saveSettingsBtn.disabled = false;
    }
  });

  captureSecretInput.addEventListener("change", async () => {
    try {
      await persistSettings(apiBaseInput.value, captureSecretInput.value);
    } catch {
      // ignore
    }
  });

  // Tab switching
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");
      tabBtns.forEach((b) => {
        const active = b.getAttribute("data-tab") === target;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      panelSearch.classList.toggle("active", target === "search");
      panelCapture.classList.toggle("active", target === "capture");
    });
  });

  // Company Row Builder
  function buildCompanyRow(company, isWatchlistSection = false) {
    const row = document.createElement("div");
    row.className = "company-row";

    const main = document.createElement("div");
    main.className = "company-main";

    const fallbackLetter = ((company.name || "?").trim()[0] || "?").toUpperCase();
    if (company.small_logo_thumb_url) {
      const img = document.createElement("img");
      img.className = "company-logo";
      img.src = company.small_logo_thumb_url;
      img.alt = "";
      img.addEventListener("error", () => {
        const fb = document.createElement("span");
        fb.className = "company-logo-fallback";
        fb.textContent = fallbackLetter;
        img.replaceWith(fb);
      });
      main.appendChild(img);
    } else {
      const fb = document.createElement("span");
      fb.className = "company-logo-fallback";
      fb.textContent = fallbackLetter;
      main.appendChild(fb);
    }

    const info = document.createElement("div");
    info.className = "company-info";

    const top = document.createElement("div");
    top.className = "company-top";

    const link = document.createElement("a");
    link.className = "company-link";
    link.href = company.slug
      ? `${WEB_BASE}/company/${encodeURIComponent(company.slug)}`
      : `${WEB_BASE}/database`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = company.name || `Company #${company.id}`;
    top.appendChild(link);

    const srcBadge = document.createElement("span");
    srcBadge.className = "badge badge-source";
    srcBadge.textContent = (company.source || "yc").toUpperCase();
    top.appendChild(srcBadge);

    if (company.batch) {
      const batchBadge = document.createElement("span");
      batchBadge.className = "badge badge-batch";
      batchBadge.textContent = company.batch;
      top.appendChild(batchBadge);
    }

    if (company.is_hiring) {
      const hiringBadge = document.createElement("span");
      hiringBadge.className = "badge badge-hiring";
      hiringBadge.textContent = "HIRING";
      top.appendChild(hiringBadge);
    }

    info.appendChild(top);

    if (company.one_liner) {
      const desc = document.createElement("p");
      desc.className = "company-desc";
      desc.textContent = company.one_liner;
      info.appendChild(desc);
    }

    main.appendChild(info);
    row.appendChild(main);

    const isWatched = watchlist.some((item) => item.id === company.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "watch-toggle" + (isWatched && !isWatchlistSection ? " watched" : "");
    if (isWatchlistSection) {
      btn.textContent = "×";
      btn.title = "Remove from watchlist";
    } else {
      btn.textContent = isWatched ? "★" : "☆";
      btn.title = isWatched ? "Remove from watchlist" : "Add to watchlist";
    }

    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        const res = await sendMessage("TOGGLE_WATCH", { company });
        watchlist = res.watchlist || [];
        renderWatchlist();
        renderSearchResults();
      } catch {
        // ignore
      } finally {
        btn.disabled = false;
      }
    });

    row.appendChild(btn);
    return row;
  }

  function renderWatchlist() {
    watchlistCountLabel.textContent = `Watchlist (${watchlist.length})`;
    watchlistListEl.textContent = "";

    if (!watchlist.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        "Star startups from search or the in-page pill to build a watchlist for Terminal, Compare, and World.";
      watchlistListEl.appendChild(empty);
      watchlistActionsEl.classList.add("hidden");
      return;
    }

    for (const item of watchlist) {
      watchlistListEl.appendChild(buildCompanyRow(item, true));
    }

    const ids = watchlist.map((c) => c.id).filter((id) => id !== undefined && id !== null);
    const encodedIds = encodeURIComponent(ids.join(","));
    openTerminalLink.href = `${WEB_BASE}/terminal?watch=${encodedIds}`;
    openCompareLink.href = `${WEB_BASE}/compare?ids=${encodedIds}`;
    openWorldLink.href = `${WEB_BASE}/world?ids=${encodedIds}`;
    watchlistActionsEl.classList.remove("hidden");
  }

  function renderSearchResults() {
    searchResultsEl.textContent = "";
    const query = searchInput.value.trim();
    if (!query) {
      searchSection.classList.add("hidden");
      return;
    }
    searchSection.classList.remove("hidden");

    if (!searchResults.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = `No startups found for "${query}".`;
      searchResultsEl.appendChild(empty);
      return;
    }

    for (const c of searchResults) {
      searchResultsEl.appendChild(buildCompanyRow(c, false));
    }
  }

  async function runSearch() {
    const query = searchInput.value.trim();
    if (!query) {
      searchResults = [];
      renderSearchResults();
      return;
    }
    searchSection.classList.remove("hidden");
    searchCountLabel.textContent = "Searching...";
    try {
      const res = await sendMessage("SEARCH_COMPANIES", { query, limit: 12 });
      searchResults = res.companies || [];
      searchCountLabel.textContent = `Results (${res.total || searchResults.length})`;
      renderSearchResults();
    } catch (err) {
      searchCountLabel.textContent = "Search error";
      searchResultsEl.textContent = "";
      const errBox = document.createElement("div");
      errBox.className = "empty-state";
      errBox.textContent = err.message;
      searchResultsEl.appendChild(errBox);
    }
  }

  searchInput.addEventListener("input", () => {
    if (searchTimer) clearTimeout(searchTimer);
    if (!searchInput.value.trim()) {
      searchResults = [];
      renderSearchResults();
      return;
    }
    searchTimer = setTimeout(runSearch, 220);
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (searchTimer) clearTimeout(searchTimer);
      runSearch();
    }
  });

  searchBtn.addEventListener("click", () => {
    if (searchTimer) clearTimeout(searchTimer);
    runSearch();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    searchResults = [];
    renderSearchResults();
  });

  // Capture Portfolio Tab
  captureSourceSelect.addEventListener("change", () => {
    sourceManuallyChanged = true;
    customSourceRow.classList.toggle("hidden", captureSourceSelect.value !== "custom");
  });

  function showCaptureBanner(kind, message) {
    captureBanner.className = `banner show ${kind}`;
    captureBanner.textContent = message;
  }

  function hideCaptureBanner() {
    captureBanner.className = "banner";
    captureBanner.textContent = "";
  }

  function inferSourceFromUrl(urlStr) {
    const u = (urlStr || "").toLowerCase();
    if (u.includes("thetwentyminutevc") || u.includes("20vc")) return "20vc";
    if (u.includes("techstars")) return "techstars";
    if (u.includes("antler")) return "antler";
    if (u.includes("speedrun")) return "speedrun";
    if (u.includes("a16z")) return "a16z";
    if (u.includes("projecteurope")) return "project_europe";
    if (u.includes("sequoia")) return "sequoia";
    return null;
  }

  function updateCaptureSelectionCounts() {
    const selectedCount = capturedItems.filter((item) => item.selected).length;
    captureSelectedLabel.textContent = `${selectedCount} / ${capturedItems.length} selected`;
    selectAllCapture.checked = capturedItems.length > 0 && selectedCount === capturedItems.length;
    pushCaptureBtn.disabled = selectedCount === 0;
  }

  function renderCaptureRows() {
    captureRowsEl.textContent = "";
    if (!capturedItems.length) {
      captureTableWrap.classList.add("hidden");
      captureEmpty.classList.remove("hidden");
      updateCaptureSelectionCounts();
      return;
    }

    captureTableWrap.classList.remove("hidden");
    captureEmpty.classList.add("hidden");

    capturedItems.forEach((item) => {
      const row = document.createElement("div");
      row.className = "capture-row";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(item.selected);
      checkbox.addEventListener("change", () => {
        item.selected = checkbox.checked;
        updateCaptureSelectionCounts();
      });

      const fields = document.createElement("div");
      fields.className = "capture-fields";

      const topInputs = document.createElement("div");
      topInputs.className = "capture-top-inputs";

      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = item.name || "";
      nameInput.placeholder = "Startup name";
      nameInput.addEventListener("input", () => {
        item.name = nameInput.value;
      });

      const siteInput = document.createElement("input");
      siteInput.type = "text";
      siteInput.value = item.website || "";
      siteInput.placeholder = "https://...";
      siteInput.addEventListener("input", () => {
        item.website = siteInput.value;
      });

      topInputs.appendChild(nameInput);
      topInputs.appendChild(siteInput);

      const descInput = document.createElement("input");
      descInput.type = "text";
      descInput.className = "capture-desc";
      descInput.value = item.one_liner || "";
      descInput.placeholder = "One-liner / description (optional)";
      descInput.addEventListener("input", () => {
        item.one_liner = descInput.value;
      });

      fields.appendChild(topInputs);
      fields.appendChild(descInput);

      row.appendChild(checkbox);
      row.appendChild(fields);
      captureRowsEl.appendChild(row);
    });

    updateCaptureSelectionCounts();
  }

  selectAllCapture.addEventListener("change", () => {
    const checked = selectAllCapture.checked;
    capturedItems.forEach((item) => {
      item.selected = checked;
    });
    renderCaptureRows();
  });

  scanTabBtn.addEventListener("click", async () => {
    hideCaptureBanner();
    scanTabBtn.disabled = true;
    scanTabBtn.textContent = "Scanning...";

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const activeTab = tabs && tabs[0];
      if (!activeTab || !activeTab.id) {
        throw new Error("No active tab found");
      }
      if (!/^https?:\/\//i.test(activeTab.url || "")) {
        throw new Error("Navigate to an http(s) VC portfolio page first");
      }

      if (!sourceManuallyChanged) {
        const inferred = inferSourceFromUrl(activeTab.url);
        if (inferred) {
          captureSourceSelect.value = inferred;
          customSourceRow.classList.add("hidden");
        }
      }

      const injections = await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        files: ["src/capture.js"],
      });

      const payload = injections?.[0]?.result;
      const rawCompanies = Array.isArray(payload?.companies) ? payload.companies : [];

      capturedItems = rawCompanies.map((c) => ({
        selected: true,
        name: c.name || "",
        website: c.website || "",
        one_liner: c.one_liner || "",
        logo_url: c.logo_url || "",
        location: c.location || "",
      }));

      try {
        capturePageHost.textContent = new URL(activeTab.url).hostname.replace(/^www\./, "");
      } catch {
        capturePageHost.textContent = "";
      }

      renderCaptureRows();

      if (!capturedItems.length) {
        showCaptureBanner("err", "No outbound startup links found in main content.");
      }
    } catch (err) {
      showCaptureBanner("err", err?.message || "Failed to scan current tab");
    } finally {
      scanTabBtn.disabled = false;
      scanTabBtn.textContent = "Scan Current Tab";
    }
  });

  pushCaptureBtn.addEventListener("click", async () => {
    hideCaptureBanner();
    const rawSource =
      captureSourceSelect.value === "custom"
        ? customSourceInput.value.trim().toLowerCase()
        : captureSourceSelect.value;

    if (!rawSource) {
      showCaptureBanner("err", "Please enter a source key");
      return;
    }

    const selected = capturedItems
      .filter((item) => item.selected && (item.name.trim() || item.website.trim()))
      .map((item) => ({
        name: item.name.trim(),
        website: item.website.trim(),
        one_liner: item.one_liner.trim(),
        logo_url: item.logo_url || "",
        location: item.location || "",
      }));

    if (!selected.length) {
      showCaptureBanner("err", "Select at least one company to push");
      return;
    }

    pushCaptureBtn.disabled = true;
    pushCaptureBtn.textContent = `Pushing ${selected.length}...`;

    try {
      const secret = captureSecretInput.value.trim();
      await persistSettings(apiBaseInput.value, secret);

      const res = await sendMessage("INGEST_CAPTURE", {
        source: rawSource,
        companies: selected,
        adminSecret: secret,
      });

      const parts = [];
      if (typeof res?.inserted === "number") parts.push(`${res.inserted} inserted`);
      if (typeof res?.updated === "number") parts.push(`${res.updated} updated`);
      if (typeof res?.skipped === "number") parts.push(`${res.skipped} skipped`);
      const summary = parts.length ? ` (${parts.join(", ")})` : "";
      showCaptureBanner("ok", `Pushed ${selected.length} companies to ${rawSource}${summary}`);
    } catch (err) {
      showCaptureBanner("err", err?.message || "Push failed");
    } finally {
      pushCaptureBtn.disabled = false;
      pushCaptureBtn.textContent = "Push to ExploreYC";
    }
  });

  // Initialize popup
  (async () => {
    try {
      await loadSettings();
      const watchRes = await sendMessage("GET_WATCHLIST", {});
      watchlist = Array.isArray(watchRes?.watchlist) ? watchRes.watchlist : [];
      renderWatchlist();
    } catch {
      renderWatchlist();
    }
  })();
})();
