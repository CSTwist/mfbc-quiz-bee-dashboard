import { SUPABASE_CONFIG, PROGRESS_STORAGE_KEY } from "./config.js";

function tableEndpoint(query = "") {
  const base = `${SUPABASE_CONFIG.url.replace(/\/+$/, "")}/rest/v1/${SUPABASE_CONFIG.table}`;
  return query ? `${base}?${query}` : base;
}

function buildHeaders(includeWriteHeaders = false) {
  const headers = {
    apikey: SUPABASE_CONFIG.publishableKey,
    Accept: "application/json"
  };
  if (includeWriteHeaders) {
    headers["Content-Type"] = "application/json";
    headers.Prefer = "return=representation";
  }
  return headers;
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

export async function fetchRemoteProgress() {
  const local = loadLocalProgress();
  try {
    const res = await fetch(tableEndpoint("select=task_id,done,updated_at"), {
      method: "GET",
      headers: buildHeaders(false),
      cache: "no-store"
    });

    if (!res.ok) {
      return {
        ok: false,
        mode: "offline",
        state: local,
        error: `Supabase read error (${res.status})`
      };
    }

    const rows = await res.json();
    const tasks = {};
    let latest = null;

    for (const row of rows) {
      tasks[row.task_id] = {
        done: Boolean(row.done),
        at: row.updated_at || null
      };
      if (row.updated_at && (!latest || row.updated_at > latest)) {
        latest = row.updated_at;
      }
    }

    const nextState = saveLocalProgress({
      tasks,
      updatedAt: latest || new Date().toISOString()
    });

    return {
      ok: true,
      mode: "supabase",
      state: nextState,
      message: "Synced with Supabase"
    };
  } catch (err) {
    return {
      ok: false,
      mode: "offline",
      state: local,
      error: `Offline (${err.message || "check connection"})`
    };
  }
}

export async function updateTaskProgress(taskId, done) {
  const now = new Date().toISOString();

  // 1. Optimistic local cache update
  const local = loadLocalProgress();
  local.tasks[taskId] = { done: Boolean(done), at: now };
  local.updatedAt = now;
  saveLocalProgress(local);

  // 2. Persist to Supabase
  try {
    const res = await fetch(
      tableEndpoint(`task_id=eq.${encodeURIComponent(taskId)}`),
      {
        method: "PATCH",
        headers: buildHeaders(true),
        body: JSON.stringify({
          done: Boolean(done),
          updated_at: now
        })
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        synced: false,
        mode: "offline",
        state: local,
        error: `Could not save to Supabase (${res.status})`
      };
    }

    const updatedRows = await res.json();
    if (Array.isArray(updatedRows) && updatedRows.length > 0) {
      const row = updatedRows[0];
      local.tasks[row.task_id] = {
        done: Boolean(row.done),
        at: row.updated_at || now
      };
      saveLocalProgress(local);
    }

    return {
      ok: true,
      synced: true,
      mode: "supabase",
      state: local,
      message: "Saved"
    };
  } catch (err) {
    return {
      ok: false,
      synced: false,
      mode: "offline",
      state: local,
      error: `Saved locally — offline (${err.message || "network error"})`
    };
  }
}
