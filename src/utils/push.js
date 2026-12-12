/**
 * Closed-app reminder support (Web Push via Supabase).
 *
 * The browser keeps the push subscription. This module uploads the upcoming
 * reminder schedule to Supabase. A cron edge function sends the push at the
 * scheduled time, so reminders arrive even when the app and browser are closed.
 */
import { expandTasksForDate } from './recurrence';
import { addDaysToDateString, formatTime12h, getTodayDateString, timeToMinutes } from './time';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

const DEVICE_KEY_STORAGE = 'apm_push_device_key_v1';
const ENABLED_STORAGE = 'apm_push_enabled_v1';
const LAST_SYNC_STORAGE = 'apm_push_last_sync_v1';
const LABEL_STORAGE = 'apm_push_device_label_v1';

const SYNC_DAYS = 7;
const DEVICE_TABLE = 'apm_push_devices';
const JOBS_TABLE = 'apm_scheduled_pushes';

export const PUSH_ACTIONS = [
  { action: 'done', title: 'Done' },
  { action: 'missed', title: 'Missed' },
  { action: 'snooze', title: 'Snooze 10m' },
];

export function isPushConfigured() {
  const looksReal = (value) => Boolean(value) && !value.includes('YOUR-');
  return (
    looksReal(SUPABASE_URL) &&
    SUPABASE_URL.startsWith('http') &&
    looksReal(SUPABASE_ANON_KEY) &&
    looksReal(VAPID_PUBLIC_KEY)
  );
}

export function getDeviceKey() {
  try {
    let key = localStorage.getItem(DEVICE_KEY_STORAGE);
    if (!key) {
      key = `${crypto.randomUUID().replace(/-/g, '')}${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return '';
  }
}

export function getDeviceLabel() {
  try {
    const saved = localStorage.getItem(LABEL_STORAGE);
    if (saved) return saved;
    const ua = navigator.userAgent || '';
    const platform = /Android/i.test(ua)
      ? 'Android phone'
      : /Windows/i.test(ua)
        ? 'Windows PC'
        : 'This device';
    localStorage.setItem(LABEL_STORAGE, platform);
    return platform;
  } catch {
    return 'This device';
  }
}

export function isPushEnabled() {
  try {
    return localStorage.getItem(ENABLED_STORAGE) === 'true';
  } catch {
    return false;
  }
}

export function getLastPushSync() {
  try {
    return localStorage.getItem(LAST_SYNC_STORAGE) || '';
  } catch {
    return '';
  }
}

function setEnabled(value) {
  try {
    localStorage.setItem(ENABLED_STORAGE, value ? 'true' : 'false');
  } catch {
    // Ignore storage errors (private mode)
  }
}

function setLastSync(iso) {
  try {
    localStorage.setItem(LAST_SYNC_STORAGE, iso);
  } catch {
    // Ignore storage errors
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function restHeaders() {
  return {
    'Content-Type': 'application/json',
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'x-device-key': getDeviceKey(),
  };
}

async function rest(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: { ...restHeaders(), ...(options.headers || {}) },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase ${response.status}: ${text.slice(0, 200)}`);
  }
  return response;
}

async function getRegistration() {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function getPushSubscription() {
  const reg = await getRegistration();
  if (!reg?.pushManager) return null;
  return reg.pushManager.getSubscription();
}

/**
 * Builds the upcoming reminder rows that the server will push.
 */
export function buildReminderJobs(tasks, startDateStr = getTodayDateString(), days = SYNC_DAYS) {
  const deviceKey = getDeviceKey();
  const nowMs = Date.now();
  const jobs = [];
  const seenTags = new Set();

  for (let i = 0; i < days; i += 1) {
    const dateStr = addDaysToDateString(startDateStr, i);
    const occurrences = expandTasksForDate(tasks, dateStr);

    for (const occ of occurrences) {
      if (occ.status !== 'pending' || !occ.reminderEnabled || !occ.startTime) continue;
      const mins = timeToMinutes(occ.startTime);
      if (mins === null) continue;

      const [year, month, day] = dateStr.split('-').map(Number);
      const firesAt = new Date(year, month - 1, day, Math.floor(mins / 60), mins % 60);
      firesAt.setMinutes(firesAt.getMinutes() - (Number(occ.reminderMinutesBefore) || 0));
      if (firesAt.getTime() <= nowMs) continue;

      const tag = `${occ.occurrenceId}__${occ.startTime}`;
      if (seenTags.has(tag)) continue;
      seenTags.add(tag);

      jobs.push({
        device_key: deviceKey,
        tag,
        fires_at: firesAt.toISOString(),
        title: `${formatTime12h(occ.startTime)} — ${occ.title}`,
        body: occ.description || "It's time for your scheduled task!",
        payload: {
          tag,
          data: {
            seriesId: occ.seriesId || occ.id,
            occurrenceDate: occ.occurrenceDate || dateStr,
            startTime: occ.startTime,
            endTime: occ.endTime || '',
          },
          actions: PUSH_ACTIONS,
        },
      });
    }
  }

  return jobs;
}

/**
 * Uploads the browser subscription. Safe to call again on every app open.
 */
export async function savePushDevice(subscription) {
  if (!subscription) return;
  const json = subscription.toJSON();
  await rest(`${DEVICE_TABLE}?on_conflict=endpoint`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      device_key: getDeviceKey(),
      endpoint: subscription.endpoint,
      p256dh: json.keys?.p256dh || '',
      auth: json.keys?.auth || '',
      label: getDeviceLabel(),
      updated_at: new Date().toISOString(),
    }),
  });
}

/**
 * Replaces the uploaded schedule with a fresh copy of the next 7 days.
 */
export async function syncReminderJobs(tasks) {
  if (!isPushConfigured() || !isPushEnabled()) return { ok: false, reason: 'disabled' };

  const subscription = await getPushSubscription();
  if (!subscription) {
    setEnabled(false);
    return { ok: false, reason: 'no-subscription' };
  }

  const deviceKey = getDeviceKey();
  const nowIso = new Date().toISOString();
  await savePushDevice(subscription);

  await rest(
    `${JOBS_TABLE}?device_key=eq.${encodeURIComponent(deviceKey)}&sent_at=is.null&fires_at=gt.${encodeURIComponent(nowIso)}`,
    { method: 'DELETE' }
  );

  const jobs = buildReminderJobs(tasks);
  if (jobs.length > 0) {
    await rest(JOBS_TABLE, { method: 'POST', body: JSON.stringify(jobs) });
  }

  const syncedAt = new Date().toISOString();
  setLastSync(syncedAt);
  return { ok: true, count: jobs.length, syncedAt };
}

export async function enableBackgroundReminders(tasks) {
  if (!isPushConfigured()) {
    throw new Error(
      'Background reminders are not configured yet. Add the Supabase URL, anon key and VAPID public key to the .env.local file.'
    );
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('This browser does not support background push reminders.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was not granted.');
  }

  const reg = await getRegistration();
  if (!reg) throw new Error('Service worker could not start.');

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  await savePushDevice(subscription);
  setEnabled(true);
  return syncReminderJobs(tasks);
}

export async function disableBackgroundReminders() {
  const deviceKey = getDeviceKey();
  setEnabled(false);
  try {
    await rest(`${JOBS_TABLE}?device_key=eq.${encodeURIComponent(deviceKey)}`, {
      method: 'DELETE',
    });
    await rest(`${DEVICE_TABLE}?device_key=eq.${encodeURIComponent(deviceKey)}`, {
      method: 'DELETE',
    });
  } catch {
    // Offline is fine: the rows stay until the next successful sync
  }
  try {
    const subscription = await getPushSubscription();
    if (subscription) await subscription.unsubscribe();
  } catch {
    // Ignore unsubscribe errors
  }
  setLastSync('');
}
