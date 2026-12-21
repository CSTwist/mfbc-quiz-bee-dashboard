import { TEAM_MEMBERS } from "./config.js";
import { DAYS, TASKS } from "./tasks-data.js";
import {
  loadLocalProgress,
  fetchRemoteProgress,
  updateTaskProgress,
  subscribeToProgress
} from "./sync.js";
import { renderMarkdown } from "./markdown.js";

function detectInitialBlitzDay() {
  const now = new Date();
  if (now.getFullYear() === 2026 && now.getMonth() === 11) {
    const dayOfMonth = now.getDate();
    if (dayOfMonth >= 21 && dayOfMonth <= 25) {
      return dayOfMonth - 20;
    }
  }
  return 1;
}

// App State
const state = {
  activeView: "tracker",
  selectedMember: TEAM_MEMBERS[0].name,
  selectedDay: detectInitialBlitzDay(),
  hideCompleted: false,
  guideCache: new Map(),
  progress: loadLocalProgress()
};

// DOM Elements
const els = {
  syncDot: document.getElementById("sync-dot"),
  syncStatusLabel: document.getElementById("sync-status-label"),
  toastBanner: document.getElementById("toast-banner"),

  viewTabs: document.querySelectorAll(".view-tab"),
  viewTracker: document.getElementById("view-tracker"),
  viewGuides: document.getElementById("view-guides"),

  sidebarMemberList: document.getElementById("sidebar-member-list"),

  memberBannerName: document.getElementById("member-banner-name"),
  memberBannerRole: document.getElementById("member-banner-role"),
  memberBannerParts: document.getElementById("member-banner-parts"),
  memberBannerPct: document.getElementById("member-banner-pct"),
  memberBannerAction: document.getElementById("member-banner-action"),

  dayIndicators: document.getElementById("day-indicators"),
  prevDayBtn: document.getElementById("prev-day-btn"),
  nextDayBtn: document.getElementById("next-day-btn"),
  hideCompletedToggle: document.getElementById("hide-completed-toggle"),
  dayCarouselTrack: document.getElementById("day-carousel-track"),

  guideTitleHeading: document.getElementById("guide-title-heading"),
  downloadPdfBtn: document.getElementById("download-pdf-btn"),
  guideSearchInput: document.getElementById("guide-search-input"),
  guideSearchStatus: document.getElementById("guide-search-status"),
  guideArticle: document.getElementById("guide-article"),
  printGuideBtn: document.getElementById("print-guide-btn")
};

let toastTimer = null;
let scrollRaf = null;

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

function updateSyncBadge(mode) {
  els.syncDot.className = "sync-dot";
  if (mode === "live") {
    els.syncDot.classList.add("live");
    els.syncStatusLabel.textContent = "Live";
  } else if (mode === "reconnecting") {
    els.syncDot.classList.add("reconnecting");
    els.syncStatusLabel.textContent = "Reconnecting…";
  } else {
    els.syncDot.classList.add("error");
    els.syncStatusLabel.textContent = "Offline";
  }
}

/* =========================================================
   RENDER: MINIMAL SIDEBAR (NAMES ONLY) & MEMBER BANNER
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
  els.memberBannerRole.textContent = `${m.role} · Stage: ${m.stageRole}`;
  els.memberBannerPct.textContent = `${pct}% (${doneCount}/${memberTasks.length} tasks)`;
  els.memberBannerParts.textContent = `Main: ${m.mainPart} · Backup: ${m.backupPart}`;
  els.memberBannerAction.textContent = state.activeView === "tracker"
    ? `Open ${m.name}'s Study Guide →`
    : `← Back to ${m.name}'s Daily Tasks`;
}

/* =========================================================
   RENDER: HORIZONTAL DAY CAROUSEL WITH CHEVRONS
   ========================================================= */

function updateCarouselControls() {
  els.dayIndicators.innerHTML = DAYS.map((d) => {
    const selected = state.selectedDay === d.day;
    const dayTasks = TASKS.filter((t) => t.day === d.day && taskAppliesToMember(t, state.selectedMember));
    const done = dayTasks.filter((t) => isTaskDone(t.id)).length;
    const complete = dayTasks.length > 0 && done === dayTasks.length;

    return `
      <button
        type="button"
        role="tab"
        class="day-dot-btn"
        aria-selected="${selected}"
        data-jump-day="${d.day}"
      >
        <span>Day ${d.day}</span>
        ${complete ? '<span class="day-dot-check" aria-label="completed">✓</span>' : ""}
      </button>
    `;
  }).join("");

  els.prevDayBtn.disabled = state.selectedDay <= 1;
  els.nextDayBtn.disabled = state.selectedDay >= DAYS.length;
}

function scrollToDay(dayNum, behavior = "smooth") {
  const clamped = Math.max(1, Math.min(DAYS.length, Number(dayNum) || 1));
  state.selectedDay = clamped;
  const slide = els.dayCarouselTrack.querySelector(`[data-day-slide="${clamped}"]`);
  if (slide) {
    els.dayCarouselTrack.scrollTo({
      left: slide.offsetLeft,
      behavior
    });
  }
  updateCarouselControls();
}

function renderDayCarousel(preserveScrollInstant = true) {
  els.dayCarouselTrack.innerHTML = DAYS.map((dayObj) => {
    const dayTasksAll = TASKS.filter(
      (t) => t.day === dayObj.day && taskAppliesToMember(t, state.selectedMember)
    );
    const dayTasksVisible = state.hideCompleted
      ? dayTasksAll.filter((t) => !isTaskDone(t.id))
      : dayTasksAll;

    const doneCount = dayTasksAll.filter((t) => isTaskDone(t.id)).length;
    const isComplete = dayTasksAll.length > 0 && doneCount === dayTasksAll.length;

    const tasksHtml = dayTasksVisible.map((task) => {
      const entry = state.progress.tasks ? state.progress.tasks[task.id] : null;
      const done = Boolean(entry && entry.done);

      let scopeTagHtml = `<span class="tag">All Team</span>`;
      if (task.owners.length === 1 && task.owners[0] === state.selectedMember) {
        scopeTagHtml = `<span class="tag tag-personal">${state.selectedMember}'s Task</span>`;
      } else if (!task.owners.includes("All")) {
        scopeTagHtml = `<span class="tag tag-partner">Partner: ${task.owners.join(" + ")}</span>`;
      }

      const stampHtml = done && entry && entry.at
        ? `<span class="tag tag-done-stamp">Done · ${formatStampTime(entry.at)}</span>`
        : "";

      return `
        <li class="task-item ${done ? "done" : ""}">
          <label class="task-label">
            <input
              type="checkbox"
              class="task-checkbox"
              data-task-id="${task.id}"
              ${done ? "checked" : ""}
            >
            <div class="task-body">
              <div class="task-title">${task.title}</div>
              <p class="task-detail">${task.detail}</p>
              <div class="task-meta">
                <span class="tag tag-time">${task.timeBlock}</span>
                ${scopeTagHtml}
                <span class="tag">${task.category}</span>
                ${stampHtml}
              </div>
            </div>
          </label>
        </li>
      `;
    }).join("");

    const bodyContent = dayTasksVisible.length > 0
      ? `<ul class="task-list">${tasksHtml}</ul>`
      : `<div class="empty-state">
           <p><strong>All tasks for Day ${dayObj.day} are done!</strong></p>
           <p>Uncheck "Hide completed" to review completed items, or use the chevron to view the next day.</p>
         </div>`;

    return `
      <div class="day-slide" data-day-slide="${dayObj.day}">
        <section class="day-card" aria-labelledby="day-heading-${dayObj.day}">
          <div class="day-header">
            <div>
              <span class="day-kicker">${state.selectedMember} · Day ${dayObj.day} (${dayObj.dateLabel})</span>
              <h3 id="day-heading-${dayObj.day}" class="day-title">${dayObj.title}</h3>
              <p class="muted-text">${dayObj.subtitle}</p>
            </div>
            <span class="day-pill ${isComplete ? "complete" : ""}">
              ${doneCount} / ${dayTasksAll.length} done
            </span>
          </div>
          ${bodyContent}
        </section>
      </div>
    `;
  }).join("");

  updateCarouselControls();
  if (preserveScrollInstant) {
    requestAnimationFrame(() => scrollToDay(state.selectedDay, "auto"));
  }
}

function handleCarouselScroll() {
  if (scrollRaf) cancelAnimationFrame(scrollRaf);
  scrollRaf = requestAnimationFrame(() => {
    const track = els.dayCarouselTrack;
    const slides = [...track.querySelectorAll(".day-slide")];
    if (slides.length === 0) return;

    const currentScroll = track.scrollLeft;
    let closestDay = state.selectedDay;
    let minDist = Infinity;

    for (const slide of slides) {
      const dist = Math.abs(slide.offsetLeft - currentScroll);
      if (dist < minDist) {
        minDist = dist;
        closestDay = Number(slide.dataset.daySlide);
      }
    }

    if (closestDay !== state.selectedDay) {
      state.selectedDay = closestDay;
      updateCarouselControls();
    }
  });
}

function renderAll() {
  renderSidebar();
  renderMemberBanner();
  renderDayCarousel(true);
}

/* =========================================================
   RENDER: STUDY GUIDE VIEW + PDF DOWNLOAD
   ========================================================= */

async function loadSelectedGuide() {
  const member = getMemberObj(state.selectedMember);
  els.guideTitleHeading.textContent = `${member.name}'s KJV Study Guide (${member.role})`;
  els.downloadPdfBtn.href = member.pdfPath;
  els.downloadPdfBtn.setAttribute("download", member.pdfPath.split("/").pop());
  els.guideSearchInput.value = "";
  els.guideSearchStatus.textContent = "";

  if (state.guideCache.has(member.name)) {
    els.guideArticle.innerHTML = state.guideCache.get(member.name);
    return;
  }

  els.guideArticle.innerHTML = `<p class="muted-text">Loading ${member.name}'s KJV study guide…</p>`;
  try {
    const res = await fetch(member.guidePath);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const md = await res.text();
    const html = renderMarkdown(md);
    state.guideCache.set(member.name, html);
    els.guideArticle.innerHTML = html;
  } catch (err) {
    els.guideArticle.innerHTML = `
      <p><strong>Could not load ${member.name}'s study guide.</strong></p>
      <p class="muted-text">If opening directly from disk (<code>file://</code>), serve this folder locally (<code>npx serve .</code> or <code>python -m http.server 8000</code>) or view on GitHub Pages. (${err.message})</p>
    `;
  }
}

function handleGuideSearch() {
  const query = els.guideSearchInput.value.trim().toLowerCase();
  const blocks = els.guideArticle.querySelectorAll("p, li, tr, h2, h3, blockquote");
  let hits = 0;
  let firstHit = null;

  blocks.forEach((el) => {
    el.classList.remove("search-hit");
    if (query && el.textContent.toLowerCase().includes(query)) {
      el.classList.add("search-hit");
      hits++;
      if (!firstHit) firstHit = el;
    }
  });

  if (!query) {
    els.guideSearchStatus.textContent = "";
  } else if (hits === 0) {
    els.guideSearchStatus.textContent = "No matches in this guide";
  } else {
    els.guideSearchStatus.textContent = `${hits} match${hits === 1 ? "" : "es"} highlighted`;
    if (firstHit) firstHit.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

/* =========================================================
   NAVIGATION & SUPABASE SYNC HANDLERS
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
  renderMemberBanner();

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
  if (!result.ok) {
    updateSyncBadge("offline");
  }
  renderAll();
}

async function handleTaskToggle(taskId, checked) {
  const result = await updateTaskProgress(taskId, checked);
  state.progress = result.state;
  if (!result.ok) {
    updateSyncBadge("offline");
    showToast(result.error, "error");
  }
  renderAll();
}

function bindEvents() {
  els.sidebarMemberList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-member]");
    if (!btn) return;
    selectMember(btn.dataset.selectMember);
  });

  els.viewTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  els.memberBannerAction.addEventListener("click", () => {
    switchView(state.activeView === "tracker" ? "guides" : "tracker");
  });

  els.prevDayBtn.addEventListener("click", () => scrollToDay(state.selectedDay - 1, "smooth"));
  els.nextDayBtn.addEventListener("click", () => scrollToDay(state.selectedDay + 1, "smooth"));

  els.dayIndicators.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-jump-day]");
    if (!btn) return;
    scrollToDay(Number(btn.dataset.jumpDay), "smooth");
  });

  els.dayCarouselTrack.addEventListener("scroll", handleCarouselScroll, { passive: true });
  els.dayCarouselTrack.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollToDay(state.selectedDay - 1, "smooth");
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollToDay(state.selectedDay + 1, "smooth");
    }
  });

  els.hideCompletedToggle.addEventListener("change", () => {
    state.hideCompleted = els.hideCompletedToggle.checked;
    renderDayCarousel(true);
  });

  els.dayCarouselTrack.addEventListener("change", (e) => {
    const cb = e.target.closest(".task-checkbox");
    if (!cb) return;
    handleTaskToggle(cb.dataset.taskId, cb.checked);
  });

  els.guideSearchInput.addEventListener("input", handleGuideSearch);
  els.printGuideBtn.addEventListener("click", () => window.print());
}

function init() {
  bindEvents();
  renderAll();
  syncInitialProgress();

  const unsubscribe = subscribeToProgress({
    onUpdate: (updatedState) => {
      state.progress = updatedState;
      renderAll();
    },
    onStatus: (mode) => {
      updateSyncBadge(mode);
    }
  });

  // Catch up silently if a phone wakes from sleep or reconnects to Wi-Fi
  window.addEventListener("online", () => syncInitialProgress());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      syncInitialProgress();
    }
  });
  window.addEventListener("beforeunload", () => unsubscribe());
}

init();
