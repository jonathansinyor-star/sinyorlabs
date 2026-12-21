import { mountAmbientCanvas, mountHeroSculpture, setSculptureSector } from "./sculpture.js";

const BOOKING = "https://calendar.app.google/sQ2DETwR15DVciLL6";

function londonStamp() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(new Date());
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `LDN ${hour}:${minute}`;
}

function initClock() {
  const nodes = document.querySelectorAll("[data-ldn]");
  if (!nodes.length) return;
  const tick = () => {
    const stamp = londonStamp();
    nodes.forEach((node) => {
      node.textContent = stamp;
    });
  };
  tick();
  window.setInterval(tick, 30000);
}

function initYear() {
  document.querySelectorAll("[data-year]").forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}

function currentPath() {
  const path = window.location.pathname.replace(/index\.html$/, "");
  if (path === "" || path === "/") return "/";
  return path.endsWith("/") ? path : `${path}/`;
}

function initActiveNav() {
  const path = currentPath();
  document.querySelectorAll(".overlay nav a, .footer-links a").forEach((link) => {
    const href = link.getAttribute("href");
    if (href === path) link.setAttribute("aria-current", "page");
  });
}

function initMenu() {
  const button = document.querySelector("[data-menu-toggle]");
  const overlay = document.querySelector("[data-overlay]");
  if (!button || !overlay) return;

  const setOpen = (open) => {
    button.setAttribute("aria-expanded", open ? "true" : "false");
    overlay.classList.toggle("is-open", open);
    overlay.setAttribute("aria-hidden", open ? "false" : "true");
    document.body.classList.toggle("menu-open", open);
  };

  button.addEventListener("click", () => {
    setOpen(button.getAttribute("aria-expanded") !== "true");
  });

  overlay.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}

function initWorkIndex() {
  const rows = document.querySelectorAll("[data-work-row]");
  if (!rows.length) return;

  rows.forEach((row) => {
    const head = row.querySelector("[data-work-toggle]");
    if (!head) return;
    head.addEventListener("click", () => {
      const open = row.classList.contains("is-open");
      rows.forEach((other) => {
        other.classList.remove("is-open");
        const toggle = other.querySelector("[data-work-toggle]");
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      });
      if (!open) {
        row.classList.add("is-open");
        head.setAttribute("aria-expanded", "true");
      }
      window.dispatchEvent(new Event("resize"));
    });
  });
}

function initFaq() {
  const items = document.querySelectorAll("[data-faq]");
  items.forEach((item) => {
    const button = item.querySelector("button");
    if (!button) return;
    button.addEventListener("click", () => {
      const open = item.classList.contains("is-open");
      items.forEach((other) => {
        other.classList.remove("is-open");
        const otherBtn = other.querySelector("button");
        if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
      });
      if (!open) {
        item.classList.add("is-open");
        button.setAttribute("aria-expanded", "true");
      }
      window.dispatchEvent(new Event("resize"));
    });
  });
}

async function initHero() {
  const canvas = document.querySelector("[data-hero-canvas]");
  if (!canvas) return;
  const api = await mountHeroSculpture(canvas);
  const pills = document.querySelectorAll("[data-sector]");

  const activate = (name) => {
    pills.forEach((pill) => {
      pill.classList.toggle("is-active", pill.getAttribute("data-sector") === name);
    });
    setSculptureSector(api, name);
  };

  pills.forEach((pill) => {
    const name = pill.getAttribute("data-sector");
    if (!name || name === "all") return;
    pill.addEventListener("mouseenter", () => activate(name));
    pill.addEventListener("focus", () => activate(name));
    pill.addEventListener("click", (event) => {
      event.preventDefault();
      activate(name);
    });
  });
}

function initAmbient() {
  const canvas = document.querySelector("[data-ambient-canvas]");
  if (!canvas) return;
  mountAmbientCanvas(canvas);
}

function initScrollHint() {
  const hint = document.querySelector("[data-scroll]");
  if (!hint) return;
  hint.addEventListener("click", () => {
    const next = document.querySelector("[data-below]");
    if (next) next.scrollIntoView({ behavior: "smooth" });
  });
}

function initChromeTone() {
  const lights = [...document.querySelectorAll(".invert, .work-index, .chapter")];
  let ranges = [];
  let ticking = false;

  const measure = () => {
    ranges = lights.map((node) => ({
      top: node.offsetTop,
      bottom: node.offsetTop + node.offsetHeight
    }));
  };

  const update = () => {
    ticking = false;
    if (document.body.classList.contains("menu-open")) {
      document.body.classList.remove("on-light");
      return;
    }
    const y = window.scrollY + 96;
    const onLight = ranges.some((range) => y >= range.top && y < range.bottom);
    document.body.classList.toggle("on-light", onLight);
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };

  measure();
  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    measure();
    update();
  });
  document.querySelector("[data-menu-toggle]")?.addEventListener("click", () => {
    window.requestAnimationFrame(update);
  });
}

initClock();
initYear();
initActiveNav();
initMenu();
initWorkIndex();
initFaq();
initHero();
initAmbient();
initScrollHint();
initChromeTone();

window.EarlyShift = { booking: BOOKING };
