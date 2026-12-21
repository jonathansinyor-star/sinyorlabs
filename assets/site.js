(function () {
  var root = document.documentElement;
  root.classList.add("js");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fineHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var desktop = window.matchMedia("(min-width: 901px)").matches;

  var year = document.getElementById("yr");
  if (year) year.textContent = String(new Date().getFullYear());

  var header = document.querySelector(".site-header");
  var progress = document.querySelector(".progress > span");
  function onScroll() {
    var y = window.scrollY || 0;
    if (header) header.classList.toggle("is-solid", y > 40);
    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (max > 0 ? (y / max) * 100 : 0) + "%";
    }
    if (!reduce && desktop) {
      var photo = document.querySelector(".hero-photo img");
      if (photo) {
        var shift = Math.min(6, (y / window.innerHeight) * 6);
        photo.style.transform = "translateY(" + shift + "%) scale(" + (header && document.querySelector(".hero.is-ready") ? 1 : 1.04) + ")";
      }
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var menuBtn = document.querySelector(".menu-btn");
  var panel = document.querySelector(".nav-panel");
  var closeBtn = document.querySelector(".close-btn");
  function setMenu(open) {
    if (!panel || !menuBtn) return;
    panel.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.style.overflow = open ? "hidden" : "";
    if (open && closeBtn) closeBtn.focus();
    if (!open) menuBtn.focus();
  }
  if (menuBtn) menuBtn.addEventListener("click", function () { setMenu(true); });
  if (closeBtn) closeBtn.addEventListener("click", function () { setMenu(false); });
  if (panel) {
    panel.addEventListener("click", function (e) {
      if (e.target.tagName === "A") setMenu(false);
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setMenu(false);
  });

  var hero = document.querySelector(".hero");
  if (hero) {
    requestAnimationFrame(function () { hero.classList.add("is-ready"); });
  }

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
    document.querySelectorAll(".reveal, .timeline").forEach(function (el) { io.observe(el); });
    window.setTimeout(function () {
      document.querySelectorAll(".reveal, .timeline").forEach(function (el) { el.classList.add("is-in"); });
    }, 1600);
  } else {
    document.querySelectorAll(".reveal, .timeline").forEach(function (el) { el.classList.add("is-in"); });
  }

  function setupTabs(rootEl) {
    var tabs = Array.prototype.slice.call(rootEl.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(rootEl.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length) return;
    function activate(id, focus) {
      tabs.forEach(function (tab) {
        var on = tab.getAttribute("aria-controls") === id;
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
        if (on && focus) tab.focus();
      });
      panels.forEach(function (panelEl) {
        var on = panelEl.id === id;
        panelEl.hidden = !on;
        if (on) {
          panelEl.classList.remove("is-swap");
          void panelEl.offsetWidth;
          panelEl.classList.add("is-swap");
        }
      });
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { activate(tab.getAttribute("aria-controls"), false); });
      tab.addEventListener("keydown", function (e) {
        var next = i;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        else return;
        e.preventDefault();
        activate(tabs[next].getAttribute("aria-controls"), true);
      });
    });
    var selected = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
    activate(selected.getAttribute("aria-controls"), false);
  }
  document.querySelectorAll("[data-tabs]").forEach(setupTabs);

  function runNight(specimen) {
    if (!specimen) return;
    var rows = specimen.querySelectorAll(".specimen-row-wait");
    specimen.classList.add("is-running");
    specimen.classList.remove("is-ready");
    window.setTimeout(function () {
      specimen.classList.remove("is-running");
      specimen.classList.add("is-ready");
      rows.forEach(function (row, i) {
        row.style.transitionDelay = reduce ? "0ms" : (i * 70) + "ms";
      });
    }, reduce ? 0 : 700);
  }
  document.querySelectorAll("[data-run]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var panelEl = btn.closest("[role='tabpanel']") || document;
      runNight(panelEl.querySelector(".specimen"));
      btn.textContent = "Replay";
    });
  });

  document.querySelectorAll(".approve-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var draft = btn.closest(".draft");
      if (draft) draft.classList.add("is-approved");
    });
  });
})();
