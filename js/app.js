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

// App State
const state = {
  activeView: "tracker",
  activeMember: localStorage.getItem(ACTIVE_MEMBER_KEY) || "Chak",
  filterMember: "All",
  filterDay: "All",
  hideCompleted: false,
  selectedGuideMember: localStorage.getItem(ACTIVE_MEMBER_KEY) || "Chak",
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
  memberProgressGrid: document.getElementById("member-progress-grid"),

  memberFilterChips: document.getElementById("member-filter-chips"),
  dayFilterChips: document.getElementById("day-filter-chips"),
  hideCompletedToggle: document.getElementById("hide-completed-toggle"),
  visibleCountLabel: document.getElementById("visible-count-label"),
  daysContainer: document.getElementById("days-container"),

  guideMemberTabs: document.getElementById("guide-member-tabs"),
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

function showToast(message, type = "info") {
  clearTimeout(toastTimer);
  els.toastBanner.textContent = message;
  els.toastBanner.className = `status-banner ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
  els.toastBanner.hidden = false;
  toastTimer = setTimeout(() => {
    els.toastBanner.hidden = true;
  }, 3800);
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
  const now = Date.now();
  const diffMs = target - now;

  if (diffMs <= 0) {
    els.countdownBadge.textContent = "Contest Week — Cabatuan!";
    return;
  }
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  els.countdownBadge.textContent = days > 0
    ? `${days}d ${hours}h to Dec 26`
    : `${hours}h to Dec 26`;
}

function taskAppliesToMember(task, memberName) {
  if (memberName === "All") return true;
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
    const stamp = state.lastSyncAt ? ` · Last synced ${formatStampTime(state.lastSyncAt)}` : "";
    els.syncMetaText.textContent = `Shared via GitHub Issue #${getSyncConfig().issueNumber}${stamp}`;
  } else if (mode === "github-ro") {
    els.syncDot.classList.add("readonly");
    els.syncStatusLabel.textContent = "Read-Only (GitHub)";
    els.syncMetaText.textContent = "Reading GitHub progress · Add Team Sync Key to save updates";
  } else {
    els.syncStatusLabel.textContent = "Local Only";
    els.syncMetaText.textContent = "Saving in this browser only · Click Team Sync to connect GitHub Issue #1";
  }
}

/* =========================================================
   RENDER: TASK TRACKER (MAIN PAGE)
   ========================================================= */

function renderProgressOverview() {
  const total = TASKS.length;
  const completed = TASKS.filter((t) => isTaskDone(t.id)).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  els.overallPercent.textContent = `${pct}%`;
  els.overallCount.textContent = `${completed} / ${total} tasks done`;
  els.overallProgressbar.setAttribute("aria-valuenow", String(pct));
  els.overallProgressFill.style.width = `${pct}%`;

  els.memberProgressGrid.innerHTML = TEAM_MEMBERS.map((m) => {
    const memberTasks = TASKS.filter((t) => taskAppliesToMember(t, m.name));
    const doneCount = memberTasks.filter((t) => isTaskDone(t.id)).length;
    const mPct = memberTasks.length > 0 ? Math.round((doneCount / memberTasks.length) * 100) : 0;
    const isActive = state.filterMember === m.name;

    return `
      <button
        type="button"
        class="member-card ${isActive ? "active" : ""}"
        data-member-card="${m.name}"
        aria-pressed="${isActive}"
      >
        <div class="member-card-top">
          <span class="member-name">${m.name}</span>
          <span class="member-pct">${mPct}%</span>
        </div>
        <div class="member-role">${m.role} · ${doneCount}/${memberTasks.length}</div>
        <div class="mini-track" aria-hidden="true">
          <div class="mini-fill" style="width:${mPct}%; background:${m.accent}"></div>
        </div>
      </button>
    `;
  }).join("");
}

function renderFilterChips() {
  const memberOptions = ["All", ...TEAM_MEMBERS.map((m) => m.name)];
  els.memberFilterChips.innerHTML = memberOptions.map((m) => {
    const pressed = state.filterMember === m;
    const label = m === "All" ? "All Team" : m;
    return `<button type="button" class="chip" data-filter-member="${m}" aria-pressed="${pressed}">${label}</button>`;
  }).join("");

  const dayOptions = [
    { val: "All", label: "All 5 Days" },
    ...DAYS.map((d) => ({ val: String(d.day), label: `Day ${d.day} (${d.dateLabel.split(", ")[1]})` }))
  ];
  els.dayFilterChips.innerHTML = dayOptions.map((d) => {
    const pressed = String(state.filterDay) === d.val;
    return `<button type="button" class="chip" data-filter-day="${d.val}" aria-pressed="${pressed}">${d.label}</button>`;
  }).join("");
}

function renderTaskDays() {
  let visibleTasksTotal = 0;

  const dayCardsHtml = DAYS.map((dayObj) => {
    if (state.filterDay !== "All" && String(dayObj.day) !== String(state.filterDay)) {
      return "";
    }

    const dayTasksAll = TASKS.filter((t) => t.day === dayObj.day && taskAppliesToMember(t, state.filterMember));
    const dayTasksVisible = state.hideCompleted
      ? dayTasksAll.filter((t) => !isTaskDone(t.id))
      : dayTasksAll;

    if (dayTasksVisible.length === 0) return "";
    visibleTasksTotal += dayTasksVisible.length;

    const dayDoneCount = dayTasksAll.filter((t) => isTaskDone(t.id)).length;
    const isDayComplete = dayDoneCount === dayTasksAll.length && dayTasksAll.length > 0;

    const tasksHtml = dayTasksVisible.map((task) => {
      const entry = state.progress.tasks ? state.progress.tasks[task.id] : null;
      const done = Boolean(entry && entry.done);
      const ownerLabel = task.owners.includes("All") ? "All Team" : task.owners.join(" + ");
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
              <div class="task-top-line">
                <span class="task-title">${task.title}</span>
              </div>
              <p class="task-detail">${task.detail}</p>
              <div class="task-meta">
                <span class="tag tag-time">${task.timeBlock}</span>
                <span class="tag">${ownerLabel}</span>
                <span class="tag">${task.category}</span>
                ${stampHtml}
              </div>
            </div>
          </label>
        </li>
      `;
    }).join("");

    return `
      <section class="day-card" aria-labelledby="day-heading-${dayObj.day}">
        <div class="day-header">
          <div class="day-title-group">
            <span class="day-kicker">Day ${dayObj.day} · ${dayObj.dateLabel}</span>
            <h3 id="day-heading-${dayObj.day}" class="day-title">${dayObj.title}</h3>
            <p class="muted-text">${dayObj.subtitle}</p>
          </div>
          <span class="day-pill ${isDayComplete ? "complete" : ""}">
            ${dayDoneCount} / ${dayTasksAll.length} done
          </span>
        </div>
        <ul class="task-list">${tasksHtml}</ul>
      </section>
    `;
  }).join("");

  els.visibleCountLabel.textContent = `Showing ${visibleTasksTotal} task${visibleTasksTotal === 1 ? "" : "s"}`;
  els.daysContainer.innerHTML = dayCardsHtml || `
    <div class="card empty-state">
      <p><strong>No tasks match your current filters.</strong></p>
      <p>Try clearing "Hide completed" or switching back to "All Team" / "All 5 Days".</p>
    </div>
  `;
}

function renderTracker() {
  renderProgressOverview();
  renderFilterChips();
  renderTaskDays();
}

/* =========================================================
   RENDER: STUDY GUIDES VIEW
   ========================================================= */

function renderGuideTabs() {
  els.guideMemberTabs.innerHTML = TEAM_MEMBERS.map((m) => {
    const selected = state.selectedGuideMember === m.name;
    return `
      <button
        type="button"
        role="tab"
        class="guide-tab-btn"
        aria-selected="${selected}"
        data-guide-member="${m.name}"
      >
        <span class="guide-tab-name">${m.name}</span>
        <span class="guide-tab-role">${m.role} · ${m.stageRole}</span>
      </button>
    `;
  }).join("");
}

async function loadSelectedGuide() {
  const member = TEAM_MEMBERS.find((m) => m.name === state.selectedGuideMember) || TEAM_MEMBERS[0];
  renderGuideTabs();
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
      <p class="muted-text">If opening this file directly from disk (<code>file://</code>), please serve the folder with a local server (e.g., <code>npx serve .</code> or <code>python -m http.server 8000</code>) or view on GitHub Pages. (${err.message})</p>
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
    if (firstHit) {
      firstHit.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
}

/* =========================================================
   SYNC & NAVIGATION HANDLERS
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

  if (viewName === "guides") {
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
    renderTracker();
    if (!silent) showToast(result.message, "success");
  } else {
    updateSyncBadge("local", result.error);
    if (!silent) showToast(result.error, "error");
  }
}

async function handleTaskToggle(taskId, checked) {
  const cfg = getSyncConfig();
  const result = await updateTaskProgress(taskId, checked, state.activeMember, cfg);
  state.progress = result.state;
  renderTracker();

  if (result.ok) {
    if (result.synced) {
      state.lastSyncAt = new Date().toISOString();
      updateSyncBadge("github-rw");
      showToast(`Saved & synced (${state.activeMember})`, "success");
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
  // Active member selector
  els.activeMemberSelect.value = state.activeMember;
  els.activeMemberSelect.addEventListener("change", () => {
    state.activeMember = els.activeMemberSelect.value;
    localStorage.setItem(ACTIVE_MEMBER_KEY, state.activeMember);
    state.selectedGuideMember = state.activeMember;
    if (state.activeView === "guides") {
      loadSelectedGuide();
    }
    showToast(`Active member set to ${state.activeMember}`);
  });

  // Main navigation tabs
  els.navTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  // Member progress card clicks -> toggle filter
  els.memberProgressGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-member-card]");
    if (!btn) return;
    const member = btn.dataset.memberCard;
    state.filterMember = state.filterMember === member ? "All" : member;
    renderTracker();
  });

  // Filter chips
  els.memberFilterChips.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter-member]");
    if (!btn) return;
    state.filterMember = btn.dataset.filterMember;
    renderTracker();
  });

  els.dayFilterChips.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter-day]");
    if (!btn) return;
    state.filterDay = btn.dataset.filterDay;
    renderTracker();
  });

  els.hideCompletedToggle.addEventListener("change", () => {
    state.hideCompleted = els.hideCompletedToggle.checked;
    renderTaskDays();
  });

  // Task checkbox toggle
  els.daysContainer.addEventListener("change", (e) => {
    const cb = e.target.closest(".task-checkbox");
    if (!cb) return;
    handleTaskToggle(cb.dataset.taskId, cb.checked);
  });

  // Study guide selector tabs
  els.guideMemberTabs.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-guide-member]");
    if (!btn) return;
    state.selectedGuideMember = btn.dataset.guideMember;
    loadSelectedGuide();
  });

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
      renderTracker();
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
  renderTracker();
  runSyncPull(true);

  // Gentle auto-refresh every 45s when tab is visible and GitHub sync is configured
  setInterval(() => {
    if (document.visibilityState === "visible" && isGitHubConfigured(getSyncConfig())) {
      runSyncPull(true);
    }
  }, 45 * 1000);
}

init();
