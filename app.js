(function () {
  "use strict";

  const OWNER = "mystivara-creator";
  const REPOS = ["CoreFlow-Engine", "CoreSurface", "CoreType"];
  const VALID_ROUTES = ["overview", "ecosystem", "architecture", "guide", "releases", "community"];
  let revealObserver = null;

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

  function observeReveals(container) {
    const els = Array.from(container.querySelectorAll(".reveal"));
    if (!els.length) return;

    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    if (revealObserver) revealObserver.disconnect();
    els.forEach((el) => el.classList.remove("is-visible"));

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

    els.forEach((el, idx) => {
      el.style.transitionDelay = `${Math.min(idx * 55, 220)}ms`;
      revealObserver.observe(el);
    });
  }

  function updateScrollProgress() {
    const bar = document.getElementById("scroll-progress");
    if (!bar) return;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.max(0, Math.min(100, (window.scrollY / max) * 100));
    bar.style.width = `${pct.toFixed(1)}%`;

    // Subtle Apple/Xiaomi hero depth parallax on Overview
    const hero = document.getElementById("hero-parallax");
    if (hero && hero.closest(".page-view.active")) {
      const y = Math.min(window.scrollY, 320);
      const scale = 1 - y * 0.00018;
      const opacity = Math.max(0.35, 1 - y * 0.0018);
      hero.style.transform = `translate3d(0, ${(y * 0.12).toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      hero.style.opacity = opacity.toFixed(3);
    }
  }

  function navigateTo(route, updateHash) {
    if (!VALID_ROUTES.includes(route)) route = "overview";

    let activePage = null;
    document.querySelectorAll(".page-view").forEach((view) => {
      const match = view.dataset.page === route;
      view.classList.toggle("active", match);
      if (match) activePage = view;
    });

    document.querySelectorAll("[data-route]").forEach((el) => {
      if (el.classList.contains("nav-link") || el.classList.contains("drawer-link")) {
        el.classList.toggle("active", el.dataset.route === route);
      }
    });

    if (updateHash) {
      try {
        history.replaceState(null, "", `#${route}`);
      } catch (_) {}
    }

    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    if (activePage) observeReveals(activePage);
    updateScrollProgress();
  }

  function initRouterAndDrawer() {
    const btn = document.getElementById("menu-toggle");
    const drawer = document.getElementById("nav-drawer");
    const iconOpen = document.getElementById("menu-icon-open");
    const iconClose = document.getElementById("menu-icon-close");

    const setDrawerOpen = (open) => {
      if (!btn || !drawer) return;
      drawer.classList.toggle("hidden", !open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (iconOpen && iconClose) {
        iconOpen.classList.toggle("hidden", open);
        iconClose.classList.toggle("hidden", !open);
      }
    };

    if (btn && drawer) {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setDrawerOpen(drawer.classList.contains("hidden"));
      });

      document.addEventListener("click", (e) => {
        if (!drawer.classList.contains("hidden") && !drawer.contains(e.target) && !btn.contains(e.target)) {
          setDrawerOpen(false);
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") setDrawerOpen(false);
      });
    }

    document.querySelectorAll("[data-route]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        setDrawerOpen(false);
        navigateTo(link.dataset.route, true);
      });
    });

    window.addEventListener("hashchange", () => {
      const hashRoute = (window.location.hash || "").replace(/^#/, "");
      navigateTo(hashRoute || "overview", false);
    });

    const initialHash = (window.location.hash || "").replace(/^#/, "");
    navigateTo(VALID_ROUTES.includes(initialHash) ? initialHash : "overview", false);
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
    document.querySelectorAll(`[data-ver-mirror="${repo}"]`).forEach((el) => {
      if (tag) el.textContent = tag;
    });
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
        } catch (_) {}
      })
    );

    if (statusEl) {
      statusEl.textContent =
        okCount > 0 ? `Synced · ${okCount}/${REPOS.length} Live` : "Static Fallback";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initRouterAndDrawer();
    loadAllReleases();
    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    window.addEventListener("resize", updateScrollProgress, { passive: true });
  });
})();
