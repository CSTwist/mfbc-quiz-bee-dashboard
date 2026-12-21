import { TEAM_MEMBERS } from "./config.js";
import { DAYS, TASKS } from "./tasks-data.js";
import { QUIZZES } from "./quiz-data.js";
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
  activeView: "home",
  selectedMember: null,
  selectedDay: detectInitialBlitzDay(),
  hideCompleted: false,
  theme: getSavedTheme(),
  guideFontSize: getSavedFontSize(),
  guideCache: new Map(),
  quizSessions: new Map(),
  progress: loadLocalProgress()
};

// DOM Elements
const els = {
  homeBrandBtn: document.getElementById("home-brand-btn"),
  toastBanner: document.getElementById("toast-banner"),

  viewTabsWrap: document.getElementById("view-tabs"),
  viewTabs: document.querySelectorAll(".view-tab"),
  themeSwitcher: document.getElementById("theme-switcher"),
  viewHome: document.getElementById("view-home"),
  homeRosterList: document.getElementById("home-roster-list"),
  memberStrip: document.getElementById("member-strip"),
  viewTracker: document.getElementById("view-tracker"),
  viewGuides: document.getElementById("view-guides"),
  viewQuiz: document.getElementById("view-quiz"),

  sidebarHomeBtn: document.getElementById("sidebar-home-btn"),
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
  backToTopBtn: document.getElementById("back-to-top-btn"),

  quizTitleHeading: document.getElementById("quiz-title-heading"),
  quizProgressMeta: document.getElementById("quiz-progress-meta"),
  quizRestartBtn: document.getElementById("quiz-restart-btn"),
  quizFilterRow: document.getElementById("quiz-filter-row"),
  quizStage: document.getElementById("quiz-stage")
};

let toastTimer = null;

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

function getProgressKey(task, memberName) {
  return task.perMember ? `${memberName.toLowerCase()}:${task.id}` : task.id;
}

function isTaskDone(progressKey) {
  return Boolean(state.progress.tasks && state.progress.tasks[progressKey] && state.progress.tasks[progressKey].done);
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

function renderHomeRoster() {
  els.homeRosterList.innerHTML = TEAM_MEMBERS.map((m) => `
    <button type="button" class="home-roster-row" data-select-member="${m.name}">
      <div class="home-roster-main">
        <div class="home-roster-name">${m.name}</div>
        <div class="home-roster-meta">
          <strong>Know in full:</strong> ${m.deepStudy} · <strong>Also review:</strong> ${m.secondaryReview}
        </div>
      </div>
      <span class="home-roster-arrow" aria-hidden="true">→</span>
    </button>
  `).join("");
}

function renderMemberBanner() {
  if (!state.selectedMember) return;
  const m = getMemberObj(state.selectedMember);
  const memberTasks = TASKS.filter((t) => taskAppliesToMember(t, m.name));
  const doneCount = memberTasks.filter((t) => isTaskDone(getProgressKey(t, m.name))).length;
  const pct = memberTasks.length > 0 ? Math.round((doneCount / memberTasks.length) * 100) : 0;

  els.memberBannerName.textContent = m.name;
  els.memberBannerRole.textContent = m.focusLabel;
  els.memberDeepStudy.textContent = m.deepStudy;
  els.memberSecondaryReview.textContent = m.secondaryReview;
  els.memberBannerPct.textContent = `${pct}% (${doneCount}/${memberTasks.length})`;
}

/* =========================================================
   RENDER: 5-DAY STEPPER & DAY PANELS (IN-PLACE PATCHING)
   ========================================================= */

function updateCarouselControls() {
  els.dayIndicators.innerHTML = DAYS.map((d) => {
    const selected = state.selectedDay === d.day;
    const dayTasks = TASKS.filter((t) => t.day === d.day && taskAppliesToMember(t, state.selectedMember));
    const done = dayTasks.filter((t) => isTaskDone(getProgressKey(t, state.selectedMember))).length;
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

function selectDay(dayNum) {
  const clamped = Math.max(1, Math.min(DAYS.length, Number(dayNum) || 1));
  state.selectedDay = clamped;
  const slides = els.dayCarouselTrack.querySelectorAll("[data-day-slide]");
  slides.forEach((slide) => {
    slide.classList.toggle("is-active", Number(slide.dataset.daySlide) === clamped);
  });
  updateCarouselControls();
}

function renderDayCarousel() {
  els.dayCarouselTrack.innerHTML = DAYS.map((dayObj) => {
    const dayTasks = TASKS.filter(
      (t) => t.day === dayObj.day && taskAppliesToMember(t, state.selectedMember)
    );
    const doneCount = dayTasks.filter((t) => isTaskDone(getProgressKey(t, state.selectedMember))).length;
    const isComplete = dayTasks.length > 0 && doneCount === dayTasks.length;
    const allHiddenByFilter = state.hideCompleted && isComplete;

    const tasksHtml = dayTasks.map((task) => {
      const progressKey = getProgressKey(task, state.selectedMember);
      const entry = state.progress.tasks ? state.progress.tasks[progressKey] : null;
      const done = Boolean(entry && entry.done);
      const hiddenAttr = state.hideCompleted && done ? "hidden" : "";

      let scopeClass = "personal";
      let scopeText = "Solo";
      if (!task.perMember && task.owners.length > 1) {
        scopeClass = "partner";
        scopeText = task.owners.join(" + ");
      }

      const stampText = done && entry && entry.at ? `✓ ${formatStampTime(entry.at)}` : "";
      const categoryHtml = task.category && task.category !== task.timeBlock
        ? `<span aria-hidden="true">·</span><span>${task.category}</span>`
        : "";

      if (task.actionView) {
        return `
          <li class="task-item ${done ? "done" : ""}" data-task-row="${progressKey}" ${hiddenAttr}>
            <div class="task-label task-label-action">
              <label class="checkbox-wrap" aria-label="Mark ${task.title} complete">
                <input
                  type="checkbox"
                  class="task-checkbox"
                  data-task-id="${progressKey}"
                  ${done ? "checked" : ""}
                >
                <span class="checkbox-box" aria-hidden="true">
                  <svg class="checkbox-svg" viewBox="0 0 24 24">
                    <polyline points="4 12 9.5 17.5 20 6.5"></polyline>
                  </svg>
                </span>
              </label>
              <button type="button" class="task-body task-body-action" data-open-view="${task.actionView}">
                <div class="task-title">${task.title}</div>
                <p class="task-detail">${task.detail}</p>
                <div class="task-meta-line">
                  <span class="meta-left">
                    <span class="scope-dot ${scopeClass}" aria-hidden="true"></span>
                    <span class="meta-scope">${scopeText}</span>
                    <span aria-hidden="true">·</span>
                    <span>${task.timeBlock}</span>
                    ${categoryHtml}
                    <span aria-hidden="true">·</span>
                    <span class="task-open-cue">Open Quiz →</span>
                  </span>
                  <span class="task-done-stamp" data-task-stamp="${progressKey}">${stampText}</span>
                </div>
              </button>
            </div>
          </li>
        `;
      }

      return `
        <li class="task-item ${done ? "done" : ""}" data-task-row="${progressKey}" ${hiddenAttr}>
          <label class="task-label">
            <span class="checkbox-wrap">
              <input
                type="checkbox"
                class="task-checkbox"
                data-task-id="${progressKey}"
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
                <span class="task-done-stamp" data-task-stamp="${progressKey}">${stampText}</span>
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
      <div class="day-slide ${dayObj.day === state.selectedDay ? "is-active" : ""}" data-day-slide="${dayObj.day}">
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
}

/**
 * Patches a single task row & related day/member counters in-place
 * WITHOUT rebuilding carousel HTML (preserves focus, scroll & spring animations!).
 */
function syncTaskRowInPlace(taskId) {
  if (!state.selectedMember) return;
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
  if (!state.selectedMember) return;
  renderMemberBanner();
  updateCarouselControls();

  for (const dayObj of DAYS) {
    const dayTasks = TASKS.filter(
      (t) => t.day === dayObj.day && taskAppliesToMember(t, state.selectedMember)
    );
    const doneCount = dayTasks.filter((t) => isTaskDone(getProgressKey(t, state.selectedMember))).length;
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
}

function applyHideCompletedInPlace() {
  const rows = els.dayCarouselTrack.querySelectorAll("[data-task-row]");
  rows.forEach((row) => {
    const id = row.dataset.taskRow;
    row.hidden = state.hideCompleted && isTaskDone(id);
  });
  refreshDynamicCounters();
}

function renderAll() {
  renderSidebar();
  renderHomeRoster();
  if (state.selectedMember) {
    renderMemberBanner();
    renderDayCarousel();
  }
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
   TAILORED MEMBER KJV QUIZ ENGINE
   ========================================================= */

function shuffleQuestionOptions(q) {
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...q,
    options: order.map((idx) => q.options[idx]),
    answer: order.indexOf(q.answer)
  };
}

function createQuizSession(memberName, { filter = "All", customPool = null } = {}) {
  const fullPool = QUIZZES[memberName] || [];
  const rawPool = customPool || (filter === "All" ? fullPool : fullPool.filter((q) => q.level === filter));
  const pool = rawPool.map(shuffleQuestionOptions);
  const session = {
    pool,
    filter,
    isFullRun: !customPool && filter === "All",
    index: 0,
    answers: {},
    finished: false
  };
  state.quizSessions.set(memberName, session);
  return session;
}

function getQuizSession(memberName) {
  return state.quizSessions.get(memberName) || createQuizSession(memberName);
}

function updateQuizFilterButtons(memberName, activeFilter) {
  const fullPool = QUIZZES[memberName] || [];
  const counts = {
    All: fullPool.length,
    Easy: fullPool.filter((q) => q.level === "Easy").length,
    Average: fullPool.filter((q) => q.level === "Average").length,
    Difficult: fullPool.filter((q) => q.level === "Difficult").length
  };
  els.quizFilterRow.querySelectorAll("[data-quiz-filter]").forEach((btn) => {
    const f = btn.dataset.quizFilter;
    btn.textContent = `${f} (${counts[f] || 0})`;
    btn.setAttribute("aria-pressed", String(f === activeFilter));
  });
}

function renderQuiz() {
  if (!state.selectedMember) return;
  const member = getMemberObj(state.selectedMember);
  const session = getQuizSession(member.name);
  const total = session.pool.length;

  els.quizTitleHeading.textContent = `${member.name}'s KJV Quiz — ${member.focusLabel}`;
  updateQuizFilterButtons(member.name, session.filter);

  if (total === 0) {
    els.quizProgressMeta.textContent = "No questions available.";
    els.quizStage.innerHTML = `<p class="muted-text">No quiz questions found for ${member.name}.</p>`;
    return;
  }

  const answeredCount = Object.keys(session.answers).length;
  const correctCount = session.pool.filter((q) => session.answers[q.id] === q.answer).length;

  if (session.finished) {
    const pct = Math.round((correctCount / total) * 100);
    const missed = session.pool.filter((q) => session.answers[q.id] !== q.answer);
    els.quizProgressMeta.textContent = `Completed · Score: ${correctCount} / ${total} (${pct}%)`;

    const missedHtml = missed.length > 0
      ? `
        <ul class="quiz-miss-list">
          ${missed.map((q) => `
            <li class="quiz-miss-item">
              <div class="quiz-miss-q">${q.q}</div>
              <div><span class="quiz-miss-ans">Correct: ${q.options[q.answer]}</span> <span class="muted-text">(${q.ref})</span></div>
              <div class="muted-text">${q.note}</div>
            </li>
          `).join("")}
        </ul>
      `
      : `<p class="muted-text" style="margin-top:0.65rem;">Perfect score! Every question answered accurately in KJV.</p>`;

    els.quizStage.innerHTML = `
      <span class="quiz-q-kicker">${session.isFullRun ? "Quiz Complete" : "Missed Items Review Complete"}</span>
      <div class="quiz-summary-score">${correctCount} / ${total} (${pct}%)</div>
      <p class="muted-text">${missed.length === 0 ? "100% locked in for your assigned chapters." : `You missed ${missed.length} question${missed.length === 1 ? "" : "s"}. Review them below or retry only the missed ones.`}</p>
      <div class="quiz-summary-actions">
        ${missed.length > 0 ? `<button type="button" class="btn btn-primary btn-sm" data-quiz-retry-missed="1">Retry Missed (${missed.length})</button>` : ""}
        <button type="button" class="btn btn-secondary btn-sm" data-quiz-retake="1">Retake Full Quiz</button>
      </div>
      ${missedHtml}
    `;
    return;
  }

  const currentQ = session.pool[session.index];
  const chosen = session.answers[currentQ.id];
  const hasAnswered = typeof chosen === "number";
  const letters = ["A", "B", "C", "D"];

  els.quizProgressMeta.textContent = `Question ${session.index + 1} of ${total} · Score: ${correctCount} / ${answeredCount}`;

  const optionsHtml = currentQ.options.map((opt, idx) => {
    let cls = "quiz-option-btn";
    if (hasAnswered) {
      if (idx === currentQ.answer) cls += " correct";
      else if (idx === chosen) cls += " wrong";
      else cls += " dimmed";
    }
    return `
      <button
        type="button"
        class="${cls}"
        data-quiz-option="${idx}"
        ${hasAnswered ? "disabled" : ""}
      >
        <span class="quiz-option-letter">${letters[idx]}</span>
        <span>${opt}</span>
      </button>
    `;
  }).join("");

  const isCorrect = hasAnswered && chosen === currentQ.answer;
  const feedbackHtml = hasAnswered
    ? `
      <div class="quiz-feedback ${isCorrect ? "correct" : "wrong"}">
        <span class="quiz-feedback-ref">${isCorrect ? "✓ Correct" : "✗ Incorrect"} (${currentQ.ref})</span> — ${currentQ.note}
      </div>
      <div class="quiz-nav-row">
        <button type="button" class="btn btn-primary btn-sm" data-quiz-next="1">
          ${session.index + 1 < total ? "Next Question →" : "Finish Quiz"}
        </button>
      </div>
    `
    : "";

  const levelClass = (currentQ.level || "Easy").toLowerCase();
  els.quizStage.innerHTML = `
    <div class="quiz-q-header">
      <span class="quiz-q-kicker">Question ${session.index + 1} of ${total}</span>
      <span class="quiz-level-badge ${levelClass}">${currentQ.level || "Easy"}</span>
    </div>
    <h3 class="quiz-question-text">${currentQ.q}</h3>
    <div class="quiz-options">${optionsHtml}</div>
    ${feedbackHtml}
  `;
}

function handleQuizOption(optionIdx) {
  if (!state.selectedMember) return;
  const session = getQuizSession(state.selectedMember);
  const currentQ = session.pool[session.index];
  if (!currentQ || typeof session.answers[currentQ.id] === "number") return;

  session.answers[currentQ.id] = optionIdx;
  renderQuiz();
}

async function handleQuizNext() {
  if (!state.selectedMember) return;
  const memberName = state.selectedMember;
  const session = getQuizSession(memberName);

  if (session.index + 1 < session.pool.length) {
    session.index += 1;
    renderQuiz();
    return;
  }

  session.finished = true;
  renderQuiz();

  // Auto-mark this member's Day 4 Quiz task done when they complete the full 15-question quiz
  if (session.isFullRun) {
    const day4TaskId = `d4-${memberName.toLowerCase()}`;
    if (!isTaskDone(day4TaskId)) {
      await handleTaskToggle(day4TaskId, true);
      showToast(`Day 4 Quiz marked complete for ${memberName}!`, "success");
    }
  }
}

/* =========================================================
   NAVIGATION & SUPABASE REALTIME HANDLERS
   ========================================================= */

function goHome() {
  state.selectedMember = null;
  renderSidebar();
  switchView("home");
}

function switchView(viewName) {
  if (viewName === "home") {
    state.activeView = "home";
    state.selectedMember = null;
    renderSidebar();
    els.sidebarHomeBtn.setAttribute("aria-current", "true");
    els.viewTabsWrap.hidden = true;
    els.memberStrip.hidden = true;
    els.viewHome.hidden = false;
    els.viewTracker.hidden = true;
    els.viewGuides.hidden = true;
    els.viewQuiz.hidden = true;
    els.backToTopBtn.hidden = true;
    return;
  }

  if (!state.selectedMember) {
    state.selectedMember = TEAM_MEMBERS[0].name;
    renderAll();
  }

  state.activeView = viewName;
  els.sidebarHomeBtn.setAttribute("aria-current", "false");
  els.viewTabsWrap.hidden = false;
  els.memberStrip.hidden = false;
  els.viewHome.hidden = true;
  els.viewTabs.forEach((tab) => {
    const active = tab.dataset.view === viewName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  els.viewTracker.hidden = viewName !== "tracker";
  els.viewGuides.hidden = viewName !== "guides";
  els.viewQuiz.hidden = viewName !== "quiz";
  els.backToTopBtn.hidden = viewName !== "guides" || window.scrollY <= 360;

  if (viewName === "guides") {
    loadSelectedGuide();
  } else if (viewName === "quiz") {
    renderQuiz();
  }
}

function selectMember(memberName) {
  state.selectedMember = memberName;
  renderAll();
  const nextView = state.activeView === "guides" || state.activeView === "quiz"
    ? state.activeView
    : "tracker";
  switchView(nextView);
}

async function syncInitialProgress() {
  const result = await fetchRemoteProgress();
  state.progress = result.state;
  if (!state.selectedMember) return;
  // Patch all rendered rows in-place without jarring rebuild
  for (const t of TASKS) {
    if (taskAppliesToMember(t, state.selectedMember)) {
      syncTaskRowInPlace(getProgressKey(t, state.selectedMember));
    }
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
  // Brand title & sidebar Home button return to Homepage
  els.homeBrandBtn.addEventListener("click", () => goHome());
  els.sidebarHomeBtn.addEventListener("click", () => goHome());

  // Homepage assigned reading rows open that member
  els.homeRosterList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-member]");
    if (!btn) return;
    selectMember(btn.dataset.selectMember);
  });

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

  // Day chevrons & stepper
  els.prevDayBtn.addEventListener("click", () => selectDay(state.selectedDay - 1));
  els.nextDayBtn.addEventListener("click", () => selectDay(state.selectedDay + 1));

  els.dayIndicators.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-jump-day]");
    if (!btn) return;
    selectDay(Number(btn.dataset.jumpDay));
  });

  // "Continue to Day X+1" & clickable Quiz task redirect inside day panels
  els.dayCarouselTrack.addEventListener("click", (e) => {
    const openBtn = e.target.closest("[data-open-view]");
    if (openBtn) {
      switchView(openBtn.dataset.openView);
      return;
    }
    const nextBtn = e.target.closest("[data-next-day-jump]");
    if (!nextBtn) return;
    selectDay(Number(nextBtn.dataset.nextDayJump));
  });

  // Quiz tab interactions
  els.quizRestartBtn.addEventListener("click", () => {
    if (!state.selectedMember) return;
    const current = getQuizSession(state.selectedMember);
    createQuizSession(state.selectedMember, { filter: current.filter });
    renderQuiz();
  });

  els.quizFilterRow.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quiz-filter]");
    if (!btn || !state.selectedMember) return;
    createQuizSession(state.selectedMember, { filter: btn.dataset.quizFilter });
    renderQuiz();
  });

  els.quizStage.addEventListener("click", (e) => {
    const optBtn = e.target.closest("[data-quiz-option]");
    if (optBtn) {
      handleQuizOption(Number(optBtn.dataset.quizOption));
      return;
    }
    if (e.target.closest("[data-quiz-next]")) {
      handleQuizNext();
      return;
    }
    if (e.target.closest("[data-quiz-retry-missed]") && state.selectedMember) {
      const session = getQuizSession(state.selectedMember);
      const missed = session.pool.filter((q) => session.answers[q.id] !== q.answer);
      createQuizSession(state.selectedMember, { filter: session.filter, customPool: missed });
      renderQuiz();
      return;
    }
    if (e.target.closest("[data-quiz-retake]") && state.selectedMember) {
      createQuizSession(state.selectedMember, { filter: "All" });
      renderQuiz();
    }
  });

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

  // Global keyboard shortcuts (when not typing in an input)
  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (state.activeView === "tracker") {
      if (e.key === "[" || e.key === "ArrowLeft") {
        e.preventDefault();
        selectDay(state.selectedDay - 1);
      } else if (e.key === "]" || e.key === "ArrowRight") {
        e.preventDefault();
        selectDay(state.selectedDay + 1);
      }
    }
  });
}

function init() {
  applyTheme(state.theme);
  applyGuideFontSize(state.guideFontSize);
  bindEvents();
  renderAll();
  switchView("home");
  syncInitialProgress();

  const unsubscribe = subscribeToProgress({
    onUpdate: (updatedState, row) => {
      state.progress = updatedState;
      if (!state.selectedMember) return;
      if (row && row.task_id) {
        syncTaskRowInPlace(row.task_id);
      } else {
        for (const t of TASKS) {
          if (taskAppliesToMember(t, state.selectedMember)) {
            syncTaskRowInPlace(getProgressKey(t, state.selectedMember));
          }
        }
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
