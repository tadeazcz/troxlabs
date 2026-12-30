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
    var autoTimer = null;
    var dwellRaf = null;
    var dwellStart = 0;
    var dwellDuration = DWELL_MS[0];
    var anchors = [0, 0, 0, 0];

    function isMobile() {
      return mobileQuery.matches;
    }

    function isReduced() {
      return reducedQuery.matches;
    }

    function syncCartPosition() {
      if (!anchors.length) return;
      if (isMobile()) {
        cart.style.left = "";
        cart.style.transform = "translateY(" + (anchors[activeIndex] - 30) + "px)";
      } else {
        cart.style.transform = "";
        cart.style.left = anchors[activeIndex] + "px";
      }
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

    function goToStation(nextIndex, isManual) {
      activeIndex = ((nextIndex % STOP_COUNT) + STOP_COUNT) % STOP_COUNT;

      for (var i = 0; i < STOP_COUNT; i += 1) {
        buttons[i].setAttribute("aria-selected", i === activeIndex ? "true" : "false");
        if (ticks[i]) {
          ticks[i].setAttribute("data-reached", i <= activeIndex ? "true" : "false");
          ticks[i].setAttribute("data-active", i === activeIndex ? "true" : "false");
        }
        if (cargos[i]) {
          cargos[i].setAttribute("data-active", i === activeIndex ? "true" : "false");
        }
      }

      if (dwellBar) {
        dwellBar.setAttribute("data-accent", activeIndex === 2 ? "true" : "false");
      }

      syncCartPosition();
      updateStatus();

      if (!isReduced() && !isUserPaused && !isHoveredOrFocused) {
        scheduleNext(isManual ? MANUAL_DWELL_MS : DWELL_MS[activeIndex]);
      } else {
        stopTimer();
      }
    }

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
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(computeAnchors);
      ro.observe(stationsWrap);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(computeAnchors);
    }

    computeAnchors();
    goToStation(isReduced() ? 2 : 0, false);
  }

  function wireScrollCues() {
    var progressEl = document.querySelector("[data-scroll-progress]");
    var cueEl = document.querySelector("[data-scroll-cue]");
    if (!progressEl && !cueEl) return;

    var rafId = null;

    function update() {
      rafId = null;
      var y = window.scrollY || window.pageYOffset || 0;
      if (progressEl) {
        var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;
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

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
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
    var notesEl = rootEl.querySelector("[data-brief-notes]");
    var inputs = rootEl.querySelectorAll("input");

    if (!toggleBtn || !panel || !outputEl) return;

    var copyTimer = null;

    toggleBtn.setAttribute("aria-expanded", "false");
    panel.hidden = true;

    toggleBtn.addEventListener("click", function () {
      var expanded = toggleBtn.getAttribute("aria-expanded") === "true";
      toggleBtn.setAttribute("aria-expanded", expanded ? "false" : "true");
      panel.hidden = expanded;
    });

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

    function buildBriefText() {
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
      var discountLabel = paceDiscount > 0 ? "20% sitewide + 10% +3d pace" : "20% sitewide";
      var addonNodes = rootEl.querySelectorAll('input[name="brief-addon"]:checked');
      var addons = [];
      for (var i = 0; i < addonNodes.length; i += 1) {
        addons.push(addonNodes[i].value);
      }
      var addonText = addons.length > 0 ? addons.join(", ") : "None";
      var notes = notesEl ? notesEl.value.trim().replace(/\s+/g, " ") : "";

      syncSelectedClasses();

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
    }

    for (var j = 0; j < inputs.length; j += 1) {
      inputs[j].addEventListener("change", buildBriefText);
    }

    if (notesEl) {
      notesEl.addEventListener("input", buildBriefText);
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

    buildBriefText();
  }

  wireCopyButtons();
  wireBriefBuilder();
  wireFaqAccordion();
  wireImageFallbacks();
  wireDeliveryRoadmap();
  wireScrollCues();
  wireHeroPotion();
})();
