import { TEAM_MEMBERS } from "./config.js";
import { DAYS, TASKS } from "./tasks-data.js";
import { QUIZZES } from "./quiz-data.js";
import {
  loadLocalProgress,
  fetchRemoteProgress,
  updateTaskProgress,
  subscribeToProgress,
  subscribeToPresence,
  fetchRecentMessages,
  sendTeamMessage,
  subscribeToMessages
} from "./sync.js";
import { renderMarkdown, renderInlineMarkdown } from "./markdown.js";

const FONT_SIZE_KEY = "keswick26_guide_font_px";
const SESSION_MEMBER_KEY = "keswick26_session_member";
const CHAT_MUTE_KEY = "keswick26_chat_muted";

function getChatLastReadKey(memberName) {
  return `keswick26_chat_last_read_${String(memberName || "").toLowerCase()}`;
}

function getSavedChatMuted() {
  try {
    return localStorage.getItem(CHAT_MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

function getSavedSessionMember() {
  try {
    const saved = sessionStorage.getItem(SESSION_MEMBER_KEY);
    return TEAM_MEMBERS.some((m) => m.name === saved) ? saved : null;
  } catch {
    return null;
  }
}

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

function getSavedFontSize() {
  const n = Number(localStorage.getItem(FONT_SIZE_KEY));
  return Number.isFinite(n) && n >= 15 && n <= 21 ? n : 17;
}

// App State
const state = {
  activeView: "home",
  selectedMember: null,
  sessionMember: getSavedSessionMember(),
  onlineMembers: [],
  selectedDay: detectInitialBlitzDay(),
  hideCompleted: false,
  guideFontSize: getSavedFontSize(),
  guideCache: new Map(),
  scriptureData: null,
  scriptureSessions: new Map(),
  quizSessions: new Map(),
  chatOpen: false,
  chatMuted: getSavedChatMuted(),
  chatMessages: [],
  chatMessageIds: new Set(),
  chatUnread: 0,
  chatSending: false,
  progress: loadLocalProgress()
};

let presenceClient = null;
let chatAudioCtx = null;

// DOM Elements
const els = {
  homeBrandBtn: document.getElementById("home-brand-btn"),
  toastBanner: document.getElementById("toast-banner"),
  workspaceInner: document.querySelector(".workspace-inner"),

  presenceBar: document.getElementById("presence-bar"),
  presenceTrigger: document.getElementById("presence-trigger"),
  presenceStack: document.getElementById("presence-stack"),
  presencePopover: document.getElementById("presence-popover"),
  presenceCount: document.getElementById("presence-count"),
  presenceList: document.getElementById("presence-list"),
  switchPersonBtn: document.getElementById("switch-person-btn"),

  identityModal: document.getElementById("identity-modal"),
  identityForm: document.getElementById("identity-form"),
  identitySelect: document.getElementById("identity-select"),
  identityCancelBtn: document.getElementById("identity-cancel-btn"),
  identitySubmitBtn: document.getElementById("identity-submit-btn"),

  chatWidget: document.getElementById("chat-widget"),
  chatBackdrop: document.getElementById("chat-backdrop"),
  chatPanel: document.getElementById("chat-panel"),
  chatOnlineMeta: document.getElementById("chat-online-meta"),
  chatMuteBtn: document.getElementById("chat-mute-btn"),
  chatCloseBtn: document.getElementById("chat-close-btn"),
  chatMessages: document.getElementById("chat-messages"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatSendBtn: document.getElementById("chat-send-btn"),
  chatLauncher: document.getElementById("chat-launcher"),
  chatUnreadBadge: document.getElementById("chat-unread-badge"),

  workspaceToolbar: document.getElementById("workspace-toolbar"),
  viewTabs: document.querySelectorAll(".view-tab"),
  viewHome: document.getElementById("view-home"),
  homeRosterList: document.getElementById("home-roster-list"),
  memberStrip: document.getElementById("member-strip"),
  viewTracker: document.getElementById("view-tracker"),
  viewGuides: document.getElementById("view-guides"),
  viewScripture: document.getElementById("view-scripture"),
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

  scriptureTitleHeading: document.getElementById("scripture-title-heading"),
  scriptureSubtitle: document.getElementById("scripture-subtitle"),
  scriptureFontDecBtn: document.getElementById("scripture-font-dec-btn"),
  scriptureFontIncBtn: document.getElementById("scripture-font-inc-btn"),
  scriptureScopeGroup: document.getElementById("scripture-scope-group"),
  scriptureModeGroup: document.getElementById("scripture-mode-group"),
  scriptureNav: document.getElementById("scripture-nav"),
  scriptureRefCard: document.getElementById("scripture-ref-card"),
  scriptureRefHeading: document.getElementById("scripture-ref-heading"),
  scriptureRefToggle: document.getElementById("scripture-ref-toggle"),
  scriptureRefBody: document.getElementById("scripture-ref-body"),
  scriptureReader: document.getElementById("scripture-reader"),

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

function isViewingOwnChecklist() {
  return Boolean(
    state.sessionMember &&
    state.selectedMember &&
    state.sessionMember === state.selectedMember
  );
}

/* =========================================================
   SESSION IDENTITY GATE & REAL-TIME PRESENCE
   ========================================================= */

function populateIdentityOptions() {
  const options = TEAM_MEMBERS.map(
    (m) => `<option value="${m.name}">${m.name}</option>`
  ).join("");
  els.identitySelect.innerHTML = `<option value="" selected disabled>Choose your name…</option>${options}`;
}

function openIdentityModal({ allowCancel = false } = {}) {
  closePresencePopover();
  if (state.sessionMember) {
    els.identitySelect.value = state.sessionMember;
    els.identitySubmitBtn.disabled = false;
  } else {
    els.identitySelect.value = "";
    els.identitySubmitBtn.disabled = true;
  }
  els.identityCancelBtn.hidden = !allowCancel;
  els.identitySubmitBtn.textContent = allowCancel ? "Switch Person" : "Enter Dashboard";
  els.identityModal.hidden = false;
  document.body.classList.add("modal-open");
  requestAnimationFrame(() => els.identitySelect.focus());
}

function closeIdentityModal() {
  els.identityModal.hidden = true;
  document.body.classList.remove("modal-open");
}

function setPresencePopoverOpen(open) {
  els.presencePopover.hidden = !open;
  els.presenceTrigger.setAttribute("aria-expanded", String(open));
}

function closePresencePopover() {
  setPresencePopoverOpen(false);
}

function renderPresence() {
  if (!state.sessionMember) {
    els.presenceBar.hidden = true;
    return;
  }

  const onlineSet = new Set(state.onlineMembers);
  onlineSet.add(state.sessionMember);

  const orderedOnline = TEAM_MEMBERS.filter((m) => onlineSet.has(m.name));
  els.presenceBar.hidden = false;
  els.presenceTrigger.setAttribute(
    "aria-label",
    `${orderedOnline.length} online: ${orderedOnline.map((m) => m.name).join(", ")}`
  );

  els.presenceStack.innerHTML = orderedOnline.map((m) => {
    const isMe = m.name === state.sessionMember;
    return `
      <span
        class="presence-avatar${isMe ? " is-self" : ""}"
        style="--badge-bg: ${m.badgeColor}"
        title="${m.name}${isMe ? " (You)" : ""} · Online"
        aria-hidden="true"
      >${m.monogram}</span>
    `;
  }).join("");

  els.presenceCount.textContent = String(orderedOnline.length);
  if (els.chatOnlineMeta) {
    els.chatOnlineMeta.textContent = `${orderedOnline.length} online`;
  }
  els.presenceList.innerHTML = orderedOnline.map((m) => {
    const isMe = m.name === state.sessionMember;
    return `
      <li class="presence-list-item">
        <span class="presence-list-left">
          <span class="presence-avatar-sm" style="--badge-bg: ${m.badgeColor}" aria-hidden="true">${m.monogram}</span>
          <span class="presence-list-name">${m.name}${isMe ? ' <span class="presence-you">(You)</span>' : ""}</span>
        </span>
        <span class="presence-status-pill">
          <span class="presence-online-dot" aria-hidden="true"></span>
          Online
        </span>
      </li>
    `;
  }).join("");
}

function startOrUpdatePresence(memberName) {
  state.sessionMember = memberName;
  try {
    sessionStorage.setItem(SESSION_MEMBER_KEY, memberName);
  } catch {}

  if (!state.onlineMembers.includes(memberName)) {
    state.onlineMembers = [...state.onlineMembers, memberName];
  }
  renderPresence();

  if (presenceClient) {
    presenceClient.updateMember(memberName);
  } else {
    presenceClient = subscribeToPresence({
      memberName,
      onSync: (members) => {
        state.onlineMembers = members;
        renderPresence();
      }
    });
  }

  els.chatWidget.hidden = false;
  recomputeChatUnread();
  renderChatMessages({ stickToBottom: false });
}

/* =========================================================
   TEAM GROUPCHAT (SUPABASE REALTIME + GENTLE AUDIO CHIME)
   ========================================================= */

function escapeChatHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatChatTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) {
      return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    }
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

function playChatChime() {
  if (state.chatMuted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!chatAudioCtx) chatAudioCtx = new AudioCtx();
    if (chatAudioCtx.state === "suspended") {
      chatAudioCtx.resume().catch(() => {});
    }

    const now = chatAudioCtx.currentTime;
    const notes = [659.25, 830.61]; // Warm E5 -> G#5 soft bell interval
    notes.forEach((freq, idx) => {
      const osc = chatAudioCtx.createOscillator();
      const gain = chatAudioCtx.createGain();
      const start = now + idx * 0.095;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.055, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
      osc.connect(gain);
      gain.connect(chatAudioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Ignore autoplay or unsupported Web Audio environments gracefully
  }
}

function updateChatMuteUi() {
  els.chatMuteBtn.setAttribute("aria-pressed", String(state.chatMuted));
  els.chatMuteBtn.setAttribute("aria-label", state.chatMuted ? "Unmute chat chime" : "Mute chat chime");
  els.chatMuteBtn.title = state.chatMuted ? "Muted (click for sound)" : "Sound on (click to mute)";
}

function updateChatUnreadUi() {
  const count = state.chatUnread;
  els.chatUnreadBadge.hidden = count <= 0;
  els.chatUnreadBadge.textContent = count > 99 ? "99+" : String(count);
  els.chatLauncher.setAttribute(
    "aria-label",
    count > 0 ? `Open team chat (${count} unread)` : "Open team chat"
  );
}

function markChatAsRead() {
  if (!state.sessionMember) return;
  const newest = state.chatMessages[state.chatMessages.length - 1];
  const stamp = newest && newest.created_at ? newest.created_at : new Date().toISOString();
  try {
    localStorage.setItem(getChatLastReadKey(state.sessionMember), stamp);
  } catch {}
  state.chatUnread = 0;
  updateChatUnreadUi();
}

function recomputeChatUnread() {
  if (!state.sessionMember || state.chatOpen) {
    state.chatUnread = 0;
    updateChatUnreadUi();
    return;
  }
  let lastRead = null;
  try {
    lastRead = localStorage.getItem(getChatLastReadKey(state.sessionMember));
  } catch {}
  const count = state.chatMessages.filter((m) => {
    if (m.sender === state.sessionMember) return false;
    return !lastRead || (m.created_at && m.created_at > lastRead);
  }).length;
  state.chatUnread = count;
  updateChatUnreadUi();
}

function renderChatMessages({ stickToBottom = true } = {}) {
  if (state.chatMessages.length === 0) {
    els.chatMessages.innerHTML = `<p class="chat-empty">No messages yet. Say hello to the team!</p>`;
    return;
  }

  const wasNearBottom =
    els.chatMessages.scrollHeight - els.chatMessages.scrollTop - els.chatMessages.clientHeight < 64;

  els.chatMessages.innerHTML = state.chatMessages.map((m) => {
    const isOwn = state.sessionMember && m.sender === state.sessionMember;
    const member = getMemberObj(m.sender);
    const bodyHtml = escapeChatHtml(m.body).replace(/\n/g, "<br>");
    return `
      <div class="chat-msg${isOwn ? " is-own" : ""}" data-msg-id="${m.id}">
        ${isOwn ? "" : `<span class="chat-msg-avatar" style="--badge-bg: ${member.badgeColor}" aria-hidden="true">${member.monogram}</span>`}
        <div class="chat-msg-col">
          <div class="chat-msg-meta">
            <span class="chat-msg-sender">${isOwn ? "You" : escapeChatHtml(m.sender)}</span>
            <span class="chat-msg-time">${formatChatTime(m.created_at)}</span>
          </div>
          <div class="chat-msg-bubble">${bodyHtml}</div>
        </div>
      </div>
    `;
  }).join("");

  if (stickToBottom || wasNearBottom) {
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }
}

function setChatOpen(open) {
  state.chatOpen = Boolean(open);
  els.chatPanel.hidden = !state.chatOpen;
  els.chatBackdrop.hidden = !state.chatOpen;
  els.chatLauncher.setAttribute("aria-expanded", String(state.chatOpen));
  document.body.classList.toggle("chat-sheet-open", state.chatOpen);

  if (state.chatOpen) {
    closePresencePopover();
    markChatAsRead();
    renderChatMessages({ stickToBottom: true });
    requestAnimationFrame(() => els.chatInput.focus());
  }
}

function appendIncomingMessage(msg, { isLive = false } = {}) {
  if (!msg || state.chatMessageIds.has(msg.id)) return;
  state.chatMessageIds.add(msg.id);
  state.chatMessages.push(msg);
  if (state.chatMessages.length > 150) {
    const dropped = state.chatMessages.shift();
    if (dropped) state.chatMessageIds.delete(dropped.id);
  }

  const isFromTeammate = state.sessionMember && msg.sender !== state.sessionMember;
  if (state.chatOpen) {
    renderChatMessages({ stickToBottom: true });
    markChatAsRead();
  } else {
    renderChatMessages({ stickToBottom: false });
    if (isFromTeammate) {
      state.chatUnread += 1;
      updateChatUnreadUi();
    }
  }

  if (isLive && isFromTeammate) {
    playChatChime();
  }
}

async function syncInitialMessages() {
  const result = await fetchRecentMessages(100);
  if (!result.ok) return;
  state.chatMessages = [];
  state.chatMessageIds.clear();
  for (const m of result.messages) {
    state.chatMessageIds.add(m.id);
    state.chatMessages.push(m);
  }
  recomputeChatUnread();
  renderChatMessages({ stickToBottom: state.chatOpen });
}

function autoSizeChatInput() {
  els.chatInput.style.height = "auto";
  els.chatInput.style.height = `${Math.min(els.chatInput.scrollHeight, 96)}px`;
  els.chatSendBtn.disabled = state.chatSending || !els.chatInput.value.trim();
}

async function handleChatSubmit() {
  if (!state.sessionMember || state.chatSending) return;
  const text = els.chatInput.value.trim();
  if (!text) return;

  state.chatSending = true;
  els.chatSendBtn.disabled = true;
  const result = await sendTeamMessage(state.sessionMember, text);
  state.chatSending = false;

  if (!result.ok) {
    showToast(`Could not send message (${result.error})`, "error");
    autoSizeChatInput();
    return;
  }

  els.chatInput.value = "";
  autoSizeChatInput();
  if (result.message) {
    appendIncomingMessage(result.message, { isLive: false });
  }
  els.chatInput.focus();
}

/* =========================================================
   READER FONT SIZE
   ========================================================= */

function applyGuideFontSize(px) {
  const clamped = Math.max(15, Math.min(21, Number(px) || 17));
  state.guideFontSize = clamped;
  document.documentElement.style.setProperty("--guide-font-size", `${clamped}px`);
  localStorage.setItem(FONT_SIZE_KEY, String(clamped));
  els.fontDecBtn.disabled = clamped <= 15;
  els.fontIncBtn.disabled = clamped >= 21;
  if (els.scriptureFontDecBtn) els.scriptureFontDecBtn.disabled = clamped <= 15;
  if (els.scriptureFontIncBtn) els.scriptureFontIncBtn.disabled = clamped >= 21;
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
  const isReadOnly = !isViewingOwnChecklist();
  const disabledAttr = isReadOnly ? "disabled" : "";
  const readonlyNoticeHtml = isReadOnly && state.sessionMember
    ? `<div class="readonly-banner">Viewing ${state.selectedMember}'s checklist (read-only) — switch to ${state.sessionMember} to check off your own tasks.</div>`
    : "";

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
      const roClass = isReadOnly ? " is-readonly" : "";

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
          <li class="task-item ${done ? "done" : ""}${roClass}" data-task-row="${progressKey}" ${hiddenAttr}>
            <div class="task-label task-label-action">
              <label class="checkbox-wrap" aria-label="Mark ${task.title} complete">
                <input
                  type="checkbox"
                  class="task-checkbox"
                  data-task-id="${progressKey}"
                  ${done ? "checked" : ""}
                  ${disabledAttr}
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
        <li class="task-item ${done ? "done" : ""}${roClass}" data-task-row="${progressKey}" ${hiddenAttr}>
          <label class="task-label">
            <span class="checkbox-wrap">
              <input
                type="checkbox"
                class="task-checkbox"
                data-task-id="${progressKey}"
                ${done ? "checked" : ""}
                ${disabledAttr}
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

          ${readonlyNoticeHtml}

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
   PARALLEL SCRIPTURE READER (KJV | BSB + REFERENCE)
   ========================================================= */

function getMemberAssignedKeys(member) {
  return (member.assignedGroups || []).flatMap((g) => g.chapters);
}

function getAllScriptureKeys() {
  if (!state.scriptureData) return [];
  const keys = [];
  for (const book of state.scriptureData.books) {
    for (let ch = 1; ch <= book.chapters; ch++) {
      keys.push(`${book.code}:${ch}`);
    }
  }
  return keys;
}

function getScriptureSession(memberName) {
  const member = getMemberObj(memberName);
  const assigned = getMemberAssignedKeys(member);
  if (!state.scriptureSessions.has(memberName)) {
    state.scriptureSessions.set(memberName, {
      scope: "assigned",
      chapterKey: assigned[0] || "GAL:1",
      mode: "parallel",
      refOpen: true
    });
  }
  return state.scriptureSessions.get(memberName);
}

async function ensureScriptureLoaded() {
  if (state.scriptureData) return state.scriptureData;
  els.scriptureReader.innerHTML = `<p class="muted-text">Loading KJV &amp; BSB Scripture text…</p>`;
  try {
    const res = await fetch("data/scripture.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.scriptureData = await res.json();
    return state.scriptureData;
  } catch (err) {
    els.scriptureReader.innerHTML = `
      <p><strong>Could not load Scripture text.</strong></p>
      <p class="muted-text">Serve this folder over HTTP or view on GitHub Pages. (${err.message})</p>
    `;
    return null;
  }
}

async function renderScripture() {
  if (!state.selectedMember) return;
  const data = await ensureScriptureLoaded();
  if (!data) return;

  const member = getMemberObj(state.selectedMember);
  const session = getScriptureSession(member.name);
  const assignedKeys = getMemberAssignedKeys(member);
  const assignedSet = new Set(assignedKeys);
  const visibleKeys = session.scope === "assigned" && assignedKeys.length > 0
    ? assignedKeys
    : getAllScriptureKeys();

  if (!data.chapters[session.chapterKey]) {
    session.chapterKey = visibleKeys[0] || "GAL:1";
  }

  const ch = data.chapters[session.chapterKey];
  const chapterLabel = `${ch.bookName} ${ch.chapter}`;

  els.scriptureTitleHeading.textContent = `${chapterLabel} — KJV & BSB Parallel`;
  els.scriptureSubtitle.textContent = "Official KJV side by side with BSB (modern plain English)";

  els.scriptureScopeGroup.querySelectorAll("[data-scripture-scope]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.scriptureScope === session.scope));
  });
  els.scriptureModeGroup.querySelectorAll("[data-scripture-mode]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.scriptureMode === session.mode));
  });

  // Render chapter navigation rows
  if (session.scope === "assigned") {
    els.scriptureNav.innerHTML = (member.assignedGroups || []).map((group) => `
      <div class="scripture-nav-group">
        <span class="scripture-nav-label">${group.label}</span>
        <div class="scripture-ch-list">
          ${group.chapters.map((k) => {
            const c = data.chapters[k];
            const active = k === session.chapterKey;
            return `<button type="button" class="scripture-ch-btn" data-scripture-ch="${k}" aria-pressed="${active}">Ch. ${c.chapter}</button>`;
          }).join("")}
        </div>
      </div>
    `).join("");
  } else {
    els.scriptureNav.innerHTML = data.books.map((book) => {
      const btns = [];
      for (let num = 1; num <= book.chapters; num++) {
        const k = `${book.code}:${num}`;
        const active = k === session.chapterKey;
        const isAssigned = assignedSet.has(k);
        btns.push(
          `<button type="button" class="scripture-ch-btn${isAssigned ? " is-assigned" : ""}" data-scripture-ch="${k}" aria-pressed="${active}" title="${isAssigned ? `${book.name} ${num} (Assigned to ${member.name})` : `${book.name} ${num}`}">${num}</button>`
        );
      }
      return `
        <div class="scripture-nav-group">
          <span class="scripture-nav-label">${book.name}</span>
          <div class="scripture-ch-list">${btns.join("")}</div>
        </div>
      `;
    }).join("");
  }

  // Render collapsible Narrative & Facts reference card
  els.scriptureRefHeading.textContent = `${ch.bookName} Chapter ${ch.chapter} — Narrative & Facts`;
  els.scriptureRefToggle.setAttribute("aria-expanded", String(session.refOpen));
  els.scriptureRefToggle.textContent = session.refOpen ? "Hide Reference" : "Show Narrative & Facts";
  els.scriptureRefBody.hidden = !session.refOpen;
  els.scriptureRefBody.innerHTML = `
    <div class="chapter-spread-grid scripture-ref-grid">
      <div class="chapter-narrative">
        <p>${renderInlineMarkdown(ch.narrative)}</p>
      </div>
      <aside class="chapter-facts" aria-label="Facts to know for ${chapterLabel}">
        <h4 class="chapter-facts-heading">Facts to Know</h4>
        <ul>
          ${ch.facts.map((f) => `<li>${renderInlineMarkdown(f)}</li>`).join("")}
        </ul>
      </aside>
    </div>
  `;

  // Render parallel verse rows
  const idx = visibleKeys.indexOf(session.chapterKey);
  const prevKey = idx > 0 ? visibleKeys[idx - 1] : null;
  const nextKey = idx >= 0 && idx + 1 < visibleKeys.length ? visibleKeys[idx + 1] : null;
  const prevLabel = prevKey ? `${data.chapters[prevKey].bookName} ${data.chapters[prevKey].chapter}` : "";
  const nextLabel = nextKey ? `${data.chapters[nextKey].bookName} ${data.chapters[nextKey].chapter}` : "";

  const colHeadsHtml = session.mode === "parallel"
    ? `
      <div class="scripture-col-heads" aria-hidden="true">
        <span class="scripture-col-head kjv">KJV · Official Text</span>
        <span class="scripture-col-head bsb">BSB · Modern Plain English</span>
      </div>
    `
    : `
      <div class="scripture-col-heads single" aria-hidden="true">
        <span class="scripture-col-head ${session.mode}">${session.mode === "kjv" ? "KJV · Official Text" : "BSB · Modern Plain English"}</span>
      </div>
    `;

  const versesHtml = ch.verses.map((v) => {
    const isTheme = ch.bookCode === "COL" && ch.chapter === 1 && (v.n === 17 || v.n === 18);
    const themeBadge = isTheme ? `<span class="theme-verse-tag">Conference Theme</span>` : "";
    return `
      <div class="verse-row${isTheme ? " is-theme-verse" : ""}" id="verse-${v.n}">
        <div class="verse-cell verse-cell-kjv">
          <span class="verse-num">${v.n}</span>
          <span class="verse-text-wrap">
            ${themeBadge}
            <span class="verse-text">${v.kjv}</span>
          </span>
        </div>
        <div class="verse-cell verse-cell-bsb">
          <span class="verse-label-mobile">BSB</span>
          <span class="verse-num verse-num-bsb">${v.n}</span>
          <span class="verse-text">${v.bsb}</span>
        </div>
      </div>
    `;
  }).join("");

  els.scriptureReader.innerHTML = `
    <div class="scripture-chapter-banner">
      <h3 class="scripture-chapter-title">${ch.bookName} Chapter ${ch.chapter}</h3>
      <span class="scripture-chapter-meta">${ch.verses.length} verses</span>
    </div>
    ${colHeadsHtml}
    <div class="scripture-verses" data-mode="${session.mode}">
      ${versesHtml}
    </div>
    <div class="scripture-footer-nav">
      <button type="button" class="btn btn-secondary btn-sm" data-scripture-ch="${prevKey || ""}" ${prevKey ? "" : "disabled"}>
        ${prevKey ? `← ${prevLabel}` : "← Start"}
      </button>
      <button type="button" class="btn btn-primary btn-sm" data-scripture-ch="${nextKey || ""}" ${nextKey ? "" : "disabled"}>
        ${nextKey ? `${nextLabel} →` : "End →"}
      </button>
    </div>
  `;
}

function openScriptureChapter(chapterKey) {
  if (!state.selectedMember || !chapterKey) return;
  const member = getMemberObj(state.selectedMember);
  const session = getScriptureSession(member.name);
  const assigned = getMemberAssignedKeys(member);
  session.chapterKey = chapterKey;
  if (!assigned.includes(chapterKey)) {
    session.scope = "all";
  }
  switchView("scripture");
  window.scrollTo({ top: 0, behavior: "smooth" });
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

  // Auto-mark this member's Day 4 Quiz task done ONLY when they complete their own full quiz
  if (session.isFullRun && isViewingOwnChecklist()) {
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
    els.workspaceInner.classList.remove("is-guide-view");
    els.workspaceToolbar.hidden = true;
    els.memberStrip.hidden = true;
    els.viewHome.hidden = false;
    els.viewTracker.hidden = true;
    els.viewGuides.hidden = true;
    els.viewScripture.hidden = true;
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
  els.workspaceInner.classList.toggle("is-guide-view", viewName === "guides" || viewName === "scripture");
  els.workspaceToolbar.hidden = false;
  els.memberStrip.hidden = false;
  els.viewHome.hidden = true;
  els.viewTabs.forEach((tab) => {
    const active = tab.dataset.view === viewName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  els.viewTracker.hidden = viewName !== "tracker";
  els.viewGuides.hidden = viewName !== "guides";
  els.viewScripture.hidden = viewName !== "scripture";
  els.viewQuiz.hidden = viewName !== "quiz";
  els.backToTopBtn.hidden = (viewName !== "guides" && viewName !== "scripture") || window.scrollY <= 360;

  if (viewName === "guides") {
    loadSelectedGuide();
  } else if (viewName === "scripture") {
    renderScripture();
  } else if (viewName === "quiz") {
    renderQuiz();
  }
}

function selectMember(memberName) {
  state.selectedMember = memberName;
  renderAll();
  const nextView = ["guides", "scripture", "quiz"].includes(state.activeView)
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
  if (!isViewingOwnChecklist()) {
    syncTaskRowInPlace(taskId);
    return;
  }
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

  // Session identity modal
  els.identitySelect.addEventListener("change", () => {
    els.identitySubmitBtn.disabled = !els.identitySelect.value;
  });

  els.identityCancelBtn.addEventListener("click", () => {
    if (state.sessionMember) closeIdentityModal();
  });

  els.identityForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const chosen = els.identitySelect.value;
    if (!TEAM_MEMBERS.some((m) => m.name === chosen)) return;
    const wasInitialGate = !state.sessionMember;
    closeIdentityModal();
    startOrUpdatePresence(chosen);
    if (wasInitialGate) {
      switchView("home");
    } else if (state.selectedMember) {
      renderDayCarousel();
    }
  });

  // Presence popover interactions
  els.presenceTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    setPresencePopoverOpen(els.presencePopover.hidden);
  });

  els.switchPersonBtn.addEventListener("click", () => {
    openIdentityModal({ allowCancel: true });
  });

  document.addEventListener("click", (e) => {
    if (!els.presencePopover.hidden && !els.presenceBar.contains(e.target)) {
      closePresencePopover();
    }
  });

  // Floating team groupchat interactions
  els.chatLauncher.addEventListener("click", () => {
    setChatOpen(!state.chatOpen);
  });

  els.chatCloseBtn.addEventListener("click", () => {
    setChatOpen(false);
  });

  els.chatBackdrop.addEventListener("click", () => {
    setChatOpen(false);
  });

  els.chatMuteBtn.addEventListener("click", () => {
    state.chatMuted = !state.chatMuted;
    try {
      localStorage.setItem(CHAT_MUTE_KEY, String(state.chatMuted));
    } catch {}
    updateChatMuteUi();
  });

  els.chatInput.addEventListener("input", () => autoSizeChatInput());

  els.chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleChatSubmit();
    }
  });

  els.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    handleChatSubmit();
  });

  // Homepage assigned reading rows open that member
  els.homeRosterList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-member]");
    if (!btn) return;
    selectMember(btn.dataset.selectMember);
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

  // Study guide controls: font size, print, ToC, jump to Scripture
  els.fontDecBtn.addEventListener("click", () => applyGuideFontSize(state.guideFontSize - 1));
  els.fontIncBtn.addEventListener("click", () => applyGuideFontSize(state.guideFontSize + 1));
  els.scriptureFontDecBtn.addEventListener("click", () => applyGuideFontSize(state.guideFontSize - 1));
  els.scriptureFontIncBtn.addEventListener("click", () => applyGuideFontSize(state.guideFontSize + 1));
  els.printGuideBtn.addEventListener("click", () => window.print());

  els.guideToc.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-toc-target]");
    if (!btn) return;
    const target = document.getElementById(btn.dataset.tocTarget);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.guideArticle.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open-scripture]");
    if (!btn) return;
    openScriptureChapter(btn.dataset.openScripture);
  });

  // Scripture reader controls
  els.scriptureScopeGroup.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scripture-scope]");
    if (!btn || !state.selectedMember) return;
    const session = getScriptureSession(state.selectedMember);
    session.scope = btn.dataset.scriptureScope;
    if (session.scope === "assigned") {
      const assigned = getMemberAssignedKeys(getMemberObj(state.selectedMember));
      if (assigned.length > 0 && !assigned.includes(session.chapterKey)) {
        session.chapterKey = assigned[0];
      }
    }
    renderScripture();
  });

  els.scriptureModeGroup.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scripture-mode]");
    if (!btn || !state.selectedMember) return;
    const session = getScriptureSession(state.selectedMember);
    session.mode = btn.dataset.scriptureMode;
    renderScripture();
  });

  els.scriptureNav.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scripture-ch]");
    if (!btn || !state.selectedMember || !btn.dataset.scriptureCh) return;
    const session = getScriptureSession(state.selectedMember);
    session.chapterKey = btn.dataset.scriptureCh;
    renderScripture();
  });

  els.scriptureRefToggle.addEventListener("click", () => {
    if (!state.selectedMember) return;
    const session = getScriptureSession(state.selectedMember);
    session.refOpen = !session.refOpen;
    renderScripture();
  });

  els.scriptureReader.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scripture-ch]");
    if (!btn || !state.selectedMember || !btn.dataset.scriptureCh) return;
    const session = getScriptureSession(state.selectedMember);
    session.chapterKey = btn.dataset.scriptureCh;
    renderScripture();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  els.backToTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener("scroll", () => {
    els.backToTopBtn.hidden = (state.activeView !== "guides" && state.activeView !== "scripture") || window.scrollY <= 360;
  }, { passive: true });

  // Global keyboard shortcuts (when not typing in an input)
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.presencePopover.hidden) {
        closePresencePopover();
        return;
      }
      if (state.chatOpen) {
        setChatOpen(false);
        return;
      }
      if (!els.identityModal.hidden && state.sessionMember) {
        closeIdentityModal();
        return;
      }
    }

    if (!els.identityModal.hidden) return;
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
  populateIdentityOptions();
  applyGuideFontSize(state.guideFontSize);
  updateChatMuteUi();
  bindEvents();
  renderAll();
  switchView("home");
  syncInitialProgress();
  syncInitialMessages();

  if (state.sessionMember) {
    startOrUpdatePresence(state.sessionMember);
  } else {
    openIdentityModal({ allowCancel: false });
  }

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

  const unsubscribeMessages = subscribeToMessages({
    onMessage: (row) => appendIncomingMessage(row, { isLive: true })
  });

  window.addEventListener("online", () => {
    syncInitialProgress();
    syncInitialMessages();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      syncInitialProgress();
      syncInitialMessages();
    }
  });
  window.addEventListener("beforeunload", () => {
    unsubscribe();
    unsubscribeMessages();
    if (presenceClient) presenceClient.unsubscribe();
  });
}

init();
