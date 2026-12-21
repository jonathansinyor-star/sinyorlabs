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

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function initParallax() {
  const nodes = Array.from(document.querySelectorAll("[data-parallax]"));
  if (!nodes.length) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const items = nodes.map((node) => ({
    node,
    current: 0,
    depth: Number(node.getAttribute("data-depth") || 24)
  }));

  const apply = (item, y) => {
    item.node.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  };

  const rest = () => {
    items.forEach((item) => {
      item.current = 0;
      apply(item, 0);
    });
  };

  if (reduceMotion.matches) {
    rest();
    return;
  }

  const tick = () => {
    if (reduceMotion.matches) {
      rest();
      return;
    }
    const vh = window.innerHeight || 1;
    items.forEach((item) => {
      const rect = item.node.getBoundingClientRect();
      const center = rect.top + rect.height / 2;
      const progress = (vh * 0.5 - center) / vh;
      const target = Math.max(-item.depth, Math.min(item.depth, progress * item.depth));
      item.current = lerp(item.current, target, 0.085);
      apply(item, item.current);
    });
    window.requestAnimationFrame(tick);
  };

  window.requestAnimationFrame(tick);
}

initYear();
initMenu();
initFaq();
initParallax();

window.EarlyShift = { booking: BOOKING };
