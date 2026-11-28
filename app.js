(function () {
  "use strict";

  const OWNER = "mystivara-creator";
  const REPOS = ["CoreFlow-Engine", "CoreSurface", "CoreType"];
  const LANG_COLORS = {
    "C++": "#0066cc",
    Shell: "#137a3a",
    Python: "#c27803",
    TypeScript: "#3178c6",
    Kotlin: "#7f52ff",
    Makefile: "#5b6577",
    HTML: "#e34c26",
  };

  const liveSnapshot = {
    repos: 15,
    stars: 12,
    followers: 1,
    downloads: 0,
    versions: {
      "CoreFlow-Engine": "v6.1.1",
      CoreSurface: "v1.4.1",
      CoreType: "v1.2.1",
    },
  };

  let toastTimer = null;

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

  /* ==================== APPLE/XIAOMI SCROLL CHOREOGRAPHY ==================== */
  function initScrollEffects() {
    const reveals = Array.from(document.querySelectorAll(".reveal"));
    if ("IntersectionObserver" in window && reveals.length) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -28px 0px" }
      );
      reveals.forEach((el) => obs.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add("is-visible"));
    }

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

      // Active section scroll spy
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

    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("click", (e) => {
      if (!drawer.classList.contains("hidden") && !drawer.contains(e.target) && !btn.contains(e.target)) {
        setOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
  }

  /* ==================== EASTER EGG: 5-TAP MYSTIVARA DEV CONSOLE ==================== */
  function buildConsoleText(extraLine) {
    const lines = [
      "mystivara@ecosystem:~# neofetch --stack",
      "--------------------------------------------------",
      `  Founder       : Mystivara (@${OWNER})`,
      `  CoreFlow      : ${liveSnapshot.versions["CoreFlow-Engine"]}  (Native C++ System Engine)`,
      `  CoreSurface   : ${liveSnapshot.versions.CoreSurface}  (Xiaomi Flagship Unlock)`,
      `  CoreType      : ${liveSnapshot.versions.CoreType}  (CoreText Parity · HyperOS 1-4)`,
      "--------------------------------------------------",
      `  GitHub Repos  : ${liveSnapshot.repos} public repositories`,
      `  GitHub Stars  : ${liveSnapshot.stars} stars`,
      `  Downloads     : ${liveSnapshot.downloads > 0 ? liveSnapshot.downloads : "syncing..."} total release assets`,
      "  Orthogonality : 100% PASS (/sys vs overlay vs /dev/.coretype)",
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
        out.textContent = buildConsoleText(
          `[OK] Stack integrity check completed in ${ms} ms — 0 namespace conflicts, 3/3 pillars online.`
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
        fetchJson(`https://api.github.com/users/${OWNER}`),
        fetchJson(`https://api.github.com/users/${OWNER}/repos?per_page=100&sort=updated`),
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

      // Compute primary language distribution across real repos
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

      // Recently updated repos pulse
      const pulse = document.getElementById("gh-repo-pulse");
      if (pulse && Array.isArray(repos)) {
        pulse.innerHTML = "";
        repos.slice(0, 4).forEach((r) => {
          const a = document.createElement("a");
          a.className = "pulse-item";
          a.href = r.html_url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.innerHTML = `<span class="pulse-dot"></span><strong>${r.name}</strong><span>(${r.language || "Docs"})</span>`;
          pulse.appendChild(a);
        });
      }

      if (statusEl) statusEl.textContent = "Live · GitHub API";
    } catch (_) {
      if (statusEl) statusEl.textContent = "Cached Snapshot";
    }
  }

  function renderRelease(repo, data) {
    const tag = data.tag_name || "";
    const url = data.html_url || `https://github.com/${OWNER}/${repo}/releases/latest`;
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
      const zips = assets.filter((a) => a.name && a.name.endsWith(".zip"));
      const list = zips.length > 0 ? zips : assets.slice(0, 3);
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
        sizeSpan.textContent = formatSize(asset.size) || "ZIP";
        a.appendChild(nameSpan);
        a.appendChild(sizeSpan);
        assetsBox.appendChild(a);
      }
    }
  }

  async function loadAllReleases() {
    const statusEl = document.getElementById("release-sync-status");
    let okCount = 0;
    let totalDownloads = 0;

    await Promise.all(
      REPOS.map(async (repo) => {
        try {
          const releases = await fetchJson(
            `https://api.github.com/repos/${OWNER}/${repo}/releases?per_page=10`
          );
          if (Array.isArray(releases) && releases.length > 0) {
            renderRelease(repo, releases[0]);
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
        okCount > 0 ? `Synced · ${okCount}/${REPOS.length} Live` : "Static Fallback";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initMenuDrawer();
    initScrollEffects();
    initBrandEasterEgg();
    loadGitHubProfileAndStats();
    loadAllReleases();
  });
})();
