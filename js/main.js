/* ==========================================================
   main.js — makes the page work
   1. language switch   2. theme switch   3. menu
   4. builds project chapters (device mockups)
   5. scroll animations   6. contact email
   ========================================================== */

import { SITE, TEXT, PROJECTS } from "./content.js?v=20261210a";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// localStorage can fail (private mode, blocked cookies), so we wrap it.
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// Escape text before putting it into HTML (keeps the page safe).
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Only allow normal web links (blocks "javascript:" tricks).
const safeUrl = (u) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : null);

let lang = store.get("lang") === "ne" ? "ne" : "en";
const t = (key) => TEXT[lang][key] ?? TEXT.en[key] ?? "";

/* ---------- 1. LANGUAGE ---------- */
function applyLanguage() {
  document.documentElement.lang = lang;
  $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  $$(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  renderProjects();
}

function switchLanguage(next) {
  if (next === lang) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.body.classList.add("lang-switching");          // fade out
  setTimeout(() => {
    lang = next;
    store.set("lang", lang);
    applyLanguage();
    document.body.classList.remove("lang-switching");     // fade back in
  }, reduce ? 0 : 250);
}
$$(".lang button").forEach((b) => b.addEventListener("click", () => switchLanguage(b.dataset.lang)));

/* ---------- 2. THEME (light / dark) ----------
   In browsers that support it, the new theme spreads out in a circle
   from the button (View Transitions API). Others get a soft colour fade. */
const themeBtn = $("#themeBtn");
function setTheme(next) {
  document.documentElement.dataset.theme = next;
  store.set("theme", next);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#171814" : "#F5F1E8");
}
themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) { setTheme(next); return; }
  const r = themeBtn.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => setTheme(next)).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 650, easing: "cubic-bezier(.22,.8,.24,1)", pseudoElement: "::view-transition-new(root)" }
    );
  }).catch(() => {});
});

/* ---------- 3. MENU ---------- */
const menuBtn = $("#menuBtn");
function setMenu(open) {
  document.body.classList.toggle("menu-open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
}
menuBtn.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
$$(".nav-links a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

// Glass menu bar after scrolling + highlight the section you are in
const nav = $("#nav");
const onScroll = () => nav.classList.toggle("scrolled", scrollY > 30);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

const sectionSpy = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) {
      $$(".nav-links a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
    }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
$$("main section").forEach((s) => sectionSpy.observe(s));

/* ---------- Profile photo + social links ---------- */
if (SITE.photo) {
  const img = new Image();
  img.src = SITE.photo;
  img.alt = TEXT.en.name;
  img.onload = () => { $("#avatar").innerHTML = ""; $("#avatar").append(img); };
}
$("#socialLinks").innerHTML = SITE.social
  .filter((s) => safeUrl(s.url))
  .map((s) => `<a class="pill" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`)
  .join("");

/* ---------- 4. PROJECT CHAPTERS ---------- */
function linkButtons(p) {
  return p.links.map((l, i) => {
    // Namaste Facts style: one platform, Nepali + English pages
    if ("ne" in l || "en" in l) {
      const chip = (code, url) => safeUrl(url)
        ? `<a class="chip" href="${esc(url)}" target="_blank" rel="noopener" aria-label="${esc(l.label)} ${code === "EN" ? "English" : "Nepali"}">${code}</a>`
        : `<span class="chip" title="${esc(t("comingSoon"))}">${code}</span>`;
      return `<span class="pill">${esc(l.label)} ${chip("ने", l.ne)} ${chip("EN", l.en)}</span>`;
    }
    // Normal app: first link is the main (gold) button
    const url = safeUrl(l.url);
    return url
      ? `<a class="btn ${i === 0 ? "primary" : "secondary"}" href="${esc(url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`
      : `<span class="btn secondary" aria-disabled="true">${esc(l.label)} · ${esc(t("comingSoon"))}</span>`;
  }).join("");
}

// Right side of a chapter: MacBook + phone mockups, or brand artwork
function stage(p) {
  if (p.mac || p.phone) {
    return `
      ${p.mac ? `<div class="mac"><div class="mac-screen"><img src="${esc(p.mac)}" alt="${esc(p.name)} on Mac" loading="lazy" decoding="async"></div><div class="mac-base"></div></div>` : ""}
      ${p.phone ? `<div class="phone"><div class="phone-screen"><img src="${esc(p.phone)}" alt="${esc(p.name)} on Android" loading="lazy" decoding="async"></div></div>` : ""}`;
  }
  return `<div class="brand-art"><img src="${esc(p.icon)}" alt="${esc(p.name)} logo" loading="lazy"><p>${esc(p.tagline.ne)}</p></div>`;
}

// Screenshot slider: moves left to right by itself, with arrows, dots and a counter
function shotsSlider(p) {
  if (!p.screenshots || !p.screenshots.length) return "";
  return `
    <div class="shots reveal" data-shots style="--accent:${esc(p.accent)}">
      <div class="shots-track">${p.screenshots.map((src, i) => `<figure class="shot"><img src="${esc(src)}" alt="${esc(p.name)} screen ${i + 1}" decoding="async" ${i < 2 ? "" : 'loading="lazy"'}></figure>`).join("")}</div>
      <div class="shots-bar">
        <button type="button" class="shots-btn" data-dir="-1" aria-label="Previous screen">&larr;</button>
        <span class="shots-count">1 / ${p.screenshots.length}</span>
        <div class="shots-dots">${p.screenshots.map(() => "<i></i>").join("")}</div>
        <button type="button" class="shots-btn" data-dir="1" aria-label="Next screen">&rarr;</button>
      </div>
    </div>`;
}
function initSliders() {
  $$("[data-shots]").forEach((box) => {
    const track = box.querySelector(".shots-track"), items = [...track.children], dots = [...box.querySelectorAll(".shots-dots i")], count = box.querySelector(".shots-count");
    const here = () => { const mid = track.scrollLeft + track.clientWidth / 2; let b = 0, d = 1e9; items.forEach((el, i) => { const x = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid); if (x < d) { d = x; b = i; } }); return b; };
    const go = (i) => { const el = items[(i + items.length) % items.length]; track.scrollTo({ left: el.offsetLeft - (track.clientWidth - el.offsetWidth) / 2, behavior: "smooth" }); };
    const mark = () => { const i = here(); dots.forEach((e, k) => e.classList.toggle("on", k === i)); count.textContent = `${i + 1} / ${items.length}`; };
    track.addEventListener("scroll", mark, { passive: true }); mark();
    box.querySelectorAll(".shots-btn").forEach((b) => b.addEventListener("click", () => go(here() + Number(b.dataset.dir))));
    dots.forEach((e, i) => e.addEventListener("click", () => go(i)));
    let hold = false;
    box.addEventListener("pointerenter", () => hold = true); box.addEventListener("pointerleave", () => hold = false);
    box.addEventListener("touchstart", () => hold = true, { passive: true });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(() => { if (!hold) go(here() + 1); }, 4500);
  });
}

function renderProjects() {
  $("#projectList").innerHTML = PROJECTS.map((p) => `
    <article class="project reveal" id="p-${esc(p.id)}" style="--accent:${esc(p.accent)}">
      <div class="p-copy">
        <div class="p-identity">
          ${p.icon ? `<img src="${esc(p.icon)}" alt="" loading="lazy">` : ""}
          <span class="label">${esc(p.name)}</span>
          ${p.live ? `<span class="badge-live">${esc(t("live"))}</span>` : ""}
        </div>
        <h3 class="h3">${esc(p.tagline[lang])}</h3>
        <p class="body muted">${esc(p.desc[lang])}</p>
        <p class="p-kicker">${esc(t("features"))}</p>
        <ul class="p-features">${p.features[lang].map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
        <p class="p-kicker">${esc(t("getIt"))}</p>
        <div class="p-links">${linkButtons(p)}</div>
      </div>
      <div class="p-stage tint-${esc(p.tint || "strong")}">${stage(p)}</div>
    </article>${shotsSlider(p)}`).join("");
  initSliders();
  observeReveals();
}

/* ---------- 5. SCROLL ANIMATIONS ---------- */
const revealer = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("visible"); revealer.unobserve(en.target); }
  });
}, { threshold: 0.12 });
function observeReveals() {
  $$(".reveal:not(.visible)").forEach((el) => revealer.observe(el));
}

/* ---------- 6. CONTACT EMAIL ---------- */
const emailLink = $("#emailLink");
if (emailLink && SITE.email) {
  emailLink.href = "mailto:" + SITE.email;
  emailLink.textContent = SITE.email;
}

/* ---------- START ---------- */
applyLanguage();
observeReveals();
