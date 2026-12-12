/**
 * Cloud sign-in and sync (Supabase Auth + Postgres).
 *
 * The app stays offline-first: localStorage is the source of truth while you
 * work. When you are signed in, changes upload to Supabase and a fresh device
 * downloads the modules it has no local changes for.
 *
 * No SDK: plain fetch calls to the Supabase Auth and REST endpoints.
 */

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

const SESSION_STORAGE = 'apm_cloud_session_v1';
const LAST_SYNC_STORAGE = 'apm_cloud_last_sync_v1';

// module_key in the database -> key used by the app state
export const CLOUD_MODULES = [
  { key: 'tasks', label: 'Tasks' },
  { key: 'categories', label: 'Categories' },
  { key: 'supplies', label: 'Supplies' },
  { key: 'aptech', label: 'Aptech' },
  { key: 'coaching_entries', label: 'Coaching entries' },
  { key: 'coaching_tests', label: 'Coaching tests' },
  { key: 'goals', label: 'Goals' },
  { key: 'rotation', label: 'Study rotation' },
];

export const CLOUD_MODULE_KEYS = CLOUD_MODULES.map((m) => m.key);

export function isCloudConfigured() {
  const looksReal = (value) => Boolean(value) && !value.includes('YOUR-');
  return looksReal(SUPABASE_URL) && SUPABASE_URL.startsWith('http') && looksReal(SUPABASE_ANON_KEY);
}

export function getLastCloudSync() {
  try {
    return localStorage.getItem(LAST_SYNC_STORAGE) || '';
  } catch {
    return '';
  }
}

function setLastCloudSync(iso) {
  try {
    localStorage.setItem(LAST_SYNC_STORAGE, iso);
  } catch {
    // Ignore storage errors
  }
}

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token || !parsed?.refresh_token) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_STORAGE, JSON.stringify(session));
    else localStorage.removeItem(SESSION_STORAGE);
  } catch {
    // Ignore storage errors
  }
}

export function getSignedInEmail() {
  return readSession()?.user?.email || '';
}

async function authRequest(path, { method = 'POST', body, accessToken } = {}) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload?.msg || payload?.error_description || payload?.message || payload?.error || text;
    const error = new Error(String(message || 'Sign-in failed.').slice(0, 200));
    error.status = response.status;
    throw error;
  }
  return payload;
}

function toSession(payload) {
  return {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    expires_at: Date.now() + (Number(payload.expires_in) || 3600) * 1000,
    user: {
      id: payload.user?.id || '',
      email: payload.user?.email || '',
    },
  };
}

export async function signUpWithPassword(email, password) {
  const payload = await authRequest('signup', {
    body: { email: email.trim(), password },
  });

  // Email confirmation on: no access token until the user clicks the link.
  if (!payload?.access_token) {
    return { needsEmailConfirm: true, email: email.trim() };
  }
  const session = toSession(payload);
  writeSession(session);
  return { session, needsEmailConfirm: false };
}

export async function signInWithPassword(email, password) {
  const payload = await authRequest('token?grant_type=password', {
    body: { email: email.trim(), password },
  });
  const session = toSession(payload);
  writeSession(session);
  return session;
}

export async function signOutOfCloud() {
  const session = readSession();
  writeSession(null);
  if (!session?.access_token) return;
  try {
    await authRequest('logout', { accessToken: session.access_token });
  } catch {
    // Local sign-out is enough if the network call fails
  }
}

/**
 * Returns a valid session, refreshing the access token when it is close to expiry.
 */
export async function ensureSession() {
  const session = readSession();
  if (!session) return null;
  if (session.expires_at && session.expires_at - 60_000 > Date.now()) return session;

  try {
    const payload = await authRequest('token?grant_type=refresh_token', {
      body: { refresh_token: session.refresh_token },
    });
    const refreshed = toSession(payload);
    if (!refreshed.user.id) refreshed.user = session.user;
    writeSession(refreshed);
    return refreshed;
  } catch {
    writeSession(null);
    return null;
  }
}

function dataHeaders(session, extra = {}) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function pullRows(session) {
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/user_modules?select=module_key,data,updated_at`,
    { headers: dataHeaders(session) }
  );
  if (!response.ok) {
    throw new Error(`Cloud read failed (${response.status}). Check the database setup.`);
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

async function pushRows(session, rows) {
  if (rows.length === 0) return;
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/user_modules?on_conflict=user_id,module_key`,
    {
      method: 'POST',
      headers: dataHeaders(session, {
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(rows),
    }
  );
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Cloud save failed (${response.status}). ${text.slice(0, 160)}`);
  }
}

/**
 * Uploads one module and stamps its updated_at.
 */
export async function uploadModule(moduleKey, data) {
  const session = await ensureSession();
  if (!session) throw new Error('You are signed out. Sign in to sync.');

  const nowIso = new Date().toISOString();
  await pushRows(session, [
    {
      user_id: session.user.id,
      module_key: moduleKey,
      data,
      updated_at: nowIso,
    },
  ]);
  setLastCloudSync(nowIso);
  return nowIso;
}

/**
 * Two-way sync.
 *
 * localModules: { moduleKey: data }
 * dirtyKeys: modules changed on this device since the last sync (these win).
 * pullChanges: replace local modules that have no local changes with the
 *   cloud copy. Use it on sign-in and on a manual pull, never on autosync.
 *
 * Returns the modules downloaded from the cloud, so the caller can apply them.
 */
export async function syncCloudModules(localModules, dirtyKeys = [], { pullChanges = false } = {}) {
  const session = await ensureSession();
  if (!session) return { ok: false, reason: 'signed-out' };

  const rows = await pullRows(session);
  const cloudByKey = new Map(rows.map((row) => [row.module_key, row]));
  const dirty = new Set(dirtyKeys);
  const nowIso = new Date().toISOString();
  const toUpload = [];
  const downloaded = {};

  for (const { key } of CLOUD_MODULES) {
    const row = cloudByKey.get(key);
    const localData = localModules[key];

    if (dirty.has(key) || !row) {
      if (localData !== undefined) {
        toUpload.push({
          user_id: session.user.id,
          module_key: key,
          data: localData,
          updated_at: nowIso,
        });
      }
      continue;
    }
    if (pullChanges) downloaded[key] = row.data;
  }

  await pushRows(session, toUpload);
  setLastCloudSync(nowIso);

  return {
    ok: true,
    uploadedKeys: toUpload.map((row) => row.module_key),
    downloaded,
    syncedAt: nowIso,
    modules: rows,
  };
}

/**
 * Manual full download: replaces every local module with the cloud copy.
 */
export async function downloadCloudModules() {
  const session = await ensureSession();
  if (!session) throw new Error('You are signed out. Sign in to sync.');

  const rows = await pullRows(session);
  const downloaded = {};
  for (const row of rows) {
    if (CLOUD_MODULE_KEYS.includes(row.module_key)) downloaded[row.module_key] = row.data;
  }
  setLastCloudSync(new Date().toISOString());
  return downloaded;
}
