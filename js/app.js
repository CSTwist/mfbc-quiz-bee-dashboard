import { APP_VERSION, TEAM_MEMBERS, PROGRESS_STORAGE_KEY } from "./config.js?v=20261226-100136";
import { DAYS, TASKS } from "./tasks-data.js?v=20261226-100136";
import { QUIZZES } from "./quiz-data.js?v=20261226-100136";
import {
  loadLocalProgress,
  getPendingTaskSyncCount,
  fetchRemoteProgress,
  updateTaskProgress,
  subscribeToProgress,
  subscribeToPresence,
  loadCachedMessages,
  saveCachedMessages,
  fetchRecentMessages,
  sendTeamMessage,
  setMessagePinned,
  toggleMessageReaction,
  subscribeToMessages
} from "./sync.js?v=20261226-100136";
import { renderMarkdown, renderInlineMarkdown } from "./markdown.js?v=20261226-100136";

const APP_VERSION_STORAGE_KEY = "keswick26_app_version";
const AUTO_RELOAD_TARGET_KEY = "keswick26_auto_reload_target";
const AUTO_RELOAD_AT_KEY = "keswick26_auto_reload_at";
const FONT_SIZE_KEY = "keswick26_guide_font_px";
const SESSION_MEMBER_KEY = "keswick26_session_member";
const CHAT_MUTE_KEY = "keswick26_chat_muted";
const LAST_VIEW_KEY = "keswick26_last_view_v1";
const SCRIPTURE_SESSIONS_KEY = "keswick26_scripture_sessions_v1";
const QUIZ_SESSIONS_KEY = "keswick26_quiz_sessions_v1";
const OFFLINE_READY_TOAST_KEY = "keswick26_offline_ready_ver";

/**
 * Safely validates client storage across version upgrades so stale or
 * malformed cached data can never break a teammate's browser.
 */
function sanitizeClientStorage() {
  try {
    const rawProgress = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (rawProgress) {
      const parsed = JSON.parse(rawProgress);
      if (!parsed || typeof parsed !== "object" || !parsed.tasks || typeof parsed.tasks !== "object") {
        localStorage.removeItem(PROGRESS_STORAGE_KEY);
      }
    }
  } catch {
    try { localStorage.removeItem(PROGRESS_STORAGE_KEY); } catch {}
  }

  try {
    const fontRaw = localStorage.getItem(FONT_SIZE_KEY);
    if (fontRaw !== null) {
      const n = Number(fontRaw);
      if (!Number.isFinite(n) || n < 14 || n > 24) {
        localStorage.removeItem(FONT_SIZE_KEY);
      }
    }
  } catch {}

  try {
    const mutedRaw = localStorage.getItem(CHAT_MUTE_KEY);
    if (mutedRaw !== null && mutedRaw !== "true" && mutedRaw !== "false") {
      localStorage.removeItem(CHAT_MUTE_KEY);
    }
  } catch {}

  try {
    const savedLocal = localStorage.getItem(SESSION_MEMBER_KEY);
    if (savedLocal && !TEAM_MEMBERS.some((m) => m.name === savedLocal)) {
      localStorage.removeItem(SESSION_MEMBER_KEY);
    }
  } catch {}

  try {
    const savedSession = sessionStorage.getItem(SESSION_MEMBER_KEY);
    if (savedSession && !TEAM_MEMBERS.some((m) => m.name === savedSession)) {
      sessionStorage.removeItem(SESSION_MEMBER_KEY);
    }
  } catch {}

  try {
    localStorage.setItem(APP_VERSION_STORAGE_KEY, APP_VERSION);
  } catch {}
}

sanitizeClientStorage();

const CHAT_REACTIONS = ["👍", "❤️", "🔥", "😂", "🙏", "📖"];
const CHAT_EMOJI_CATEGORIES = [
  {
    name: "Smileys",
    icon: "😀",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣",
      "😊", "😇", "🙂", "😉", "😌", "😍", "🥰", "😘",
      "😋", "😎", "🤓", "🧐", "🤔", "😮", "😲", "😳",
      "🥺", "😢", "😭", "😤"
    ]
  },
  {
    name: "Gestures",
    icon: "👍",
    emojis: [
      "👍", "👎", "👏", "🙌", "🫶", "🤝", "🙏", "💪",
      "✌️", "🤞", "🤟", "👌", "🫡", "✊", "👋", "🫵",
      "👀", "💡", "🧠", "✍️"
    ]
  },
  {
    name: "Hearts",
    icon: "❤️",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🤎", "🤍",
      "🖤", "💖", "💝", "💘", "💓", "💗", "💞", "✨",
      "⭐", "🌟"
    ]
  },
  {
    name: "Study & Joy",
    icon: "📖",
    emojis: [
      "📖", "📚", "📝", "📌", "✅", "❌", "🎯", "🏆",
      "🥇", "🔥", "⚡", "🎉", "🎊", "🥳", "📣", "🔔",
      "⏰", "📅", "☕", "🎵", "🕊️", "✝️", "👑", "💯"
    ]
  }
];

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
    const savedLocal = localStorage.getItem(SESSION_MEMBER_KEY);
    if (TEAM_MEMBERS.some((m) => m.name === savedLocal)) {
      return savedLocal;
    }
    // Seamless migration from older sessionStorage-only builds
    const savedSession = sessionStorage.getItem(SESSION_MEMBER_KEY);
    if (TEAM_MEMBERS.some((m) => m.name === savedSession)) {
      localStorage.setItem(SESSION_MEMBER_KEY, savedSession);
      return savedSession;
    }
    return null;
  } catch {
    return null;
  }
}

function loadSavedLastView() {
  try {
    const raw = localStorage.getItem(LAST_VIEW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const member = TEAM_MEMBERS.some((m) => m.name === parsed.member) ? parsed.member : null;
    const view = ["home", "tracker", "guides", "scripture", "quiz"].includes(parsed.view) ? parsed.view : null;
    const day = Number.isInteger(parsed.day) && parsed.day >= 1 && parsed.day <= DAYS.length ? parsed.day : null;
    return { member, view, day };
  } catch {
    return null;
  }
}

function saveLastView() {
  try {
    localStorage.setItem(
      LAST_VIEW_KEY,
      JSON.stringify({
        member: state.selectedMember,
        view: state.activeView,
        day: state.selectedDay
      })
    );
  } catch {}
}

function loadSavedScriptureSessions() {
  const map = new Map();
  try {
    const raw = localStorage.getItem(SCRIPTURE_SESSIONS_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return map;
    for (const [memberName, s] of Object.entries(parsed)) {
      if (!TEAM_MEMBERS.some((m) => m.name === memberName) || !s || typeof s !== "object") continue;
      map.set(memberName, {
        scope: s.scope === "all" ? "all" : "assigned",
        chapterKey: typeof s.chapterKey === "string" && s.chapterKey ? s.chapterKey : "GAL:1",
        mode: ["kjv", "parallel", "bsb"].includes(s.mode) ? s.mode : "parallel",
        refOpen: typeof s.refOpen === "boolean" ? s.refOpen : true
      });
    }
  } catch {}
  return map;
}

function saveScriptureSessions() {
  try {
    const obj = {};
    for (const [memberName, session] of state.scriptureSessions.entries()) {
      obj[memberName] = {
        scope: session.scope,
        chapterKey: session.chapterKey,
        mode: session.mode,
        refOpen: Boolean(session.refOpen)
      };
    }
    localStorage.setItem(SCRIPTURE_SESSIONS_KEY, JSON.stringify(obj));
  } catch {}
}

function loadSavedQuizSessions() {
  const map = new Map();
  try {
    const raw = localStorage.getItem(QUIZ_SESSIONS_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return map;
    for (const [memberName, s] of Object.entries(parsed)) {
      if (!TEAM_MEMBERS.some((m) => m.name === memberName) || !s || typeof s !== "object") continue;
      if (!Array.isArray(s.pool) || s.pool.length === 0) continue;
      const validPool = s.pool.every(
        (q) => q && typeof q.id === "string" && Array.isArray(q.options) && q.options.length >= 2 && typeof q.answer === "number"
      );
      if (!validPool) continue;
      const safeIndex = Math.max(0, Math.min(s.pool.length - 1, Number(s.index) || 0));
      map.set(memberName, {
        pool: s.pool,
        filter: ["All", "Easy", "Average", "Difficult"].includes(s.filter) ? s.filter : "All",
        isFullRun: Boolean(s.isFullRun),
        index: safeIndex,
        answers: s.answers && typeof s.answers === "object" && !Array.isArray(s.answers) ? s.answers : {},
        finished: Boolean(s.finished)
      });
    }
  } catch {}
  return map;
}

function saveQuizSessions() {
  try {
    const obj = {};
    for (const [memberName, session] of state.quizSessions.entries()) {
      obj[memberName] = {
        pool: session.pool,
        filter: session.filter,
        isFullRun: Boolean(session.isFullRun),
        index: session.index,
        answers: session.answers,
        finished: Boolean(session.finished)
      };
    }
    localStorage.setItem(QUIZ_SESSIONS_KEY, JSON.stringify(obj));
  } catch {}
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
  isOnline: typeof navigator === "undefined" ? true : navigator.onLine !== false,
  pendingSyncCount: getPendingTaskSyncCount(),
  offlineReady: false,
  offlineReadyVersion: null,
  offlineSyncToastShown: false,
  selectedDay: detectInitialBlitzDay(),
  hideCompleted: false,
  guideFontSize: getSavedFontSize(),
  guideCache: new Map(),
  scriptureData: null,
  scriptureSessions: loadSavedScriptureSessions(),
  quizSessions: loadSavedQuizSessions(),
  chatOpen: false,
  chatMuted: getSavedChatMuted(),
  chatMessages: [],
  chatMessageIds: new Set(),
  chatPinnedMessages: [],
  chatReactions: new Map(),
  chatPinnedOpen: false,
  chatEmojiOpen: false,
  chatEmojiCategory: CHAT_EMOJI_CATEGORIES[0].name,
  chatActiveMsgId: null,
  chatReactPickerMsgId: null,
  chatUnread: 0,
  chatSending: false,
  pendingUpdateVersion: null,
  progress: loadLocalProgress()
};

let presenceClient = null;
let progressSub = null;
let messagesSub = null;
let chatAudioCtx = null;
let deferredInstallPrompt = null;
let swRegistration = null;

// DOM Elements
const els = {
  homeBrandBtn: document.getElementById("home-brand-btn"),
  toastBanner: document.getElementById("toast-banner"),
  updateBanner: document.getElementById("update-banner"),
  updateBannerText: document.getElementById("update-banner-text"),
  updateReloadBtn: document.getElementById("update-reload-btn"),
  workspaceInner: document.querySelector(".workspace-inner"),

  offlineStatusPill: document.getElementById("offline-status-pill"),
  offlineStatusText: document.getElementById("offline-status-text"),
  installAppBtn: document.getElementById("install-app-btn"),

  presenceBar: document.getElementById("presence-bar"),
  presenceTrigger: document.getElementById("presence-trigger"),
  presenceStack: document.getElementById("presence-stack"),
  presencePopover: document.getElementById("presence-popover"),
  presencePopoverTitle: document.getElementById("presence-popover-title"),
  presenceCount: document.getElementById("presence-count"),
  presenceList: document.getElementById("presence-list"),
  presenceOfflineMeta: document.getElementById("presence-offline-meta"),
  presenceOfflineDot: document.getElementById("presence-offline-dot"),
  presenceOfflineText: document.getElementById("presence-offline-text"),
  switchPersonBtn: document.getElementById("switch-person-btn"),

  installGuideModal: document.getElementById("install-guide-modal"),
  installGuideTitle: document.getElementById("install-guide-title"),
  installGuideLead: document.getElementById("install-guide-lead"),
  installGuideSteps: document.getElementById("install-guide-steps"),
  installGuideCloseBtn: document.getElementById("install-guide-close-btn"),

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
  chatPinnedBar: document.getElementById("chat-pinned-bar"),
  chatPinnedPreview: document.getElementById("chat-pinned-preview"),
  chatPinnedPreviewText: document.getElementById("chat-pinned-preview-text"),
  chatPinnedToggle: document.getElementById("chat-pinned-toggle"),
  chatPinnedDrawer: document.getElementById("chat-pinned-drawer"),
  chatPinnedList: document.getElementById("chat-pinned-list"),
  chatMessages: document.getElementById("chat-messages"),
  chatOfflineNotice: document.getElementById("chat-offline-notice"),
  chatComposerWrap: document.getElementById("chat-composer-wrap"),
  chatEmojiPicker: document.getElementById("chat-emoji-picker"),
  chatEmojiTabs: document.getElementById("chat-emoji-tabs"),
  chatEmojiGrid: document.getElementById("chat-emoji-grid"),
  chatEmojiBtn: document.getElementById("chat-emoji-btn"),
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

/* =========================================================
   PWA INSTALL, SERVICE WORKER & CONNECTIVITY STATUS
   ========================================================= */

function isStandaloneDisplayMode() {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}

function isIosSafari() {
  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

function updateInstallButtonVisibility() {
  if (!els.installAppBtn) return;
  if (isStandaloneDisplayMode()) {
    els.installAppBtn.hidden = true;
    return;
  }
  const canShow = Boolean(deferredInstallPrompt) || isIosSafari();
  els.installAppBtn.hidden = !canShow;
}

function openInstallGuideModal() {
  if (!els.installGuideModal) return;
  closePresencePopover();
  if (isIosSafari()) {
    els.installGuideTitle.textContent = "Add to Home Screen";
    els.installGuideSteps.innerHTML = `
      <li>Tap the <strong>Share</strong> button (<span class="install-icon-inline" aria-hidden="true">⎋</span>) at the bottom or top of Safari.</li>
      <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
      <li>Tap <strong>Add</strong> in the upper-right corner — then open <strong>MFBC Quiz Bee</strong> anytime, even offline.</li>
    `;
  } else {
    els.installGuideTitle.textContent = "Install for Offline Study";
    els.installGuideSteps.innerHTML = `
      <li>Open your browser’s menu or click the <strong>Install</strong> icon in the address bar.</li>
      <li>Choose <strong>Install MFBC Quiz Bee</strong> (or <strong>Add to Home Screen</strong>).</li>
      <li>Launch the installed app anytime to study your guides, Scripture, quizzes, and PDFs offline.</li>
    `;
  }
  els.installGuideModal.hidden = false;
  document.body.classList.add("modal-open");
  requestAnimationFrame(() => els.installGuideCloseBtn && els.installGuideCloseBtn.focus());
}

function closeInstallGuideModal() {
  if (!els.installGuideModal) return;
  els.installGuideModal.hidden = true;
  if (els.identityModal.hidden) {
    document.body.classList.remove("modal-open");
  }
}

async function handleInstallButtonClick() {
  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    updateInstallButtonVisibility();
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === "accepted") {
        showToast("Installing MFBC Quiz Bee for offline study…", "success");
      }
    } catch {
      openInstallGuideModal();
    }
    return;
  }
  openInstallGuideModal();
}

function updateConnectivityUi() {
  const offline = !state.isOnline;
  const pending = state.pendingSyncCount;

  if (els.offlineStatusPill && els.offlineStatusText) {
    if (offline) {
      els.offlineStatusPill.hidden = false;
      els.offlineStatusPill.classList.remove("is-syncing");
      els.offlineStatusText.textContent =
        pending > 0 ? `Offline · ${pending} pending` : "Offline";
    } else if (pending > 0) {
      els.offlineStatusPill.hidden = false;
      els.offlineStatusPill.classList.add("is-syncing");
      els.offlineStatusText.textContent = `Syncing ${pending}…`;
    } else {
      els.offlineStatusPill.hidden = true;
      els.offlineStatusPill.classList.remove("is-syncing");
    }
  }

  if (els.presenceOfflineDot && els.presenceOfflineText) {
    els.presenceOfflineDot.classList.toggle("is-ready", state.offlineReady && !offline);
    els.presenceOfflineDot.classList.toggle("is-offline", offline);
    if (offline) {
      els.presenceOfflineText.textContent =
        pending > 0
          ? `Offline mode · ${pending} task update${pending === 1 ? "" : "s"} queued to sync`
          : state.offlineReady
            ? "Offline mode · Guides, Scripture, quiz & PDFs ready"
            : "Offline mode · Local study files active";
    } else if (state.offlineReady) {
      els.presenceOfflineText.textContent =
        pending > 0
          ? `Offline study ready · Syncing ${pending} update${pending === 1 ? "" : "s"}…`
          : "Offline study ready ✓ (Guides, Scripture, quiz & PDFs)";
    } else if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
      els.presenceOfflineText.textContent = "Saving guides, Scripture & PDFs for offline…";
    } else {
      els.presenceOfflineText.textContent = "Online";
    }
  }

  if (els.chatPanel) {
    els.chatPanel.classList.toggle("is-offline", offline);
  }
  if (els.chatOfflineNotice) {
    els.chatOfflineNotice.hidden = !offline;
  }
  if (els.chatInput) {
    els.chatInput.disabled = offline;
    els.chatInput.placeholder = offline ? "Offline — reconnect to send a message…" : "Message the team…";
  }
  if (els.chatEmojiBtn) {
    els.chatEmojiBtn.disabled = offline;
    if (offline && state.chatEmojiOpen) {
      setEmojiPickerOpen(false);
    }
  }
  if (els.chatSendBtn) {
    els.chatSendBtn.disabled = offline || state.chatSending || !els.chatInput.value.trim();
  }
}

function handleOfflineReadySignal(payload, { announce = false } = {}) {
  const ready = Boolean(payload && payload.ready !== false);
  state.offlineReady = ready;
  if (payload && payload.version) {
    state.offlineReadyVersion = payload.version;
  }
  updateConnectivityUi();

  if (announce && ready && payload && payload.version) {
    try {
      const lastAnnounced = localStorage.getItem(OFFLINE_READY_TOAST_KEY);
      if (lastAnnounced !== payload.version) {
        localStorage.setItem(OFFLINE_READY_TOAST_KEY, payload.version);
        showToast("Ready for offline study — all guides, Scripture, quiz & PDFs saved.", "success");
      }
    } catch {}
  }
}

function requestOfflineStatusFromSw() {
  if (!("serviceWorker" in navigator) || !navigator.serviceWorker.controller) return;
  try {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => {
      if (event.data && event.data.type === "OFFLINE_STATUS") {
        handleOfflineReadySignal(event.data, { announce: false });
      }
    };
    navigator.serviceWorker.controller.postMessage({ type: "GET_OFFLINE_STATUS" }, [channel.port2]);
  } catch {}
}

function registerServiceWorker() {
  if (window.location.protocol === "file:" || !("serviceWorker" in navigator)) {
    updateConnectivityUi();
    return;
  }

  navigator.serviceWorker.addEventListener("message", (event) => {
    const data = event.data || {};
    if (data.type === "OFFLINE_READY") {
      handleOfflineReadySignal({ ...data, ready: true }, { announce: true });
    } else if (data.type === "OFFLINE_STATUS") {
      handleOfflineReadySignal(data, { announce: false });
    }
  });

  navigator.serviceWorker.register("./sw.js", { scope: "./" })
    .then((reg) => {
      swRegistration = reg;
      if (navigator.serviceWorker.controller) {
        requestOfflineStatusFromSw();
      }
    })
    .catch(() => {
      updateConnectivityUi();
    });

  navigator.serviceWorker.ready
    .then(() => {
      requestOfflineStatusFromSw();
    })
    .catch(() => {});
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

  const offline = !state.isOnline;
  const visibleMembers = offline
    ? [getMemberObj(state.sessionMember)]
    : (() => {
        const onlineSet = new Set(state.onlineMembers);
        onlineSet.add(state.sessionMember);
        return TEAM_MEMBERS.filter((m) => onlineSet.has(m.name));
      })();

  els.presenceBar.hidden = false;
  els.presenceTrigger.setAttribute(
    "aria-label",
    offline
      ? `${state.sessionMember} (Offline) — open menu to switch person`
      : `${visibleMembers.length} online: ${visibleMembers.map((m) => m.name).join(", ")}`
  );

  els.presenceStack.innerHTML = visibleMembers.map((m) => {
    const isMe = m.name === state.sessionMember;
    return `
      <span
        class="presence-avatar${isMe ? " is-self" : ""}${offline ? " is-offline" : ""}"
        style="--badge-bg: ${m.badgeColor}"
        title="${m.name}${isMe ? " (You)" : ""} · ${offline ? "Offline" : "Online"}"
        aria-hidden="true"
      >${m.monogram}</span>
    `;
  }).join("");

  if (els.presencePopoverTitle) {
    els.presencePopoverTitle.textContent = offline ? "Offline Mode" : "Online Now";
  }
  els.presenceCount.textContent = offline ? "Offline" : String(visibleMembers.length);
  if (els.chatOnlineMeta) {
    els.chatOnlineMeta.textContent = offline ? "Offline · read-only" : `${visibleMembers.length} online`;
  }
  els.presenceList.innerHTML = visibleMembers.map((m) => {
    const isMe = m.name === state.sessionMember;
    return `
      <li class="presence-list-item">
        <span class="presence-list-left">
          <span class="presence-avatar-sm" style="--badge-bg: ${m.badgeColor}" aria-hidden="true">${m.monogram}</span>
          <span class="presence-list-name">${m.name}${isMe ? ' <span class="presence-you">(You)</span>' : ""}</span>
        </span>
        <span class="presence-status-pill${offline ? " is-offline" : ""}">
          <span class="presence-online-dot" aria-hidden="true"></span>
          ${offline ? "Offline" : "Online"}
        </span>
      </li>
    `;
  }).join("");

  updateConnectivityUi();
}

function startOrUpdatePresence(memberName) {
  state.sessionMember = memberName;
  try {
    localStorage.setItem(SESSION_MEMBER_KEY, memberName);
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

function getMessageReactionMap(messageId) {
  const key = Number(messageId);
  if (!state.chatReactions.has(key)) {
    state.chatReactions.set(key, new Map());
  }
  return state.chatReactions.get(key);
}

function addReactionToState(messageId, member, emoji) {
  if (!messageId || !member || !emoji) return;
  const emojiMap = getMessageReactionMap(messageId);
  if (!emojiMap.has(emoji)) emojiMap.set(emoji, new Set());
  emojiMap.get(emoji).add(member);
}

function removeReactionFromState(messageId, member, emoji) {
  const key = Number(messageId);
  const emojiMap = state.chatReactions.get(key);
  if (!emojiMap) return;
  const members = emojiMap.get(emoji);
  if (!members) return;
  members.delete(member);
  if (members.size === 0) emojiMap.delete(emoji);
  if (emojiMap.size === 0) state.chatReactions.delete(key);
}

function upsertPinnedMessageState(msg) {
  if (!msg || !msg.id) return;
  const id = Number(msg.id);
  const idx = state.chatPinnedMessages.findIndex((p) => Number(p.id) === id);
  if (msg.pinned) {
    if (idx === -1) state.chatPinnedMessages.push(msg);
    else state.chatPinnedMessages[idx] = { ...state.chatPinnedMessages[idx], ...msg };
    state.chatPinnedMessages.sort((a, b) => {
      const ta = a.pinned_at || a.created_at || "";
      const tb = b.pinned_at || b.created_at || "";
      return tb.localeCompare(ta) || Number(b.id) - Number(a.id);
    });
  } else if (idx !== -1) {
    state.chatPinnedMessages.splice(idx, 1);
  }
}

function renderPinnedBar() {
  const pins = state.chatPinnedMessages;
  if (pins.length === 0) {
    state.chatPinnedOpen = false;
    els.chatPinnedBar.hidden = true;
    els.chatPinnedDrawer.hidden = true;
    els.chatPinnedToggle.setAttribute("aria-expanded", "false");
    return;
  }

  els.chatPinnedBar.hidden = false;
  const latest = pins[0];
  const singleLine = String(latest.body || "").replace(/\s+/g, " ").trim();
  els.chatPinnedPreview.dataset.jumpMsgId = String(latest.id);
  els.chatPinnedPreviewText.textContent = `${latest.sender}: ${singleLine}`;
  els.chatPinnedToggle.textContent = `Pinned (${pins.length})`;
  els.chatPinnedToggle.setAttribute("aria-expanded", String(state.chatPinnedOpen));
  els.chatPinnedDrawer.hidden = !state.chatPinnedOpen;

  if (state.chatPinnedOpen) {
    els.chatPinnedList.innerHTML = pins.map((m) => {
      const bodyHtml = escapeChatHtml(m.body).replace(/\n/g, "<br>");
      const pinnedMeta = m.pinned_by ? `Pinned by ${escapeChatHtml(m.pinned_by)}` : "Pinned";
      return `
        <li class="chat-pinned-item">
          <div class="chat-pinned-item-top">
            <span class="chat-pinned-item-sender">${escapeChatHtml(m.sender)}</span>
            <span class="chat-pinned-item-meta">${pinnedMeta}</span>
          </div>
          <div class="chat-pinned-item-body">${bodyHtml}</div>
          <div class="chat-pinned-item-actions">
            <button type="button" class="chat-mini-link" data-jump-msg-id="${m.id}">Jump</button>
            <button type="button" class="chat-mini-link danger" data-unpin-msg-id="${m.id}">Unpin</button>
          </div>
        </li>
      `;
    }).join("");
  }
}

function jumpToChatMessage(messageId) {
  state.chatPinnedOpen = false;
  renderPinnedBar();
  const el = els.chatMessages.querySelector(`[data-msg-id="${Number(messageId)}"]`);
  if (!el) {
    showToast("That pinned message is older than the last 100 messages.", "info");
    return;
  }
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("is-highlighted");
  void el.offsetWidth;
  el.classList.add("is-highlighted");
  setTimeout(() => el.classList.remove("is-highlighted"), 1700);
}

function renderEmojiPicker() {
  els.chatEmojiTabs.innerHTML = CHAT_EMOJI_CATEGORIES.map((cat) => {
    const active = cat.name === state.chatEmojiCategory;
    return `
      <button
        type="button"
        role="tab"
        class="chat-emoji-tab"
        aria-selected="${active}"
        data-emoji-cat="${cat.name}"
        title="${cat.name}"
      ><span aria-hidden="true">${cat.icon}</span> ${cat.name}</button>
    `;
  }).join("");

  const currentCat =
    CHAT_EMOJI_CATEGORIES.find((c) => c.name === state.chatEmojiCategory) || CHAT_EMOJI_CATEGORIES[0];
  els.chatEmojiGrid.innerHTML = currentCat.emojis.map(
    (emoji) => `<button type="button" class="chat-emoji-cell" data-insert-emoji="${emoji}" aria-label="Insert ${emoji}">${emoji}</button>`
  ).join("");
}

function setEmojiPickerOpen(open) {
  state.chatEmojiOpen = Boolean(open);
  els.chatEmojiPicker.hidden = !state.chatEmojiOpen;
  els.chatEmojiBtn.setAttribute("aria-expanded", String(state.chatEmojiOpen));
  if (state.chatEmojiOpen) {
    state.chatReactPickerMsgId = null;
    renderEmojiPicker();
  }
}

function insertEmojiIntoChatInput(emoji) {
  const input = els.chatInput;
  const start = typeof input.selectionStart === "number" ? input.selectionStart : input.value.length;
  const end = typeof input.selectionEnd === "number" ? input.selectionEnd : input.value.length;
  const nextVal = input.value.slice(0, start) + emoji + input.value.slice(end);
  if (nextVal.length > 500) return;
  input.value = nextVal;
  const cursor = start + emoji.length;
  input.focus();
  try {
    input.setSelectionRange(cursor, cursor);
  } catch {}
  autoSizeChatInput();
}

function renderChatMessages({ stickToBottom = true } = {}) {
  renderPinnedBar();

  if (state.chatMessages.length === 0) {
    els.chatMessages.innerHTML = `<p class="chat-empty">No messages yet. Say hello to the team!</p>`;
    return;
  }

  const wasNearBottom =
    els.chatMessages.scrollHeight - els.chatMessages.scrollTop - els.chatMessages.clientHeight < 64;

  els.chatMessages.innerHTML = state.chatMessages.map((m) => {
    const id = Number(m.id);
    const isOwn = state.sessionMember && m.sender === state.sessionMember;
    const member = getMemberObj(m.sender);
    const bodyHtml = escapeChatHtml(m.body).replace(/\n/g, "<br>");
    const isActionsOpen = state.chatActiveMsgId === id || state.chatReactPickerMsgId === id;
    const isReactOpen = state.chatReactPickerMsgId === id;

    const emojiMap = state.chatReactions.get(id);
    const pillsHtml = emojiMap && emojiMap.size > 0
      ? `
        <div class="chat-reactions-row">
          ${CHAT_REACTIONS.filter((e) => emojiMap.has(e)).map((emoji) => {
            const members = [...emojiMap.get(emoji)];
            const reactedByMe = Boolean(state.sessionMember && emojiMap.get(emoji).has(state.sessionMember));
            const title = `${emoji} ${members.join(", ")}`;
            return `
              <button
                type="button"
                class="chat-reaction-pill${reactedByMe ? " is-active" : ""}"
                data-react-msg-id="${id}"
                data-react-emoji="${emoji}"
                aria-pressed="${reactedByMe}"
                title="${escapeChatHtml(title)}"
              >
                <span aria-hidden="true">${emoji}</span>
                <span>${members.length}</span>
              </button>
            `;
          }).join("")}
        </div>
      `
      : "";

    const reactTrayHtml = isReactOpen
      ? `
        <div class="chat-react-tray" role="group" aria-label="Add reaction">
          ${CHAT_REACTIONS.map((emoji) => {
            const reactedByMe = Boolean(
              state.sessionMember && emojiMap && emojiMap.has(emoji) && emojiMap.get(emoji).has(state.sessionMember)
            );
            return `
              <button
                type="button"
                class="chat-react-opt${reactedByMe ? " is-active" : ""}"
                data-react-msg-id="${id}"
                data-react-emoji="${emoji}"
                aria-pressed="${reactedByMe}"
                aria-label="React with ${emoji}"
              >${emoji}</button>
            `;
          }).join("")}
        </div>
      `
      : "";

    const pinnedTag = m.pinned
      ? `<span class="chat-msg-pinned-tag" title="Pinned${m.pinned_by ? ` by ${escapeChatHtml(m.pinned_by)}` : ""}">📌 Pinned</span>`
      : "";

    return `
      <div class="chat-msg${isOwn ? " is-own" : ""}${m.pinned ? " is-pinned" : ""}${isActionsOpen ? " is-actions-open" : ""}" data-msg-id="${id}">
        ${isOwn ? "" : `<span class="chat-msg-avatar" style="--badge-bg: ${member.badgeColor}" aria-hidden="true">${member.monogram}</span>`}
        <div class="chat-msg-col">
          <div class="chat-msg-meta">
            <span class="chat-msg-sender">${isOwn ? "You" : escapeChatHtml(m.sender)}</span>
            <span class="chat-msg-time">${formatChatTime(m.created_at)}</span>
            ${pinnedTag}
          </div>
          <div class="chat-msg-bubble-row">
            <div class="chat-msg-bubble" data-msg-tap="${id}">${bodyHtml}</div>
            <div class="chat-msg-actions" role="group" aria-label="Message actions">
              <button
                type="button"
                class="chat-action-btn"
                data-open-react="${id}"
                aria-label="React to message"
                title="React"
              >☺+</button>
              <button
                type="button"
                class="chat-action-btn${m.pinned ? " is-pinned-btn" : ""}"
                data-toggle-pin="${id}"
                aria-label="${m.pinned ? "Unpin message" : "Pin message"}"
                title="${m.pinned ? "Unpin" : "Pin message"}"
              >📌</button>
            </div>
          </div>
          ${reactTrayHtml}
          ${pillsHtml}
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
    if (state.isOnline) {
      requestAnimationFrame(() => els.chatInput.focus());
    }
  } else {
    setEmojiPickerOpen(false);
    state.chatPinnedOpen = false;
    state.chatActiveMsgId = null;
    state.chatReactPickerMsgId = null;
  }
}

function serializeChatReactions() {
  const reactions = [];
  for (const [messageId, emojiMap] of state.chatReactions.entries()) {
    for (const [emoji, members] of emojiMap.entries()) {
      for (const member of members) {
        reactions.push({ message_id: messageId, member, emoji });
      }
    }
  }
  return reactions;
}

function persistChatCacheFromState() {
  saveCachedMessages({
    messages: state.chatMessages,
    pinnedMessages: state.chatPinnedMessages,
    reactions: serializeChatReactions()
  });
}

function hydrateChatFromCache() {
  const cached = loadCachedMessages();
  if (!cached || (cached.messages.length === 0 && cached.pinnedMessages.length === 0)) return;
  state.chatMessages = [];
  state.chatMessageIds.clear();
  for (const m of cached.messages) {
    const normalized = { ...m, id: Number(m.id) };
    state.chatMessageIds.add(normalized.id);
    state.chatMessages.push(normalized);
  }
  state.chatPinnedMessages = (cached.pinnedMessages || []).map((m) => ({ ...m, id: Number(m.id) }));
  state.chatReactions.clear();
  for (const r of cached.reactions || []) {
    addReactionToState(r.message_id, r.member, r.emoji);
  }
  recomputeChatUnread();
  renderChatMessages({ stickToBottom: state.chatOpen });
}

function appendIncomingMessage(msg, { isLive = false } = {}) {
  if (!msg || state.chatMessageIds.has(Number(msg.id))) return;
  const normalized = { ...msg, id: Number(msg.id) };
  state.chatMessageIds.add(normalized.id);
  state.chatMessages.push(normalized);
  if (normalized.pinned) upsertPinnedMessageState(normalized);
  if (state.chatMessages.length > 150) {
    const dropped = state.chatMessages.shift();
    if (dropped) state.chatMessageIds.delete(Number(dropped.id));
  }
  persistChatCacheFromState();

  const isFromTeammate = state.sessionMember && normalized.sender !== state.sessionMember;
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

function applyMessageUpdate(updatedRow) {
  if (!updatedRow || !updatedRow.id) return;
  const id = Number(updatedRow.id);
  const existing = state.chatMessages.find((m) => Number(m.id) === id);
  if (existing) {
    existing.pinned = Boolean(updatedRow.pinned);
    existing.pinned_by = updatedRow.pinned_by || null;
    existing.pinned_at = updatedRow.pinned_at || null;
  }
  upsertPinnedMessageState({ ...(existing || {}), ...updatedRow, id });
  persistChatCacheFromState();
  renderChatMessages({ stickToBottom: false });
}

async function handleToggleReaction(messageId, emoji) {
  if (!state.sessionMember) return;
  if (!state.isOnline) {
    showToast("You're offline — reconnect to react to messages.", "info");
    return;
  }
  const id = Number(messageId);
  const emojiMap = state.chatReactions.get(id);
  const currentlyActive = Boolean(emojiMap && emojiMap.has(emoji) && emojiMap.get(emoji).has(state.sessionMember));

  state.chatReactPickerMsgId = null;
  state.chatActiveMsgId = null;

  if (currentlyActive) {
    removeReactionFromState(id, state.sessionMember, emoji);
  } else {
    addReactionToState(id, state.sessionMember, emoji);
  }
  renderChatMessages({ stickToBottom: false });

  const result = await toggleMessageReaction({
    messageId: id,
    member: state.sessionMember,
    emoji,
    active: currentlyActive
  });

  if (!result.ok) {
    // Revert optimistic toggle
    if (currentlyActive) addReactionToState(id, state.sessionMember, emoji);
    else removeReactionFromState(id, state.sessionMember, emoji);
    renderChatMessages({ stickToBottom: false });
    showToast(`Could not update reaction (${result.error})`, "error");
    return;
  }
  persistChatCacheFromState();
}

async function handleTogglePin(messageId, explicitNextPinned = null) {
  if (!state.sessionMember) return;
  if (!state.isOnline) {
    showToast("You're offline — reconnect to pin or unpin messages.", "info");
    return;
  }
  const id = Number(messageId);
  const msg =
    state.chatMessages.find((m) => Number(m.id) === id) ||
    state.chatPinnedMessages.find((m) => Number(m.id) === id);
  if (!msg) return;

  const nextPinned = explicitNextPinned !== null ? Boolean(explicitNextPinned) : !msg.pinned;
  const prevState = { pinned: msg.pinned, pinned_by: msg.pinned_by, pinned_at: msg.pinned_at };

  state.chatActiveMsgId = null;
  state.chatReactPickerMsgId = null;

  applyMessageUpdate({
    ...msg,
    pinned: nextPinned,
    pinned_by: nextPinned ? state.sessionMember : null,
    pinned_at: nextPinned ? new Date().toISOString() : null
  });

  const result = await setMessagePinned(id, nextPinned, state.sessionMember);
  if (!result.ok) {
    applyMessageUpdate({ ...msg, ...prevState });
    showToast(`Could not update pin (${result.error})`, "error");
    return;
  }
  if (result.message) {
    applyMessageUpdate(result.message);
  }
}

async function syncInitialMessages() {
  const result = await fetchRecentMessages(100);
  if (!result.ok) {
    if (state.chatMessages.length === 0 && (result.messages.length > 0 || result.pinnedMessages.length > 0)) {
      hydrateChatFromCache();
    }
    return;
  }
  state.chatMessages = [];
  state.chatMessageIds.clear();
  for (const m of result.messages) {
    const normalized = { ...m, id: Number(m.id) };
    state.chatMessageIds.add(normalized.id);
    state.chatMessages.push(normalized);
  }
  state.chatPinnedMessages = (result.pinnedMessages || []).map((m) => ({ ...m, id: Number(m.id) }));
  state.chatReactions.clear();
  for (const r of result.reactions || []) {
    addReactionToState(r.message_id, r.member, r.emoji);
  }
  recomputeChatUnread();
  renderChatMessages({ stickToBottom: state.chatOpen });
}

/* =========================================================
   LIVE VERSION CHECKER & SMART AUTO-RELOAD
   ========================================================= */

function cleanReloadQueryParams() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has("v") || url.searchParams.has("recover")) {
      url.searchParams.delete("v");
      url.searchParams.delete("recover");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  } catch {}
}

function isUserBusyForReload() {
  if (els.chatInput && els.chatInput.value.trim().length > 0) {
    return true;
  }
  if (state.activeView === "quiz" && state.selectedMember) {
    const session = state.quizSessions.get(state.selectedMember);
    if (session && !session.finished && Object.keys(session.answers).length > 0) {
      return true;
    }
  }
  return false;
}

function showUpdateBanner(message) {
  if (!els.updateBanner || !els.updateBannerText) return;
  els.updateBannerText.textContent = message;
  els.updateBanner.hidden = false;
}

function performCacheBustedReload(targetVersion) {
  if (!state.isOnline) {
    showToast("You're offline — updates will apply once you reconnect.", "info");
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set("v", String(targetVersion || Date.now()));
  url.searchParams.delete("recover");
  window.location.replace(url.toString());
}

function canAutoReloadForVersion(targetVersion) {
  try {
    const lastTarget = sessionStorage.getItem(AUTO_RELOAD_TARGET_KEY);
    const lastAt = Number(sessionStorage.getItem(AUTO_RELOAD_AT_KEY) || 0);
    if (lastTarget === targetVersion && Date.now() - lastAt < 30000) {
      return false;
    }
    sessionStorage.setItem(AUTO_RELOAD_TARGET_KEY, String(targetVersion));
    sessionStorage.setItem(AUTO_RELOAD_AT_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

function maybeApplyDeferredUpdate() {
  if (!state.isOnline || !state.pendingUpdateVersion || isUserBusyForReload()) return;
  const target = state.pendingUpdateVersion;
  if (canAutoReloadForVersion(target)) {
    state.pendingUpdateVersion = null;
    showToast("Updating dashboard to the latest version…", "info");
    setTimeout(() => performCacheBustedReload(target), 280);
  } else {
    showUpdateBanner("A newer version of the dashboard is live.");
  }
}

async function checkForDashboardUpdate() {
  if (window.location.protocol === "file:" || !state.isOnline) return;
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const remoteVersion = data && typeof data.version === "string" ? data.version.trim() : "";
    if (!remoteVersion || remoteVersion === APP_VERSION) return;

    if (swRegistration && typeof swRegistration.update === "function") {
      swRegistration.update().catch(() => {});
    }

    state.pendingUpdateVersion = remoteVersion;
    if (isUserBusyForReload()) {
      showUpdateBanner("New dashboard update ready — will refresh when you finish, or refresh now.");
      return;
    }

    if (canAutoReloadForVersion(remoteVersion)) {
      state.pendingUpdateVersion = null;
      showToast("Updating dashboard to the latest version…", "info");
      setTimeout(() => performCacheBustedReload(remoteVersion), 320);
    } else {
      showUpdateBanner("A newer version of the dashboard is live.");
    }
  } catch {
    // Offline or transient network issue; retry on next focus/interval
  }
}

function autoSizeChatInput() {
  els.chatInput.style.height = "auto";
  els.chatInput.style.height = `${Math.min(els.chatInput.scrollHeight, 96)}px`;
  els.chatSendBtn.disabled = !state.isOnline || state.chatSending || !els.chatInput.value.trim();
  if (!els.chatInput.value.trim()) {
    maybeApplyDeferredUpdate();
  }
}

async function handleChatSubmit() {
  if (!state.sessionMember || state.chatSending) return;
  if (!state.isOnline) {
    showToast("You're offline — reconnect to send messages.", "info");
    return;
  }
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
  saveLastView();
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
  els.downloadPdfBtn.href = `${member.pdfPath}?v=${encodeURIComponent(APP_VERSION)}`;
  els.downloadPdfBtn.setAttribute("download", member.pdfPath.split("/").pop());

  if (state.guideCache.has(member.name)) {
    els.guideArticle.innerHTML = state.guideCache.get(member.name);
    buildGuideToc();
    return;
  }

  els.guideToc.innerHTML = "";
  els.guideArticle.innerHTML = `<p class="muted-text">Loading ${member.name}'s KJV study guide…</p>`;
  try {
    const res = await fetch(`${member.guidePath}?v=${encodeURIComponent(APP_VERSION)}`, {
      cache: "no-cache"
    });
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
    const res = await fetch(`data/scripture.json?v=${encodeURIComponent(APP_VERSION)}`, {
      cache: "no-cache"
    });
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
  saveScriptureSessions();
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
  saveQuizSessions();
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
  saveQuizSessions();
  renderQuiz();
}

async function handleQuizNext() {
  if (!state.selectedMember) return;
  const memberName = state.selectedMember;
  const session = getQuizSession(memberName);

  if (session.index + 1 < session.pool.length) {
    session.index += 1;
    saveQuizSessions();
    renderQuiz();
    return;
  }

  session.finished = true;
  saveQuizSessions();
  renderQuiz();

  // Auto-mark this member's Day 4 Quiz task done ONLY when they complete their own full quiz
  if (session.isFullRun && isViewingOwnChecklist()) {
    const day4TaskId = `d4-${memberName.toLowerCase()}`;
    if (!isTaskDone(day4TaskId)) {
      await handleTaskToggle(day4TaskId, true);
      showToast(`Day 4 Quiz marked complete for ${memberName}!`, "success");
    }
  }
  maybeApplyDeferredUpdate();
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
    saveLastView();
    return;
  }

  if (!state.selectedMember) {
    state.selectedMember = state.sessionMember || TEAM_MEMBERS[0].name;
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
  saveLastView();

  if (viewName === "guides") {
    loadSelectedGuide();
  } else if (viewName === "scripture") {
    renderScripture();
  } else if (viewName === "quiz") {
    renderQuiz();
  }
  maybeApplyDeferredUpdate();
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
  state.pendingSyncCount =
    typeof result.pendingCount === "number" ? result.pendingCount : getPendingTaskSyncCount();
  updateConnectivityUi();

  if (result.flushed > 0) {
    state.offlineSyncToastShown = false;
    showToast(
      `Synced ${result.flushed} offline task update${result.flushed === 1 ? "" : "s"}!`,
      "success"
    );
  }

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
  state.pendingSyncCount =
    typeof result.pendingCount === "number" ? result.pendingCount : getPendingTaskSyncCount();
  syncTaskRowInPlace(taskId);
  updateConnectivityUi();

  if (result.queued) {
    if (!state.offlineSyncToastShown) {
      state.offlineSyncToastShown = true;
      showToast("Saved offline — will sync automatically when you're back online.", "info");
    }
    return;
  }

  state.offlineSyncToastShown = false;
  if (!result.ok) {
    showToast(result.error, "error");
  }
}

function bindEvents() {
  // Brand title & sidebar Home button return to Homepage
  els.homeBrandBtn.addEventListener("click", () => goHome());
  els.sidebarHomeBtn.addEventListener("click", () => goHome());

  if (els.updateReloadBtn) {
    els.updateReloadBtn.addEventListener("click", () => {
      performCacheBustedReload(state.pendingUpdateVersion || Date.now());
    });
  }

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
    setEmojiPickerOpen(false);
    handleChatSubmit();
  });

  // Pinned messages bar & drawer
  els.chatPinnedPreview.addEventListener("click", () => {
    const id = els.chatPinnedPreview.dataset.jumpMsgId;
    if (id) jumpToChatMessage(Number(id));
  });

  els.chatPinnedToggle.addEventListener("click", () => {
    state.chatPinnedOpen = !state.chatPinnedOpen;
    renderPinnedBar();
  });

  els.chatPinnedList.addEventListener("click", (e) => {
    const jumpBtn = e.target.closest("[data-jump-msg-id]");
    if (jumpBtn) {
      jumpToChatMessage(Number(jumpBtn.dataset.jumpMsgId));
      return;
    }
    const unpinBtn = e.target.closest("[data-unpin-msg-id]");
    if (unpinBtn) {
      handleTogglePin(Number(unpinBtn.dataset.unpinMsgId), false);
    }
  });

  // Composer emoji picker
  els.chatEmojiPicker.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  els.chatEmojiBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setEmojiPickerOpen(!state.chatEmojiOpen);
  });

  els.chatEmojiTabs.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-emoji-cat]");
    if (!tab) return;
    state.chatEmojiCategory = tab.dataset.emojiCat;
    renderEmojiPicker();
  });

  els.chatEmojiGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-insert-emoji]");
    if (!btn) return;
    insertEmojiIntoChatInput(btn.dataset.insertEmoji);
  });

  // Message reactions, pin button & mobile tap-to-reveal
  els.chatMessages.addEventListener("click", (e) => {
    const reactChoice = e.target.closest("[data-react-msg-id][data-react-emoji]");
    if (reactChoice) {
      handleToggleReaction(Number(reactChoice.dataset.reactMsgId), reactChoice.dataset.reactEmoji);
      return;
    }
    const openReact = e.target.closest("[data-open-react]");
    if (openReact) {
      e.stopPropagation();
      const id = Number(openReact.dataset.openReact);
      setEmojiPickerOpen(false);
      state.chatReactPickerMsgId = state.chatReactPickerMsgId === id ? null : id;
      state.chatActiveMsgId = state.chatReactPickerMsgId;
      renderChatMessages({ stickToBottom: false });
      return;
    }
    const pinBtn = e.target.closest("[data-toggle-pin]");
    if (pinBtn) {
      handleTogglePin(Number(pinBtn.dataset.togglePin));
      return;
    }
    const bubble = e.target.closest("[data-msg-tap]");
    if (bubble) {
      const id = Number(bubble.dataset.msgTap);
      state.chatReactPickerMsgId = null;
      state.chatActiveMsgId = state.chatActiveMsgId === id ? null : id;
      renderChatMessages({ stickToBottom: false });
    }
  });

  document.addEventListener("click", (e) => {
    if (
      state.chatEmojiOpen &&
      !els.chatEmojiPicker.contains(e.target) &&
      !els.chatEmojiBtn.contains(e.target)
    ) {
      setEmojiPickerOpen(false);
    }
    if (state.chatReactPickerMsgId !== null && !e.target.closest(".chat-msg")) {
      state.chatReactPickerMsgId = null;
      state.chatActiveMsgId = null;
      renderChatMessages({ stickToBottom: false });
    }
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

  // PWA Install button & guide modal
  if (els.installAppBtn) {
    els.installAppBtn.addEventListener("click", () => handleInstallButtonClick());
  }
  if (els.installGuideCloseBtn) {
    els.installGuideCloseBtn.addEventListener("click", () => closeInstallGuideModal());
  }
  if (els.installGuideModal) {
    els.installGuideModal.addEventListener("click", (e) => {
      if (e.target === els.installGuideModal) {
        closeInstallGuideModal();
      }
    });
  }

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
    saveScriptureSessions();
    renderScripture();
  });

  els.scriptureModeGroup.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scripture-mode]");
    if (!btn || !state.selectedMember) return;
    const session = getScriptureSession(state.selectedMember);
    session.mode = btn.dataset.scriptureMode;
    saveScriptureSessions();
    renderScripture();
  });

  els.scriptureNav.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scripture-ch]");
    if (!btn || !state.selectedMember || !btn.dataset.scriptureCh) return;
    const session = getScriptureSession(state.selectedMember);
    session.chapterKey = btn.dataset.scriptureCh;
    saveScriptureSessions();
    renderScripture();
  });

  els.scriptureRefToggle.addEventListener("click", () => {
    if (!state.selectedMember) return;
    const session = getScriptureSession(state.selectedMember);
    session.refOpen = !session.refOpen;
    saveScriptureSessions();
    renderScripture();
  });

  els.scriptureReader.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-scripture-ch]");
    if (!btn || !state.selectedMember || !btn.dataset.scriptureCh) return;
    const session = getScriptureSession(state.selectedMember);
    session.chapterKey = btn.dataset.scriptureCh;
    saveScriptureSessions();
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
      if (els.installGuideModal && !els.installGuideModal.hidden) {
        closeInstallGuideModal();
        return;
      }
      if (!els.presencePopover.hidden) {
        closePresencePopover();
        return;
      }
      if (state.chatEmojiOpen) {
        setEmojiPickerOpen(false);
        return;
      }
      if (state.chatReactPickerMsgId !== null) {
        state.chatReactPickerMsgId = null;
        state.chatActiveMsgId = null;
        renderChatMessages({ stickToBottom: false });
        return;
      }
      if (state.chatPinnedOpen) {
        state.chatPinnedOpen = false;
        renderPinnedBar();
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

    if (!els.identityModal.hidden || (els.installGuideModal && !els.installGuideModal.hidden)) return;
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
  hydrateChatFromCache();
  updateConnectivityUi();
  updateInstallButtonVisibility();

  // Capture browser install prompt for Android & Desktop one-tap install
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallButtonVisibility();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    closeInstallGuideModal();
    updateInstallButtonVisibility();
    showToast("MFBC Quiz Bee installed — ready for offline study!", "success");
  });

  if (state.sessionMember) {
    const savedView = loadSavedLastView();
    if (savedView && savedView.day) {
      state.selectedDay = savedView.day;
    }
    const initialMember = (savedView && savedView.member) || state.sessionMember;
    const initialView =
      savedView && ["tracker", "guides", "scripture", "quiz"].includes(savedView.view)
        ? savedView.view
        : "tracker";
    state.selectedMember = initialMember;
    renderAll();
    switchView(initialView);
    startOrUpdatePresence(state.sessionMember);
  } else {
    renderAll();
    switchView("home");
    openIdentityModal({ allowCancel: false });
  }

  window.__DASHBOARD_BOOTED__ = true;
  cleanReloadQueryParams();
  registerServiceWorker();
  syncInitialProgress();
  syncInitialMessages();

  progressSub = subscribeToProgress({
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

  messagesSub = subscribeToMessages({
    onMessage: (row) => appendIncomingMessage(row, { isLive: true }),
    onUpdate: (row) => applyMessageUpdate(row),
    onReactionAdd: (row) => {
      addReactionToState(row.message_id, row.member, row.emoji);
      persistChatCacheFromState();
      renderChatMessages({ stickToBottom: false });
    },
    onReactionRemove: (row) => {
      removeReactionFromState(row.message_id, row.member, row.emoji);
      persistChatCacheFromState();
      renderChatMessages({ stickToBottom: false });
    }
  });

  // Check for newer deployed version shortly after startup, on tab focus, and every 2 minutes
  setTimeout(() => checkForDashboardUpdate(), 1500);
  const versionInterval = setInterval(() => {
    if (document.visibilityState === "visible") {
      checkForDashboardUpdate();
    }
  }, 120000);

  window.addEventListener("offline", () => {
    state.isOnline = false;
    renderPresence();
    updateConnectivityUi();
    renderChatMessages({ stickToBottom: false });
  });

  window.addEventListener("online", () => {
    state.isOnline = true;
    renderPresence();
    updateConnectivityUi();
    if (progressSub) progressSub.reconnect();
    if (messagesSub) messagesSub.reconnect();
    if (presenceClient) presenceClient.reconnect();
    syncInitialProgress();
    syncInitialMessages();
    checkForDashboardUpdate();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      state.isOnline = navigator.onLine !== false;
      updateConnectivityUi();
      if (state.isOnline) {
        syncInitialProgress();
        syncInitialMessages();
        checkForDashboardUpdate();
      }
    }
  });

  window.addEventListener("beforeunload", () => {
    clearInterval(versionInterval);
    if (progressSub) progressSub.unsubscribe();
    if (messagesSub) messagesSub.unsubscribe();
    if (presenceClient) presenceClient.unsubscribe();
  });
}

init();
