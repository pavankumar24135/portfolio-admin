/* ==========================================================================
   admin.js — sign-in + content editor

   Sign-in, OTP delivery and password changes are handled by server.py.
   This file only renders the forms and calls the API. The published site
   stays public; nothing private should live in this folder.
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /*  config                                                             */
  /* ------------------------------------------------------------------ */
  const DRAFT_KEY = "pvk_draft";

  const $  = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));

  /* ------------------------------------------------------------------ */
  /*  small utils                                                        */
  /* ------------------------------------------------------------------ */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function getJSON(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function setJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }

  function digitsOnly(s) { return String(s || "").replace(/\D/g, ""); }

  function validEmail(s) {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(s || "").trim());
  }

  async function api(path, body) {
    let res;
    try {
      res = await fetch(path, {
        method: body === undefined ? "GET" : "POST",
        credentials: "same-origin",
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch (e) {
      const err = new Error("Cannot reach server.py");
      err.code = "offline";
      throw err;
    }

    let data = {};
    try { data = await res.json(); } catch (e) { /* empty body */ }

    if (!res.ok) {
      const err = new Error(data.message || "Request failed");
      err.code = data.error || "error";
      err.status = res.status;
      throw err;
    }
    return data;
  }

  let toastTimer = null;
  function toast(msg) {
    let el = $(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  /* ------------------------------------------------------------------ */
  /*  session                                                            */
  /* ------------------------------------------------------------------ */
  async function checkSession() {
    const data = await api("/api/session");
    return !!data.authenticated;
  }

  /* ------------------------------------------------------------------ */
  /*  views                                                              */
  /* ------------------------------------------------------------------ */
  const loginView   = $("#loginView");
  const resetView   = $("#resetView");
  const offlineView = $("#offlineView");
  const appView     = $("#appView");

  function hideAll() {
    [loginView, resetView, offlineView, appView].forEach(function (el) {
      if (el) el.hidden = true;
    });
  }

  function showLogin() {
    hideAll();
    loginView.hidden = false;
    const p = $("#loginEmail");
    if (p) p.focus();
  }
  function showReset() {
    hideAll();
    resetView.hidden = false;
    gotoStep("phone");
    const p = $("#resetEmail");
    if (p) p.focus();
  }
  function showOffline() {
    hideAll();
    if (offlineView) offlineView.hidden = false;
  }
  function showApp() {
    hideAll();
    appView.hidden = false;
    buildNav();
    openSection("profile");
  }

  /* ------------------------------------------------------------------ */
  /*  login                                                              */
  /* ------------------------------------------------------------------ */
  const loginForm = $("#loginForm");
  const loginErr = $("#loginErr");
  const loginBtn = $("#loginBtn");

  if (loginForm) {
    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      loginErr.textContent = "";

      const email = $("#loginEmail").value.trim();
      const pass = $("#loginPass").value;

      if (!validEmail(email)) {
        loginErr.textContent = "Enter your email address.";
        return;
      }
      if (!pass) {
        loginErr.textContent = "Enter your password.";
        return;
      }

      loginBtn.disabled = true;
      loginBtn.textContent = "Checking…";
      try {
        await api("/api/login", { email: email, password: pass });
        $("#loginPass").value = "";
        showApp();
      } catch (err) {
        if (err.code === "offline") { showOffline(); return; }
        loginErr.textContent = err.message;
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "Sign in";
      }
    });
  }

  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async function () {
      try { await api("/api/logout", {}); } catch (e) { /* ignore */ }
      showLogin();
    });
  }

  /* ------------------------------------------------------------------ */
  /*  forgot password                                                    */
  /* ------------------------------------------------------------------ */
  let resetToken = null;
  let resetEmail = "";
  let resendTimer = null;

  function gotoStep(name) {
    const map = { phone: "#stepPhone", otp: "#stepOtp", newpass: "#stepNewPass", done: "#stepDone" };
    Object.keys(map).forEach(function (k) {
      const el = $(map[k]);
      if (el) el.hidden = true;
    });
    const target = $(map[name]);
    if (target) target.hidden = false;

    if (name === "phone") {
      const sendBtn = $("#sendOtpBtn");
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = "Send OTP"; }
    }

    ["#resetEmailErr", "#otpErr", "#newPassErr"].forEach(function (s) {
      const el = $(s); if (el) el.textContent = "";
    });
  }

  const forgotBtn = $("#forgotBtn");
  if (forgotBtn) forgotBtn.addEventListener("click", showReset);

  const cancelReset = $("#cancelReset");
  if (cancelReset) cancelReset.addEventListener("click", function () {
    resetToken = null;
    showLogin();
  });

  function startResendCountdown() {
    const btn = $("#resendOtpBtn");
    if (!btn) return;
    let left = 60;
    btn.disabled = true;
    btn.textContent = "Resend in 60s";
    clearInterval(resendTimer);
    resendTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) {
        clearInterval(resendTimer);
        btn.disabled = false;
        btn.textContent = "Resend code";
      } else {
        btn.textContent = "Resend in " + left + "s";
      }
    }, 1000);
  }

  async function requestCode(email, errEl, button) {
    errEl.textContent = "";
    const label = button.textContent;
    let sent = false;

    button.disabled = true;
    button.textContent = "Sending…";
    try {
      const data = await api("/api/otp/send", { email: email });
      sent = true;
      const target = $("#otpTarget");
      if (target) target.textContent = data.sentTo || "your email";
      $("#otpInput").value = "";
      gotoStep("otp");
      startResendCountdown();
      $("#otpInput").focus();
      toast("Code sent to " + (data.sentTo || "your email"));
    } catch (err) {
      if (err.code === "offline") { showOffline(); return; }
      errEl.textContent = err.message;
    } finally {
      if (!sent) {
        button.disabled = false;
        button.textContent = label;
      }
    }
  }

  const sendOtpBtn = $("#sendOtpBtn");
  if (sendOtpBtn) {
    sendOtpBtn.addEventListener("click", function () {
      const err = $("#resetEmailErr");
      const email = $("#resetEmail").value.trim();
      if (!validEmail(email)) {
        err.textContent = "Enter your registered email address.";
        return;
      }
      resetEmail = email;
      requestCode(email, err, sendOtpBtn);
    });
  }

  const resendOtpBtn = $("#resendOtpBtn");
  if (resendOtpBtn) {
    resendOtpBtn.addEventListener("click", function () {
      if (!resetEmail) { gotoStep("phone"); return; }
      requestCode(resetEmail, $("#otpErr"), resendOtpBtn);
    });
  }

  const verifyOtpBtn = $("#verifyOtpBtn");
  if (verifyOtpBtn) {
    verifyOtpBtn.addEventListener("click", async function () {
      const err = $("#otpErr");
      err.textContent = "";

      const entered = digitsOnly($("#otpInput").value);
      if (entered.length !== 6) {
        err.textContent = "Enter the 6-digit code from the email.";
        return;
      }

      verifyOtpBtn.disabled = true;
      verifyOtpBtn.textContent = "Checking…";
      try {
        const data = await api("/api/otp/verify", { email: resetEmail, code: entered });
        resetToken = data.token;
        gotoStep("newpass");
        $("#newPass").focus();
      } catch (e) {
        if (e.code === "offline") { showOffline(); return; }
        err.textContent = e.message;
      } finally {
        verifyOtpBtn.disabled = false;
        verifyOtpBtn.textContent = "Verify code";
      }
    });
  }

  const setPassBtn = $("#setPassBtn");
  if (setPassBtn) {
    setPassBtn.addEventListener("click", async function () {
      const err = $("#newPassErr");
      err.textContent = "";

      const p1 = $("#newPass").value;
      const p2 = $("#newPass2").value;

      if (p1.length < 8) { err.textContent = "Use at least 8 characters."; return; }
      if (p1 !== p2) { err.textContent = "The two passwords do not match."; return; }
      if (!resetToken) { err.textContent = "Your reset expired. Start again."; gotoStep("phone"); return; }

      setPassBtn.disabled = true;
      setPassBtn.textContent = "Saving…";
      try {
        await api("/api/password", { token: resetToken, password: p1 });
        resetToken = null;
        $("#newPass").value = "";
        $("#newPass2").value = "";
        gotoStep("done");
      } catch (e) {
        if (e.code === "offline") { showOffline(); return; }
        err.textContent = e.message;
        if (e.code === "bad-token") { resetToken = null; gotoStep("phone"); }
      } finally {
        setPassBtn.disabled = false;
        setPassBtn.textContent = "Set new password";
      }
    });
  }

  const backToLogin = $("#backToLogin");
  if (backToLogin) backToLogin.addEventListener("click", showLogin);

  /* ------------------------------------------------------------------ */
  /*  editor — state                                                     */
  /* ------------------------------------------------------------------ */
  let PUBLISHED = window.CONTENT ? clone(window.CONTENT) : null;
  let draft = null;
  let dirty = false;
  let currentSection = "profile";

  function loadDraft() {
    if (!PUBLISHED) return null;
    const saved = getJSON(DRAFT_KEY, null);
    return saved || clone(PUBLISHED);
  }

  function markDirty() {
    dirty = true;
    const el = $("#saveState");
    if (el) {
      el.textContent = "Unsaved changes — click Save changes";
      el.classList.add("dirty");
      el.classList.remove("saved");
    }
  }
  function markClean(msg) {
    dirty = false;
    const el = $("#saveState");
    if (el) {
      el.textContent = msg || "No unsaved changes";
      el.classList.remove("dirty");
      el.classList.add("saved");
    }
  }

  /* path helpers */
  function setPath(obj, path, value) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
    cur[parts[parts.length - 1]] = value;
  }
  function getPath(obj, path) {
    return path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
  }

  /* ------------------------------------------------------------------ */
  /*  editor — schema                                                    */
  /* ------------------------------------------------------------------ */
  const ICON_OPTS = ["code", "shield", "network", "wrench", "cap", "star", "badge", "building", "gamepad", "phone", "mail", "github", "linkedin", "instagram"];
  const CAT_OPTS = [
    ["python", "Python"], ["cpp", "C / C++"], ["web", "Web"],
    ["java", "Java"], ["haskell", "Haskell"], ["hardware", "Hardware"]
  ];

  const SECTIONS = [
    { id: "profile",      label: "Profile" },
    { id: "stats",        label: "Hero stats" },
    { id: "about",        label: "About" },
    { id: "skills",       label: "Skills" },
    { id: "lists",        label: "Coursework & interests" },
    { id: "projects",     label: "Projects" },
    { id: "certificates", label: "Certificates" },
    { id: "education",    label: "Education" },
    { id: "contact",      label: "Contact" },
    { id: "publish",      label: "Publish" }
  ];

  /* field builders */
  function field(label, path, opts) {
    opts = opts || {};
    const value = getPath(draft, path);
    const kind = opts.kind || "text";
    const hint = opts.hint ? '<span class="hint">' + esc(opts.hint) + "</span>" : "";

    if (kind === "textarea") {
      return '<div class="ed-field"><label>' + esc(label) + "</label>" +
        '<textarea data-path="' + esc(path) + '" data-kind="text" rows="' + (opts.rows || 4) + '">' +
        esc(value) + "</textarea>" + hint + "</div>";
    }
    if (kind === "select") {
      const list = (opts.options || []).map(function (o) {
        const v = Array.isArray(o) ? o[0] : o;
        const t = Array.isArray(o) ? o[1] : o;
        return '<option value="' + esc(v) + '"' + (String(value) === String(v) ? " selected" : "") + ">" + esc(t) + "</option>";
      }).join("");
      return '<div class="ed-field"><label>' + esc(label) + "</label>" +
        '<select data-path="' + esc(path) + '" data-kind="text">' + list + "</select>" + hint + "</div>";
    }
    if (kind === "csv") {
      return '<div class="ed-field"><label>' + esc(label) + "</label>" +
        '<input type="text" data-path="' + esc(path) + '" data-kind="csv" value="' +
        esc((value || []).join(", ")) + '" />' + hint + "</div>";
    }
    if (kind === "lines") {
      return '<div class="ed-field"><label>' + esc(label) + "</label>" +
        '<textarea data-path="' + esc(path) + '" data-kind="lines" rows="' + (opts.rows || 6) + '">' +
        esc((value || []).join("\n")) + "</textarea>" + hint + "</div>";
    }
    if (kind === "checkbox") {
      return '<div class="ed-check"><input type="checkbox" id="chk-' + esc(path) + '" data-path="' + esc(path) + '" data-kind="bool"' +
        (value ? " checked" : "") + ' /><span>' + esc(label) + "</span></div>";
    }
    return '<div class="ed-field"><label>' + esc(label) + "</label>" +
      '<input type="text" data-path="' + esc(path) + '" data-kind="text" value="' + esc(value == null ? "" : value) + '" />' +
      hint + "</div>";
  }

  function listEditor(basePath, arr, fields, opts) {
    opts = opts || {};
    const titleKey = opts.titleKey || "title";
    const blank = opts.blank || {};

    const items = (arr || []).map(function (item, i) {
      const p = basePath + "." + i;
      const head = item[titleKey] || opts.blankLabel || "Item " + (i + 1);

      const body = fields.map(function (f) {
        return field(f.label, p + "." + f.k, f);
      }).join("");

      return '<div class="ed-item">' +
        '<div class="ed-item-head"><strong>' + esc(head) + "</strong>" +
          '<div class="ed-item-tools">' +
            '<button type="button" data-act="up" data-i="' + i + '" title="Move up">↑</button>' +
            '<button type="button" data-act="down" data-i="' + i + '" title="Move down">↓</button>' +
            '<button type="button" class="danger" data-act="del" data-i="' + i + '" title="Delete">✕</button>' +
          "</div>" +
        "</div>" + body + "</div>";
    }).join("");

    return '<div class="ed-list" data-list="' + esc(basePath) + '">' + items + "</div>" +
      '<button type="button" class="ed-add" data-act="add" data-list="' + esc(basePath) + '">+ Add ' +
      esc(opts.addLabel || "item") + "</button>";
  }

  /* section renderers */
  function renderSection(id) {
    const panel = $("#admPanel");
    if (!panel) return;
    currentSection = id;
    $$("#admNav button").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-sec") === id);
    });

    let html = "";

    if (id === "profile") {
      html = '<div class="ed-head"><h2>Profile</h2><p>The name, tagline and intro shown at the top of the site.</p></div>' +
        field("Full name", "profile.name") +
        field("Tagline", "profile.tagline", { hint: "The line under your name." }) +
        field("Intro paragraph", "profile.lede", { kind: "textarea", rows: 5, hint: "HTML allowed: <strong>, <em>, <a href>." }) +
        field("Availability line", "profile.eyebrow") +
        field("Photo path", "profile.photo", { hint: "A file next to index.html, e.g. profile.jpg" }) +
        '<div class="ed-grid2">' +
          field("Location", "profile.location") +
          field("Status", "profile.status") +
        "</div>" +
        field("GitHub URL", "profile.github") +
        field("LinkedIn URL", "profile.linkedin");

    } else if (id === "stats") {
      html = '<div class="ed-head"><h2>Hero stats</h2><p>The four numbers under the intro.</p></div>' +
        listEditor("stats", draft.stats, [
          { k: "value", label: "Value", hint: "e.g. 11, 1yr" },
          { k: "label", label: "Label", hint: "e.g. public repos" }
        ], { titleKey: "label", blank: { value: "", label: "" }, addLabel: "stat" });

    } else if (id === "about") {
      html = '<div class="ed-head"><h2>About</h2><p>Paragraphs, the pill list and the quick-facts card.</p></div>' +
        field("Paragraphs", "about.paragraphs", { kind: "lines", rows: 10, hint: "One paragraph per line. HTML allowed." }) +
        field("Pills", "about.pills", { kind: "csv", hint: "Comma separated." }) +
        '<div class="ed-head" style="margin-top:28px"><h2 style="font-size:1.05rem">Quick facts</h2></div>' +
        listEditor("about.facts", draft.about.facts, [
          { k: "k", label: "Label" },
          { k: "v", label: "Value" },
          { k: "dot", label: "Show green status dot", kind: "checkbox" }
        ], { titleKey: "k", blank: { k: "", v: "", dot: false }, addLabel: "fact" });

    } else if (id === "skills") {
      html = '<div class="ed-head"><h2>Skills</h2><p>Each card has a title, an icon and a list of items.</p></div>' +
        listEditor("skills", draft.skills, [
          { k: "title", label: "Title" },
          { k: "icon", label: "Icon", kind: "select", options: ICON_OPTS },
          { k: "note", label: "Small note (optional)" },
          { k: "items", label: "Items", kind: "csv", hint: "Comma separated." },
          { k: "colors", label: "Gradient colours", kind: "csv", hint: "Two hex colours, comma separated." }
        ], { titleKey: "title", blank: { title: "", icon: "code", note: "", items: [], colors: ["#34d399", "#22d3ee"] }, addLabel: "skill card" });

    } else if (id === "lists") {
      html = '<div class="ed-head"><h2>Coursework &amp; interests</h2><p>Two simple chip lists.</p></div>' +
        field("Coursework", "coursework", { kind: "lines", rows: 8, hint: "One item per line." }) +
        field("Interests", "interests", { kind: "lines", rows: 6, hint: "One item per line." });

    } else if (id === "projects") {
      html = '<div class="ed-head"><h2>Projects</h2><p>Cards in the Projects section. The filter buttons are generated from the categories.</p></div>' +
        listEditor("projects", draft.projects, [
          { k: "title", label: "Title" },
          { k: "desc", label: "Description", kind: "textarea", rows: 3 },
          { k: "tags", label: "Tags", kind: "csv" },
          { k: "cat", label: "Filter category", kind: "select", options: CAT_OPTS },
          { k: "lang", label: "Language label" },
          { k: "color", label: "Language dot colour" },
          { k: "featured", label: "Show “Featured” badge", kind: "checkbox" },
          { k: "source", label: "Source URL" },
          { k: "demo", label: "Live demo URL (optional)" }
        ], {
          titleKey: "title",
          blank: { title: "New project", desc: "", tags: [], cat: "python", lang: "Python", color: "#3776ab", featured: false, source: "", demo: "" },
          addLabel: "project"
        });

    } else if (id === "certificates") {
      html = '<div class="ed-head"><h2>Certificates</h2><p>Each card links to a PDF in the certificates folder.</p></div>' +
        listEditor("certificates", draft.certificates, [
          { k: "title", label: "Title" },
          { k: "issuer", label: "Issuer" },
          { k: "desc", label: "Description", kind: "textarea", rows: 3 },
          { k: "year", label: "Year" },
          { k: "icon", label: "Icon", kind: "select", options: ICON_OPTS },
          { k: "file", label: "PDF path", hint: "e.g. certificates/adobe-hackathon.pdf" }
        ], {
          titleKey: "title",
          blank: { title: "New certificate", issuer: "", desc: "", year: "2026", icon: "star", file: "" },
          addLabel: "certificate"
        });

    } else if (id === "education") {
      html = '<div class="ed-head"><h2>Education</h2><p>Entries in the timeline.</p></div>' +
        listEditor("education", draft.education, [
          { k: "date", label: "Date range" },
          { k: "title", label: "Course / title" },
          { k: "org", label: "Institution" },
          { k: "desc", label: "Description", kind: "textarea", rows: 3 }
        ], { titleKey: "title", blank: { date: "", title: "New entry", org: "", desc: "" }, addLabel: "entry" });

    } else if (id === "contact") {
      html = '<div class="ed-head"><h2>Contact</h2><p>The cards in the Get in touch section.</p></div>' +
        listEditor("contact", draft.contact, [
          { k: "label", label: "Label" },
          { k: "value", label: "Displayed value" },
          { k: "href", label: "Link", hint: "tel:, mailto: or https://" },
          { k: "icon", label: "Icon", kind: "select", options: ICON_OPTS }
        ], { titleKey: "label", blank: { label: "New link", value: "", href: "", icon: "mail" }, addLabel: "contact card" }) +
        field("Footer note", "contactNote", { kind: "textarea", rows: 2, hint: "HTML allowed." });

    } else if (id === "publish") {
      html = '<div class="ed-head"><h2>Publish</h2><p><strong>Save changes</strong> writes content.js and pushes it to GitHub Pages.</p></div>' +
        '<div class="ed-item">' +
          "<h3 style=\"font-size:1rem;margin-bottom:10px\">How publishing works</h3>" +
          '<ol style="color:var(--muted);font-size:.88rem;line-height:1.9;padding-left:18px">' +
            "<li>Edit anything in the sections on the left.</li>" +
            "<li>Click <strong>Save changes</strong> at the bottom (or press <kbd>Ctrl</kbd>+<kbd>S</kbd>).</li>" +
            "<li>It commits and pushes automatically — the live site updates in about a minute.</li>" +
            "<li>Public link: <a href=\"https://pavankumar24135.github.io/\" target=\"_blank\" rel=\"noopener\">pavankumar24135.github.io</a></li>" +
          "</ol>" +
          '<p style="color:var(--muted);font-size:.82rem;margin-top:14px">' +
            "If the push fails (no internet), the change is still saved on this PC and the status bar says so. The previous version is kept in <code>data/content.backup.js</code>." +
          "</p>" +
        "</div>" +
        '<div class="ed-item" style="margin-top:14px">' +
          '<h3 style="font-size:1rem;margin-bottom:10px">Site addresses</h3>' +
          '<p style="color:var(--muted);font-size:.85rem;line-height:1.7">' +
            "Public site: <code>" + esc((window.CONTENT.site && window.CONTENT.site.publicLabel) || "V.V.Pavan kumar.portfolio.com") + "</code><br />" +
            "Admin site: <code>" + esc((window.CONTENT.site && window.CONTENT.site.adminLabel) || "Valluru.Venkata.Pavankumar.admin.portfololio.com") + "</code>" +
          "</p>" +
          '<p style="color:var(--muted);font-size:.82rem;line-height:1.7;margin-top:10px">' +
            "These are the names you asked to display. They only become real addresses once the domains are registered and pointed at your hosting — until then use the folder paths (<code>index.html</code>, <code>admin.html</code>) or your hosting URL." +
          "</p>" +
        "</div>" +
        '<div class="ed-item" style="margin-top:14px">' +
          '<h3 style="font-size:1rem;margin-bottom:10px">Security reminder</h3>' +
          '<p style="color:var(--muted);font-size:.85rem;line-height:1.7">' +
            "Sign-in is verified by <code>server.py</code> and the session cookie is HttpOnly. Keep <code>server.py</code>, <code>.env</code> and <code>data/</code> off any public static host — " +
            "if you publish the site on GitHub Pages, leave the admin files out and run the server elsewhere. Do not put private documents in this folder." +
          "</p>" +
        "</div>";
    }

    panel.innerHTML = html;
  }

  function buildNav() {
    const nav = $("#admNav");
    if (!nav) return;
    nav.innerHTML = SECTIONS.map(function (s) {
      return '<button type="button" data-sec="' + s.id + '">' + esc(s.label) + "</button>";
    }).join("");
  }

  function openSection(id) {
    renderSection(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ------------------------------------------------------------------ */
  /*  editor — events                                                    */
  /* ------------------------------------------------------------------ */
  const navEl = $("#admNav");
  if (navEl) {
    navEl.addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-sec]");
      if (btn) openSection(btn.getAttribute("data-sec"));
    });
  }

  const panelEl = $("#admPanel");

  if (panelEl) {
    panelEl.addEventListener("input", function (e) {
      const el = e.target;
      const path = el.getAttribute("data-path");
      if (!path) return;

      const kind = el.getAttribute("data-kind");
      let value;

      if (kind === "csv") {
        value = el.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      } else if (kind === "lines") {
        value = el.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      } else if (kind === "bool") {
        value = el.checked;
      } else {
        value = el.value;
      }

      setPath(draft, path, value);
      markDirty();

      // live-update the item header while renaming
      const item = el.closest(".ed-item");
      const strong = item ? item.querySelector(".ed-item-head strong") : null;
      if (strong && el.getAttribute("data-kind") !== "bool" && /\.(title|label|k)$/.test(path)) {
        strong.textContent = value || "Untitled";
      }
    });

    panelEl.addEventListener("change", function (e) {
      if (e.target.getAttribute("data-kind") === "bool") {
        setPath(draft, e.target.getAttribute("data-path"), e.target.checked);
        markDirty();
      }
    });

    panelEl.addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;

      const act = btn.getAttribute("data-act");

      if (act === "add") {
        const path = btn.getAttribute("data-list");
        const arr = getPath(draft, path);
        const blank = blankFor(path);
        arr.push(clone(blank));
        markDirty();
        renderSection(currentSection);
        return;
      }

      if (act === "del" || act === "up" || act === "down") {
        const item = btn.closest(".ed-item");
        const list = btn.closest(".ed-list");
        if (!item || !list) return;
        const path = list.getAttribute("data-list");
        const arr = getPath(draft, path);
        const i = Number(btn.getAttribute("data-i"));

        if (act === "del") {
          if (!confirm("Delete this item?")) return;
          arr.splice(i, 1);
        } else if (act === "up" && i > 0) {
          const tmp = arr[i - 1]; arr[i - 1] = arr[i]; arr[i] = tmp;
        } else if (act === "down" && i < arr.length - 1) {
          const tmp = arr[i + 1]; arr[i + 1] = arr[i]; arr[i] = tmp;
        } else {
          return;
        }

        markDirty();
        renderSection(currentSection);
      }
    });
  }

  function blankFor(path) {
    switch (path) {
      case "stats":        return { value: "0", label: "new stat" };
      case "about.facts":  return { k: "Label", v: "Value", dot: false };
      case "skills":       return { title: "New skill", icon: "code", note: "", items: [], colors: ["#34d399", "#22d3ee"] };
      case "projects":     return { title: "New project", desc: "", tags: [], cat: "python", lang: "Python", color: "#3776ab", featured: false, source: "", demo: "" };
      case "certificates": return { title: "New certificate", issuer: "", desc: "", year: "2026", icon: "star", file: "" };
      case "education":    return { date: "", title: "New entry", org: "", desc: "" };
      case "contact":      return { label: "New link", value: "", href: "", icon: "mail" };
      default:             return {};
    }
  }

  /* ------------------------------------------------------------------ */
  /*  editor — actions                                                   */
  /* ------------------------------------------------------------------ */
  const discardBtn = $("#discardBtn");
  if (discardBtn) {
    discardBtn.addEventListener("click", function () {
      if (!dirty || confirm("Discard all unsaved changes?")) {
        try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
        draft = clone(PUBLISHED);
        markClean("Reverted to the published content");
        renderSection(currentSection);
        toast("Changes discarded");
      }
    });
  }

  const previewBtn = $("#previewBtn");
  if (previewBtn) {
    previewBtn.addEventListener("click", function () {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* ignore */ }
      window.open("index.html?preview=1", "_blank", "noopener");
      toast("Preview opened with your draft");
    });
  }

  const saveBtn = $("#saveBtn");
  let saving = false;

  async function saveContent() {
    if (!draft || saving) return;
    saving = true;

    const el = $("#saveState");
    const label = saveBtn ? saveBtn.textContent : "";
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Saving…"; }
    if (el) { el.textContent = "Saving…"; el.classList.remove("dirty", "saved"); }

    try {
      const res = await api("/api/content", { content: draft });
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* ignore */ }
      PUBLISHED = clone(draft);
      window.CONTENT = clone(draft);
      const when = res && res.savedAt ? String(res.savedAt).slice(11, 16) : "";
      if (res && res.published) {
        markClean(when ? "Saved and published at " + when : "Saved and published");
        toast("Published — the public site updates in about a minute");
      } else {
        markClean(when ? "Saved on this PC at " + when + " — publish failed" : "Saved on this PC — publish failed");
        toast("Saved locally. Publish failed: " + ((res && res.publishNote) || "check the server"));
      }
    } catch (err) {
      if (err.code === "offline") {
        if (el) { el.textContent = "Server not running — start it, or use Download copy"; el.classList.add("dirty"); }
        toast("Cannot reach server.py");
      } else if (err.status === 401) {
        toast("Session expired — sign in again");
        showLogin();
      } else {
        if (el) { el.textContent = err.message; el.classList.add("dirty"); }
        toast(err.message);
      }
    } finally {
      saving = false;
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = label; }
    }
  }

  if (saveBtn) saveBtn.addEventListener("click", saveContent);

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "s") {
      if (appView && !appView.hidden) {
        e.preventDefault();
        saveContent();
      }
    }
  });

  const exportBtn = $("#exportBtn");
  if (exportBtn) {
    exportBtn.addEventListener("click", function () {
      const stamp = new Date().toISOString().slice(0, 10);
      const body =
        "/* ==========================================================================\n" +
        "   content.js — exported from admin.html on " + stamp + "\n" +
        "   Use this copy on a static host, or keep it as a backup.\n" +
        "   ========================================================================== */\n\n" +
        "window.CONTENT = " + JSON.stringify(draft, null, 2) + ";\n";

      const blob = new Blob([body], { type: "text/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "content.js";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* ignore */ }
      markClean("Downloaded a copy — use Save changes to publish here");
      toast("content.js downloaded");
    });
  }

  /* auto-save draft every 20s while dirty */
  setInterval(function () {
    if (dirty && draft) {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* ignore */ }
    }
  }, 20000);

  /* ------------------------------------------------------------------ */
  /*  boot                                                               */
  /* ------------------------------------------------------------------ */
  const retryServer = $("#retryServer");
  if (retryServer) retryServer.addEventListener("click", function () { location.reload(); });

  draft = loadDraft();

  if (!PUBLISHED) {
    hideAll();
    appView.hidden = false;
    const panel = $("#admPanel");
    if (panel) {
      panel.innerHTML = '<div class="ed-head"><h2>content.js is missing</h2>' +
        "<p>Make sure content.js sits next to admin.html, then reload this page.</p></div>";
    }
    return;
  }

  (async function boot() {
    try {
      if (await checkSession()) showApp();
      else showLogin();
    } catch (e) {
      showOffline();
    }
  })();

})();

