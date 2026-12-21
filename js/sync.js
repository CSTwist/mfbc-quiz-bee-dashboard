import {
  SYNC_STORAGE_KEY,
  PROGRESS_STORAGE_KEY,
  detectGitHubRepo
} from "./config.js";

const DEFAULT_PROGRESS = {
  tasks: {},
  updatedAt: null
};

export function getSyncConfig() {
  const detected = detectGitHubRepo();
  let saved = {};
  try {
    const raw = localStorage.getItem(SYNC_STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }
  return {
    owner: (saved.owner || detected.owner || "").trim(),
    repo: (saved.repo || detected.repo || "").trim(),
    issueNumber: Number(saved.issueNumber || detected.issueNumber || 1) || 1,
    token: (saved.token || "").trim()
  };
}

export function saveSyncConfig(cfg) {
  const clean = {
    owner: (cfg.owner || "").trim(),
    repo: (cfg.repo || "").trim(),
    issueNumber: Number(cfg.issueNumber || 1) || 1,
    token: (cfg.token || "").trim()
  };
  localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(clean));
  return clean;
}

export function clearSyncToken() {
  const current = getSyncConfig();
  current.token = "";
  return saveSyncConfig(current);
}

export function loadLocalProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { tasks: {}, updatedAt: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || typeof parsed.tasks !== "object") {
      return { tasks: {}, updatedAt: null };
    }
    return parsed;
  } catch {
    return { tasks: {}, updatedAt: null };
  }
}

export function saveLocalProgress(state) {
  const payload = {
    tasks: state.tasks || {},
    updatedAt: state.updatedAt || new Date().toISOString()
  };
  localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

function parseIssueBody(body) {
  if (!body || typeof body !== "string") return { tasks: {}, updatedAt: null };
  let text = body.trim();
  if (!text) return { tasks: {}, updatedAt: null };
  // Support optional fenced ```json ... ``` wrapper
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object") {
      return {
        tasks: parsed.tasks && typeof parsed.tasks === "object" ? parsed.tasks : {},
        updatedAt: parsed.updatedAt || null
      };
    }
  } catch {
    // Non-JSON placeholder text in Issue #1 — treat as empty initial state
  }
  return { tasks: {}, updatedAt: null };
}

/**
 * Merges two progress states per task using the latest ISO timestamp.
 */
export function mergeProgressStates(baseState, incomingState) {
  const mergedTasks = { ...(baseState.tasks || {}) };
  const incomingTasks = incomingState.tasks || {};

  for (const [taskId, inc] of Object.entries(incomingTasks)) {
    const cur = mergedTasks[taskId];
    if (!cur) {
      mergedTasks[taskId] = inc;
    } else {
      const curTime = cur.at ? Date.parse(cur.at) : 0;
      const incTime = inc.at ? Date.parse(inc.at) : 0;
      if (incTime >= curTime) {
        mergedTasks[taskId] = inc;
      }
    }
  }

  const timestamps = [baseState.updatedAt, incomingState.updatedAt]
    .filter(Boolean)
    .sort();
  return {
    tasks: mergedTasks,
    updatedAt: timestamps[timestamps.length - 1] || new Date().toISOString()
  };
}

function buildIssueUrl(cfg) {
  return `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/issues/${cfg.issueNumber}`;
}

function buildHeaders(cfg, includeJson = false) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (includeJson) {
    headers["Content-Type"] = "application/json";
  }
  if (cfg.token) {
    headers.Authorization = `Bearer ${cfg.token}`;
  }
  return headers;
}

export function isGitHubConfigured(cfg) {
  return Boolean(cfg && cfg.owner && cfg.repo && cfg.issueNumber > 0);
}

export async function fetchRemoteProgress(cfg = getSyncConfig()) {
  const local = loadLocalProgress();
  if (!isGitHubConfigured(cfg)) {
    return {
      ok: true,
      mode: "local",
      state: local,
      message: "Local mode (configure GitHub repo in Team Sync to share progress)"
    };
  }

  try {
    const res = await fetch(buildIssueUrl(cfg), {
      method: "GET",
      headers: buildHeaders(cfg, false),
      cache: "no-store"
    });

    if (!res.ok) {
      const detail = res.status === 404
        ? `Issue #${cfg.issueNumber} not found in ${cfg.owner}/${cfg.repo}`
        : res.status === 401 || res.status === 403
          ? "GitHub token invalid or rate-limited"
          : `GitHub API error (${res.status})`;
      return { ok: false, mode: "local", state: local, error: detail };
    }

    const issue = await res.json();
    const remote = parseIssueBody(issue.body);
    const merged = mergeProgressStates(local, remote);
    saveLocalProgress(merged);

    return {
      ok: true,
      mode: cfg.token ? "github-rw" : "github-ro",
      state: merged,
      message: cfg.token ? "Synced with GitHub" : "Read-only GitHub sync (add Team Key to save)"
    };
  } catch (err) {
    return {
      ok: false,
      mode: "local",
      state: local,
      error: `Offline or network error (${err.message || "check connection"})`
    };
  }
}

export async function updateTaskProgress(taskId, done, memberName, cfg = getSyncConfig()) {
  const now = new Date().toISOString();
  const entry = { done: Boolean(done), by: memberName || "Team", at: now };

  // 1. Optimistic local save
  const local = loadLocalProgress();
  local.tasks[taskId] = entry;
  local.updatedAt = now;
  saveLocalProgress(local);

  // 2. If GitHub write is not configured, stay in local mode
  if (!isGitHubConfigured(cfg) || !cfg.token) {
    return {
      ok: true,
      synced: false,
      mode: isGitHubConfigured(cfg) ? "github-ro" : "local",
      state: local,
      message: isGitHubConfigured(cfg)
        ? "Saved locally (add Team Sync Key to push to GitHub)"
        : "Saved locally"
    };
  }

  // 3. Safe read-merge-write against GitHub Issue #1
  try {
    let latestRemote = { tasks: {}, updatedAt: null };
    const getRes = await fetch(buildIssueUrl(cfg), {
      method: "GET",
      headers: buildHeaders(cfg, false),
      cache: "no-store"
    });

    if (getRes.ok) {
      const issue = await getRes.json();
      latestRemote = parseIssueBody(issue.body);
    }

    const merged = mergeProgressStates(latestRemote, local);
    merged.tasks[taskId] = entry;
    merged.updatedAt = now;

    const patchRes = await fetch(buildIssueUrl(cfg), {
      method: "PATCH",
      headers: buildHeaders(cfg, true),
      body: JSON.stringify({
        body: JSON.stringify(merged, null, 2)
      })
    });

    if (!patchRes.ok) {
      const detail = patchRes.status === 401 || patchRes.status === 403
        ? "Team Sync Key lacks Issues Read & Write permission"
        : patchRes.status === 404
          ? `Issue #${cfg.issueNumber} not found in ${cfg.owner}/${cfg.repo}`
          : `GitHub save failed (${patchRes.status})`;
      return {
        ok: false,
        synced: false,
        mode: "local",
        state: local,
        error: detail
      };
    }

    saveLocalProgress(merged);
    return {
      ok: true,
      synced: true,
      mode: "github-rw",
      state: merged,
      message: "Saved & synced to GitHub"
    };
  } catch (err) {
    return {
      ok: false,
      synced: false,
      mode: "local",
      state: local,
      error: `Saved locally — sync failed (${err.message || "offline"})`
    };
  }
}

export { DEFAULT_PROGRESS };
