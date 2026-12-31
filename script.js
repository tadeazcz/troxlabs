(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");

  var TOAST_OK = "Copied: troxes";
  var TOAST_FAIL = "Copy failed - Discord: troxes";
  var toastTimer = null;

  function showToast(message) {
    var toast = document.getElementById("copy-toast");
    if (!toast) return;
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = window.setTimeout(function () {
      toast.hidden = true;
      toastTimer = null;
    }, 2200);
  }

  function fallbackCopy(text) {
    var active = document.activeElement;
    var textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(textarea);
    if (active && typeof active.focus === "function") {
      active.focus();
    }
    return ok;
  }

  function copyDiscordHandle(handle) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(handle).then(
        function () {
          showToast(TOAST_OK);
        },
        function () {
          showToast(fallbackCopy(handle) ? TOAST_OK : TOAST_FAIL);
        }
      );
      return;
    }
    showToast(fallbackCopy(handle) ? TOAST_OK : TOAST_FAIL);
  }

  function wireCopyButtons() {
    var buttons = document.querySelectorAll("[data-copy-discord]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (ev) {
        var handle = ev.currentTarget.getAttribute("data-copy-discord") || "troxes";
        copyDiscordHandle(handle);
      });
    }
  }

  function wireFaqAccordion() {
    var triggers = document.querySelectorAll("[data-faq-trigger]");
    for (var i = 0; i < triggers.length; i += 1) {
      triggers[i].setAttribute("aria-expanded", "false");
      var panelId = triggers[i].getAttribute("aria-controls");
      var panel = panelId ? document.getElementById(panelId) : null;
      if (panel) {
        panel.hidden = true;
      }

      triggers[i].addEventListener("click", function (ev) {
        var btn = ev.currentTarget;
        var targetId = btn.getAttribute("aria-controls");
        var target = targetId ? document.getElementById(targetId) : null;
        if (!target) return;
        var expanded = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", expanded ? "false" : "true");
        target.hidden = expanded;
      });
    }
  }

  function wireImageFallbacks() {
    var wrappers = document.querySelectorAll(".work-media");
    for (var i = 0; i < wrappers.length; i += 1) {
      (function (wrap) {
        var img = wrap.querySelector("img");
        if (!img) {
          wrap.classList.add("is-missing");
          return;
        }
        var markMissing = function () {
          wrap.classList.add("is-missing");
        };
        img.addEventListener("error", markMissing);
        if (img.complete && img.naturalWidth === 0) {
          markMissing();
        }
      })(wrappers[i]);
    }
  }

  function wireDeliveryRoadmap() {
    var section = document.getElementById("process");
    if (!section) return;

    var stage = section.querySelector("[data-roadmap-stage]");
    var railZone = section.querySelector("[data-roadmap-rail]");
    var railBase = section.querySelector("[data-rail-base]");
    var railPowered = section.querySelector("[data-rail-powered]");
    var cart = section.querySelector("[data-roadmap-cart]");
    var stationsWrap = section.querySelector("[data-roadmap-stations]");
    var buttons = section.querySelectorAll(".station-btn");
    var ticks = section.querySelectorAll("[data-tick]");
    var cargos = section.querySelectorAll("[data-cargo]");
    var statusEl = section.querySelector("[data-roadmap-status]");
    var pauseBtn = section.querySelector("[data-roadmap-pause]");
    var dwellBar = section.querySelector("[data-dwell-bar]");
    var dwellFill = section.querySelector("[data-dwell-fill]");

    if (!stage || !railZone || !railBase || !railPowered || !cart || !stationsWrap || buttons.length === 0) {
      return;
    }

    var STOP_COUNT = buttons.length;
    var DWELL_MS = [3200, 3200, 5600, 3200];
    var MANUAL_DWELL_MS = 6500;
    var mobileQuery = window.matchMedia("(max-width: 900px)");
    var reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    var activeIndex = 0;
    var isUserPaused = false;
    var isHoveredOrFocused = false;
    var isScrollDriven = false;
    var isDragging = false;
    var activePointerId = null;
    var autoTimer = null;
    var dwellRaf = null;
    var scrollSettleTimer = null;
    var scrollRaf = null;
    var manualLockScrollY = null;
    var cachedStartY = 0;
    var cachedEndY = 0;
    var lastPaintedStop = -1;
    var lastPaintedMode = "";
    var dwellStart = 0;
    var dwellDuration = DWELL_MS[0];
    var anchors = [0, 0, 0, 0];

    function isMobile() {
      return mobileQuery.matches;
    }

    function isReduced() {
      return reducedQuery.matches;
    }

    function setCartPositionAt(pos) {
      cart.style.left = "";
      if (isMobile()) {
        cart.style.transform = "translate3d(0, " + (pos - 30).toFixed(2) + "px, 0)";
      } else {
        cart.style.transform = "translate3d(" + (pos - 30).toFixed(2) + "px, 0, 0)";
      }
    }

    function computeScrollBounds() {
      var y = window.scrollY || window.pageYOffset || 0;
      var sectionTop = section.getBoundingClientRect().top + y;
      var sectionHeight = section.offsetHeight || 1;
      var vh = window.innerHeight || 1;
      var maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      var startY = Math.max(0, sectionTop - vh * 0.78);
      var endY = Math.min(maxScroll, sectionTop - vh * 0.16 + sectionHeight * 0.15);
      if (endY <= startY + 80) {
        endY = Math.min(maxScroll, startY + 160);
      }
      cachedStartY = startY;
      cachedEndY = endY;
    }

    function syncCartPosition() {
      if (!anchors.length) return;
      setCartPositionAt(anchors[activeIndex]);
    }

    function computeAnchors() {
      var i;
      if (isMobile()) {
        stationsWrap.setAttribute("aria-orientation", "vertical");
        for (i = 0; i < STOP_COUNT; i += 1) {
          var mBtn = buttons[i];
          var numEl = mBtn.querySelector(".st-num");
          var y = Math.round(mBtn.offsetTop + (numEl ? numEl.offsetTop + numEl.offsetHeight / 2 : 22));
          anchors[i] = y;
          if (ticks[i]) {
            ticks[i].style.left = "";
            ticks[i].style.top = y + "px";
          }
        }
        var railTop = Math.max(0, anchors[0] - 34);
        var railBottom = Math.min(railZone.offsetHeight, anchors[STOP_COUNT - 1] + 34);
        railBase.style.left = "";
        railBase.style.top = railTop + "px";
        railBase.style.width = Math.max(0, railBottom - railTop) + "px";

        var mBtn3 = buttons[2];
        if (mBtn3) {
          railPowered.style.left = "";
          railPowered.style.top = mBtn3.offsetTop + "px";
          railPowered.style.width = mBtn3.offsetHeight + "px";
        }
      } else {
        stationsWrap.setAttribute("aria-orientation", "horizontal");
        for (i = 0; i < STOP_COUNT; i += 1) {
          var dBtn = buttons[i];
          var x = Math.round(dBtn.offsetLeft + dBtn.offsetWidth / 2);
          anchors[i] = x;
          if (ticks[i]) {
            ticks[i].style.top = "";
            ticks[i].style.left = x + "px";
          }
        }
        var railLeft = Math.max(0, anchors[0] - 36);
        var railRight = Math.min(railZone.clientWidth, anchors[STOP_COUNT - 1] + 36);
        railBase.style.top = "";
        railBase.style.left = railLeft + "px";
        railBase.style.width = Math.max(0, railRight - railLeft) + "px";

        var dBtn3 = buttons[2];
        if (dBtn3) {
          railPowered.style.top = "";
          railPowered.style.left = dBtn3.offsetLeft + "px";
          railPowered.style.width = dBtn3.offsetWidth + "px";
        }
      }
      syncCartPosition();
      computeScrollBounds();
    }

    function updateStatus() {
      var idxText = "0" + (activeIndex + 1) + " / 0" + STOP_COUNT;
      var state = isReduced()
        ? "Reduced motion"
        : (isUserPaused ? "Paused" : (isHoveredOrFocused ? "Held" : "Auto"));

      if (statusEl) {
        statusEl.textContent = "Stop " + idxText + " · " + state;
      }
      if (pauseBtn) {
        pauseBtn.disabled = isReduced();
        pauseBtn.setAttribute("aria-pressed", isUserPaused ? "true" : "false");
        pauseBtn.textContent = isReduced() ? "Motion off" : (isUserPaused ? "Resume" : "Pause");
      }
    }

    function stopTimer() {
      if (autoTimer) {
        window.clearTimeout(autoTimer);
        autoTimer = null;
      }
      if (dwellRaf) {
        window.cancelAnimationFrame(dwellRaf);
        dwellRaf = null;
      }
      if (dwellFill) {
        dwellFill.style.width = "0%";
      }
    }

    function tickDwell() {
      if (!dwellFill || isReduced() || isUserPaused || isHoveredOrFocused) return;
      var elapsed = performance.now() - dwellStart;
      var ratio = Math.min(1, Math.max(0, elapsed / dwellDuration));
      dwellFill.style.width = (ratio * 100).toFixed(1) + "%";
      if (ratio < 1) {
        dwellRaf = window.requestAnimationFrame(tickDwell);
      }
    }

    function scheduleNext(ms) {
      stopTimer();
      if (isReduced() || isUserPaused || isHoveredOrFocused) return;
      dwellDuration = ms;
      dwellStart = performance.now();
      dwellRaf = window.requestAnimationFrame(tickDwell);
      autoTimer = window.setTimeout(function () {
        goToStation(activeIndex + 1, false);
      }, ms);
    }

    function paintStationState(idx) {
      for (var i = 0; i < STOP_COUNT; i += 1) {
        buttons[i].setAttribute("aria-selected", i === idx ? "true" : "false");
        if (ticks[i]) {
          ticks[i].setAttribute("data-reached", i <= idx ? "true" : "false");
          ticks[i].setAttribute("data-active", i === idx ? "true" : "false");
        }
        if (cargos[i]) {
          cargos[i].setAttribute("data-active", i === idx ? "true" : "false");
        }
      }
      if (dwellBar) {
        dwellBar.setAttribute("data-accent", idx === 2 ? "true" : "false");
      }
    }

    function goToStation(nextIndex, isManual) {
      activeIndex = ((nextIndex % STOP_COUNT) + STOP_COUNT) % STOP_COUNT;

      if (isManual) {
        manualLockScrollY = window.scrollY || window.pageYOffset || 0;
        isScrollDriven = false;
        cart.classList.remove("is-scroll-driven");
        if (scrollSettleTimer) {
          window.clearTimeout(scrollSettleTimer);
          scrollSettleTimer = null;
        }
      }

      paintStationState(activeIndex);
      lastPaintedStop = activeIndex;
      lastPaintedMode = "station";

      syncCartPosition();
      updateStatus();

      if (!isReduced() && !isUserPaused && !isHoveredOrFocused) {
        scheduleNext(isManual ? MANUAL_DWELL_MS : DWELL_MS[activeIndex]);
      } else {
        stopTimer();
      }
    }

    function applyScrollProgress() {
      scrollRaf = null;
      if (isDragging || isReduced() || isUserPaused || !anchors.length) return;

      var y = window.scrollY || window.pageYOffset || 0;
      if (manualLockScrollY !== null) {
        if (Math.abs(y - manualLockScrollY) < 24) return;
        manualLockScrollY = null;
      }

      var startY = cachedStartY;
      var endY = cachedEndY;
      if (endY <= startY || y < startY - 40 || y > endY + 80) {
        return;
      }

      var p = Math.min(1, Math.max(0, (y - startY) / (endY - startY)));
      var scaled = p * (STOP_COUNT - 1);
      var seg = Math.min(STOP_COUNT - 2, Math.floor(scaled));
      var frac = scaled - seg;
      var interpPos = anchors[seg] + (anchors[seg + 1] - anchors[seg]) * frac;
      var nearest = Math.min(STOP_COUNT - 1, Math.round(scaled));

      if (!isScrollDriven) {
        stopTimer();
        isScrollDriven = true;
        cart.classList.add("is-scroll-driven");
      }

      activeIndex = nearest;
      if (nearest !== lastPaintedStop || lastPaintedMode !== "scroll") {
        paintStationState(nearest);
        if (statusEl) {
          statusEl.textContent = "Stop 0" + (nearest + 1) + " / 0" + STOP_COUNT + " · Scroll";
        }
        lastPaintedStop = nearest;
        lastPaintedMode = "scroll";
      }

      setCartPositionAt(interpPos);

      if (scrollSettleTimer) {
        window.clearTimeout(scrollSettleTimer);
      }
      scrollSettleTimer = window.setTimeout(function () {
        scrollSettleTimer = null;
        isScrollDriven = false;
        cart.classList.remove("is-scroll-driven");
        lastPaintedStop = activeIndex;
        lastPaintedMode = "station";
        syncCartPosition();
        updateStatus();
        if (!isReduced() && !isUserPaused && !isHoveredOrFocused) {
          scheduleNext(DWELL_MS[activeIndex]);
        }
      }, 650);
    }

    function scheduleScrollSync() {
      if (scrollRaf !== null) return;
      scrollRaf = window.requestAnimationFrame(applyScrollProgress);
    }

    function posFromClient(clientX, clientY) {
      var railRect = railZone.getBoundingClientRect();
      var raw = isMobile() ? (clientY - railRect.top) : (clientX - railRect.left);
      var minA = anchors[0];
      var maxA = anchors[STOP_COUNT - 1];
      var pos = Math.min(maxA, Math.max(minA, raw));
      var nearest = 0;
      var bestDist = Math.abs(pos - anchors[0]);
      for (var i = 1; i < STOP_COUNT; i += 1) {
        var dist = Math.abs(pos - anchors[i]);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = i;
        }
      }
      return { pos: pos, nearest: nearest };
    }

    function updateDrag(clientX, clientY) {
      var res = posFromClient(clientX, clientY);
      activeIndex = res.nearest;
      if (res.nearest !== lastPaintedStop || lastPaintedMode !== "drag") {
        paintStationState(res.nearest);
        if (statusEl) {
          statusEl.textContent = "Stop 0" + (res.nearest + 1) + " / 0" + STOP_COUNT + " · Drag";
        }
        lastPaintedStop = res.nearest;
        lastPaintedMode = "drag";
      }
      for (var t = 0; t < STOP_COUNT; t += 1) {
        if (ticks[t]) {
          ticks[t].setAttribute("data-reached", res.pos >= anchors[t] - 12 ? "true" : "false");
        }
      }
      setCartPositionAt(res.pos);
    }

    function endDrag(ev) {
      if (!isDragging || ev.pointerId !== activePointerId) return;
      isDragging = false;
      activePointerId = null;
      if (railZone.releasePointerCapture) {
        try {
          railZone.releasePointerCapture(ev.pointerId);
        } catch (_err) {}
      }
      cart.classList.remove("is-dragging");
      goToStation(activeIndex, true);
    }

    railZone.addEventListener("dragstart", function (ev) {
      ev.preventDefault();
    });

    railZone.addEventListener("pointerdown", function (ev) {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      ev.preventDefault();
      isDragging = true;
      activePointerId = ev.pointerId;
      isScrollDriven = false;
      manualLockScrollY = window.scrollY || window.pageYOffset || 0;
      if (scrollSettleTimer) {
        window.clearTimeout(scrollSettleTimer);
        scrollSettleTimer = null;
      }
      stopTimer();
      cart.classList.remove("is-scroll-driven");
      cart.classList.add("is-dragging");
      if (railZone.setPointerCapture) {
        try {
          railZone.setPointerCapture(ev.pointerId);
        } catch (_err) {}
      }
      updateDrag(ev.clientX, ev.clientY);
    });

    railZone.addEventListener("pointermove", function (ev) {
      if (!isDragging || ev.pointerId !== activePointerId) return;
      updateDrag(ev.clientX, ev.clientY);
    });

    railZone.addEventListener("pointerup", endDrag);
    railZone.addEventListener("pointercancel", endDrag);

    for (var i = 0; i < STOP_COUNT; i += 1) {
      (function (btn, idx) {
        btn.addEventListener("click", function () {
          goToStation(idx, true);
        });
        btn.addEventListener("keydown", function (ev) {
          var vertical = isMobile();
          var prevKey = vertical ? "ArrowUp" : "ArrowLeft";
          var nextKey = vertical ? "ArrowDown" : "ArrowRight";
          var target = -1;
          if (ev.key === nextKey) target = (idx + 1) % STOP_COUNT;
          else if (ev.key === prevKey) target = (idx - 1 + STOP_COUNT) % STOP_COUNT;
          else if (ev.key === "Home") target = 0;
          else if (ev.key === "End") target = STOP_COUNT - 1;
          if (target !== -1) {
            ev.preventDefault();
            goToStation(target, true);
            buttons[target].focus();
          }
        });
      })(buttons[i], i);
    }

    if (pauseBtn) {
      pauseBtn.addEventListener("click", function () {
        if (isReduced()) return;
        isUserPaused = !isUserPaused;
        updateStatus();
        if (isUserPaused) stopTimer();
        else scheduleNext(DWELL_MS[activeIndex]);
      });
    }

    section.addEventListener("mouseenter", function () {
      isHoveredOrFocused = true;
      stopTimer();
      updateStatus();
    });
    section.addEventListener("mouseleave", function () {
      isHoveredOrFocused = false;
      updateStatus();
      scheduleNext(DWELL_MS[activeIndex]);
    });
    section.addEventListener("focusin", function () {
      isHoveredOrFocused = true;
      stopTimer();
      updateStatus();
    });
    section.addEventListener("focusout", function (ev) {
      if (section.contains(ev.relatedTarget)) return;
      isHoveredOrFocused = false;
      updateStatus();
      scheduleNext(DWELL_MS[activeIndex]);
    });

    function onReducedChange() {
      if (isReduced()) {
        stopTimer();
        goToStation(2, false);
      } else {
        updateStatus();
        scheduleNext(DWELL_MS[activeIndex]);
      }
    }

    if (reducedQuery.addEventListener) {
      reducedQuery.addEventListener("change", onReducedChange);
    }
    if (mobileQuery.addEventListener) {
      mobileQuery.addEventListener("change", computeAnchors);
    }
    window.addEventListener("resize", computeAnchors);
    window.addEventListener("scroll", scheduleScrollSync, { passive: true });
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(computeAnchors);
      ro.observe(stationsWrap);
      var bodyRo = new ResizeObserver(computeScrollBounds);
      bodyRo.observe(document.body);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(computeAnchors);
    }

    computeAnchors();
    goToStation(isReduced() ? 2 : 0, false);
  }

  var smoothScrollToY = function (y) {
    window.scrollTo(0, y);
  };

  function wireSmoothScroll() {
    var reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    var rafId = null;
    var lastTime = 0;
    var currentY = window.scrollY || window.pageYOffset || 0;
    var targetY = currentY;
    var DAMP = 0.115;
    var cachedMaxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    function refreshMaxY() {
      cachedMaxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function scrollInstant(y) {
      try {
        window.scrollTo({ top: y, left: 0, behavior: "instant" });
      } catch (_err) {
        window.scrollTo(0, y);
      }
    }

    function stopWheelScroll() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      root.classList.remove("is-wheel-scrolling");
      var y = window.scrollY || window.pageYOffset || 0;
      currentY = y;
      targetY = y;
    }

    function canScrollInside(target, deltaY) {
      var el = target && target.nodeType === 1 ? target : null;
      while (el && el !== document.body && el !== document.documentElement) {
        var tag = el.tagName;
        if (tag === "TEXTAREA" || tag === "PRE" || tag === "SELECT") {
          if (el.scrollHeight > el.clientHeight + 1) {
            if ((deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (deltaY < 0 && el.scrollTop > 0)) {
              return true;
            }
          }
        }
        var cs = window.getComputedStyle(el);
        var oy = cs.overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) {
          if ((deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (deltaY < 0 && el.scrollTop > 0)) {
            return true;
          }
        }
        el = el.parentElement;
      }
      return false;
    }

    function step(now) {
      var dt = lastTime ? Math.min(48, Math.max(1, now - lastTime)) : 16.67;
      lastTime = now;
      var alpha = 1 - Math.pow(1 - DAMP, dt / 16.67);
      currentY += (targetY - currentY) * alpha;

      if (Math.abs(targetY - currentY) < 0.25) {
        currentY = targetY;
        scrollInstant(currentY);
        rafId = null;
        lastTime = 0;
        root.classList.remove("is-wheel-scrolling");
        return;
      }

      scrollInstant(currentY);
      rafId = window.requestAnimationFrame(step);
    }

    smoothScrollToY = function (destY) {
      refreshMaxY();
      var clamped = Math.min(cachedMaxY, Math.max(0, destY));
      if (reducedQuery.matches) {
        stopWheelScroll();
        scrollInstant(clamped);
        return;
      }
      currentY = window.scrollY || window.pageYOffset || 0;
      targetY = clamped;
      root.classList.add("is-wheel-scrolling");
      if (rafId === null) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(step);
      }
    };

    var hashLinks = document.querySelectorAll('a[href^="#"]');
    for (var h = 0; h < hashLinks.length; h += 1) {
      hashLinks[h].addEventListener("click", function (ev) {
        var link = ev.currentTarget;
        if (link.hasAttribute("data-brief-open")) return;
        var href = link.getAttribute("href");
        if (!href || href === "#") return;
        if (href === "#top") {
          ev.preventDefault();
          smoothScrollToY(0);
          return;
        }
        var targetEl = document.querySelector(href);
        if (!targetEl) return;
        ev.preventDefault();
        var top = targetEl.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - 84;
        smoothScrollToY(top);
        if (window.history && window.history.replaceState) {
          try {
            window.history.replaceState(null, "", href);
          } catch (_err) {}
        }
      });
    }

    window.addEventListener("wheel", function (ev) {
      if (ev.ctrlKey || reducedQuery.matches || ev.defaultPrevented) return;
      if (document.querySelector("dialog[open]")) return;
      var dy = ev.deltaY;
      if (!dy) return;
      if (ev.deltaMode === 1) dy *= 32;
      else if (ev.deltaMode === 2) dy *= window.innerHeight;

      if (canScrollInside(ev.target, dy)) return;

      ev.preventDefault();
      if (rafId === null) {
        refreshMaxY();
        currentY = window.scrollY || window.pageYOffset || 0;
        targetY = currentY;
      }
      targetY = Math.min(cachedMaxY, Math.max(0, targetY + dy));
      root.classList.add("is-wheel-scrolling");

      if (rafId === null) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(step);
      }
    }, { passive: false });

    if (window.ResizeObserver) {
      var maxRo = new ResizeObserver(refreshMaxY);
      maxRo.observe(document.body);
    }
    window.addEventListener("resize", refreshMaxY, { passive: true });
    window.addEventListener("touchstart", stopWheelScroll, { passive: true });
    window.addEventListener("keydown", stopWheelScroll, { passive: true });
    window.addEventListener("mousedown", stopWheelScroll, { passive: true });
    window.addEventListener("hashchange", stopWheelScroll, { passive: true });
  }

  function wireNavScrollSpy() {
    var links = document.querySelectorAll('.nav-list a[href^="#"]');
    if (!links.length) return;

    var entries = [];
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href");
      var sec = href ? document.querySelector(href) : null;
      if (sec) {
        entries.push({ link: links[i], section: sec, top: 0 });
      }
    }
    if (!entries.length) return;

    var rafId = null;
    var lastActive = -2;

    function measure() {
      var y = window.scrollY || window.pageYOffset || 0;
      for (var i = 0; i < entries.length; i += 1) {
        entries[i].top = entries[i].section.getBoundingClientRect().top + y;
      }
    }

    function update() {
      rafId = null;
      var probe = (window.scrollY || window.pageYOffset || 0) + 140;
      var activeIdx = -1;
      for (var i = 0; i < entries.length; i += 1) {
        if (entries[i].top <= probe) {
          activeIdx = i;
        }
      }
      if (activeIdx === lastActive) return;
      lastActive = activeIdx;
      for (var j = 0; j < entries.length; j += 1) {
        var on = j === activeIdx;
        entries[j].link.classList.toggle("is-active", on);
        if (on) {
          entries[j].link.setAttribute("aria-current", "location");
        } else {
          entries[j].link.removeAttribute("aria-current");
        }
      }
    }

    function schedule() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(update);
    }

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        measure();
        schedule();
      });
      ro.observe(document.body);
    }
    window.addEventListener("resize", function () {
      measure();
      schedule();
    }, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measure();
        update();
      });
    }
    measure();
    update();
  }

  function wireWorkLightbox() {
    var dialog = document.getElementById("work-lightbox");
    if (!dialog || typeof dialog.showModal !== "function") return;

    var titleEl = dialog.querySelector("[data-lightbox-title]");
    var linkEl = dialog.querySelector("[data-lightbox-link]");
    var imgEl = dialog.querySelector("[data-lightbox-img]");
    var closeBtn = dialog.querySelector("[data-lightbox-close]");
    var cards = document.querySelectorAll(".work-card");

    function openForCard(card) {
      var media = card.querySelector(".work-media");
      var img = media ? media.querySelector("img") : null;
      if (!media || !img || media.classList.contains("is-missing")) return;

      var h3 = card.querySelector("h3");
      var extLink = card.querySelector(".text-link");
      if (titleEl) titleEl.textContent = h3 ? h3.textContent : "";
      if (linkEl && extLink) linkEl.href = extLink.href;
      if (imgEl) {
        imgEl.src = img.currentSrc || img.src;
        imgEl.alt = img.alt;
      }
      dialog.showModal();
    }

    for (var i = 0; i < cards.length; i += 1) {
      (function (card) {
        var zoomBtn = card.querySelector("[data-lightbox-open]");
        var cardImg = card.querySelector(".work-media img");
        if (zoomBtn) {
          zoomBtn.addEventListener("click", function () {
            openForCard(card);
          });
        }
        if (cardImg) {
          cardImg.addEventListener("click", function () {
            openForCard(card);
          });
        }
      })(cards[i]);
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        dialog.close();
      });
    }

    dialog.addEventListener("click", function (ev) {
      if (ev.target === dialog) {
        dialog.close();
      }
    });
  }

  function wireScrollCues() {
    var progressEl = document.querySelector("[data-scroll-progress]");
    var cueEl = document.querySelector("[data-scroll-cue]");
    if (!progressEl && !cueEl) return;

    var rafId = null;
    var cachedMaxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    function refreshBounds() {
      cachedMaxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function update() {
      rafId = null;
      var y = window.scrollY || window.pageYOffset || 0;
      if (progressEl) {
        var ratio = cachedMaxScroll > 0 ? Math.min(1, Math.max(0, y / cachedMaxScroll)) : 0;
        progressEl.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      }
      if (cueEl) {
        var hide = y > 40;
        cueEl.classList.toggle("is-hidden", hide);
        if (hide) {
          cueEl.setAttribute("tabindex", "-1");
        } else {
          cueEl.removeAttribute("tabindex");
        }
      }
    }

    function schedule() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(update);
    }

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        refreshBounds();
        schedule();
      });
      ro.observe(document.body);
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", function () {
      refreshBounds();
      schedule();
    }, { passive: true });
    refreshBounds();
    update();
  }

  function wireHeroPotion() {
    var stage = document.querySelector("[data-potion-stage]");
    if (!stage) return;

    var btn = stage.querySelector("[data-potion-btn]");
    var svg = stage.querySelector(".potion-svg");
    var fxLayer = stage.querySelector("[data-potion-fx]");
    var liveEl = stage.querySelector("[data-potion-live]");

    if (!btn || !svg || !fxLayer) return;

    var BUFFS = ["+Haste II", "+Paper 26.3", "+Zero NMS", "+Clean Config", "+20.0 TPS"];
    var BUBBLE_COLORS = ["#F48C37", "#D96B27", "#1C1917", "#F48C37", "#D96B27"];
    var BUBBLE_X = [-24, -10, 4, 16, 26];
    var BUBBLE_Y = [-48, -68, -56, -72, -46];
    var BUBBLE_SIZE = [6, 8, 6, 8, 6];
    var reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    var buffIndex = 0;
    var wobbleTimer = null;
    var activeTagTimer = null;

    function clearExistingTag() {
      var oldTags = fxLayer.querySelectorAll(".potion-buff-tag");
      for (var i = 0; i < oldTags.length; i += 1) {
        oldTags[i].remove();
      }
      if (activeTagTimer) {
        window.clearTimeout(activeTagTimer);
        activeTagTimer = null;
      }
    }

    function spawnBurstBubbles() {
      for (var i = 0; i < 5; i += 1) {
        (function (idx) {
          var bubble = document.createElement("span");
          bubble.className = "potion-burst-bubble";
          bubble.style.setProperty("--bx", BUBBLE_X[idx] + "px");
          bubble.style.setProperty("--by", BUBBLE_Y[idx] + "px");
          bubble.style.setProperty("--b-size", BUBBLE_SIZE[idx] + "px");
          bubble.style.setProperty("--b-color", BUBBLE_COLORS[idx]);
          fxLayer.appendChild(bubble);

          var cleaned = false;
          function cleanup() {
            if (cleaned) return;
            cleaned = true;
            bubble.remove();
          }
          bubble.addEventListener("animationend", cleanup, { once: true });
          window.setTimeout(cleanup, 850);
        })(i);
      }
    }

    btn.addEventListener("click", function () {
      var reduced = reducedQuery.matches;
      var buff = BUFFS[buffIndex];
      buffIndex = (buffIndex + 1) % BUFFS.length;

      if (liveEl) {
        liveEl.textContent = buff;
      }

      clearExistingTag();

      var tag = document.createElement("span");
      tag.className = reduced ? "potion-buff-tag is-static" : "potion-buff-tag";
      tag.textContent = buff;
      fxLayer.appendChild(tag);

      if (reduced) {
        activeTagTimer = window.setTimeout(function () {
          tag.remove();
          activeTagTimer = null;
        }, 1100);
        return;
      }

      svg.classList.remove("is-wobbling");
      void svg.offsetWidth;
      svg.classList.add("is-wobbling");
      if (wobbleTimer) {
        window.clearTimeout(wobbleTimer);
      }
      wobbleTimer = window.setTimeout(function () {
        svg.classList.remove("is-wobbling");
        wobbleTimer = null;
      }, 420);
      svg.addEventListener(
        "animationend",
        function () {
          svg.classList.remove("is-wobbling");
        },
        { once: true }
      );

      spawnBurstBubbles();

      var tagRemoved = false;
      function removeTag() {
        if (tagRemoved) return;
        tagRemoved = true;
        tag.remove();
      }
      tag.addEventListener("animationend", removeTag, { once: true });
      activeTagTimer = window.setTimeout(removeTag, 1150);
    });
  }

  function wireBriefBuilder() {
    var rootEl = document.querySelector("[data-brief-builder]");
    if (!rootEl) return;

    var toggleBtn = rootEl.querySelector("[data-brief-toggle]");
    var panel = document.getElementById("brief-panel");
    var outputEl = rootEl.querySelector("[data-brief-output]");
    var copyBtn = rootEl.querySelector("[data-brief-copy]");
    var statusEl = rootEl.querySelector("[data-brief-status]");
    var estimateEl = rootEl.querySelector("[data-brief-estimate]");
    var resetBtn = rootEl.querySelector("[data-brief-reset]");
    var notesEl = rootEl.querySelector("[data-brief-notes]");
    var inputs = rootEl.querySelectorAll("input");
    var STORAGE_KEY = "troxlabs-brief-v1";

    if (!toggleBtn || !panel || !outputEl) return;

    var copyTimer = null;

    toggleBtn.setAttribute("aria-expanded", "false");
    panel.hidden = true;

    toggleBtn.addEventListener("click", function () {
      var expanded = toggleBtn.getAttribute("aria-expanded") === "true";
      toggleBtn.setAttribute("aria-expanded", expanded ? "false" : "true");
      panel.hidden = expanded;
    });

    function openBriefPanel(focusNotes) {
      toggleBtn.setAttribute("aria-expanded", "true");
      panel.hidden = false;
      var top = rootEl.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - 92;
      smoothScrollToY(top);
      if (focusNotes && notesEl) {
        window.setTimeout(function () {
          try {
            notesEl.focus({ preventScroll: true });
          } catch (_err) {
            notesEl.focus();
          }
        }, 280);
      }
    }

    function getCheckedInput(name) {
      return rootEl.querySelector('input[name="' + name + '"]:checked');
    }

    function getCheckedValue(name, fallback) {
      var checked = getCheckedInput(name);
      return checked ? checked.value : fallback;
    }

    function syncSelectedClasses() {
      var labels = rootEl.querySelectorAll(".brief-choice, .brief-check");
      for (var i = 0; i < labels.length; i += 1) {
        var input = labels[i].querySelector("input");
        labels[i].classList.toggle("is-selected", Boolean(input && input.checked));
      }
    }

    function saveState() {
      try {
        var checkedAddons = [];
        var nodes = rootEl.querySelectorAll('input[name="brief-addon"]:checked');
        for (var i = 0; i < nodes.length; i += 1) {
          checkedAddons.push(nodes[i].value);
        }
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            service: getCheckedValue("brief-service", "Port / Bugfix ($20)"),
            version: getCheckedValue("brief-version", "Paper 26.3"),
            pace: getCheckedValue("brief-pace", "Standard 48-72h"),
            addons: checkedAddons,
            notes: notesEl ? notesEl.value : ""
          })
        );
      } catch (_err) {}
    }

    function restoreState() {
      try {
        var raw = window.sessionStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        var data = JSON.parse(raw);
        if (!data || typeof data !== "object") return;
        var i;
        if (data.service) {
          var sNodes = rootEl.querySelectorAll('input[name="brief-service"]');
          for (i = 0; i < sNodes.length; i += 1) {
            if (sNodes[i].value === data.service) sNodes[i].checked = true;
          }
        }
        if (data.version) {
          var vNodes = rootEl.querySelectorAll('input[name="brief-version"]');
          for (i = 0; i < vNodes.length; i += 1) {
            if (vNodes[i].value === data.version) vNodes[i].checked = true;
          }
        }
        if (data.pace) {
          var pNodes = rootEl.querySelectorAll('input[name="brief-pace"]');
          for (i = 0; i < pNodes.length; i += 1) {
            if (pNodes[i].value === data.pace) pNodes[i].checked = true;
          }
        }
        if (Array.isArray(data.addons)) {
          var aNodes = rootEl.querySelectorAll('input[name="brief-addon"]');
          for (i = 0; i < aNodes.length; i += 1) {
            aNodes[i].checked = data.addons.indexOf(aNodes[i].value) !== -1;
          }
        }
        if (notesEl && typeof data.notes === "string") {
          notesEl.value = data.notes;
        }
      } catch (_err) {}
    }

    function buildBriefText(skipSave) {
      var serviceInput = getCheckedInput("brief-service");
      var paceInput = getCheckedInput("brief-pace");
      var service = serviceInput ? serviceInput.value : "Port / Bugfix ($20)";
      var version = getCheckedValue("brief-version", "Paper 26.3");
      var pace = paceInput ? paceInput.value : "Standard 48-72h";
      var basePrice = serviceInput ? (Number(serviceInput.getAttribute("data-base-price")) || 20) : 20;
      var isPlus = Boolean(serviceInput && serviceInput.getAttribute("data-plus") === "true");
      var paceDiscount = paceInput ? (Number(paceInput.getAttribute("data-discount")) || 0) : 0;
      var finalPrice = Math.round(basePrice * (1 - paceDiscount / 100) * 100) / 100;
      var priceStr = "$" + (Number.isInteger(finalPrice) ? String(finalPrice) : finalPrice.toFixed(2)) + (isPlus ? "+" : "");
      var totalPct = paceDiscount > 0 ? 28 : 20;
      var discountLabel = paceDiscount > 0 ? "20% sitewide + 10% +3d pace" : "20% sitewide";
      var addonNodes = rootEl.querySelectorAll('input[name="brief-addon"]:checked');
      var addons = [];
      for (var i = 0; i < addonNodes.length; i += 1) {
        addons.push(addonNodes[i].value);
      }
      var addonText = addons.length > 0 ? addons.join(", ") : "None";
      var notes = notesEl ? notesEl.value.trim().replace(/\s+/g, " ") : "";

      syncSelectedClasses();

      if (estimateEl) {
        estimateEl.textContent = priceStr + " (-" + totalPct + "%)";
      }

      var lines = [
        "TroxLabs Commission Brief",
        "Service: " + service,
        "Target: " + version,
        "Add-ons: " + addonText,
        "Pace: " + pace,
        "Estimate: " + priceStr + " (" + discountLabel + ")",
        "Repo / Idea: " + (notes || "[link or 1-2 lines]")
      ];
      outputEl.textContent = lines.join("\n");

      if (!skipSave) {
        saveState();
      }
    }

    for (var j = 0; j < inputs.length; j += 1) {
      inputs[j].addEventListener("change", function () {
        buildBriefText(false);
      });
    }

    if (notesEl) {
      notesEl.addEventListener("input", function () {
        buildBriefText(false);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        var i;
        var sNodes = rootEl.querySelectorAll('input[name="brief-service"]');
        for (i = 0; i < sNodes.length; i += 1) sNodes[i].checked = i === 0;
        var vNodes = rootEl.querySelectorAll('input[name="brief-version"]');
        for (i = 0; i < vNodes.length; i += 1) vNodes[i].checked = i === 0;
        var pNodes = rootEl.querySelectorAll('input[name="brief-pace"]');
        for (i = 0; i < pNodes.length; i += 1) pNodes[i].checked = i === 0;
        var aNodes = rootEl.querySelectorAll('input[name="brief-addon"]');
        for (i = 0; i < aNodes.length; i += 1) aNodes[i].checked = false;
        if (notesEl) notesEl.value = "";
        try {
          window.sessionStorage.removeItem(STORAGE_KEY);
        } catch (_err) {}
        buildBriefText(true);
        if (statusEl) {
          statusEl.textContent = "Brief reset";
        }
      });
    }

    var openLinks = document.querySelectorAll("[data-brief-open]");
    for (var k = 0; k < openLinks.length; k += 1) {
      openLinks[k].addEventListener("click", function (ev) {
        ev.preventDefault();
        openBriefPanel(false);
      });
    }

    var presetBtns = document.querySelectorAll("[data-brief-preset]");
    for (var m = 0; m < presetBtns.length; m += 1) {
      presetBtns[m].addEventListener("click", function (ev) {
        var preset = ev.currentTarget.getAttribute("data-brief-preset");
        var sNodes = rootEl.querySelectorAll('input[name="brief-service"]');
        var aNodes = rootEl.querySelectorAll('input[name="brief-addon"]');
        var i;
        for (i = 0; i < sNodes.length; i += 1) {
          if (preset === "port") {
            sNodes[i].checked = sNodes[i].value.indexOf("Port") !== -1;
          } else {
            sNodes[i].checked = sNodes[i].value.indexOf("Small Custom") !== -1;
          }
        }
        for (i = 0; i < aNodes.length; i += 1) {
          if (preset === "port" && aNodes[i].value === "10-min repo check") {
            aNodes[i].checked = true;
          } else if (preset === "custom" && aNodes[i].value === "Clean YAML/HEX config") {
            aNodes[i].checked = true;
          }
        }
        buildBriefText(false);
        openBriefPanel(true);
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var text = outputEl.textContent || "";

        function handleResult(ok) {
          if (copyTimer) {
            window.clearTimeout(copyTimer);
            copyTimer = null;
          }
          if (ok) {
            copyBtn.textContent = "Copied";
            if (statusEl) {
              statusEl.textContent = "Copied brief to clipboard";
            }
            copyTimer = window.setTimeout(function () {
              copyBtn.textContent = "Copy brief";
              copyTimer = null;
            }, 2000);
          } else {
            if (statusEl) {
              statusEl.textContent = "Copy failed - select text above";
            }
          }
        }

        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(
            function () {
              handleResult(true);
            },
            function () {
              handleResult(fallbackCopy(text));
            }
          );
          return;
        }
        handleResult(fallbackCopy(text));
      });
    }

    restoreState();
    buildBriefText(true);
  }

  wireCopyButtons();
  wireBriefBuilder();
  wireFaqAccordion();
  wireImageFallbacks();
  wireWorkLightbox();
  wireDeliveryRoadmap();
  wireScrollCues();
  wireSmoothScroll();
  wireNavScrollSpy();
  wireHeroPotion();
})();
