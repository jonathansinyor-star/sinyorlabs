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

function sampleKeys(keys, t) {
  if (t <= keys[0].t) return keys[0];
  const last = keys[keys.length - 1];
  if (t >= last.t) return last;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      const u = (t - a.t) / Math.max(0.0001, b.t - a.t);
      return {
        t,
        x: lerp(a.x, b.x, u),
        y: lerp(a.y, b.y, u),
        s: lerp(a.s, b.s, u),
        r: lerp(a.r, b.r, u),
        o: lerp(a.o, b.o, u)
      };
    }
  }
  return last;
}

function sculptureKeys(home, mobile) {
  if (home && !mobile) {
    return [
      { t: 0.00, x: 0.32, y: 0.04, s: 1.18, r: -2.4, o: 1.00 },
      { t: 0.18, x: 0.26, y: 0.12, s: 1.08, r: 1.6, o: 0.88 },
      { t: 0.35, x: 0.44, y: 0.18, s: 0.94, r: 4.6, o: 0.40 },
      { t: 0.52, x: 0.18, y: 0.10, s: 1.00, r: -3.8, o: 0.36 },
      { t: 0.70, x: 0.42, y: 0.02, s: 0.90, r: 5.2, o: 0.38 },
      { t: 0.78, x: 0.30, y: 0.10, s: 1.04, r: 1.8, o: 0.74 },
      { t: 1.00, x: 0.34, y: 0.20, s: 1.22, r: -1.6, o: 0.96 }
    ];
  }
  if (home && mobile) {
    return [
      { t: 0.00, x: -0.06, y: 0.46, s: 1.04, r: -1.8, o: 0.94 },
      { t: 0.18, x: -0.16, y: 0.52, s: 0.98, r: 2.2, o: 0.62 },
      { t: 0.50, x: 0.10, y: 0.58, s: 0.90, r: -3.0, o: 0.38 },
      { t: 0.78, x: -0.10, y: 0.50, s: 1.00, r: 2.4, o: 0.62 },
      { t: 1.00, x: -0.04, y: 0.44, s: 1.10, r: -1.2, o: 0.88 }
    ];
  }
  if (!home && !mobile) {
    return [
      { t: 0.00, x: 0.42, y: 0.10, s: 0.90, r: -1.4, o: 0.52 },
      { t: 0.40, x: 0.34, y: 0.16, s: 0.84, r: 2.2, o: 0.34 },
      { t: 0.72, x: 0.46, y: 0.06, s: 0.88, r: -2.0, o: 0.38 },
      { t: 1.00, x: 0.34, y: 0.18, s: 1.06, r: 1.0, o: 0.80 }
    ];
  }
  return [
    { t: 0.00, x: -0.04, y: 0.52, s: 0.90, r: -1.0, o: 0.42 },
    { t: 0.45, x: 0.08, y: 0.58, s: 0.84, r: 2.0, o: 0.28 },
    { t: 1.00, x: -0.06, y: 0.46, s: 1.00, r: -1.4, o: 0.70 }
  ];
}

function applyPose(figure, pose, vw, vh) {
  const x = pose.x * vw;
  const y = pose.y * vh;
  figure.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${pose.s.toFixed(4)}) rotate(${pose.r.toFixed(3)}deg)`;
  figure.style.opacity = pose.o.toFixed(3);
}

function initSculpture() {
  const figure = document.querySelector("[data-sculpture]");
  if (!figure) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobileQuery = window.matchMedia("(max-width: 900px)");
  const home = document.body.dataset.page === "home";

  const readProgress = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return Math.min(1, Math.max(0, (window.scrollY || 0) / max));
  };

  const currentPose = () => {
    const keys = sculptureKeys(home, mobileQuery.matches);
    return sampleKeys(keys, reduceMotion.matches ? 0 : readProgress());
  };

  let pose = currentPose();
  applyPose(figure, pose, window.innerWidth, window.innerHeight);

  if (reduceMotion.matches) {
    const rest = () => {
      pose = currentPose();
      applyPose(figure, pose, window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", rest);
    reduceMotion.addEventListener("change", rest);
    return;
  }

  let raf = 0;
  const tick = () => {
    const target = currentPose();
    pose = {
      t: target.t,
      x: lerp(pose.x, target.x, 0.085),
      y: lerp(pose.y, target.y, 0.085),
      s: lerp(pose.s, target.s, 0.085),
      r: lerp(pose.r, target.r, 0.085),
      o: lerp(pose.o, target.o, 0.085)
    };
    applyPose(figure, pose, window.innerWidth, window.innerHeight);
    raf = window.requestAnimationFrame(tick);
  };

  raf = window.requestAnimationFrame(tick);

  const onReduce = () => {
    if (!reduceMotion.matches) return;
    window.cancelAnimationFrame(raf);
    pose = currentPose();
    applyPose(figure, pose, window.innerWidth, window.innerHeight);
  };
  reduceMotion.addEventListener("change", onReduce);
}

initYear();
initMenu();
initFaq();
initSculpture();

window.EarlyShift = { booking: BOOKING };
