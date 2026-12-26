import { SUPABASE_CONFIG, PROGRESS_STORAGE_KEY } from "./config.js?v=20261226-100136";

const SUPABASE_ESM_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm";
const PENDING_SYNC_STORAGE_KEY = "keswick26_pending_task_sync_v1";
const CHAT_CACHE_STORAGE_KEY = "keswick26_chat_cache_v1";

let supabaseClient = null;
let supabaseLoadPromise = null;

function isNavigatorOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * Lazily imports @supabase/supabase-js only when online so the PWA
 * always boots instantaneously without network access.
 */
async function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (isNavigatorOffline()) return null;

  if (!supabaseLoadPromise) {
    supabaseLoadPromise = import(SUPABASE_ESM_URL)
      .then((mod) => {
        if (!mod || typeof mod.createClient !== "function") {
          throw new Error("Invalid Supabase ESM module");
        }
        supabaseClient = mod.createClient(
          SUPABASE_CONFIG.url,
          SUPABASE_CONFIG.publishableKey,
          {
            auth: {
              persistSession: false,
              autoRefreshToken: false
            }
          }
        );
        return supabaseClient;
      })
      .catch(() => {
        supabaseLoadPromise = null;
        return null;
      });
  }

  return supabaseLoadPromise;
}

/* =========================================================
   LOCAL PROGRESS & OFFLINE TASK SYNC QUEUE
   ========================================================= */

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
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
  return payload;
}

export function loadPendingTaskSync() {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean = {};
    for (const [taskId, entry] of Object.entries(parsed)) {
      if (entry && typeof entry === "object" && typeof entry.done === "boolean") {
        clean[taskId] = {
          done: entry.done,
          at: typeof entry.at === "string" ? entry.at : new Date().toISOString()
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function savePendingTaskSync(queue) {
  try {
    const keys = Object.keys(queue || {});
    if (keys.length === 0) {
      localStorage.removeItem(PENDING_SYNC_STORAGE_KEY);
    } else {
      localStorage.setItem(PENDING_SYNC_STORAGE_KEY, JSON.stringify(queue));
    }
  } catch {}
}

export function getPendingTaskSyncCount() {
  return Object.keys(loadPendingTaskSync()).length;
}

function enqueueTaskSync(taskId, done, at) {
  const queue = loadPendingTaskSync();
  queue[taskId] = { done: Boolean(done), at: at || new Date().toISOString() };
  savePendingTaskSync(queue);
  return Object.keys(queue).length;
}

function dequeueTaskSync(taskId) {
  const queue = loadPendingTaskSync();
  if (Object.prototype.hasOwnProperty.call(queue, taskId)) {
    delete queue[taskId];
    savePendingTaskSync(queue);
  }
  return Object.keys(queue).length;
}

/**
 * Replays any queued offline task toggles to Supabase in order.
 */
export async function flushPendingTaskSync() {
  const queue = loadPendingTaskSync();
  const entries = Object.entries(queue);
  if (entries.length === 0) {
    return { ok: true, flushed: 0, remaining: 0 };
  }

  const supabase = await getSupabaseClient();
  if (!supabase) {
    return { ok: false, flushed: 0, remaining: entries.length };
  }

  let flushed = 0;
  const local = loadLocalProgress();

  for (const [taskId, entry] of entries) {
    try {
      const { data, error } = await supabase
        .from(SUPABASE_CONFIG.table)
        .update({
          done: Boolean(entry.done),
          updated_at: entry.at
        })
        .eq("task_id", taskId)
        .select("task_id,done,updated_at");

      if (error) {
        continue;
      }

      delete queue[taskId];
      flushed += 1;

      if (Array.isArray(data) && data.length > 0) {
        const row = data[0];
        local.tasks[row.task_id] = {
          done: Boolean(row.done),
          at: row.updated_at || entry.at
        };
      }
    } catch {
      // Still offline or transient error; leave remaining items queued
      break;
    }
  }

  savePendingTaskSync(queue);
  if (flushed > 0) {
    saveLocalProgress(local);
  }

  const remaining = Object.keys(queue).length;
  return {
    ok: remaining === 0,
    flushed,
    remaining
  };
}

export async function fetchRemoteProgress() {
  const local = loadLocalProgress();
  const flushResult = await flushPendingTaskSync();
  const pendingQueue = loadPendingTaskSync();
  const pendingCount = Object.keys(pendingQueue).length;

  const supabase = await getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      mode: "offline",
      state: loadLocalProgress(),
      flushed: flushResult.flushed,
      pendingCount,
      error: "Offline"
    };
  }

  try {
    const { data, error } = await supabase
      .from(SUPABASE_CONFIG.table)
      .select("task_id,done,updated_at");

    if (error) {
      return {
        ok: false,
        mode: "offline",
        state: local,
        flushed: flushResult.flushed,
        pendingCount,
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

    // Preserve any still-unsynced local mutations so offline checkoffs are never clobbered
    for (const [taskId, entry] of Object.entries(pendingQueue)) {
      tasks[taskId] = {
        done: Boolean(entry.done),
        at: entry.at
      };
      if (entry.at && (!latest || entry.at > latest)) {
        latest = entry.at;
      }
    }

    const nextState = saveLocalProgress({
      tasks,
      updatedAt: latest || new Date().toISOString()
    });

    return {
      ok: true,
      mode: "live",
      state: nextState,
      flushed: flushResult.flushed,
      pendingCount
    };
  } catch (err) {
    return {
      ok: false,
      mode: "offline",
      state: loadLocalProgress(),
      flushed: flushResult.flushed,
      pendingCount,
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

  // 2. Persist to Supabase if online; otherwise queue for automatic sync on reconnect
  const supabase = await getSupabaseClient();
  if (!supabase) {
    const pendingCount = enqueueTaskSync(taskId, done, now);
    return {
      ok: true,
      queued: true,
      synced: false,
      pendingCount,
      mode: "offline",
      state: local
    };
  }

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
      const pendingCount = enqueueTaskSync(taskId, done, now);
      return {
        ok: true,
        queued: true,
        synced: false,
        pendingCount,
        mode: "offline",
        state: local,
        error: `Saved offline (${error.message})`
      };
    }

    const pendingCount = dequeueTaskSync(taskId);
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
      queued: false,
      synced: true,
      pendingCount,
      mode: "live",
      state: local
    };
  } catch (err) {
    const pendingCount = enqueueTaskSync(taskId, done, now);
    return {
      ok: true,
      queued: true,
      synced: false,
      pendingCount,
      mode: "offline",
      state: local,
      error: `Saved offline (${err.message || "network error"})`
    };
  }
}

/**
 * Subscribes to live Postgres UPDATE events on public.task_progress via Supabase Realtime.
 * Offline-safe: returns a handle with reconnect() and unsubscribe().
 */
export function subscribeToProgress({ onUpdate, onStatus }) {
  let activeChannel = null;
  let disposed = false;

  const connect = async () => {
    if (disposed || activeChannel) return;
    const supabase = await getSupabaseClient();
    if (!supabase || disposed || activeChannel) {
      if (typeof onStatus === "function") onStatus("offline");
      return;
    }

    activeChannel = supabase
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

          // Do not overwrite an unsynced local mutation for the same task
          const pendingQueue = loadPendingTaskSync();
          if (Object.prototype.hasOwnProperty.call(pendingQueue, row.task_id)) {
            return;
          }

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
  };

  connect();

  return {
    reconnect() {
      if (disposed) return;
      if (activeChannel && supabaseClient) {
        try {
          supabaseClient.removeChannel(activeChannel);
        } catch {}
        activeChannel = null;
      }
      connect();
    },
    unsubscribe() {
      disposed = true;
      if (activeChannel && supabaseClient) {
        try {
          supabaseClient.removeChannel(activeChannel);
        } catch {}
        activeChannel = null;
      }
    }
  };
}

/**
 * Joins a Supabase Realtime Presence channel to broadcast who is currently
 * online in the dashboard (deduplicated per member across tabs).
 * Offline-safe and supports reconnect().
 */
export function subscribeToPresence({ memberName, onSync }) {
  const tabKey = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  let currentMember = memberName;
  let subscribed = false;
  let activeChannel = null;
  let disposed = false;

  const emitOnline = (channel) => {
    if (typeof onSync !== "function") return;
    const names = new Set();
    if (channel && !isNavigatorOffline()) {
      const state = channel.presenceState();
      for (const entries of Object.values(state)) {
        for (const entry of entries || []) {
          if (entry && entry.member) {
            names.add(entry.member);
          }
        }
      }
    }
    if (currentMember) names.add(currentMember);
    onSync([...names]);
  };

  const connect = async () => {
    if (disposed || activeChannel) return;
    const supabase = await getSupabaseClient();
    if (!supabase || disposed || activeChannel) {
      emitOnline(null);
      return;
    }

    const channel = supabase.channel("dashboard-presence", {
      config: { presence: { key: tabKey } }
    });
    activeChannel = channel;

    channel
      .on("presence", { event: "sync" }, () => emitOnline(channel))
      .subscribe(async (status) => {
        if (disposed || activeChannel !== channel) return;
        if (status === "SUBSCRIBED") {
          subscribed = true;
          if (currentMember) {
            await channel.track({ member: currentMember });
          }
          emitOnline(channel);
        }
      });
  };

  connect();

  return {
    async updateMember(nextMember) {
      currentMember = nextMember;
      if (activeChannel && subscribed && currentMember && !isNavigatorOffline()) {
        try {
          await activeChannel.track({ member: currentMember });
        } catch {}
      }
      emitOnline(activeChannel);
    },
    reconnect() {
      if (disposed) return;
      subscribed = false;
      if (activeChannel && supabaseClient) {
        try {
          activeChannel.untrack().catch(() => {});
          supabaseClient.removeChannel(activeChannel);
        } catch {}
        activeChannel = null;
      }
      connect();
    },
    unsubscribe() {
      disposed = true;
      subscribed = false;
      if (activeChannel && supabaseClient) {
        try {
          activeChannel.untrack().catch(() => {});
          supabaseClient.removeChannel(activeChannel);
        } catch {}
        activeChannel = null;
      }
    }
  };
}

/* =========================================================
   TEAM GROUPCHAT & LOCAL OFFLINE READ CACHE
   ========================================================= */

export function loadCachedMessages() {
  try {
    const raw = localStorage.getItem(CHAT_CACHE_STORAGE_KEY);
    if (!raw) return { messages: [], pinnedMessages: [], reactions: [], cachedAt: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { messages: [], pinnedMessages: [], reactions: [], cachedAt: null };
    }
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      pinnedMessages: Array.isArray(parsed.pinnedMessages) ? parsed.pinnedMessages : [],
      reactions: Array.isArray(parsed.reactions) ? parsed.reactions : [],
      cachedAt: typeof parsed.cachedAt === "string" ? parsed.cachedAt : null
    };
  } catch {
    return { messages: [], pinnedMessages: [], reactions: [], cachedAt: null };
  }
}

export function saveCachedMessages({ messages = [], pinnedMessages = [], reactions = [] }) {
  try {
    const payload = {
      messages: messages.slice(-150),
      pinnedMessages: pinnedMessages.slice(0, 50),
      reactions,
      cachedAt: new Date().toISOString()
    };
    localStorage.setItem(CHAT_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

/**
 * Fetches the latest team groupchat messages, all pinned messages, and their reactions.
 * Falls back to the last cached snapshot when offline so teammates can read past messages.
 */
export async function fetchRecentMessages(limit = 100) {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    const cached = loadCachedMessages();
    return {
      ok: false,
      offline: true,
      messages: cached.messages,
      pinnedMessages: cached.pinnedMessages,
      reactions: cached.reactions,
      error: "Offline"
    };
  }

  try {
    const [recentRes, pinnedRes] = await Promise.all([
      supabase
        .from("team_messages")
        .select("id,sender,body,created_at,pinned,pinned_by,pinned_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit),
      supabase
        .from("team_messages")
        .select("id,sender,body,created_at,pinned,pinned_by,pinned_at")
        .eq("pinned", true)
        .order("pinned_at", { ascending: false })
        .order("id", { ascending: false })
    ]);

    if (recentRes.error) {
      const cached = loadCachedMessages();
      return {
        ok: false,
        offline: false,
        messages: cached.messages,
        pinnedMessages: cached.pinnedMessages,
        reactions: cached.reactions,
        error: recentRes.error.message
      };
    }

    const messages = (recentRes.data || []).reverse();
    const pinnedMessages = pinnedRes.error ? messages.filter((m) => m.pinned) : (pinnedRes.data || []);

    const ids = [...new Set(messages.map((m) => m.id))];
    let reactions = [];
    if (ids.length > 0) {
      const reactRes = await supabase
        .from("team_message_reactions")
        .select("message_id,member,emoji")
        .in("message_id", ids);
      if (!reactRes.error && Array.isArray(reactRes.data)) {
        reactions = reactRes.data;
      }
    }

    saveCachedMessages({ messages, pinnedMessages, reactions });
    return { ok: true, offline: false, messages, pinnedMessages, reactions };
  } catch (err) {
    const cached = loadCachedMessages();
    return {
      ok: false,
      offline: true,
      messages: cached.messages,
      pinnedMessages: cached.pinnedMessages,
      reactions: cached.reactions,
      error: err.message || "Network error"
    };
  }
}

/**
 * Posts a new plain-text message to public.team_messages.
 */
export async function sendTeamMessage(sender, rawBody) {
  const body = String(rawBody || "").trim();
  if (!body) return { ok: false, error: "Message cannot be empty." };
  if (body.length > 500) return { ok: false, error: "Message is limited to 500 characters." };

  const supabase = await getSupabaseClient();
  if (!supabase) {
    return { ok: false, offline: true, error: "You're offline — reconnect to send messages." };
  }

  try {
    const { data, error } = await supabase
      .from("team_messages")
      .insert({ sender, body })
      .select("id,sender,body,created_at,pinned,pinned_by,pinned_at")
      .single();

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, message: data };
  } catch (err) {
    return { ok: false, offline: true, error: err.message || "Network error" };
  }
}

/**
 * Pins or unpins a message in public.team_messages.
 */
export async function setMessagePinned(messageId, pinned, memberName) {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    return { ok: false, offline: true, error: "Offline — reconnect to update pins." };
  }

  const payload = pinned
    ? { pinned: true, pinned_by: memberName, pinned_at: new Date().toISOString() }
    : { pinned: false, pinned_by: null, pinned_at: null };

  try {
    const { data, error } = await supabase
      .from("team_messages")
      .update(payload)
      .eq("id", messageId)
      .select("id,sender,body,created_at,pinned,pinned_by,pinned_at")
      .single();

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, message: data };
  } catch (err) {
    return { ok: false, offline: true, error: err.message || "Network error" };
  }
}

/**
 * Adds or removes a curated emoji reaction in public.team_message_reactions.
 */
export async function toggleMessageReaction({ messageId, member, emoji, active }) {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    return { ok: false, offline: true, error: "Offline — reconnect to react." };
  }

  try {
    if (active) {
      const { error } = await supabase
        .from("team_message_reactions")
        .delete()
        .eq("message_id", messageId)
        .eq("member", member)
        .eq("emoji", emoji);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }

    const { error } = await supabase
      .from("team_message_reactions")
      .insert({ message_id: messageId, member, emoji });
    if (error && error.code !== "23505") {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, offline: true, error: err.message || "Network error" };
  }
}

/**
 * Subscribes to live message inserts, pin updates, and reaction inserts/deletes.
 * Offline-safe: returns a handle with reconnect() and unsubscribe().
 */
export function subscribeToMessages({ onMessage, onUpdate, onReactionAdd, onReactionRemove }) {
  let activeChannel = null;
  let disposed = false;

  const connect = async () => {
    if (disposed || activeChannel) return;
    const supabase = await getSupabaseClient();
    if (!supabase || disposed || activeChannel) return;

    activeChannel = supabase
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
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "team_messages"
        },
        (payload) => {
          const row = payload && payload.new;
          if (row && row.id && typeof onUpdate === "function") {
            onUpdate(row);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "team_message_reactions"
        },
        (payload) => {
          const row = payload && payload.new;
          if (row && row.message_id && typeof onReactionAdd === "function") {
            onReactionAdd(row);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "team_message_reactions"
        },
        (payload) => {
          const row = payload && payload.old;
          if (row && row.message_id && typeof onReactionRemove === "function") {
            onReactionRemove(row);
          }
        }
      )
      .subscribe();
  };

  connect();

  return {
    reconnect() {
      if (disposed) return;
      if (activeChannel && supabaseClient) {
        try {
          supabaseClient.removeChannel(activeChannel);
        } catch {}
        activeChannel = null;
      }
      connect();
    },
    unsubscribe() {
      disposed = true;
      if (activeChannel && supabaseClient) {
        try {
          supabaseClient.removeChannel(activeChannel);
        } catch {}
        activeChannel = null;
      }
    }
  };
}
