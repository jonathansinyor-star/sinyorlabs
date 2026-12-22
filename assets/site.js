const BOOKING = "https://calendar.app.google/sQ2DETwR15DVciLL6";

function initYear() {
  document.querySelectorAll("[data-year]").forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}

function initMenu() {
  const button = document.querySelector("[data-menu-toggle]");
  const drawer = document.querySelector("[data-overlay]");
  if (!button || !drawer) return;

  const setOpen = (open) => {
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", open ? "false" : "true");
    document.body.classList.toggle("menu-open", open);
  };

  button.addEventListener("click", () => {
    setOpen(button.getAttribute("aria-expanded") !== "true");
  });

  drawer.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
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
    });
  });
}

/* Drift the ribbon a few pixels against the page so it reads as an object
   behind the text. One value drives every slice, which keeps them joined. */
function initRibbon() {
  if (!document.querySelector(".ribbon")) return;

  const RANGE = 40;
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let frame = 0;

  const target = () => {
    const max = root.scrollHeight - window.innerHeight;
    if (max <= 0) return 0;
    const progress = Math.min(1, Math.max(0, window.scrollY / max));
    return (0.5 - progress) * 2 * RANGE;
  };

  const set = (value) => {
    current = value;
    root.style.setProperty("--drift", value.toFixed(2));
  };

  const step = () => {
    const goal = target();
    const next = current + (goal - current) * 0.12;
    if (Math.abs(goal - next) < 0.1) {
      set(goal);
      frame = 0;
      return;
    }
    set(next);
    frame = window.requestAnimationFrame(step);
  };

  const wake = () => {
    if (reduceMotion.matches) {
      set(0);
      return;
    }
    if (!frame) frame = window.requestAnimationFrame(step);
  };

  if (!reduceMotion.matches) set(target());
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake);
  reduceMotion.addEventListener("change", wake);
}

initYear();
initMenu();
initFaq();
initRibbon();

window.EarlyShift = { booking: BOOKING };
