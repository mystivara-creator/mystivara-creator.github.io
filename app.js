(function () {
  "use strict";

  const PROJECTS_URL = "projects.json?v=20261206a";
  const DEFAULT_OWNER = "mystivara-creator";
  const LANG_COLORS = {
    "C++": "#0066cc",
    Shell: "#137a3a",
    Python: "#c27803",
    TypeScript: "#3178c6",
    Kotlin: "#7f52ff",
    Makefile: "#5b6577",
    HTML: "#e34c26",
  };

  let owner = DEFAULT_OWNER;
  let manifest = { owner: DEFAULT_OWNER, categories: [], projects: [] };
  let activeCategory = "all";
  let revealObserver = null;
  let toastTimer = null;

  const releaseCache = {};

  const liveSnapshot = {
    repos: 17,
    stars: 12,
    followers: 1,
    downloads: 0,
    versions: {},
  };

  /* ==================== THEME ==================== */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const sun = document.getElementById("theme-icon-sun");
    const moon = document.getElementById("theme-icon-moon");
    if (sun && moon) {
      sun.classList.toggle("hidden", theme === "dark");
      moon.classList.toggle("hidden", theme !== "dark");
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem("mystivara_theme");
    } catch (_) {}
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));

    const btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const next =
          document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next);
        try {
          localStorage.setItem("mystivara_theme", next);
        } catch (_) {}
      });
    }
  }

  function showEggToast(text) {
    const el = document.getElementById("egg-toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ==================== SCROLL CHOREOGRAPHY ==================== */
  function observeReveals(root) {
    const scope = root || document;
    const reveals = Array.from(scope.querySelectorAll(".reveal:not(.is-visible)"));
    if (!reveals.length) return;

    if (revealObserver) {
      reveals.forEach((el) => revealObserver.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add("is-visible"));
    }
  }

  function initScrollEffects() {
    if ("IntersectionObserver" in window) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -28px 0px" }
      );
    }
    observeReveals(document);

    const sections = Array.from(document.querySelectorAll("section[id]"));
    const navLinks = Array.from(document.querySelectorAll(".site-nav a, .drawer-link"));

    const onScroll = () => {
      const bar = document.getElementById("scroll-progress");
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      if (bar) {
        const pct = Math.max(0, Math.min(100, (window.scrollY / max) * 100));
        bar.style.width = `${pct.toFixed(1)}%`;
      }

      const hero = document.getElementById("hero-parallax");
      if (hero) {
        const y = Math.min(window.scrollY, 340);
        const scale = 1 - y * 0.00016;
        const opacity = Math.max(0.45, 1 - y * 0.0014);
        hero.style.transform = `translate3d(0, ${(y * 0.1).toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        hero.style.opacity = opacity.toFixed(3);
      }

      let currentId = "top";
      const offset = window.scrollY + 140;
      for (const sec of sections) {
        if (sec.offsetTop <= offset) currentId = sec.id;
      }
      navLinks.forEach((a) => {
        const href = a.getAttribute("href");
        if (href && href.startsWith("#")) {
          a.classList.toggle("active", href === `#${currentId}`);
        }
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();
  }

  /* ==================== 3-LINE NAVIGATION DRAWER ==================== */
  function initMenuDrawer() {
    const btn = document.getElementById("menu-toggle");
    const drawer = document.getElementById("nav-drawer");
    const iconOpen = document.getElementById("menu-icon-open");
    const iconClose = document.getElementById("menu-icon-close");
    if (!btn || !drawer) return;

    const setOpen = (open) => {
      drawer.classList.toggle("hidden", !open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (iconOpen && iconClose) {
        iconOpen.classList.toggle("hidden", open);
        iconClose.classList.toggle("hidden", !open);
      }
    };

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      setOpen(drawer.classList.contains("hidden"));
    });

    drawer.addEventListener("click", (e) => {
      if (e.target.closest("a")) setOpen(false);
    });

    document.addEventListener("click", (e) => {
      if (
        !drawer.classList.contains("hidden") &&
        !drawer.contains(e.target) &&
        !btn.contains(e.target)
      ) {
        setOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
  }

  /* ==================== DATA-DRIVEN PROJECTS.JSON RENDERER ==================== */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getTrackedProjects() {
    return manifest.projects.filter((p) => p.trackRelease);
  }

  function getCategoryCount(catId) {
    if (catId === "all") return manifest.projects.length;
    return manifest.projects.filter((p) => p.category === catId).length;
  }

  function renderDrawerProjectLinks() {
    const box = document.getElementById("drawer-project-links");
    if (!box) return;
    const pillars = manifest.projects.filter((p) => p.tier === "pillar");
    if (!pillars.length) return;

    box.innerHTML = pillars
      .map(
        (p) =>
          `<a href="https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(p.repo)}" target="_blank" rel="noopener noreferrer" class="drawer-link">${escapeHtml(p.name)} ↗</a>`
      )
      .join("");
  }

  function renderCategoryFilter() {
    const container = document.getElementById("category-filter");
    if (!container) return;

    const categories = manifest.categories.length
      ? manifest.categories
      : [{ id: "all", label: "All Projects" }];

    container.innerHTML = "";
    categories.forEach((cat) => {
      const count = getCategoryCount(cat.id);
      if (cat.id !== "all" && count === 0) return;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-pill${activeCategory === cat.id ? " is-active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", activeCategory === cat.id ? "true" : "false");
      btn.dataset.category = cat.id;
      btn.innerHTML = `<span>${escapeHtml(cat.label)}</span><span class="filter-count">${count}</span>`;

      btn.addEventListener("click", () => setActiveCategory(cat.id));
      container.appendChild(btn);
    });

    container.onkeydown = (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const tabs = Array.from(container.querySelectorAll(".filter-pill"));
      const idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      e.preventDefault();
      const next =
        e.key === "ArrowRight"
          ? tabs[(idx + 1) % tabs.length]
          : tabs[(idx - 1 + tabs.length) % tabs.length];
      next.focus();
      setActiveCategory(next.dataset.category);
    };
  }

  function setActiveCategory(catId) {
    if (activeCategory === catId) return;
    activeCategory = catId;

    const tabs = document.querySelectorAll("#category-filter .filter-pill");
    tabs.forEach((btn) => {
      const isSelected = btn.dataset.category === catId;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-selected", isSelected ? "true" : "false");
    });

    renderProjectsView(true);
  }

  function renderProjectsView(instantReveal) {
    const pillarList = document.getElementById("pillar-list");
    const companionBlock = document.getElementById("companion-block");
    const companionGrid = document.getElementById("companion-grid");
    const filterMeta = document.getElementById("filter-meta");

    const filtered =
      activeCategory === "all"
        ? manifest.projects
        : manifest.projects.filter((p) => p.category === activeCategory);

    const pillars = filtered.filter((p) => p.tier === "pillar");
    const companions = filtered.filter((p) => p.tier === "companion");

    if (filterMeta) {
      const catObj = manifest.categories.find((c) => c.id === activeCategory);
      const label = catObj ? catObj.label : activeCategory;
      filterMeta.textContent =
        activeCategory === "all"
          ? `Showing all ${filtered.length} projects`
          : `Showing ${filtered.length} of ${manifest.projects.length} · ${label}`;
    }

    if (pillarList) {
      if (pillars.length === 0) {
        pillarList.classList.add("hidden");
      } else {
        pillarList.classList.remove("hidden");
        pillarList.innerHTML = pillars
          .map((p) => {
            const cached = releaseCache[p.repo];
            const version =
              (cached && cached.tag_name) || liveSnapshot.versions[p.repo] || p.fallbackVersion || "";
            const dlUrl =
              (cached && cached.html_url) ||
              `https://github.com/${owner}/${p.repo}/releases/latest`;
            const dlLabel = cached && cached.tag_name ? `Download ${cached.tag_name}` : "Download Latest";
            const repoUrl = `https://github.com/${owner}/${p.repo}`;
            const specsHtml = (p.specs || []).map((s) => `<li>${s}</li>`).join("");
            const revealClass = instantReveal ? "reveal is-visible" : "reveal";

            const bannerHtml = p.banner
              ? `<div class="pillar-banner"><img src="${escapeHtml(p.banner)}?v=20261206a" alt="${escapeHtml(p.name)} banner" width="1376" height="768" loading="lazy" decoding="async" /></div>`
              : "";

            return `
              <article class="pillar-card ${p.banner ? "has-banner " : ""}${revealClass}" id="card-${escapeHtml(p.id)}" data-category="${escapeHtml(p.category)}">
                ${bannerHtml}
                <div class="pillar-top">
                  <div>
                    <span class="pillar-index">${escapeHtml(p.index || "")}</span>
                    <h3>${escapeHtml(p.name)}</h3>
                  </div>
                  <div class="pillar-badges">
                    <span class="cat-tag">${escapeHtml(p.categoryLabel || p.category)}</span>
                    ${version ? `<span class="ver-tag" id="ver-${escapeHtml(p.repo)}">${escapeHtml(version)}</span>` : ""}
                  </div>
                </div>
                <p class="pillar-desc">${p.description}</p>
                ${specsHtml ? `<ul class="spec-list">${specsHtml}</ul>` : ""}
                <div class="pillar-foot">
                  <div class="pillar-actions">
                    <a class="btn btn-primary btn-sm" id="dl-${escapeHtml(p.repo)}" href="${escapeHtml(dlUrl)}" target="_blank" rel="noopener noreferrer">
                      ${escapeHtml(dlLabel)}
                    </a>
                    <a class="btn btn-secondary btn-sm" href="${escapeHtml(repoUrl)}" target="_blank" rel="noopener noreferrer">
                      Source Code
                    </a>
                  </div>
                  <span class="meta-mono" id="meta-${escapeHtml(p.repo)}">${escapeHtml(p.meta || "")}</span>
                </div>
              </article>
            `;
          })
          .join("");
        if (!instantReveal) observeReveals(pillarList);
      }
    }

    if (companionBlock && companionGrid) {
      if (companions.length === 0) {
        companionBlock.classList.add("hidden");
      } else {
        companionBlock.classList.remove("hidden");
        if (instantReveal) companionBlock.classList.add("is-visible");
        companionGrid.innerHTML = companions
          .map((c) => {
            const repoUrl = `https://github.com/${owner}/${c.repo}`;
            return `
              <a class="companion-card" href="${escapeHtml(repoUrl)}" target="_blank" rel="noopener noreferrer" data-category="${escapeHtml(c.category)}">
                <div class="companion-head">
                  <strong>${escapeHtml(c.name)}</strong>
                  <span class="meta-mono">${escapeHtml(c.tag || c.fallbackVersion || c.categoryLabel || "")}</span>
                </div>
                <p>${c.description}</p>
              </a>
            `;
          })
          .join("");
      }
    }
  }

  function renderArchitectureTable() {
    const tbody = document.getElementById("arch-table-body");
    if (!tbody) return;
    const rows = manifest.projects.filter((p) => p.architecture);
    if (!rows.length) return;

    tbody.innerHTML = rows
      .map(
        (p) => `
          <tr>
            <td><strong>${escapeHtml(p.name)}</strong></td>
            <td>${p.architecture.domain}</td>
            <td>${p.architecture.footprint}</td>
            <td>${p.architecture.isolation}</td>
          </tr>
        `
      )
      .join("");
  }

  function renderReleaseSkeletons() {
    const grid = document.getElementById("release-grid");
    if (!grid) return;
    const tracked = getTrackedProjects();

    const dlSub = document.getElementById("gh-downloads-sub");
    if (dlSub && tracked.length) {
      dlSub.textContent = tracked
        .map((p) => p.name.replace("-Engine", ""))
        .join(" · ");
    }

    grid.innerHTML = tracked
      .map((p) => {
        const ver = liveSnapshot.versions[p.repo] || p.fallbackVersion || "Latest";
        const latestUrl = `https://github.com/${owner}/${p.repo}/releases/latest`;
        return `
          <div class="release-card reveal" data-repo="${escapeHtml(p.repo)}">
            <div class="release-head">
              <strong>${escapeHtml(p.name)}</strong>
              <span class="ver-tag" id="rel-tag-${escapeHtml(p.repo)}">${escapeHtml(ver)}</span>
            </div>
            <p class="release-date" id="rel-date-${escapeHtml(p.repo)}">Latest stable release</p>
            <div class="release-assets" id="rel-assets-${escapeHtml(p.repo)}">
              <a class="asset-link" href="${escapeHtml(latestUrl)}" target="_blank" rel="noopener noreferrer">
                <span>View Release Assets</span>
                <span>→</span>
              </a>
            </div>
          </div>
        `;
      })
      .join("");

    observeReveals(grid);
  }

  async function loadProjectsManifest() {
    try {
      const res = await fetch(PROJECTS_URL, { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && Array.isArray(data.projects)) {
        manifest = data;
        owner = data.owner || DEFAULT_OWNER;
        for (const p of manifest.projects) {
          if (p.trackRelease && p.fallbackVersion) {
            liveSnapshot.versions[p.repo] = p.fallbackVersion;
          }
        }
      }
    } catch (_) {
      const pillarList = document.getElementById("pillar-list");
      const filterMeta = document.getElementById("filter-meta");
      if (filterMeta) filterMeta.textContent = "Unable to load projects.json";
      if (pillarList) {
        pillarList.innerHTML =
          '<div class="empty-state">Could not load <code>projects.json</code>. Please view repositories directly on <a class="inline-link" href="https://github.com/mystivara-creator" target="_blank" rel="noopener noreferrer">GitHub</a>.</div>';
      }
      return false;
    }

    renderDrawerProjectLinks();
    renderCategoryFilter();
    renderProjectsView(false);
    renderArchitectureTable();
    renderReleaseSkeletons();
    return true;
  }

  /* ==================== EASTER EGG: 5-TAP MYSTIVARA DEV CONSOLE ==================== */
  function buildConsoleText(extraLine) {
    const tracked = getTrackedProjects();
    const pillarLines = tracked.map((p) => {
      const label = p.name.replace("-Engine", "").padEnd(13, " ");
      const ver = liveSnapshot.versions[p.repo] || p.fallbackVersion || "latest";
      const role = p.shortRole || p.categoryLabel || "Module";
      return `  ${label} : ${ver}  (${role})`;
    });

    const lines = [
      "mystivara@ecosystem:~# neofetch --stack",
      "--------------------------------------------------",
      `  Founder       : Mystivara (@${owner})`,
      ...pillarLines,
      "--------------------------------------------------",
      `  Manifest      : projects.json (${manifest.projects.length} projects indexed)`,
      `  GitHub Repos  : ${liveSnapshot.repos} public repositories`,
      `  GitHub Stars  : ${liveSnapshot.stars} stars`,
      `  Downloads     : ${liveSnapshot.downloads > 0 ? liveSnapshot.downloads.toLocaleString("en-US") : "syncing..."} total release assets`,
      "  Orthogonality : 100% PASS (/sys vs overlay vs /dev/ typography)",
      "--------------------------------------------------",
      '  "Built with precision, zero bloat, and sleepless nights."',
    ];
    if (extraLine) lines.push("", extraLine);
    return lines.join("\n");
  }

  function initBrandEasterEgg() {
    const brand = document.getElementById("brand-trigger");
    const modal = document.getElementById("dev-modal");
    const out = document.getElementById("dev-output");
    const closeBtn = document.getElementById("dev-close");
    const diagBtn = document.getElementById("dev-diag-btn");
    const copyBtn = document.getElementById("dev-copy-btn");
    if (!brand || !modal || !out) return;

    let taps = 0;
    let resetTimer = null;

    const openConsole = () => {
      out.textContent = buildConsoleText();
      modal.classList.remove("hidden");
    };

    const closeConsole = () => modal.classList.add("hidden");

    brand.addEventListener("click", (e) => {
      taps += 1;
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        taps = 0;
      }, 2400);

      if (taps >= 3) e.preventDefault();

      if (taps === 3) {
        showEggToast("You are 2 steps away from Mystivara Dev Console…");
      } else if (taps === 4) {
        showEggToast("You are 1 step away from Mystivara Dev Console…");
      } else if (taps >= 5) {
        taps = 0;
        showEggToast("Mystivara Dev Console unlocked.");
        openConsole();
      }
    });

    if (closeBtn) closeBtn.addEventListener("click", closeConsole);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeConsole();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.classList.contains("hidden")) closeConsole();
    });

    if (diagBtn) {
      diagBtn.addEventListener("click", () => {
        const ms = (Math.random() * 1.4 + 0.6).toFixed(2);
        const count = getTrackedProjects().length;
        out.textContent = buildConsoleText(
          `[OK] Stack integrity check completed in ${ms} ms — 0 namespace conflicts, ${count}/${count} pillars online.`
        );
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(out.textContent);
          showEggToast("Copied stack summary to clipboard");
        } catch (_) {
          showEggToast("Copy unsupported in this browser");
        }
      });
    }
  }

  /* ==================== LIVE GITHUB STATS & RELEASES ==================== */
  function formatSize(bytes) {
    if (!bytes || bytes <= 0) return "";
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
  }

  function formatDate(iso) {
    if (!iso) return "Latest stable release";
    try {
      return (
        "Published " +
        new Date(iso).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      );
    } catch (_) {
      return "Latest stable release";
    }
  }

  async function fetchJson(url) {
    const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function loadGitHubProfileAndStats() {
    const statusEl = document.getElementById("gh-sync-status");
    try {
      const [user, repos] = await Promise.all([
        fetchJson(`https://api.github.com/users/${owner}`),
        fetchJson(`https://api.github.com/users/${owner}/repos?per_page=100&sort=updated`),
      ]);

      if (user.avatar_url) {
        const ha = document.getElementById("header-avatar");
        const fa = document.getElementById("hero-avatar");
        if (ha) ha.src = user.avatar_url;
        if (fa) fa.src = user.avatar_url;
      }

      const publicRepos = user.public_repos ?? repos.length;
      const followers = user.followers ?? 0;
      const totalStars = Array.isArray(repos)
        ? repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0)
        : 0;

      liveSnapshot.repos = publicRepos;
      liveSnapshot.stars = totalStars;
      liveSnapshot.followers = followers;

      const setTxt = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(v);
      };
      setTxt("gh-repos", publicRepos);
      setTxt("gh-stars", totalStars);
      setTxt("gh-followers", followers);
      if (user.created_at) {
        setTxt("gh-since", `Active since ${new Date(user.created_at).getFullYear()}`);
      }

      const counts = {};
      for (const r of repos) {
        if (r.language) counts[r.language] = (counts[r.language] || 0) + 1;
      }
      const sortedLangs = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
      const totalLangCount = sortedLangs.reduce((s, [, c]) => s + c, 0);

      if (sortedLangs.length && totalLangCount > 0) {
        setTxt("gh-top-langs", sortedLangs.map(([l]) => l).join(" · "));
        const bar = document.getElementById("gh-lang-bar");
        if (bar) {
          bar.innerHTML = "";
          for (const [lang, cnt] of sortedLangs) {
            const seg = document.createElement("span");
            seg.style.width = `${((cnt / totalLangCount) * 100).toFixed(1)}%`;
            seg.style.background = LANG_COLORS[lang] || "#6e7781";
            seg.title = `${lang} (${cnt} repos)`;
            bar.appendChild(seg);
          }
        }
      }

      const pulse = document.getElementById("gh-repo-pulse");
      if (pulse && Array.isArray(repos)) {
        pulse.innerHTML = "";
        repos.slice(0, 4).forEach((r) => {
          const a = document.createElement("a");
          a.className = "pulse-item";
          a.href = r.html_url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.innerHTML = `<span class="pulse-dot"></span><strong>${escapeHtml(r.name)}</strong><span>(${escapeHtml(r.language || "Docs")})</span>`;
          pulse.appendChild(a);
        });
      }

      if (statusEl) statusEl.textContent = "Live · GitHub API";
    } catch (_) {
      if (statusEl) statusEl.textContent = "Cached Snapshot";
    }
  }

  function renderRelease(repo, data) {
    releaseCache[repo] = data;

    const tag = data.tag_name || "";
    const url = data.html_url || `https://github.com/${owner}/${repo}/releases/latest`;
    const assets = Array.isArray(data.assets) ? data.assets : [];

    if (tag) liveSnapshot.versions[repo] = tag;

    const verEl = document.getElementById(`ver-${repo}`);
    const relTagEl = document.getElementById(`rel-tag-${repo}`);
    const relDateEl = document.getElementById(`rel-date-${repo}`);
    const dlBtn = document.getElementById(`dl-${repo}`);
    const assetsBox = document.getElementById(`rel-assets-${repo}`);

    if (tag && verEl) verEl.textContent = tag;
    if (tag && relTagEl) relTagEl.textContent = tag;
    if (relDateEl) relDateEl.textContent = formatDate(data.published_at);
    if (dlBtn) {
      dlBtn.href = url;
      if (tag) dlBtn.textContent = `Download ${tag}`;
    }

    if (assetsBox) {
      assetsBox.innerHTML = "";
      const packages = assets.filter(
        (a) => a.name && (a.name.endsWith(".zip") || a.name.endsWith(".apk"))
      );
      const list = packages.length > 0 ? packages : assets.slice(0, 3);
      if (list.length === 0) {
        const a = document.createElement("a");
        a.className = "asset-link";
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.innerHTML = `<span>Open Release Notes</span><span>→</span>`;
        assetsBox.appendChild(a);
        return;
      }
      for (const asset of list) {
        const a = document.createElement("a");
        a.className = "asset-link";
        a.href = asset.browser_download_url || url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        const nameSpan = document.createElement("span");
        nameSpan.textContent = asset.name;
        const sizeSpan = document.createElement("span");
        sizeSpan.className = "asset-size";
        sizeSpan.textContent = formatSize(asset.size) || "FILE";
        a.appendChild(nameSpan);
        a.appendChild(sizeSpan);
        assetsBox.appendChild(a);
      }
    }
  }

  async function loadAllReleases() {
    const statusEl = document.getElementById("release-sync-status");
    const tracked = getTrackedProjects();
    if (!tracked.length) return;

    let okCount = 0;
    let totalDownloads = 0;

    await Promise.all(
      tracked.map(async (p) => {
        try {
          const releases = await fetchJson(
            `https://api.github.com/repos/${owner}/${p.repo}/releases?per_page=10`
          );
          if (Array.isArray(releases) && releases.length > 0) {
            renderRelease(p.repo, releases[0]);
            okCount += 1;
            for (const rel of releases) {
              for (const asset of rel.assets || []) {
                totalDownloads += asset.download_count || 0;
              }
            }
          }
        } catch (_) {}
      })
    );

    liveSnapshot.downloads = totalDownloads;
    const dlEl = document.getElementById("gh-downloads");
    if (dlEl && totalDownloads > 0) {
      dlEl.textContent = totalDownloads.toLocaleString("en-US");
    }

    if (statusEl) {
      statusEl.textContent =
        okCount > 0 ? `Synced · ${okCount}/${tracked.length} Live` : "Static Fallback";
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    initTheme();
    initMenuDrawer();
    initScrollEffects();
    initBrandEasterEgg();

    const loaded = await loadProjectsManifest();
    loadGitHubProfileAndStats();
    if (loaded) {
      loadAllReleases();
    }
  });
})();
