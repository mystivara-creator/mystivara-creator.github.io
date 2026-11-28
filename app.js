(function () {
  "use strict";

  const OWNER = "mystivara-creator";
  const REPOS = ["CoreFlow-Engine", "CoreSurface", "CoreType"];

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
    const initial = saved || (prefersDark ? "dark" : "light");
    applyTheme(initial);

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

  async function fetchLatestRelease(repo) {
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function renderRelease(repo, data) {
    const tag = data.tag_name || "";
    const url = data.html_url || `https://github.com/${OWNER}/${repo}/releases/latest`;
    const assets = Array.isArray(data.assets) ? data.assets : [];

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

    await Promise.all(
      REPOS.map(async (repo) => {
        try {
          const data = await fetchLatestRelease(repo);
          renderRelease(repo, data);
          okCount += 1;
        } catch (_) {
          // Graceful static fallback already present in HTML
        }
      })
    );

    if (statusEl) {
      statusEl.textContent =
        okCount > 0 ? `Synced · ${okCount}/${REPOS.length} Live` : "Static Fallback";
    }
  }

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

  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initMenuDrawer();
    loadAllReleases();
  });
})();
