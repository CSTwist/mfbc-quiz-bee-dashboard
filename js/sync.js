import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm";
import { SUPABASE_CONFIG, PROGRESS_STORAGE_KEY } from "./config.js";

const supabase = createClient(
  SUPABASE_CONFIG.url,
  SUPABASE_CONFIG.publishableKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  }
);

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
    const { data, error } = await supabase
      .from(SUPABASE_CONFIG.table)
      .select("task_id,done,updated_at");

    if (error) {
      return {
        ok: false,
        mode: "offline",
        state: local,
        error: `Supabase read error (${error.message})`
      };
    }

    const tasks = {};
    let latest = null;
    for (const row of data || []) {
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
      mode: "live",
      state: nextState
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

  // 2. Persist to Supabase (triggers Realtime UPDATE to all connected teammates)
  try {
    const { data, error } = await supabase
      .from(SUPABASE_CONFIG.table)
      .update({
        done: Boolean(done),
        updated_at: now
      })
      .eq("task_id", taskId)
      .select("task_id,done,updated_at");

    if (error) {
      return {
        ok: false,
        synced: false,
        mode: "offline",
        state: local,
        error: `Could not save to Supabase (${error.message})`
      };
    }

    if (Array.isArray(data) && data.length > 0) {
      const row = data[0];
      local.tasks[row.task_id] = {
        done: Boolean(row.done),
        at: row.updated_at || now
      };
      saveLocalProgress(local);
    }

    return {
      ok: true,
      synced: true,
      mode: "live",
      state: local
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

/**
 * Subscribes to live Postgres UPDATE events on public.task_progress via Supabase Realtime.
 * Returns a cleanup function that removes the channel.
 */
export function subscribeToProgress({ onUpdate, onStatus }) {
  const channel = supabase
    .channel("task-progress-realtime")
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: SUPABASE_CONFIG.table
      },
      (payload) => {
        const row = payload && payload.new;
        if (!row || !row.task_id) return;

        const local = loadLocalProgress();
        local.tasks[row.task_id] = {
          done: Boolean(row.done),
          at: row.updated_at || new Date().toISOString()
        };
        local.updatedAt = row.updated_at || new Date().toISOString();
        const updated = saveLocalProgress(local);

        if (typeof onUpdate === "function") {
          onUpdate(updated, row);
        }
      }
    )
    .subscribe((status) => {
      if (typeof onStatus !== "function") return;
      if (status === "SUBSCRIBED") {
        onStatus("live");
      } else if (status === "TIMED_OUT" || status === "CLOSED") {
        onStatus("reconnecting");
      } else if (status === "CHANNEL_ERROR") {
        onStatus("offline");
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Joins a Supabase Realtime Presence channel to broadcast who is currently
 * online in the dashboard (deduplicated per member across tabs).
 */
export function subscribeToPresence({ memberName, onSync }) {
  const tabKey = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  let currentMember = memberName;
  let subscribed = false;

  const emitOnline = (channel) => {
    if (typeof onSync !== "function") return;
    const state = channel.presenceState();
    const names = new Set();
    for (const entries of Object.values(state)) {
      for (const entry of entries || []) {
        if (entry && entry.member) {
          names.add(entry.member);
        }
      }
    }
    if (currentMember) names.add(currentMember);
    onSync([...names]);
  };

  const channel = supabase.channel("dashboard-presence", {
    config: { presence: { key: tabKey } }
  });

  channel
    .on("presence", { event: "sync" }, () => emitOnline(channel))
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        subscribed = true;
        if (currentMember) {
          await channel.track({ member: currentMember });
        }
        emitOnline(channel);
      }
    });

  return {
    async updateMember(nextMember) {
      currentMember = nextMember;
      if (subscribed && currentMember) {
        await channel.track({ member: currentMember });
      }
      emitOnline(channel);
    },
    unsubscribe() {
      subscribed = false;
      channel.untrack().catch(() => {});
      supabase.removeChannel(channel);
    }
  };
}

/**
 * Fetches the latest team groupchat messages in chronological order.
 */
export async function fetchRecentMessages(limit = 100) {
  try {
    const { data, error } = await supabase
      .from("team_messages")
      .select("id,sender,body,created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit);

    if (error) {
      return { ok: false, messages: [], error: error.message };
    }
    return { ok: true, messages: (data || []).reverse() };
  } catch (err) {
    return { ok: false, messages: [], error: err.message || "Network error" };
  }
}

/**
 * Posts a new plain-text message to public.team_messages.
 */
export async function sendTeamMessage(sender, rawBody) {
  const body = String(rawBody || "").trim();
  if (!body) return { ok: false, error: "Message cannot be empty." };
  if (body.length > 500) return { ok: false, error: "Message is limited to 500 characters." };

  try {
    const { data, error } = await supabase
      .from("team_messages")
      .insert({ sender, body })
      .select("id,sender,body,created_at")
      .single();

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, message: data };
  } catch (err) {
    return { ok: false, error: err.message || "Network error" };
  }
}

/**
 * Subscribes to live INSERT events on public.team_messages via Supabase Realtime.
 */
export function subscribeToMessages({ onMessage }) {
  const channel = supabase
    .channel("team-messages-realtime")
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "team_messages"
      },
      (payload) => {
        const row = payload && payload.new;
        if (row && row.id && typeof onMessage === "function") {
          onMessage(row);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
