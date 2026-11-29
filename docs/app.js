/* Jobseeker PWA — no framework, no build, no tracking. */
(() => {
  "use strict";

  const KEY = "jobseeker.v1";
  const SYNC_KEY = "jobseeker.sync";
  const PREF_KEY = "jobseeker.prefs";
  const SEEN_KEY = "jobseeker.lastVisit";
  const FOLLOW_UP_DAYS = 7;
  const STATUSES = ["saved", "applied", "interview", "offer", "rejected"];
  const LABEL = { saved: "Saved", applied: "Applied", interview: "Interview", offer: "Offer", rejected: "Rejected" };

  const t = (s, v) => (window.I18N ? window.I18N.t(s, v) : s);
  const lab = (status) => t(LABEL[status] || "");
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- storage (always guarded: private mode / blocked storage) ----------
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

  let store = load(KEY, { v: 1, items: {} });
  let prefs = Object.assign({ elig: "eligible", sort: "score", age: "0", source: "", minScore: 0, hideTracked: true, newOnly: false, includeMove: true, exp: "any", whereOnly: "", mcat: "all", mage: "0", mplatform: "", mfocus: "", theme: "" }, load(PREF_KEY, {}));
  let sync = load(SYNC_KEY, { token: "", gistId: "", last: "" });
  const lastVisit = load(SEEN_KEY, null);
  let data = { jobs: [], missions: [] };
  let rules = null; // docs/countries.json: per-country rules for someone living in France
  let trackerFilter = "";

  // ---------- utils ----------
  const now = () => new Date().toISOString();
  const days = (iso) => iso ? (Date.now() - new Date(iso).getTime()) / 864e5 : null;
  function ago(iso) {
    const d = days(iso);
    if (d == null) return "date ?";
    if (d < 1 / 24) return t("just now");
    if (d < 1) return t(Math.round(d * 24) + "h ago");
    if (d < 60) return t(Math.round(d) + "d ago");
    return new Date(iso).toLocaleDateString();
  }
  function toast(msg) {
    const box = document.createElement("div");
    box.className = "toast"; box.textContent = t(msg); document.body.append(box);
    setTimeout(() => box.remove(), 2200);
  }
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    for (const k of kids) if (k != null) e.append(k);
    return e;
  };
  const safeUrl = (u) => /^https?:\/\//i.test(u || "") ? u : "#";
  const repoInfo = () => {
    // https://<user>.github.io/<repo>/  →  github.com/<user>/<repo>
    const m = location.hostname.match(/^([^.]+)\.github\.io$/);
    const repo = location.pathname.split("/").filter(Boolean)[0];
    return m && repo ? `https://github.com/${m[1]}/${repo}` : "https://github.com/kariyu42/jobseeker";
  };

  // ---------- tracker state ----------
  const item = (id) => { const it = store.items[id]; return it && it.status !== "removed" ? it : null; };
  function setStatus(job, status) {
    const prev = store.items[job.id] || {};
    const it = Object.assign({}, prev, {
      status, updated_at: now(),
      job: prev.job || { title: job.title, company: job.company, url: job.url, eligibility: job.eligibility, elig_reason: job.elig_reason,
        salary: job.salary || (job.budget && job.budget.label) || "", kind: job.kind || "job" },
    });
    if (status === "applied" && !it.applied_at) it.applied_at = now();
    store.items[job.id] = it;
    persist();
  }
  function persist() {
    save(KEY, store);
    updateBadge();
    if (sync.token) scheduleSync();
  }

  // ---------- theme ----------
  function applyTheme() {
    if (prefs.theme) document.documentElement.dataset.theme = prefs.theme;
    else delete document.documentElement.dataset.theme;
  }
  $("#themeBtn").addEventListener("click", () => {
    const dark = prefs.theme ? prefs.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    prefs.theme = dark ? "light" : "dark";
    save(PREF_KEY, prefs); applyTheme();
  });

  // ---------- tabs ----------
  function show(view) {
    $$(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.view === view));
    $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + view));
    if (view === "tracker") renderTracker();
    if (view === "settings") renderSettings();
    if (view === "countries") renderCountries();
    if (view === "missions") renderMissions();
    window.scrollTo(0, 0);
  }
  $$(".tabs button").forEach(b => b.addEventListener("click", () => show(b.dataset.view)));

  // ---------- filters ----------
  function bindFilters() {
    if (matchMedia("(min-width: 720px)").matches) $("#moreFilters").open = true;
    pillGroup("#eligSeg", "elig", "elig");
    pillGroup("#catSeg", "cat", "mcat");
    pillGroup("#magePills", "mage", "mage");
    $("#mplatform").onchange = e => { prefs.mplatform = e.target.value; changed(); };
    let mt; $("#mq").oninput = () => { clearTimeout(mt); mt = setTimeout(renderMissions, 150); };
    $("#sort").value = prefs.sort; $("#age").value = prefs.age;
    $("#minScore").value = prefs.minScore; $("#minScoreOut").textContent = prefs.minScore;
    $("#hideTracked").checked = prefs.hideTracked; $("#newOnly").checked = prefs.newOnly;
    $("#includeMove").checked = prefs.includeMove;
    pillGroup("#expPills", "exp", "exp");
    $("#includeMove").onchange = e => { prefs.includeMove = e.target.checked; changed(); };
    $("#sort").onchange = e => { prefs.sort = e.target.value; changed(); };
    $("#age").onchange = e => { prefs.age = e.target.value; changed(); };
    $("#source").onchange = e => { prefs.source = e.target.value; changed(); };
    $("#minScore").oninput = e => { prefs.minScore = +e.target.value; $("#minScoreOut").textContent = e.target.value; changed(); };
    $("#hideTracked").onchange = e => { prefs.hideTracked = e.target.checked; changed(); };
    $("#newOnly").onchange = e => { prefs.newOnly = e.target.checked; changed(); };
    let t; $("#q").oninput = () => { clearTimeout(t); t = setTimeout(renderJobs, 150); };
  }
  /** A row of toggle buttons bound to prefs[key] via data-<attr>. */
  function pillGroup(sel, attr, key) {
    const btns = $$(sel + " button");
    btns.forEach(b => {
      b.classList.toggle("on", b.dataset[attr] === String(prefs[key]));
      b.addEventListener("click", () => { prefs[key] = b.dataset[attr]; btns.forEach(x => x.classList.toggle("on", x === b)); changed(); });
    });
  }
  function changed() {
    save(PREF_KEY, prefs);
    if ($("#view-missions").classList.contains("active")) renderMissions(); else renderJobs();
  }

  const isNew = (j) => lastVisit ? j.first_seen > lastVisit : days(j.first_seen) < 1;

  function filtered() {
    const q = $("#q").value.trim().toLowerCase();
    const maxAge = +prefs.age;
    let list = data.jobs.filter(j => {
      if (prefs.elig === "eligible" && j.eligibility !== "eligible") return false;
      if (prefs.elig === "unclear" && j.eligibility === "not_eligible") return false;
      if (!prefs.includeMove && j.where === "must_move") return false;
      if (prefs.whereOnly && j.where !== prefs.whereOnly) return false;
      if (j.closed) return false;
      if (prefs.exp === "junior") { if (!j.junior_friendly) return false; }
      else if (prefs.exp !== "any" && j.experience) {
        const cap = prefs.exp === "reach" ? myYears() + 1 : +prefs.exp;
        if (j.experience.min > cap) return false;
      }
      if (j.score < prefs.minScore) return false;
      if (prefs.source && !(j.sources || [j.source]).includes(prefs.source)) return false;
      if (maxAge && (days(j.posted_at || j.first_seen) ?? 0) > maxAge) return false;
      const it = store.items[j.id];
      if (it && it.status === "hidden") return false;
      if (prefs.hideTracked && item(j.id)) return false;
      if (prefs.newOnly && !isNew(j)) return false;
      if (q) {
        const hay = [j.title, j.company, j.location, (j.skills || []).join(" "), (j.tags || []).join(" "), j.description].join(" ").toLowerCase();
        if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    });
    const date = j => j.posted_at || j.first_seen || "";
    list.sort(prefs.sort === "date" ? (a, b) => date(b).localeCompare(date(a)) : (a, b) => b.score - a.score || date(b).localeCompare(date(a)));
    return list;
  }

  // ---------- jobs view ----------
  const ELIG_ICON = { eligible: "✅", unclear: "⚠️", not_eligible: "❌" };
  let renderLimit = 60;

  const myYears = () => +((data.profile && data.profile.years_experience) ?? 2);
  function hue(str) { let h = 0; for (const ch of str || "?") h = (h * 31 + ch.charCodeAt(0)) % 360; return h; }
  function expClass(x) {
    const gap = x.min - myYears();
    return (gap <= 1 ? "reach" : gap <= 3 ? "stretch" : "far") + (x.source === "estimated" ? " est" : "");
  }

  const HOME = () => (data.profile && data.profile.home_country) || "France";
  const title = (k) => k ? k.replace(/\b\w/g, c => c.toUpperCase()) : "";
  const PLATFORM = { codeur: "Codeur.com", freelancer: "Freelancer.com", hn_freelance: "Hacker News", hackernews: "Hacker News" };
  const srcName = (x) => (x.sources || [x.source]).map(s => PLATFORM[s] || s).join(" + ");

  function whereBadge(j) {
    const cs = (j.where_countries || []).map(k => (rules && rules.countries[k]?.name) || title(k));
    if (j.where === "from_home") return ["ok", t("✅ From {home}", { home: HOME() })];
    if (j.where === "must_move") return ["move", t("🧳 Move to {c}", { c: (cs[0] || t("another country")) + (cs.length > 1 ? ` +${cs.length - 1}` : "") })];
    if (j.where === "not_allowed") return ["bad", cs[0] ? t("❌ {c} only", { c: cs[0] }) : t("❌ Restricted")];
    return ["warn", t("⚠️ Location unclear")];
  }
  const expText = (x) => t(`🎓 ${x.label}${x.source === "estimated" ? " est." : ""}`);
  const CAT = { infra: "🛠 Infra & cloud", website: "🌐 Website" };

  /** Compact card: tinted header band, title, max 3 badges, footer. Tap opens the detail page. */
  function card(x, kind) {
    const c = $("#tpl-card").content.firstElementChild.cloneNode(true);
    c.style.setProperty("--h", hue(x.company));
    if (x.active === false) c.classList.add("inactive");
    $(".avatar", c).textContent = (kind === "mission" ? (PLATFORM[x.source] || x.company) : x.company || "?").trim().charAt(0).toUpperCase();
    $(".co", c).textContent = kind === "mission" ? `${PLATFORM[x.source] || x.company} · ${x.client_country || ""}`.replace(/ · $/, "") : x.company;
    const when = $(".when", c);
    when.textContent = ago(x.posted_at || x.first_seen);
    if (isNew(x)) when.append(el("span", { class: "new" }, "NEW"));
    if (x.active === false) when.append(" · ", el("span", { class: "gone" }, "no longer listed"));
    const ring = $(".ring", c);
    ring.style.setProperty("--p", x.score);
    ring.classList.add(x.score >= 70 ? "hi" : x.score >= 45 ? "mid" : "lo");
    $(".ring span", c).textContent = x.score;
    $(".title", c).textContent = x.title;
    const b = $(".badges", c);
    const badge = (cls, text) => b.append(el("span", { class: "b " + cls }, text));
    if (kind === "mission") {
      if (x.budget) badge("money", "💶 " + x.budget.label);
      if (x.quick_win) badge("quick", "⚡ Quick win");
      badge("cat", CAT[x.category] || "💼 Mission");
    } else {
      const [cls, txt] = whereBadge(x); badge(cls, txt);
      if (x.junior_friendly) badge("junior", t("🌱 Junior-friendly"));
      else if (x.experience) badge("exp " + expClass(x.experience), expText(x.experience));
      if (x.salary) badge("money", "💶 " + x.salary);
    }
    $(".src", c).textContent = srcName(x) + (kind === "job" && x.kind === "mission" ? " · contract" : "");
    const it = item(x.id), sv = $(".save-mini", c);
    if (it) { sv.classList.add("on"); sv.textContent = it.status === "saved" ? "★" : "✓"; sv.title = lab(it.status); }
    sv.onclick = (e) => {
      e.stopPropagation();
      const was = item(x.id)?.status === "saved";
      setStatus({ ...x, kind }, was ? "removed" : "saved"); rerender(); toast(was ? "Removed" : "Saved to tracker");
    };
    const open = () => openDetail(kind, x.id);
    c.addEventListener("click", open);
    c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    c.setAttribute("aria-label", t("{x}, {c}. Open details", { x: x.title, c: x.company }));
    return c;
  }
  const jobCard = (j) => card(j, "job");

  function rerender() {
    if ($("#view-missions").classList.contains("active")) renderMissions();
    else if ($("#view-tracker").classList.contains("active")) renderTracker();
    else renderJobs();
  }

  function renderStats() {
    const wc = data.where_counts || {};
    const home = (data.profile && data.profile.home_country) || "home";
    const fresh = data.jobs.filter(j => isNew(j) && j.eligibility !== "not_eligible").length;
    const tile = (cls, n, label, on, click) => el("button", { class: `stat ${cls}${on ? " on" : ""}`, onclick: click, "aria-pressed": String(on) },
      el("b", {}, String(n ?? "–")), el("span", {}, label));
    $("#stats").replaceChildren(
      tile("home", wc.from_home, t("✅ from {home}", { home }), prefs.whereOnly === "from_home", () => { prefs.whereOnly = prefs.whereOnly === "from_home" ? "" : "from_home"; changed(); }),
      tile("move", wc.must_move, "🧳 if you move", prefs.whereOnly === "must_move", () => { prefs.whereOnly = prefs.whereOnly === "must_move" ? "" : "must_move"; changed(); }),
      tile("fresh", fresh, "✨ new for you", prefs.newOnly, () => { prefs.newOnly = !prefs.newOnly; $("#newOnly").checked = prefs.newOnly; changed(); }));
  }

  const emptyBox = (title, text) => el("div", { class: "empty" }, el("b", {}, title), text);

  function renderJobs() {
    renderStats();
    const list = filtered();
    const box = $("#jobs"); box.replaceChildren();
    const total = data.jobs.length;
    const wc = data.where_counts;
    const home = (data.profile && data.profile.home_country) || "home";
    $("#count").textContent = t("Showing {n} of {total} jobs", { n: list.length, total }) + (wc
      ? t(" · ⚠️ {u} unclear · ❌ {x} can't hire you from {home}", { u: data.counts.unclear, x: wc.not_allowed, home })
      : "");
    if (!total) {
      box.append(data.generated_at ? emptyBox("No jobs yet", "No jobs matched your config yet.")
        : emptyBox("No jobs fetched yet", "Run the “Fetch jobs” workflow on GitHub (Actions tab), or wait for the next scheduled run."));
      return;
    }
    if (!list.length) { box.append(emptyBox("Nothing matches these filters", "Try “+ Unclear”, a wider experience range, or clear the summary tiles above.")); return; }
    const frag = document.createDocumentFragment();
    list.slice(0, renderLimit).forEach(j => frag.append(jobCard(j)));
    box.append(frag);
    if (list.length > renderLimit) {
      box.append(el("button", { class: "btn", onclick: () => { renderLimit += 60; renderJobs(); } }, t("Show more ({n})", { n: list.length - renderLimit })));
    }
  }

  // ---------- missions ----------
  function filteredMissions() {
    const q = $("#mq").value.trim().toLowerCase();
    const maxAge = +prefs.mage;
    return (data.missions || []).filter(m => {
      if (m.closed) return false;
      if (prefs.mcat !== "all" && m.category !== prefs.mcat) return false;
      if (prefs.mfocus === "quick" && !m.quick_win) return false;
      if (prefs.mfocus && prefs.mfocus !== "quick" && m.category !== prefs.mfocus) return false;
      if (prefs.mplatform && !(m.sources || [m.source]).includes(prefs.mplatform)) return false;
      if (maxAge && (days(m.posted_at || m.first_seen) ?? 0) > maxAge) return false;
      const it = store.items[m.id];
      if (it && it.status === "hidden") return false;
      if (prefs.hideTracked && item(m.id)) return false;
      if (q) {
        const hay = [m.title, m.company, m.description, (m.skills || []).join(" ")].join(" ").toLowerCase();
        if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => b.score - a.score || (b.posted_at || "").localeCompare(a.posted_at || ""));
  }

  function renderMissions() {
    const all = data.missions || [];
    const mc = data.mission_counts || {};
    const tile = (cls, n, label, key) => el("button", { class: `stat ${cls}${prefs.mfocus === key ? " on" : ""}`, "aria-pressed": String(prefs.mfocus === key),
      onclick: () => { prefs.mfocus = prefs.mfocus === key ? "" : key; changed(); } }, el("b", {}, String(n ?? 0)), el("span", {}, label));
    $("#mstats").replaceChildren(
      tile("quick", mc.quick_win, "⚡ quick wins", "quick"),
      tile("infra", mc.infra, "🛠 infra & cloud", "infra"),
      tile("web", mc.website, "🌐 websites", "website"));
    const list = filteredMissions();
    const box = $("#missions"); box.replaceChildren();
    $("#mcount").textContent = t("Showing {n} of {total} missions · freshest and quickest first", { n: list.length, total: all.length });
    if (!all.length) { box.append(emptyBox("No missions yet", "They appear after the next fetch (every 6 hours).")); return; }
    if (!list.length) { box.append(emptyBox("Nothing matches these filters", "Try “All”, a longer “Posted” range, or clear the tiles above.")); return; }
    const frag = document.createDocumentFragment();
    list.slice(0, 90).forEach(m => frag.append(card(m, "mission")));
    box.append(frag);
  }

  // ---------- detail page ----------
  let detailOpenedHere = false;
  const findItem = (kind, id) => (kind === "mission" ? data.missions : data.jobs).find(x => x.id === id)
    || (kind === "mission" ? data.jobs : data.missions).find(x => x.id === id);

  function openDetail(kind, id) {
    detailOpenedHere = true;
    location.hash = `${kind}/${id}`;
  }
  function closeDetail() {
    if (detailOpenedHere && history.length > 1) history.back();
    else history.replaceState(null, "", location.pathname + location.search);
    hideDetail();
  }
  function hideDetail() {
    $("#detail").hidden = true; document.body.classList.remove("noscroll"); detailOpenedHere = false;
  }
  function routeFromHash() {
    const m = location.hash.match(/^#(job|mission)\/([\w-]+)$/);
    if (!m) { if (!$("#detail").hidden) hideDetail(); return; }
    const x = findItem(m[1], m[2]);
    if (!x) { hideDetail(); return; }
    renderDetail(m[1], x);
  }

  const replyTemplate = (m) => m.source === "codeur"
    ? `Bonjour,\n\nJ'ai lu votre projet « ${m.title} ». Je suis ingénieur DevOps (Linux, Docker, cloud, CI/CD) et je peux m'en occuper rapidement.\n\nConcrètement, je ferais : [1–2 phrases sur votre approche].\nDélai : [X jours]. Prix fixe proposé : [montant] €.\nExemples de réalisations : [lien GitHub / portfolio].\n\nBonne journée,\n[Prénom]`
    : `Hi,\n\nI read your project "${m.title}". I'm a DevOps engineer (Linux, Docker, cloud, CI/CD) and can take care of it quickly.\n\nMy approach: [1–2 sentences].\nTimeline: [X days]. Fixed price: [amount].\nExamples of my work: [GitHub / portfolio link].\n\nBest,\n[First name]`;

  function renderDetail(kind, x) {
    const body = $("#dBody");
    const sheet = $("#detail .sheet");
    sheet.style.setProperty("--h", hue(x.company));
    $("#dKind").textContent = kind === "mission" ? "💼 Freelance mission" : "🔎 Job";
    const ring = el("div", { class: `ring ${x.score >= 70 ? "hi" : x.score >= 45 ? "mid" : "lo"}`, title: "Match score" }, el("span", {}, String(x.score)));
    ring.style.setProperty("--p", x.score);
    const co = kind === "mission" ? (PLATFORM[x.source] || x.company) : x.company;
    const hero = el("div", { class: "dhero" },
      el("div", { class: "avatar big" }, (co || "?").charAt(0).toUpperCase()),
      el("div", { class: "grow", "data-noi18n": "" },
        el("h2", { id: "dTitle" }, x.title),
        el("p", { class: "muted small" }, [...new Set([co, ago(x.posted_at || x.first_seen), srcName(x)].filter(Boolean))].join(" · "))),
      ring);
    hero.querySelector(".avatar").style.setProperty("--h", hue(x.company));

    const tile = (label, value, cls = "") => el("div", { class: "gtile " + cls }, el("span", {}, label), el("b", {}, value || "—"));
    let glance;
    if (kind === "mission") {
      glance = [
        tile("Budget", x.budget ? x.budget.label : "Not stated", x.budget ? "money" : ""),
        tile("Category", CAT[x.category] || "Mission"),
        tile("Quick win", x.quick_win ? "⚡ Yes: small, clear scope" : "Bigger project", x.quick_win ? "quick" : ""),
        tile("Client", x.client_country || "See posting"),
        tile("Posted", ago(x.posted_at || x.first_seen)),
        tile("Platform", srcName(x)),
      ];
    } else {
      const [wc, wt] = whereBadge(x);
      glance = [
        tile("Where you can live", wt, wc),
        x.junior_friendly
          ? tile("Experience asked", (x.experience ? expText(x.experience) + " · " : "") + t("🌱 Junior-friendly"), "reach")
          : tile("Experience asked", x.experience ? expText(x.experience) : "Not stated", x.experience ? expClass(x.experience).replace(" est", "") : ""),
        tile("Salary", x.salary || "Not stated", x.salary ? "money" : ""),
        tile("Job type", x.job_type || "Not stated"),
        tile("Posted", ago(x.posted_at || x.first_seen)),
        tile("Source", srcName(x)),
      ];
    }
    const sec = (titleText, ...kids) => el("section", { class: "dsec" }, el("h3", {}, titleText), ...kids);
    const parts = [hero, el("div", { class: "glance" }, ...glance)];

    if (x.where) {
      const rulesBox = el("div", { class: "rules open" });
      renderRules(rulesBox, x);
      parts.push(sec("🌍 Where you can live", el("p", { class: "small" }, x.elig_reason || ""),
        x.junior_friendly ? el("p", { class: "small" }, el("b", {}, "🌱 Junior-friendly:"), " ", x.junior_reason || "") : null,
        rulesBox));
    }
    if ((x.skills || []).length || x.contractor) {
      parts.push(sec("🧩 Your skills it mentions", el("div", { class: "chips" },
        ...(x.skills || []).map(s => el("span", { class: "chip skill", "data-noi18n": "" }, s)),
        x.contractor ? el("span", { class: "chip" }, "contractor / EOR ok") : null)));
    }
    if (kind === "mission") {
      const tpl = el("textarea", { class: "tpl", rows: "8", "aria-label": "Reply template" });
      tpl.value = replyTemplate(x);
      parts.push(sec("✉️ How to reply", el("p", { class: "small" }, x.reply_how || ""),
        el("p", { class: "small muted" }, "A short, specific first message wins. Fill in the brackets:"), tpl,
        el("div", { class: "btns" }, el("button", { class: "btn", onclick: async () => {
          try { await navigator.clipboard.writeText(tpl.value); toast("Copied"); } catch { tpl.select(); toast("Select & copy the text"); }
        } }, "📋 Copy reply"))));
    }
    if (kind === "job") parts.push(applyKit(x));
    parts.push(sec("📄 Description",
      x.description ? el("p", { class: "desc", "data-noi18n": "" }, x.description) : el("p", { class: "desc" }, "No description."),
      el("p", { class: "small" }, el("a", { href: safeUrl(x.url), target: "_blank", rel: "noopener" }, "Open the full posting ↗"))));
    const it = item(x.id);
    if (it) {
      const notes = el("textarea", { placeholder: "Notes: contact name, price discussed, next step…" });
      notes.value = it.notes || "";
      notes.onchange = () => { store.items[x.id].notes = notes.value; store.items[x.id].updated_at = now(); persist(); };
      parts.push(sec(t("📝 Your notes · {s}", { s: lab(it.status) }), notes));
    }
    body.replaceChildren(...parts);

    // sticky action bar
    const saved = it?.status === "saved", applied = it && it.status !== "saved";
    const act = (status, msg) => () => { setStatus({ ...x, kind }, status); renderDetail(kind, x); rerender(); toast(msg); };
    $("#dBar").replaceChildren(
      el("a", { class: "btn primary", href: safeUrl(x.url), target: "_blank", rel: "noopener" }, kind === "mission" ? "Reply ↗" : "Apply ↗"),
      el("button", { class: "btn" + (saved ? " on" : ""), onclick: act(saved ? "removed" : "saved", saved ? "Removed" : "Saved to tracker") }, saved ? "★ Saved" : "☆ Save"),
      el("button", { class: "btn" + (applied ? " on" : ""), onclick: act("applied", t("Marked applied — follow up in {d} days", { d: FOLLOW_UP_DAYS })) }, applied ? "✓ " + lab(it.status) : "✓ Applied"),
      el("button", { class: "btn ghost", title: "Not interested", "aria-label": "Not interested", onclick: () => { setStatus({ ...x, kind }, "hidden"); toast("Hidden"); closeDetail(); rerender(); } }, "✕"));

    const d = $("#detail");
    if (d.hidden) { d.hidden = false; document.body.classList.add("noscroll"); sheet.scrollTop = 0; }
    $("#dClose").focus({ preventScroll: true });
  }
  $("#dClose").onclick = closeDetail;
  $("#detail").addEventListener("click", (e) => { if (e.target.id === "detail") closeDetail(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#detail").hidden) closeDetail(); });
  window.addEventListener("hashchange", routeFromHash);

  // ---------- "what this means for you": per-country rules ----------
  const sourceLinks = (sources) => el("p", { class: "small src" }, "Official info: ",
    ...(sources || []).flatMap((s, i) => [i ? " · " : "", el("a", { href: safeUrl(s.url), target: "_blank", rel: "noopener" }, s.label)]));

  function countryBlock(key, open = false) {
    const c = rules && rules.countries[key];
    if (!c) return el("p", { class: "small muted" }, `No rules saved for ${key}. Check the official immigration site of that country.`);
    const d = el("details", { class: "country" },
      el("summary", {}, el("b", {}, c.name), " ", el("span", { class: "muted small" }, c.right_to_work.split(".")[0])),
      el("p", { class: "small" }, el("b", {}, "Right to work: "), c.right_to_work),
      el("p", { class: "small" }, el("b", {}, "If you move there: "), c.register),
      ...(c.notes || []).map(n => el("p", { class: "small muted" }, n)),
      sourceLinks(c.sources));
    d.open = open;
    return d;
  }

  function commonBlock(key, open = false) {
    const sec = rules && rules.common[key];
    if (!sec) return null;
    const d = el("details", { class: "country" }, el("summary", {}, el("b", {}, sec.title)),
      el("ul", { class: "small" }, ...sec.points.map(p => el("li", {}, p))), sourceLinks(sec.sources));
    d.open = open;
    return d;
  }

  function renderRules(panel, j) {
    if (!rules) { panel.append(el("p", { class: "small muted" }, "Country rules are still loading (or you're offline).")); return; }
    const home = (data.profile && data.profile.home_country) || "France";
    const keys = j.where_countries || [];
    if (j.where === "from_home") {
      panel.append(el("p", { class: "small" }, t("✅ You can do this job while living in {home}. Nothing to change for you. If the company is based abroad, it still has to employ you under French rules (French payroll, an Employer of Record, or a contractor setup). That's normal and their job, not yours.", { home })),
        commonBlock("stay_in_france"));
    } else if (j.where === "must_move") {
      panel.append(el("p", { class: "small" }, t("🧳 This company only hires people who live in {c}. As an EU citizen you're allowed to move there and work, with no visa. Here's what that involves:", { c: keys.map(k => rules.countries[k]?.name || k).join(" / ") })),
        ...keys.slice(0, 3).map((k, i) => countryBlock(k, i === 0)),
        commonBlock("eu_move"),
        el("p", { class: "small" }, "Don't want to move? Ask the recruiter if they can hire you in France:"),
        commonBlock("stay_in_france"));
    } else if (j.where === "not_allowed") {
      panel.append(el("p", { class: "small" }, "❌ This job is restricted to a place where you can't currently work, or to a timezone outside your hours."),
        ...keys.slice(0, 3).map((k, i) => countryBlock(k, i === 0)));
    } else {
      panel.append(el("p", { class: "small" }, t("⚠️ The posting doesn't say where you must live. Before applying, ask: \"Can you employ someone living in France?\" These explain the possible answers:")),
        commonBlock("stay_in_france"), commonBlock("eu_move"));
    }
    panel.append(el("p", { class: "small muted" }, rules.disclaimer + " " + t("Last reviewed {d}.", { d: rules.reviewed })));
  }

  function renderCountries() {
    const box = $("#countries");
    $("#rulesLangNote").hidden = !(window.I18N && window.I18N.lang === "fr");
    if (!rules) { box.replaceChildren(el("p", { class: "small muted" }, "Couldn't load country rules (offline?).")); return; }
    const q = ($("#countryQ").value || "").trim().toLowerCase();
    const groups = [["home", "Home"], ["eu", "EU: move freely"], ["eea", "EEA: move freely"], ["ch", "Switzerland: free movement agreement"], ["uk", "UK: visa needed"], ["other", "Outside Europe: visa needed"]];
    const items = [];
    for (const [g, label] of groups) {
      const keys = Object.keys(rules.countries).filter(k => rules.countries[k].group === g && (!q || rules.countries[k].name.toLowerCase().includes(q)))
        .sort((a, b) => rules.countries[a].name.localeCompare(rules.countries[b].name));
      if (!keys.length) continue;
      items.push(el("h3", { class: "group" }, label), ...keys.map(k => countryBlock(k)));
    }
    box.replaceChildren(commonBlock("eu_move"), commonBlock("stay_in_france"), ...items,
      el("p", { class: "small muted" }, rules.disclaimer + " " + t("Last reviewed {d}.", { d: rules.reviewed })));
  }
  $("#countryQ").oninput = () => renderCountries();

  // ---------- application kit (job detail) ----------
  const FR_WORDS = /\b(nous|vous|avec|pour|les|des|une|est|sur|dans|poste|équipe|expérience|entreprise)\b/gi;
  function isFrenchPosting(x) {
    const hits = ((x.description || "").slice(0, 1500).match(FR_WORDS) || []).length;
    return hits >= 8 || x.source === "francetravail" || /\b(H\/F|F\/H)\b/.test(x.title);
  }
  function coverNote(x) {
    const p = data.profile || {};
    const skills = (x.skills || []).slice(0, 4);
    const sk = skills.length ? skills.join(", ") : "Linux, Docker, CI/CD";
    if (isFrenchPosting(x)) {
      return `Bonjour,\n\nJe vous contacte au sujet du poste « ${x.title} » chez ${x.company}. Ingénieur DevOps (${p.years_experience ?? 2} ans d'expérience en alternance et en stage, plus 4 ans de projets à l'école 42), je travaille au quotidien avec ${sk}.\n\nPar exemple : [1 réalisation concrète et chiffrée, ex. « pipeline CI/CD qui a réduit le temps de déploiement de 40 à 6 min »].\n\nJe suis basé en ${p.home_country || "France"} (CET) et disponible [date]. Mon portfolio : [lien GitHub].\n\nAu plaisir d'échanger,\n[Prénom Nom]`;
    }
    return `Hi,\n\nI'm reaching out about the ${x.title} role at ${x.company}. I'm a DevOps engineer (${p.years_experience ?? 2} years of apprenticeship + internship experience, plus 4 years of hands-on projects at 42 school) working daily with ${sk}.\n\nFor example: [one concrete result with a number, e.g. "built a CI/CD pipeline that cut deploy time from 40 to 6 min"].\n\nI'm based in ${p.home_country || "France"} (CET, happy to overlap with your hours) and available [date]. Portfolio: [GitHub link].\n\nBest regards,\n[First Last]`;
  }
  function applyKit(x) {
    const tpl = el("textarea", { class: "tpl", rows: "9", "aria-label": "Reply template" });
    tpl.value = coverNote(x);
    const q = encodeURIComponent;
    const link = (href, label) => el("a", { class: "btn", href, target: "_blank", rel: "noopener" }, label);
    const fr = isFrenchPosting(x) || /france/i.test(x.location || "");
    return el("section", { class: "dsec" }, el("h3", {}, "✉️ Apply smarter"),
      el("p", { class: "small muted" }, "First message / cover note (edit the brackets):"), tpl,
      el("div", { class: "btns" }, el("button", { class: "btn", onclick: async () => {
        try { await navigator.clipboard.writeText(tpl.value); toast("Copied"); } catch { tpl.select(); toast("Select & copy the text"); }
      } }, "📋 Copy message")),
      el("p", { class: "small", style: "margin-top:12px" }, el("b", {}, "Find people to contact:")),
      el("div", { class: "btns" },
        link(`https://www.linkedin.com/search/results/people/?keywords=${q(x.company + " devops")}`, "Engineers on LinkedIn"),
        link(`https://www.linkedin.com/search/results/people/?keywords=${q(x.company + " recruiter")}`, "Recruiters on LinkedIn"),
        link(`https://www.glassdoor.com/Search/results.htm?keyword=${q(x.company)}`, "Company reviews (Glassdoor)"),
        fr ? link(`https://www.welcometothejungle.com/fr/companies?query=${q(x.company)}`, "Welcome to the Jungle") : null),
      el("ul", { class: "small tips" },
        el("li", {}, "Apply within 48 hours: early applications get read."),
        el("li", {}, "Message one engineer there with 2 lines about why you fit."),
        el("li", {}, "Say your location and hours up front (France, CET).")));
  }

  // ---------- skill gap (profile) ----------
  function renderGap() {
    const g = data.skill_gap;
    const box = $("#gap");
    if (!g || !g.considered) { $("#gapPanel").hidden = true; return; }
    $("#gapPanel").hidden = false;
    $("#gapNote").textContent = t("Based on {n} jobs you could realistically get.", { n: g.considered });
    const bar = (s, cls) => el("div", { class: "gbar " + cls },
      el("div", { class: "gtop" }, el("span", { "data-noi18n": "" }, s.skill), el("b", {}, s.pct + "%")),
      el("div", { class: "track" }, (() => { const f = el("i"); f.style.width = s.pct + "%"; return f; })()),
      s.project_idea ? el("p", { class: "small muted", "data-noi18n": "" }, "💡 " + s.project_idea) : null);
    box.replaceChildren(
      el("h4", {}, "Skills you have"), ...g.have.slice(0, 8).map(s => bar(s, "have")),
      el("h4", {}, "Skills to learn next"), ...g.missing.slice(0, 8).map(s => bar(s, "miss")));
  }

  // ---------- tracker view ----------
  const needsFollowUp = (it) => it.status === "applied" && days(it.applied_at) >= FOLLOW_UP_DAYS && (!it.followed_up_at || days(it.followed_up_at) >= FOLLOW_UP_DAYS);
  function updateBadge() {
    const n = Object.values(store.items).filter(it => it.status !== "removed" && needsFollowUp(it)).length;
    const b = $("#trkBadge"); b.hidden = !n; b.textContent = n;
  }

  function renderTracker() {
    const items = Object.entries(store.items).filter(([, it]) => STATUSES.includes(it.status));
    const pipe = $("#pipeline"); pipe.replaceChildren();
    for (const s of STATUSES) {
      const n = items.filter(([, it]) => it.status === s).length;
      pipe.append(el("button", { class: trackerFilter === s ? "on" : "", "data-s": s, onclick: () => { trackerFilter = trackerFilter === s ? "" : s; renderTracker(); } }, el("b", {}, String(n)), lab(s)));
    }
    const box = $("#tracker"); box.replaceChildren();
    const shown = items.filter(([, it]) => !trackerFilter || it.status === trackerFilter)
      .sort(([, a], [, b]) => (needsFollowUp(b) - needsFollowUp(a)) || (b.updated_at || "").localeCompare(a.updated_at || ""));
    if (!shown.length) { box.append(emptyBox("Nothing here yet", "Save ☆ jobs or missions, or mark them applied ✓, and they show up here.")); return; }
    const byId = Object.fromEntries([...(data.missions || []).map(m => [m.id, m]), ...data.jobs.map(j => [j.id, j])]);
    for (const [id, it] of shown) {
      const j = byId[id] || it.job || {};
      const sel = el("select", { "aria-label": "Status" });
      for (const s of STATUSES) { const o = el("option", { value: s }, lab(s)); if (s === it.status) o.selected = true; sel.append(o); }
      sel.onchange = () => { setStatus({ id, ...j }, sel.value); renderTracker(); };
      const notes = el("textarea", { placeholder: "Notes: contact name, salary discussed, next step…" });
      notes.value = it.notes || "";
      notes.onchange = () => { store.items[id].notes = notes.value; store.items[id].updated_at = now(); persist(); };
      const meta = [j.company, it.applied_at ? "applied " + ago(it.applied_at) : "saved " + ago(it.updated_at), j.salary].filter(Boolean).join(" · ");
      const kind = (j.kind || it.job?.kind) === "mission" ? "mission" : "job";
      const live = byId[id];
      const card = el("article", { class: "card" },
        kind === "mission" ? el("span", { class: "b cat" }, "💼 Mission") : null,
        live && live.closed ? el("span", { class: "b bad" }, "🔒 Closed") : null,
        el("h3", { "data-noi18n": "" }, live
          ? el("a", { href: `#${kind}/${id}`, onclick: (e) => { e.preventDefault(); openDetail(kind, id); } }, j.title || "(job)")
          : el("a", { href: safeUrl(j.url), target: "_blank", rel: "noopener" }, j.title || "(job)")),
        el("p", { class: "meta small muted" }, meta),
        needsFollowUp(it) ? el("p", { class: "small followup" }, t("⏰ No reply after {d} days — send a short follow-up (or message an engineer there).", { d: Math.floor(days(it.applied_at)) })) : null,
        el("div", { class: "trk-row" }, sel,
          el("a", { class: "btn", href: safeUrl(j.url), target: "_blank", rel: "noopener" }, "Open ↗"),
          needsFollowUp(it) ? el("button", { class: "btn", onclick: () => { store.items[id].followed_up_at = now(); store.items[id].updated_at = now(); persist(); renderTracker(); } }, "Followed up") : null,
          el("button", { class: "btn hide", title: "Remove from tracker", onclick: () => { setStatus({ id, ...j }, "removed"); renderTracker(); } }, "✕")),
        notes);
      box.append(card);
    }
  }

  // ---------- settings ----------
  function renderSettings() {
    $("#ghToken").value = sync.token ? "••••••••" + sync.token.slice(-4) : "";
    $("#gistId").value = sync.gistId || "";
    $("#syncStatus").textContent = sync.token ? (sync.last ? t("Last synced {t}", { t: ago(sync.last) }) : t("Not synced yet")) : t("Sync is off.");
    renderGap();
    const p = data.profile || {};
    $("#profile").replaceChildren(el("table", {}, ...[
      ["Lives in", p.home_country], ["Can work in", (p.work_authorization || []).join(", ")],
      ["Would live in", (p.would_live_in || []).join(", ")],
      ["Hours", p.timezone_min != null ? `UTC${fmtOff(p.timezone_min)} … UTC${fmtOff(p.timezone_max)}` : ""], ["Level", p.level], ["Experience", p.years_experience != null ? t("{y} years", { y: p.years_experience }) : ""],
    ].map(([k, v]) => el("tr", {}, el("th", {}, k), el("td", {}, v || "—")))));
    const rows = Object.entries(data.sources || {}).map(([n, s]) =>
      el("tr", {}, el("td", {}, n), el("td", {}, t("{kept} kept / {raw} fetched", { kept: s.kept, raw: s.raw })), el("td", { class: s.error ? "err" : "" }, s.error ? "failed" : "ok")));
    const lc = data.link_check;
    $("#sources").replaceChildren(rows.length ? el("table", {}, ...rows) : el("p", { class: "muted" }, "No run yet."),
      lc && lc.closed_total ? el("p", { class: "small muted" }, "🔒 " + t("{n} closed postings hidden", { n: lc.closed_total })) : "");
    const repo = repoInfo();
    $("#cfgLink").href = repo + "/edit/HEAD/config.yml";
    $("#guideLink").href = repo + "/blob/HEAD/GUIDE.md";
  }
  const fmtOff = (n) => (n >= 0 ? "+" : "") + n;

  $("#exportBtn").onclick = () => {
    const blob = new Blob([JSON.stringify(store, null, 1)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: `jobseeker-tracker-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
    toast("Exported");
  };
  $("#importFile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const incoming = JSON.parse(await f.text());
      if (!incoming.items) throw new Error("not a jobseeker export");
      const n = mergeInto(incoming);
      persist(); renderJobs(); toast(t("Imported ({n} updated)", { n }));
    } catch (err) { toast(t("Import failed: {e}", { e: err.message })); }
    e.target.value = "";
  };

  /** Newest edit per job wins. Returns number of entries changed. */
  function mergeInto(incoming) {
    let n = 0;
    for (const [id, it] of Object.entries(incoming.items || {})) {
      const mine = store.items[id];
      if (!mine || (it.updated_at || "") > (mine.updated_at || "")) { store.items[id] = it; n++; }
    }
    return n;
  }

  // ---------- gist sync ----------
  const GIST_FILE = "jobseeker-tracker.json";
  let syncTimer;
  function scheduleSync() { clearTimeout(syncTimer); syncTimer = setTimeout(() => doSync(false), 2500); }

  async function gh(path, opts = {}) {
    const r = await fetch("https://api.github.com" + path, {
      ...opts,
      headers: { Authorization: "Bearer " + sync.token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
    });
    if (!r.ok) throw new Error(`GitHub ${r.status}${r.status === 401 ? " (bad token)" : r.status === 404 ? " (gist not found)" : ""}`);
    return r.json();
  }

  async function doSync(loud = true) {
    if (!sync.token) { if (loud) toast("Add a token first"); return; }
    $("#syncStatus").textContent = "Syncing…";
    try {
      if (sync.gistId) {
        const g = await gh("/gists/" + sync.gistId);
        const f = g.files[GIST_FILE];
        if (f) {
          const content = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
          mergeInto(JSON.parse(content || "{}"));
        }
        await gh("/gists/" + sync.gistId, { method: "PATCH", body: JSON.stringify({ files: { [GIST_FILE]: { content: JSON.stringify(store) } } }) });
      } else {
        const g = await gh("/gists", { method: "POST", body: JSON.stringify({ description: "jobseeker tracker sync", public: false, files: { [GIST_FILE]: { content: JSON.stringify(store) } } }) });
        sync.gistId = g.id;
        if (loud) toast("Gist created — copy the Gist ID to your other device");
      }
      sync.last = now(); save(SYNC_KEY, sync); save(KEY, store);
      updateBadge();
      rerender();
      if (loud) toast("Synced");
    } catch (err) {
      if (loud) toast(t("Sync failed: {e}", { e: err.message }));
      $("#syncStatus").textContent = t("Sync failed: {e}", { e: err.message });
      return;
    }
    if ($("#view-settings").classList.contains("active")) renderSettings();
  }

  $("#syncBtn").onclick = () => {
    const tok = $("#ghToken").value.trim();
    if (tok && !tok.startsWith("••")) sync.token = tok;
    sync.gistId = $("#gistId").value.trim();
    save(SYNC_KEY, sync);
    doSync(true);
  };
  $("#syncOff").onclick = () => { sync = { token: "", gistId: sync.gistId, last: "" }; save(SYNC_KEY, sync); renderSettings(); toast("Sync off (token forgotten)"); };

  // ---------- boot ----------
  function relTime(iso) { return iso ? t("Updated {t}", { t: ago(iso) }) : t("No data yet"); }

  function setLangButton() { $("#langBtn").textContent = window.I18N && window.I18N.lang === "fr" ? "EN" : "FR"; }
  $("#langBtn").onclick = () => {
    window.I18N.set(window.I18N.lang === "fr" ? "en" : "fr");
    setLangButton();
    $("#updated").textContent = relTime(data.generated_at);
    const active = $(".view.active").id.replace("view-", "");
    show(active);
    if (active === "jobs") renderJobs();
    if (!$("#detail").hidden) routeFromHash();
  };

  async function boot() {
    if (window.I18N) { window.I18N.start(); setLangButton(); }
    applyTheme(); bindFilters(); updateBadge();
    try {
      const r = await fetch("jobs.json", { cache: "no-cache" });
      data = await r.json();
    } catch {
      toast("Couldn't load jobs (offline?)");
    }
    data.jobs = data.jobs || [];
    data.missions = data.missions || [];
    try { rules = await (await fetch("countries.json", { cache: "no-cache" })).json(); } catch { rules = null; }
    $("#updated").textContent = relTime(data.generated_at);
    const srcs = [...new Set(data.jobs.flatMap(j => j.sources || [j.source]))].sort();
    for (const s of srcs) $("#source").append(el("option", { value: s }, s));
    $("#source").value = srcs.includes(prefs.source) ? prefs.source : "";
    const plats = [...new Set(data.missions.flatMap(m => m.sources || [m.source]))].sort();
    for (const s of plats) $("#mplatform").append(el("option", { value: s }, PLATFORM[s] || s));
    $("#mplatform").value = plats.includes(prefs.mplatform) ? prefs.mplatform : "";
    $("#incomeLink").href = repoInfo() + "/blob/HEAD/GUIDE.md#7-first-freelance-income-fast";
    renderJobs();
    routeFromHash();
    // Mark this visit so next time "NEW" means new since now (stored after first render).
    save(SEEN_KEY, now());
    if (sync.token) doSync(false);
  }

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  window.__jobseeker = { mergeInto, get store() { return store; } }; // for tests/debugging
  boot();
})();
