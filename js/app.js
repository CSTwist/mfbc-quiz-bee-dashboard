import { TEAM_MEMBERS } from "./config.js";
import { DAYS, TASKS } from "./tasks-data.js";
import {
  loadLocalProgress,
  fetchRemoteProgress,
  updateTaskProgress,
  subscribeToProgress
} from "./sync.js";
import { renderMarkdown } from "./markdown.js";

const THEME_KEY = "keswick26_theme";
const FONT_SIZE_KEY = "keswick26_guide_font_px";

function detectInitialBlitzDay() {
  const now = new Date();
  if (now.getFullYear() === 2026 && now.getMonth() === 11) {
    const dayOfMonth = now.getDate();
    if (dayOfMonth >= 22 && dayOfMonth <= 26) {
      return dayOfMonth - 21;
    }
  }
  return 1;
}

function getSavedTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  return ["light", "sepia", "dark"].includes(saved) ? saved : "light";
}

function getSavedFontSize() {
  const n = Number(localStorage.getItem(FONT_SIZE_KEY));
  return Number.isFinite(n) && n >= 14.5 && n <= 20 ? n : 16.5;
}

// App State
const state = {
  activeView: "tracker",
  selectedMember: TEAM_MEMBERS[0].name,
  selectedDay: detectInitialBlitzDay(),
  hideCompleted: false,
  theme: getSavedTheme(),
  guideFontSize: getSavedFontSize(),
  guideCache: new Map(),
  progress: loadLocalProgress()
};

// DOM Elements
const els = {
  toastBanner: document.getElementById("toast-banner"),

  viewTabs: document.querySelectorAll(".view-tab"),
  themeSwitcher: document.getElementById("theme-switcher"),
  viewTracker: document.getElementById("view-tracker"),
  viewGuides: document.getElementById("view-guides"),

  sidebarMemberList: document.getElementById("sidebar-member-list"),

  memberBannerName: document.getElementById("member-banner-name"),
  memberBannerRole: document.getElementById("member-banner-role"),
  memberDeepStudy: document.getElementById("member-deep-study"),
  memberSecondaryReview: document.getElementById("member-secondary-review"),
  memberBannerPct: document.getElementById("member-banner-pct"),

  dayIndicators: document.getElementById("day-indicators"),
  prevDayBtn: document.getElementById("prev-day-btn"),
  nextDayBtn: document.getElementById("next-day-btn"),
  hideCompletedToggle: document.getElementById("hide-completed-toggle"),
  dayCarouselTrack: document.getElementById("day-carousel-track"),

  guideTitleHeading: document.getElementById("guide-title-heading"),
  fontDecBtn: document.getElementById("font-dec-btn"),
  fontIncBtn: document.getElementById("font-inc-btn"),
  downloadPdfBtn: document.getElementById("download-pdf-btn"),
  printGuideBtn: document.getElementById("print-guide-btn"),
  guideToc: document.getElementById("guide-toc"),
  guideArticle: document.getElementById("guide-article"),
  backToTopBtn: document.getElementById("back-to-top-btn")
};

let toastTimer = null;
let scrollRaf = null;
let resizeRaf = null;
let programmaticTargetDay = null;
let programmaticScrollTimer = null;

function showToast(message, type = "info") {
  clearTimeout(toastTimer);
  els.toastBanner.textContent = message;
  els.toastBanner.className = `status-banner ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
  els.toastBanner.hidden = false;
  toastTimer = setTimeout(() => {
    els.toastBanner.hidden = true;
  }, 3200);
}

function formatStampTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}

function getMemberObj(name) {
  return TEAM_MEMBERS.find((m) => m.name === name) || TEAM_MEMBERS[0];
}

function taskAppliesToMember(task, memberName) {
  return task.owners.includes("All") || task.owners.includes(memberName);
}

function isTaskDone(taskId) {
  return Boolean(state.progress.tasks && state.progress.tasks[taskId] && state.progress.tasks[taskId].done);
}

/* =========================================================
   THEME & READER FONT SIZE
   ========================================================= */

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  els.themeSwitcher.querySelectorAll("[data-theme-opt]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.themeOpt === theme));
  });
}

function applyGuideFontSize(px) {
  const clamped = Math.max(14.5, Math.min(20, Number(px) || 16.5));
  state.guideFontSize = clamped;
  document.documentElement.style.setProperty("--guide-font-size", `${clamped}px`);
  localStorage.setItem(FONT_SIZE_KEY, String(clamped));
  els.fontDecBtn.disabled = clamped <= 14.5;
  els.fontIncBtn.disabled = clamped >= 20;
}

/* =========================================================
   RENDER: MINIMAL SIDEBAR (NAMES ONLY) & IDENTITY STRIP
   ========================================================= */

function renderSidebar() {
  els.sidebarMemberList.innerHTML = TEAM_MEMBERS.map((m) => {
    const isSelected = state.selectedMember === m.name;
    return `
      <button
        type="button"
        class="sidebar-member-btn"
        data-select-member="${m.name}"
        aria-current="${isSelected ? "true" : "false"}"
      >${m.name}</button>
    `;
  }).join("");
}

function renderMemberBanner() {
  const m = getMemberObj(state.selectedMember);
  const memberTasks = TASKS.filter((t) => taskAppliesToMember(t, m.name));
  const doneCount = memberTasks.filter((t) => isTaskDone(t.id)).length;
  const pct = memberTasks.length > 0 ? Math.round((doneCount / memberTasks.length) * 100) : 0;

  els.memberBannerName.textContent = m.name;
  els.memberBannerRole.textContent = m.focusLabel;
  els.memberDeepStudy.textContent = m.deepStudy;
  els.memberSecondaryReview.textContent = m.secondaryReview;
  els.memberBannerPct.textContent = `${pct}% (${doneCount}/${memberTasks.length})`;
}

/* =========================================================
   RENDER: 5-DAY STEPPER & HORIZONTAL CAROUSEL (IN-PLACE PATCHING)
   ========================================================= */

function updateCarouselControls() {
  els.dayIndicators.innerHTML = DAYS.map((d) => {
    const selected = state.selectedDay === d.day;
    const dayTasks = TASKS.filter((t) => t.day === d.day && taskAppliesToMember(t, state.selectedMember));
    const done = dayTasks.filter((t) => isTaskDone(t.id)).length;
    const complete = dayTasks.length > 0 && done === dayTasks.length;
    const shortDate = d.dateLabel.split(", ")[1];

    return `
      <button
        type="button"
        role="tab"
        class="day-step-btn"
        aria-selected="${selected}"
        data-jump-day="${d.day}"
      >
        <span>Day ${d.day}</span>
        <span class="day-step-date">${shortDate}</span>
        ${complete ? '<span class="day-step-check" aria-label="completed">✓</span>' : ""}
      </button>
    `;
  }).join("");

  els.prevDayBtn.disabled = state.selectedDay <= 1;
  els.nextDayBtn.disabled = state.selectedDay >= DAYS.length;
}

function syncCarouselHeight() {
  if (state.activeView !== "tracker") return;
  const track = els.dayCarouselTrack;
  track.style.height = "";

  const slides = [...track.querySelectorAll(".day-slide")];
  let activeCard = null;
  for (const slide of slides) {
    const isActive = Number(slide.dataset.daySlide) === state.selectedDay;
    slide.classList.toggle("is-active", isActive);
    if (isActive) {
      activeCard = slide.querySelector(".day-card");
    }
  }

  if (activeCard) {
    const capHeight = Math.ceil(activeCard.offsetHeight) + 12;
    track.style.setProperty("--active-slide-h", `${capHeight}px`);
  }
}

function scrollToDay(dayNum, behavior = "smooth") {
  const clamped = Math.max(1, Math.min(DAYS.length, Number(dayNum) || 1));
  state.selectedDay = clamped;
  const track = els.dayCarouselTrack;
  const firstSlide = track.querySelector(".day-slide");
  const slide = track.querySelector(`[data-day-slide="${clamped}"]`);

  clearTimeout(programmaticScrollTimer);
  if (behavior === "smooth") {
    programmaticTargetDay = clamped;
    programmaticScrollTimer = setTimeout(() => {
      programmaticTargetDay = null;
    }, 550);
  } else {
    programmaticTargetDay = null;
  }

  if (slide && firstSlide) {
    const targetLeft = slide.offsetLeft - firstSlide.offsetLeft;
    track.scrollTo({
      left: targetLeft,
      behavior
    });
  }
  updateCarouselControls();
  syncCarouselHeight();
}

function renderDayCarousel(preserveScrollInstant = true) {
  els.dayCarouselTrack.innerHTML = DAYS.map((dayObj) => {
    const dayTasks = TASKS.filter(
      (t) => t.day === dayObj.day && taskAppliesToMember(t, state.selectedMember)
    );
    const doneCount = dayTasks.filter((t) => isTaskDone(t.id)).length;
    const isComplete = dayTasks.length > 0 && doneCount === dayTasks.length;
    const allHiddenByFilter = state.hideCompleted && isComplete;

    const tasksHtml = dayTasks.map((task) => {
      const entry = state.progress.tasks ? state.progress.tasks[task.id] : null;
      const done = Boolean(entry && entry.done);
      const hiddenAttr = state.hideCompleted && done ? "hidden" : "";

      let scopeClass = "team";
      let scopeText = "All Team";
      if (task.owners.length === 1 && task.owners[0] === state.selectedMember) {
        scopeClass = "personal";
        scopeText = "Personal";
      } else if (!task.owners.includes("All")) {
        scopeClass = "partner";
        scopeText = `Partner: ${task.owners.join(" + ")}`;
      }

      const stampText = done && entry && entry.at ? `✓ ${formatStampTime(entry.at)}` : "";
      const categoryHtml = task.category && task.category !== task.timeBlock
        ? `<span aria-hidden="true">·</span><span>${task.category}</span>`
        : "";

      return `
        <li class="task-item ${done ? "done" : ""}" data-task-row="${task.id}" ${hiddenAttr}>
          <label class="task-label">
            <span class="checkbox-wrap">
              <input
                type="checkbox"
                class="task-checkbox"
                data-task-id="${task.id}"
                ${done ? "checked" : ""}
              >
              <span class="checkbox-box" aria-hidden="true">
                <svg class="checkbox-svg" viewBox="0 0 24 24">
                  <polyline points="4 12 9.5 17.5 20 6.5"></polyline>
                </svg>
              </span>
            </span>
            <div class="task-body">
              <div class="task-title">${task.title}</div>
              <p class="task-detail">${task.detail}</p>
              <div class="task-meta-line">
                <span class="meta-left">
                  <span class="scope-dot ${scopeClass}" aria-hidden="true"></span>
                  <span class="meta-scope">${scopeText}</span>
                  <span aria-hidden="true">·</span>
                  <span>${task.timeBlock}</span>
                  ${categoryHtml}
                </span>
                <span class="task-done-stamp" data-task-stamp="${task.id}">${stampText}</span>
              </div>
            </div>
          </label>
        </li>
      `;
    }).join("");

    const nextActionHtml = dayObj.day < DAYS.length
      ? `<button type="button" class="btn btn-primary btn-sm" data-next-day-jump="${dayObj.day + 1}">Continue to Day ${dayObj.day + 1} →</button>`
      : `<span class="muted-text">Ready for Cabatuan — Go MFBC!</span>`;

    return `
      <div class="day-slide" data-day-slide="${dayObj.day}">
        <section class="day-card" aria-labelledby="day-heading-${dayObj.day}">
          <div class="day-header">
            <div>
              <span class="day-kicker">Day ${dayObj.day} · ${dayObj.dateLabel}</span>
              <h3 id="day-heading-${dayObj.day}" class="day-title">${dayObj.title}</h3>
              <p class="muted-text">${dayObj.subtitle}</p>
            </div>
            <span class="day-pill ${isComplete ? "complete" : ""}" data-day-pill="${dayObj.day}">
              ${doneCount} / ${dayTasks.length} done
            </span>
          </div>

          <ul class="task-list">${tasksHtml}</ul>

          <div class="day-empty-hidden" data-day-hidden-msg="${dayObj.day}" ${allHiddenByFilter ? "" : "hidden"}>
            All tasks for Day ${dayObj.day} are completed and hidden. Uncheck "Hide completed" to review them.
          </div>

          <div class="day-complete-banner" data-day-complete="${dayObj.day}" ${isComplete ? "" : "hidden"}>
            <span class="day-complete-text">✓ Day ${dayObj.day} complete!</span>
            ${nextActionHtml}
          </div>
        </section>
      </div>
    `;
  }).join("");

  updateCarouselControls();
  if (preserveScrollInstant) {
    requestAnimationFrame(() => scrollToDay(state.selectedDay, "auto"));
  } else {
    requestAnimationFrame(() => syncCarouselHeight());
  }
}

/**
 * Patches a single task row & related day/member counters in-place
 * WITHOUT rebuilding carousel HTML (preserves focus, scroll & spring animations!).
 */
function syncTaskRowInPlace(taskId) {
  const entry = state.progress.tasks ? state.progress.tasks[taskId] : null;
  const done = Boolean(entry && entry.done);

  const row = els.dayCarouselTrack.querySelector(`[data-task-row="${taskId}"]`);
  if (row) {
    row.classList.toggle("done", done);
    row.hidden = state.hideCompleted && done;
    const cb = row.querySelector(".task-checkbox");
    if (cb && cb.checked !== done) cb.checked = done;
    const stamp = row.querySelector(`[data-task-stamp="${taskId}"]`);
    if (stamp) {
      stamp.textContent = done && entry && entry.at ? `✓ ${formatStampTime(entry.at)}` : "";
    }
  }

  refreshDynamicCounters();
}

function refreshDynamicCounters() {
  renderMemberBanner();
  updateCarouselControls();

  for (const dayObj of DAYS) {
    const dayTasks = TASKS.filter(
      (t) => t.day === dayObj.day && taskAppliesToMember(t, state.selectedMember)
    );
    const doneCount = dayTasks.filter((t) => isTaskDone(t.id)).length;
    const isComplete = dayTasks.length > 0 && doneCount === dayTasks.length;

    const pill = els.dayCarouselTrack.querySelector(`[data-day-pill="${dayObj.day}"]`);
    if (pill) {
      pill.textContent = `${doneCount} / ${dayTasks.length} done`;
      pill.classList.toggle("complete", isComplete);
    }

    const banner = els.dayCarouselTrack.querySelector(`[data-day-complete="${dayObj.day}"]`);
    if (banner) banner.hidden = !isComplete;

    const hiddenMsg = els.dayCarouselTrack.querySelector(`[data-day-hidden-msg="${dayObj.day}"]`);
    if (hiddenMsg) hiddenMsg.hidden = !(state.hideCompleted && isComplete);
  }
  syncCarouselHeight();
}

function applyHideCompletedInPlace() {
  const rows = els.dayCarouselTrack.querySelectorAll("[data-task-row]");
  rows.forEach((row) => {
    const id = row.dataset.taskRow;
    row.hidden = state.hideCompleted && isTaskDone(id);
  });
  refreshDynamicCounters();
}

function handleCarouselScroll() {
  if (scrollRaf) cancelAnimationFrame(scrollRaf);
  scrollRaf = requestAnimationFrame(() => {
    const track = els.dayCarouselTrack;
    const slides = [...track.querySelectorAll(".day-slide")];
    if (slides.length === 0) return;

    const trackLeft = track.getBoundingClientRect().left;
    let closestDay = state.selectedDay;
    let minDist = Infinity;

    for (const slide of slides) {
      const dist = Math.abs(slide.getBoundingClientRect().left - trackLeft);
      if (dist < minDist) {
        minDist = dist;
        closestDay = Number(slide.dataset.daySlide);
      }
    }

    if (programmaticTargetDay !== null) {
      if (closestDay === programmaticTargetDay) {
        programmaticTargetDay = null;
        clearTimeout(programmaticScrollTimer);
      }
      return;
    }

    if (closestDay !== state.selectedDay) {
      state.selectedDay = closestDay;
      updateCarouselControls();
      syncCarouselHeight();
    }
  });
}

function renderAll() {
  renderSidebar();
  renderMemberBanner();
  renderDayCarousel(true);
}

/* =========================================================
   RENDER: EDITORIAL STUDY GUIDE + TOC
   ========================================================= */

function buildGuideToc() {
  const headings = [...els.guideArticle.querySelectorAll("h2[id]")];
  els.guideToc.innerHTML = headings.map((h) => {
    const label = h.textContent.replace(/^\d+\.\s*/, "").trim();
    return `<button type="button" class="toc-chip" data-toc-target="${h.id}">${label}</button>`;
  }).join("");
}

async function loadSelectedGuide() {
  const member = getMemberObj(state.selectedMember);
  els.guideTitleHeading.textContent = `${member.name}'s KJV Study Guide — ${member.focusLabel}`;
  els.downloadPdfBtn.href = member.pdfPath;
  els.downloadPdfBtn.setAttribute("download", member.pdfPath.split("/").pop());

  if (state.guideCache.has(member.name)) {
    els.guideArticle.innerHTML = state.guideCache.get(member.name);
    buildGuideToc();
    return;
  }

  els.guideToc.innerHTML = "";
  els.guideArticle.innerHTML = `<p class="muted-text">Loading ${member.name}'s KJV study guide…</p>`;
  try {
    const res = await fetch(member.guidePath);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const md = await res.text();
    const html = renderMarkdown(md);
    state.guideCache.set(member.name, html);
    els.guideArticle.innerHTML = html;
    buildGuideToc();
  } catch (err) {
    els.guideArticle.innerHTML = `
      <p><strong>Could not load ${member.name}'s study guide.</strong></p>
      <p class="muted-text">If opening directly from disk (<code>file://</code>), serve this folder locally (<code>npx serve .</code> or <code>python -m http.server 8000</code>) or view on GitHub Pages. (${err.message})</p>
    `;
  }
}

/* =========================================================
   NAVIGATION & SUPABASE REALTIME HANDLERS
   ========================================================= */

function switchView(viewName) {
  state.activeView = viewName;
  els.viewTabs.forEach((tab) => {
    const active = tab.dataset.view === viewName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  els.viewTracker.hidden = viewName !== "tracker";
  els.viewGuides.hidden = viewName !== "guides";
  els.backToTopBtn.hidden = viewName !== "guides" || window.scrollY <= 360;

  if (viewName === "guides") {
    loadSelectedGuide();
  } else {
    requestAnimationFrame(() => scrollToDay(state.selectedDay, "auto"));
  }
}

function selectMember(memberName) {
  state.selectedMember = memberName;
  renderAll();
  if (state.activeView === "guides") {
    loadSelectedGuide();
  }
}

async function syncInitialProgress() {
  const result = await fetchRemoteProgress();
  state.progress = result.state;
  // Patch all rendered rows in-place without jarring rebuild
  for (const t of TASKS) {
    syncTaskRowInPlace(t.id);
  }
}

async function handleTaskToggle(taskId, checked) {
  const result = await updateTaskProgress(taskId, checked);
  state.progress = result.state;
  syncTaskRowInPlace(taskId);

  if (!result.ok) {
    showToast(result.error, "error");
  }
}

function bindEvents() {
  // Theme switcher
  els.themeSwitcher.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-theme-opt]");
    if (!btn) return;
    applyTheme(btn.dataset.themeOpt);
  });

  // Left sidebar names
  els.sidebarMemberList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-member]");
    if (!btn) return;
    selectMember(btn.dataset.selectMember);
  });

  // View tabs
  els.viewTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  // Carousel chevrons & day stepper
  els.prevDayBtn.addEventListener("click", () => scrollToDay(state.selectedDay - 1, "smooth"));
  els.nextDayBtn.addEventListener("click", () => scrollToDay(state.selectedDay + 1, "smooth"));

  els.dayIndicators.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-jump-day]");
    if (!btn) return;
    scrollToDay(Number(btn.dataset.jumpDay), "smooth");
  });

  // "Continue to Day X+1" inside celebration banner
  els.dayCarouselTrack.addEventListener("click", (e) => {
    const nextBtn = e.target.closest("[data-next-day-jump]");
    if (!nextBtn) return;
    scrollToDay(Number(nextBtn.dataset.nextDayJump), "smooth");
  });

  els.dayCarouselTrack.addEventListener("scroll", handleCarouselScroll, { passive: true });

  els.hideCompletedToggle.addEventListener("change", () => {
    state.hideCompleted = els.hideCompletedToggle.checked;
    applyHideCompletedInPlace();
  });

  els.dayCarouselTrack.addEventListener("change", (e) => {
    const cb = e.target.closest(".task-checkbox");
    if (!cb) return;
    handleTaskToggle(cb.dataset.taskId, cb.checked);
  });

  // Study guide controls: font size, print, ToC
  els.fontDecBtn.addEventListener("click", () => applyGuideFontSize(state.guideFontSize - 1));
  els.fontIncBtn.addEventListener("click", () => applyGuideFontSize(state.guideFontSize + 1));
  els.printGuideBtn.addEventListener("click", () => window.print());

  els.guideToc.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-toc-target]");
    if (!btn) return;
    const target = document.getElementById(btn.dataset.tocTarget);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.backToTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener("scroll", () => {
    els.backToTopBtn.hidden = state.activeView !== "guides" || window.scrollY <= 360;
  }, { passive: true });

  window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => syncCarouselHeight());
  }, { passive: true });

  // Global keyboard shortcuts (when not typing in an input)
  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (state.activeView === "tracker") {
      if (e.key === "[" || e.key === "ArrowLeft") {
        e.preventDefault();
        scrollToDay(state.selectedDay - 1, "smooth");
      } else if (e.key === "]" || e.key === "ArrowRight") {
        e.preventDefault();
        scrollToDay(state.selectedDay + 1, "smooth");
      }
    }
  });
}

function init() {
  applyTheme(state.theme);
  applyGuideFontSize(state.guideFontSize);
  bindEvents();
  renderAll();
  syncInitialProgress();

  const unsubscribe = subscribeToProgress({
    onUpdate: (updatedState, row) => {
      state.progress = updatedState;
      if (row && row.task_id) {
        syncTaskRowInPlace(row.task_id);
      } else {
        for (const t of TASKS) syncTaskRowInPlace(t.id);
      }
    }
  });

  window.addEventListener("online", () => syncInitialProgress());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      syncInitialProgress();
    }
  });
  window.addEventListener("beforeunload", () => unsubscribe());
}

init();
