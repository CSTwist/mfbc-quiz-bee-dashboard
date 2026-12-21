import {
  EVENT_CONFIG,
  TEAM_MEMBERS,
  ACTIVE_MEMBER_KEY
} from "./config.js";
import { DAYS, TASKS } from "./tasks-data.js";
import {
  getSyncConfig,
  saveSyncConfig,
  clearSyncToken,
  loadLocalProgress,
  fetchRemoteProgress,
  updateTaskProgress,
  isGitHubConfigured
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

const initialMember = localStorage.getItem(ACTIVE_MEMBER_KEY) || "Chak";

// App State
const state = {
  activeView: "tracker",
  signedInMember: initialMember,
  selectedMember: initialMember,
  selectedDay: detectInitialBlitzDay(),
  hideCompleted: false,
  guideCache: new Map(),
  progress: loadLocalProgress(),
  syncMode: "local",
  lastSyncAt: null
};

// DOM Elements
const els = {
  countdownBadge: document.getElementById("countdown-badge"),
  activeMemberSelect: document.getElementById("active-member-select"),
  openSyncBtn: document.getElementById("open-sync-btn"),
  refreshSyncBtn: document.getElementById("refresh-sync-btn"),
  syncDot: document.getElementById("sync-dot"),
  syncStatusLabel: document.getElementById("sync-status-label"),
  syncMetaText: document.getElementById("sync-meta-text"),
  toastBanner: document.getElementById("toast-banner"),

  navTabs: document.querySelectorAll(".nav-tab"),
  viewTracker: document.getElementById("view-tracker"),
  viewGuides: document.getElementById("view-guides"),

  overallPercent: document.getElementById("overall-percent"),
  overallCount: document.getElementById("overall-count"),
  overallProgressbar: document.getElementById("overall-progressbar"),
  overallProgressFill: document.getElementById("overall-progress-fill"),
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
  guideSearchInput: document.getElementById("guide-search-input"),
  guideSearchStatus: document.getElementById("guide-search-status"),
  guideArticle: document.getElementById("guide-article"),
  printGuideBtn: document.getElementById("print-guide-btn"),

  syncDialog: document.getElementById("sync-dialog"),
  syncForm: document.getElementById("sync-form"),
  syncOwner: document.getElementById("sync-owner"),
  syncRepo: document.getElementById("sync-repo"),
  syncIssue: document.getElementById("sync-issue"),
  syncToken: document.getElementById("sync-token"),
  toggleTokenBtn: document.getElementById("toggle-token-btn"),
  clearTokenBtn: document.getElementById("clear-token-btn"),
  closeSyncBtn: document.getElementById("close-sync-btn"),
  cancelSyncBtn: document.getElementById("cancel-sync-btn"),
  syncDialogFeedback: document.getElementById("sync-dialog-feedback")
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
  }, 3600);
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

function updateCountdown() {
  const target = Date.parse(EVENT_CONFIG.startDateISO);
  const diffMs = target - Date.now();
  if (diffMs <= 0) {
    els.countdownBadge.textContent = "Contest Week — Cabatuan!";
    return;
  }
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  els.countdownBadge.textContent = days > 0 ? `${days}d ${hours}h to Dec 26` : `${hours}h to Dec 26`;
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

function updateSyncBadge(mode, errorText = "") {
  state.syncMode = mode;
  els.syncDot.className = "sync-dot";

  if (errorText) {
    els.syncDot.classList.add("error");
    els.syncStatusLabel.textContent = "Sync Issue";
    els.syncMetaText.textContent = errorText;
    return;
  }

  if (mode === "github-rw") {
    els.syncDot.classList.add("synced");
    els.syncStatusLabel.textContent = "Synced (GitHub)";
    const stamp = state.lastSyncAt ? ` · ${formatStampTime(state.lastSyncAt)}` : "";
    els.syncMetaText.textContent = `GitHub Issue #${getSyncConfig().issueNumber}${stamp}`;
  } else if (mode === "github-ro") {
    els.syncDot.classList.add("readonly");
    els.syncStatusLabel.textContent = "Read-Only";
    els.syncMetaText.textContent = "GitHub read-only · Add Team Key to save";
  } else {
    els.syncStatusLabel.textContent = "Local Only";
    els.syncMetaText.textContent = "Local only · Click Team Sync to share";
  }
}

/* =========================================================
   RENDER: MINIMAL SIDEBAR (NAMES ONLY) & TEAM STRIP
   ========================================================= */

function renderOverallProgress() {
  const total = TASKS.length;
  const completed = TASKS.filter((t) => isTaskDone(t.id)).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  els.overallPercent.textContent = `${pct}%`;
  els.overallCount.textContent = `${completed} / ${total} tasks`;
  els.overallProgressbar.setAttribute("aria-valuenow", String(pct));
  els.overallProgressFill.style.width = `${pct}%`;
}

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

      const stampHtml = done && entry && entry.by
        ? `<span class="tag tag-done-stamp">Done by ${entry.by}${entry.at ? " · " + formatStampTime(entry.at) : ""}</span>`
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
  renderOverallProgress();
  renderSidebar();
  renderMemberBanner();
  renderDayCarousel(true);
}

/* =========================================================
   RENDER: STUDY GUIDE VIEW
   ========================================================= */

async function loadSelectedGuide() {
  const member = getMemberObj(state.selectedMember);
  els.guideTitleHeading.textContent = `${member.name}'s KJV Study Guide (${member.role})`;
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
   NAVIGATION & SYNC HANDLERS
   ========================================================= */

function switchView(viewName) {
  state.activeView = viewName;
  els.navTabs.forEach((tab) => {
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

async function runSyncPull(silent = false) {
  const cfg = getSyncConfig();
  if (!isGitHubConfigured(cfg)) {
    updateSyncBadge("local");
    return;
  }

  const result = await fetchRemoteProgress(cfg);
  state.progress = result.state;
  if (result.ok) {
    state.lastSyncAt = new Date().toISOString();
    updateSyncBadge(result.mode);
    renderAll();
    if (!silent) showToast(result.message, "success");
  } else {
    updateSyncBadge("local", result.error);
    if (!silent) showToast(result.error, "error");
  }
}

async function handleTaskToggle(taskId, checked) {
  const cfg = getSyncConfig();
  const result = await updateTaskProgress(taskId, checked, state.signedInMember, cfg);
  state.progress = result.state;
  renderAll();

  if (result.ok) {
    if (result.synced) {
      state.lastSyncAt = new Date().toISOString();
      updateSyncBadge("github-rw");
      showToast(`Saved & synced (${state.signedInMember})`, "success");
    } else {
      updateSyncBadge(result.mode);
    }
  } else {
    updateSyncBadge("local", result.error);
    showToast(result.error, "error");
  }
}

function openSyncModal() {
  const cfg = getSyncConfig();
  els.syncOwner.value = cfg.owner;
  els.syncRepo.value = cfg.repo;
  els.syncIssue.value = cfg.issueNumber || 1;
  els.syncToken.value = cfg.token;
  els.syncToken.type = "password";
  els.toggleTokenBtn.textContent = "Show";
  els.syncDialogFeedback.textContent = "";
  els.syncDialogFeedback.className = "dialog-feedback";
  els.syncDialog.showModal();
}

function bindEvents() {
  els.activeMemberSelect.value = state.signedInMember;
  els.activeMemberSelect.addEventListener("change", () => {
    state.signedInMember = els.activeMemberSelect.value;
    localStorage.setItem(ACTIVE_MEMBER_KEY, state.signedInMember);
    selectMember(state.signedInMember);
    showToast(`Signed in as ${state.signedInMember}`);
  });

  // Left sidebar name clicks
  els.sidebarMemberList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-member]");
    if (!btn) return;
    selectMember(btn.dataset.selectMember);
  });

  // Top nav tabs & banner quick-switch
  els.navTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  els.memberBannerAction.addEventListener("click", () => {
    switchView(state.activeView === "tracker" ? "guides" : "tracker");
  });

  // Horizontal carousel chevrons, indicators, & scroll sync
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

  // Task checkbox toggle inside any horizontal slide
  els.dayCarouselTrack.addEventListener("change", (e) => {
    const cb = e.target.closest(".task-checkbox");
    if (!cb) return;
    handleTaskToggle(cb.dataset.taskId, cb.checked);
  });

  // Guide search & print
  els.guideSearchInput.addEventListener("input", handleGuideSearch);
  els.printGuideBtn.addEventListener("click", () => window.print());

  // Sync modal controls
  els.openSyncBtn.addEventListener("click", openSyncModal);
  els.refreshSyncBtn.addEventListener("click", () => runSyncPull(false));
  els.closeSyncBtn.addEventListener("click", () => els.syncDialog.close());
  els.cancelSyncBtn.addEventListener("click", () => els.syncDialog.close());

  els.toggleTokenBtn.addEventListener("click", () => {
    const isHidden = els.syncToken.type === "password";
    els.syncToken.type = isHidden ? "text" : "password";
    els.toggleTokenBtn.textContent = isHidden ? "Hide" : "Show";
  });

  els.clearTokenBtn.addEventListener("click", () => {
    clearSyncToken();
    els.syncToken.value = "";
    els.syncDialogFeedback.textContent = "Team Sync Key cleared from this browser.";
    els.syncDialogFeedback.className = "dialog-feedback ok";
    runSyncPull(true);
  });

  els.syncForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cfg = saveSyncConfig({
      owner: els.syncOwner.value,
      repo: els.syncRepo.value,
      issueNumber: els.syncIssue.value,
      token: els.syncToken.value
    });

    if (!isGitHubConfigured(cfg)) {
      els.syncDialogFeedback.textContent = "Saved local-only mode. Enter owner & repo to enable GitHub sync.";
      els.syncDialogFeedback.className = "dialog-feedback ok";
      updateSyncBadge("local");
      return;
    }

    els.syncDialogFeedback.textContent = "Connecting to GitHub Issue…";
    els.syncDialogFeedback.className = "dialog-feedback";
    const result = await fetchRemoteProgress(cfg);

    if (result.ok) {
      state.progress = result.state;
      state.lastSyncAt = new Date().toISOString();
      updateSyncBadge(result.mode);
      renderAll();
      els.syncDialogFeedback.textContent = result.message;
      els.syncDialogFeedback.className = "dialog-feedback ok";
      setTimeout(() => els.syncDialog.close(), 700);
    } else {
      els.syncDialogFeedback.textContent = result.error;
      els.syncDialogFeedback.className = "dialog-feedback err";
      updateSyncBadge("local", result.error);
    }
  });
}

function init() {
  updateCountdown();
  setInterval(updateCountdown, 60 * 1000);
  bindEvents();
  renderAll();
  runSyncPull(true);

  setInterval(() => {
    if (document.visibilityState === "visible" && isGitHubConfigured(getSyncConfig())) {
      runSyncPull(true);
    }
  }, 45 * 1000);
}

init();
