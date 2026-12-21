(function () {
  var root = document.documentElement;
  root.classList.add("js");

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var header = document.querySelector(".site-header");
  var menuBtn = document.querySelector(".menu-btn");
  var menuPanel = document.querySelector(".menu-panel");
  var sticky = document.querySelector(".sticky-book");
  var hero = document.querySelector(".hero, .page-head, .page-404");
  var cta = document.querySelector(".cta-band");

  function onScroll() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 24);
    if (sticky && hero) {
      var heroOut = hero.getBoundingClientRect().bottom < 0;
      var ctaIn = cta ? cta.getBoundingClientRect().top < window.innerHeight - 40 : false;
      var on = heroOut && !ctaIn && window.innerWidth <= 430;
      sticky.classList.toggle("is-on", on);
      document.body.classList.toggle("has-sticky", on);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  function trapFocus(panel, btn) {
    var nodes = panel.querySelectorAll("a, button");
    if (!nodes.length) return;
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    panel.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    btn.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
    panel.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
  }

  function openMenu() {
    if (!menuBtn || !menuPanel) return;
    menuPanel.classList.add("is-open");
    menuBtn.setAttribute("aria-expanded", "true");
    var first = menuPanel.querySelector("a, button");
    if (first) first.focus();
  }
  function closeMenu() {
    if (!menuBtn || !menuPanel) return;
    menuPanel.classList.remove("is-open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.focus();
  }
  if (menuBtn && menuPanel) {
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.addEventListener("click", function () {
      if (menuPanel.classList.contains("is-open")) closeMenu();
      else openMenu();
    });
    trapFocus(menuPanel, menuBtn);
    document.addEventListener("click", function (e) {
      if (!menuPanel.classList.contains("is-open")) return;
      if (!menuPanel.contains(e.target) && e.target !== menuBtn) closeMenu();
    });
  }

  document.querySelectorAll(".acc-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", open ? "false" : "true");
    });
  });

  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-copy");
      var label = btn.querySelector(".copy-label");
      function done() {
        if (!label) return;
        var prev = label.textContent;
        label.textContent = "Copied";
        setTimeout(function () { label.textContent = prev; }, 1200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done).catch(done);
      } else {
        done();
      }
    });
  });

  function bindTabs(list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    var thumbHost = list;
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        var id = t.getAttribute("aria-controls");
        var panel = id && document.getElementById(id);
        if (panel) panel.hidden = !on;
      });
      var idx = tabs.indexOf(tab);
      thumbHost.setAttribute("data-active", String(idx));
      list.dispatchEvent(new CustomEvent("tabchange", { detail: { index: idx, tab: tab } }));
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(tab); });
      tab.addEventListener("keydown", function (e) {
        var next = i;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        else return;
        e.preventDefault();
        tabs[next].focus();
        select(tabs[next]);
      });
    });
    var current = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
    if (current) select(current);
  }
  document.querySelectorAll('[role="tablist"]').forEach(bindTabs);

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clockLabel(mins) {
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    return pad(h) + ":" + pad(m);
  }

  var consoleEl = document.getElementById("overnight-console");
  if (consoleEl) {
    var runBtn = consoleEl.querySelector("[data-run]");
    var statusEl = consoleEl.querySelector("[data-status]");
    var clockEl = consoleEl.querySelector("[data-clock]");
    var runTimer = [];
    var running = false;
    var autoplayed = false;

    function activeScenario() {
      return consoleEl.querySelector(".scenario:not([hidden])");
    }
    function setFinished(scenario) {
      scenario.querySelectorAll(".in-row").forEach(function (row) { row.style.opacity = ""; });
      scenario.querySelectorAll(".check-row").forEach(function (row) {
        row.classList.remove("is-running");
        row.classList.add("is-done");
      });
      scenario.querySelectorAll(".out-row, .draft, .note-line, .out-sum").forEach(function (el) {
        el.style.opacity = "";
        el.style.transform = "";
      });
      clockEl.textContent = "08:00";
      statusEl.textContent = "Briefing ready at 08:00";
      runBtn.textContent = "Run again";
      consoleEl.classList.remove("is-running");
      running = false;
    }
    function clearTimers() {
      runTimer.forEach(clearTimeout);
      runTimer = [];
    }
    function later(ms, fn) { runTimer.push(setTimeout(fn, ms)); }

    function runNight() {
      var scenario = activeScenario();
      if (!scenario) return;
      clearTimers();
      if (reduce) {
        setFinished(scenario);
        return;
      }
      running = true;
      consoleEl.classList.add("is-running");
      runBtn.textContent = "Running";
      statusEl.textContent = "Running checks";
      clockEl.textContent = "02:00";
      scenario.querySelectorAll(".check-row").forEach(function (row) {
        row.classList.remove("is-done", "is-running");
      });
      scenario.querySelectorAll(".out-row, .draft, .note-line, .out-sum").forEach(function (el) {
        el.style.opacity = "0";
      });

      var start = 2 * 60;
      var end = 8 * 60;
      var steps = 24;
      for (var s = 0; s <= steps; s++) {
        (function (i) {
          later(Math.round((2400 / steps) * i), function () {
            var mins = Math.round(start + ((end - start) * i) / steps);
            clockEl.textContent = clockLabel(mins);
          });
        })(s);
      }

      scenario.querySelectorAll(".in-row").forEach(function (row, i) {
        later(200 + i * 60, function () { row.style.opacity = "0.7"; });
      });

      var checks = scenario.querySelectorAll(".check-row");
      checks.forEach(function (row, i) {
        later(400 + i * 500, function () { row.classList.add("is-running"); });
        later(800 + i * 500, function () {
          row.classList.remove("is-running");
          row.classList.add("is-done");
        });
      });

      var outs = scenario.querySelectorAll(".out-sum, .out-row, .draft, .note-line");
      outs.forEach(function (el, i) {
        later(2100 + i * 50, function () {
          el.style.transition = "opacity 220ms cubic-bezier(0.23, 1, 0.32, 1), transform 220ms cubic-bezier(0.23, 1, 0.32, 1)";
          el.style.opacity = "1";
          el.style.transform = "translateY(0)";
        });
      });

      later(3200, function () { setFinished(scenario); });
    }

    if (runBtn) {
      runBtn.addEventListener("click", runNight);
      runBtn.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          runNight();
        }
      });
    }

    consoleEl.querySelector('[role="tablist"]').addEventListener("tabchange", function () {
      clearTimers();
      consoleEl.classList.add("is-swap");
      setTimeout(function () { consoleEl.classList.remove("is-swap"); }, 180);
      var scenario = activeScenario();
      if (scenario) setFinished(scenario);
    });

    var watch = document.querySelector("[data-watch-run]");
    if (watch && runBtn) {
      watch.addEventListener("click", function (e) {
        e.preventDefault();
        runBtn.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
        runBtn.focus();
      });
    }

    if (!reduce) {
      var idleTimer = null;
      var seen = false;
      function armAutoplay() {
        if (autoplayed || seen) return;
        seen = true;
        idleTimer = setTimeout(function () {
          if (!autoplayed && !running) {
            autoplayed = true;
            runNight();
          }
        }, 800);
      consoleEl.setAttribute("data-autoplay", "armed");
      }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) armAutoplay();
        });
      }, { threshold: 0.5 });
      io.observe(consoleEl);
    } else {
      setFinished(activeScenario());
    }
  }

  document.querySelectorAll("[data-timeline]").forEach(function (tl) {
    var stops = Array.prototype.slice.call(tl.querySelectorAll(".tl-stop"));
    var fill = tl.querySelector(".tl-fill");
    var panels = Array.prototype.slice.call(tl.querySelectorAll(".deliverable"));
    function select(i) {
      stops.forEach(function (stop, n) {
        stop.setAttribute("aria-selected", n === i ? "true" : "false");
        stop.classList.toggle("is-done", n < i);
        stop.tabIndex = n === i ? 0 : -1;
      });
      panels.forEach(function (p, n) { p.classList.toggle("is-active", n === i); });
      if (fill) fill.style.transform = "scaleY(" + (stops.length < 2 ? 1 : i / (stops.length - 1)) + ")";
    }
    stops.forEach(function (stop, i) {
      stop.addEventListener("click", function () { select(i); });
      stop.addEventListener("keydown", function (e) {
        var next = i;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") next = Math.min(stops.length - 1, i + 1);
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = Math.max(0, i - 1);
        else return;
        e.preventDefault();
        stops[next].focus();
        select(next);
      });
    });
    select(0);
    if (fill && !reduce) {
      var tio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            fill.style.transform = "scaleY(0)";
            tio.disconnect();
          }
        });
      }, { threshold: 0.2 });
      tio.observe(tl);
    }
  });

  var runOrder = document.querySelector(".run-order");
  if (runOrder) {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          runOrder.classList.add("is-in");
          rio.disconnect();
        }
      });
    }, { threshold: 0.2 });
    rio.observe(runOrder);
  }

  if (!reduce) {
    var rio2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          rio2.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) el.classList.add("is-in");
      else rio2.observe(el);
    });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("is-in"); });
  }

  if (fine && !reduce) {
    var pending = false;
    var lastEvent = null;
    var sheenEl = null;
    function applySheen() {
      pending = false;
      if (!lastEvent || !sheenEl) return;
      var r = sheenEl.getBoundingClientRect();
      sheenEl.style.setProperty("--mx", (lastEvent.clientX - r.left) + "px");
      sheenEl.style.setProperty("--my", (lastEvent.clientY - r.top) + "px");
    }
    document.querySelectorAll(".console, .artifact").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        lastEvent = e;
        sheenEl = el;
        if (!pending) {
          pending = true;
          requestAnimationFrame(applySheen);
        }
      }, { passive: true });
    });
  }
})();
