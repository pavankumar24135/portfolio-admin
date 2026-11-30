/* ==========================================================================
   app.js — renders the site from content.js and handles all interactions.
   ========================================================================== */
(function () {
  "use strict";

  const root = document.documentElement;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- helpers ---------- */
  const esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  const $ = function (sel) { return document.querySelector(sel); };

  /* ---------- icon set ---------- */
  const ICONS = {
    code: '<path d="M8 9l-3 3 3 3M16 9l3 3-3 3M13 6l-2 12"/>',
    shield: '<path d="M12 2.5l7.5 3v6c0 4.4-3.1 8.4-7.5 9.9-4.4-1.5-7.5-5.5-7.5-9.9v-6z"/><path d="M9 12l2 2 4-4"/>',
    network: '<rect x="2.5" y="3.5" width="19" height="5" rx="1.5"/><rect x="2.5" y="15.5" width="19" height="5" rx="1.5"/><path d="M6 6h.01M6 18h.01M10 6h4M10 18h4"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 21H3l7.7-7.7a4 4 0 0 1 4-7z"/>',
    cap: '<path d="M2 8.5L12 4l10 4.5-10 4.5z"/><path d="M6 11v4.6c0 1.5 2.7 2.9 6 2.9s6-1.4 6-2.9V11"/><path d="M22 8.5v6"/>',
    star: '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/>',
    badge: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="M7 9h4M7 13h7M16.5 8.5l1.5 1.5-3 3"/>',
    building: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/><path d="M2 20h20"/>',
    gamepad: '<rect x="2.5" y="7" width="19" height="10" rx="5"/><path d="M7.5 12h.01M10.5 12h.01M13.5 12h.01M16.5 12h.01M8 17v3M16 17v3"/>',
    phone: '<path d="M6.6 3h3l1.7 4.2-2.1 1.4a12.4 12.4 0 0 0 5.8 5.8l1.4-2.1L20.6 14v3a2.3 2.3 0 0 1-2.5 2.3A17.3 17.3 0 0 1 4.3 5.5 2.3 2.3 0 0 1 6.6 3z"/>',
    mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="M3 7l9 6 9-6"/>',
    github: '<path fill="currentColor" stroke="none" d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.2.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 1.7 2.7 1.2 3.3.9.1-.7.4-1.2.7-1.5-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.3 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.4 4.6 18.4 5 18.4 5c.6 1.7.2 2.9.1 3.2.8.9 1.2 1.9 1.2 3.2 0 4.5-2.7 5.5-5.3 5.8.4.4.8 1.1.8 2.2v3.3c0 .4.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z"/>',
    linkedin: '<path fill="currentColor" stroke="none" d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/>',
    instagram: '<rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14L21 3"/>'
  };

  function icon(name, cls) {
    const body = ICONS[name] || ICONS.code;
    return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + "</svg>";
  }

  /* ---------- content ---------- */
  let C = window.CONTENT || {};

  // admin preview mode: ?preview=1 renders the unsaved draft from localStorage
  try {
    if (new URLSearchParams(location.search).get("preview") === "1") {
      const draft = localStorage.getItem("pvk_draft");
      if (draft) C = JSON.parse(draft);
    }
  } catch (e) { /* ignore */ }

  if (!C.profile) {
    console.warn("content.js did not load — showing the static fallback.");
    return;
  }

  /* ---------- static text bindings ---------- */
  document.querySelectorAll("[data-bind]").forEach(function (node) {
    const path = node.getAttribute("data-bind").split(".");
    let v = C;
    for (let i = 0; i < path.length && v != null; i++) v = v[path[i]];
    if (v == null) return;
    if (node.hasAttribute("data-html")) node.innerHTML = v;
    else node.textContent = v;
  });

  if (C.profile.photo) {
    const img = $("#profilePhoto");
    if (img) { img.src = C.profile.photo; img.alt = "Portrait of " + C.profile.name; }
  }
  const gh = $("#githubBtn");
  if (gh && C.profile.github) gh.href = C.profile.github;

  /* ---------- hero stats ---------- */
  const statsEl = $("#heroStats");
  if (statsEl && C.stats) {
    statsEl.innerHTML = C.stats.map(function (s) {
      return "<li><b>" + esc(s.value) + "</b><span>" + esc(s.label) + "</span></li>";
    }).join("");
  }

  /* ---------- about ---------- */
  const aboutText = $("#aboutText");
  if (aboutText && C.about) {
    aboutText.innerHTML =
      (C.about.paragraphs || []).map(function (p) { return "<p>" + p + "</p>"; }).join("") +
      '<ul class="pill-row">' + (C.about.pills || []).map(function (p) {
        return "<li>" + esc(p) + "</li>";
      }).join("") + "</ul>";
  }

  const factsEl = $("#aboutFacts");
  if (factsEl && C.about && C.about.facts) {
    factsEl.innerHTML = C.about.facts.map(function (f) {
      return "<div><dt>" + esc(f.k) + "</dt><dd>" +
        (f.dot ? '<span class="status-dot"></span>' : "") + esc(f.v) + "</dd></div>";
    }).join("");
  }

  /* ---------- skills ---------- */
  const skillsGrid = $("#skillsGrid");
  if (skillsGrid && C.skills) {
    skillsGrid.innerHTML = C.skills.map(function (g) {
      const c1 = (g.colors && g.colors[0]) || "#34d399";
      const c2 = (g.colors && g.colors[1]) || "#22d3ee";
      return '<article class="skill-card reveal">' +
        '<div class="skill-icon" style="--c1:' + esc(c1) + ";--c2:" + esc(c2) + '">' + icon(g.icon) + "</div>" +
        "<h3>" + esc(g.title) + "</h3>" +
        (g.note ? '<p class="skill-note">' + esc(g.note) + "</p>" : "") +
        '<ul class="chips">' + (g.items || []).map(function (i) {
          return "<li>" + esc(i) + "</li>";
        }).join("") + "</ul></article>";
    }).join("");
  }

  const cw = $("#coursework");
  if (cw && C.coursework) {
    cw.innerHTML = C.coursework.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("");
  }
  const ints = $("#interests");
  if (ints && C.interests) {
    ints.innerHTML = C.interests.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("");
  }

  /* ---------- projects ---------- */
  const CAT_LABEL = { python: "Python", cpp: "C / C++", web: "Web", java: "Java", haskell: "Haskell", hardware: "Hardware" };
  const CAT_ORDER = ["python", "cpp", "web", "java", "haskell", "hardware"];

  const projects = C.projects || [];
  const grid = $("#projectsGrid");
  const filtersEl = $("#filters");
  const sub = $("#projectsSub");

  if (sub) {
    const langs = new Set(projects.map(function (p) { return p.lang; }));
    const demos = projects.filter(function (p) { return p.demo; }).length;
    sub.textContent = projects.length + " repositories · " + langs.size + " languages" +
      (demos ? " · " + demos + " live demos" : "");
  }

  if (grid) {
    grid.innerHTML = projects.map(function (p) {
      const links = [];
      if (p.demo) {
        links.push('<a href="' + esc(p.demo) + '" target="_blank" rel="noopener">' +
          icon("external") + "Live demo</a>");
      }
      if (p.source) {
        links.push('<a href="' + esc(p.source) + '" target="_blank" rel="noopener">' +
          icon("github") + "Source</a>");
      }
      return '<article class="project reveal" data-cat="' + esc(p.cat) + '">' +
        '<div class="project-top">' +
          (p.featured ? '<span class="badge">Featured</span>' : "<span></span>") +
          '<span class="proj-lang"><i style="--l:' + esc(p.color || "#34d399") + '"></i>' + esc(p.lang) + "</span>" +
        "</div>" +
        "<h3>" + esc(p.title) + "</h3>" +
        "<p>" + esc(p.desc) + "</p>" +
        '<ul class="chips small">' + (p.tags || []).map(function (t) {
          return "<li>" + esc(t) + "</li>";
        }).join("") + "</ul>" +
        '<div class="project-links">' + links.join("") + "</div>" +
        "</article>";
    }).join("");
  }

  if (filtersEl) {
    const counts = {};
    projects.forEach(function (p) { counts[p.cat] = (counts[p.cat] || 0) + 1; });

    const cats = CAT_ORDER.filter(function (c) { return counts[c]; });
    Object.keys(counts).forEach(function (c) {
      if (cats.indexOf(c) === -1) cats.push(c);
    });

    let html = '<button class="filter is-active" data-filter="all">All <span>' + projects.length + "</span></button>";
    cats.forEach(function (c) {
      html += '<button class="filter" data-filter="' + esc(c) + '">' +
        esc(CAT_LABEL[c] || c) + " <span>" + counts[c] + "</span></button>";
    });
    filtersEl.innerHTML = html;
  }

  /* ---------- certificates ---------- */
  const certGrid = $("#certGrid");
  if (certGrid && C.certificates) {
    certGrid.innerHTML = C.certificates.map(function (c) {
      return '<article class="cert reveal">' +
        '<div class="cert-top">' +
          '<div class="cert-icon">' + icon(c.icon || "star") + "</div>" +
          '<span class="cert-year">' + esc(c.year) + "</span>" +
        "</div>" +
        "<h3>" + esc(c.title) + "</h3>" +
        '<p class="cert-issuer">' + esc(c.issuer) + "</p>" +
        '<p class="cert-desc">' + esc(c.desc) + "</p>" +
        '<a class="cert-link" href="' + esc(c.file) + '" target="_blank" rel="noopener">View certificate' +
        icon("external") + "</a>" +
        "</article>";
    }).join("");
  }

  /* ---------- education ---------- */
  const timeline = $("#timeline");
  if (timeline && C.education) {
    timeline.innerHTML = C.education.map(function (e) {
      return "<li class=\"reveal\"><div class=\"tl-dot\"></div>" +
        '<div class="tl-card"><span class="tl-date">' + esc(e.date) + "</span>" +
        "<h3>" + esc(e.title) + "</h3>" +
        '<p class="tl-org">' + esc(e.org) + "</p>" +
        "<p>" + esc(e.desc) + "</p></div></li>";
    }).join("");
  }

  /* ---------- contact ---------- */
  const contactGrid = $("#contactGrid");
  if (contactGrid && C.contact) {
    contactGrid.innerHTML = C.contact.map(function (c) {
      const ext = /^https?:/i.test(c.href) ? ' target="_blank" rel="noopener"' : "";
      return '<a class="contact-card reveal" href="' + esc(c.href) + '"' + ext + ">" +
        icon(c.icon || "mail") +
        "<div><h3>" + esc(c.label) + "</h3><p>" + esc(c.value) + "</p></div>" +
        '<span class="arrow">↗</span></a>';
    }).join("");
  }

  const note = $("#contactNote");
  if (note && C.contactNote) note.innerHTML = C.contactNote;

  /* ==================================================================== */
  /*  interactions                                                        */
  /* ==================================================================== */

  const THEME_KEY = "pvk-theme";
  const themeBtn = $("#themeToggle");

  function applyTheme(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignore */ }
  }

  (function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
    if (saved === "light" || saved === "dark") applyTheme(saved);
    else if (window.matchMedia("(prefers-color-scheme: light)").matches) applyTheme("light");
  })();

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
  }

  /* sticky nav */
  const nav = $("#nav");
  function onScroll() {
    if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* mobile menu */
  const menuBtn = $("#menuBtn");
  const navLinks = $("#navLinks");

  function closeMenu() {
    if (!navLinks || !menuBtn) return;
    navLinks.classList.remove("is-open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open menu");
  }

  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", function () {
      const open = navLinks.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    navLinks.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMenu();
    });
    document.addEventListener("click", function (e) {
      if (!navLinks.classList.contains("is-open")) return;
      if (navLinks.contains(e.target) || menuBtn.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
  }

  /* reveal on scroll */
  const revealables = document.querySelectorAll(".reveal");

  if (prefersReduced || !("IntersectionObserver" in window)) {
    revealables.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    document.querySelectorAll(".projects-grid, .cert-grid, .skills-grid, .contact-grid, .timeline").forEach(function (group) {
      Array.prototype.forEach.call(group.children, function (child, i) {
        child.style.setProperty("--d", Math.min(i, 5) * 60 + "ms");
      });
    });

    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -60px 0px" });

    revealables.forEach(function (el) { io.observe(el); });
  }

  /* active section in nav */
  const sections = document.querySelectorAll("main section[id]");
  const linkFor = {};
  document.querySelectorAll(".nav-links a").forEach(function (a) {
    linkFor[a.getAttribute("href").replace("#", "")] = a;
  });

  if ("IntersectionObserver" in window && sections.length) {
    const spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        Object.keys(linkFor).forEach(function (id) {
          linkFor[id].classList.toggle("is-active", id === entry.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });

    sections.forEach(function (s) { spy.observe(s); });
  }

  /* project filter */
  const filterBtns = document.querySelectorAll(".filter");
  const cards = document.querySelectorAll(".project");

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const cat = btn.getAttribute("data-filter");
      filterBtns.forEach(function (b) { b.classList.toggle("is-active", b === btn); });

      cards.forEach(function (card) {
        const match = cat === "all" || card.getAttribute("data-cat") === cat;
        card.classList.toggle("is-hidden", !match);
        if (match && !prefersReduced) {
          card.style.animation = "none";
          void card.offsetWidth;
          card.style.animation = "cardIn .35s ease both";
        }
      });
    });
  });

  /* footer year */
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

})();
