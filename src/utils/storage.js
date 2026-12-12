import {
  INITIAL_APTECH_ITEMS,
  INITIAL_CATEGORIES,
  INITIAL_COACHING_ENTRIES,
  INITIAL_COACHING_TESTS,
  INITIAL_GOALS,
  INITIAL_SUPPLIES_SUBJECTS,
  createStarterTasks,
} from '../data/defaults';
import { getTodayDateString } from './time';

const KEYS = {
  tasks: 'apm_tasks_v1',
  categories: 'apm_categories_v1',
  supplies: 'apm_supplies_v1',
  aptech: 'apm_aptech_v1',
  coachingEntries: 'apm_coaching_entries_v1',
  coachingTests: 'apm_coaching_tests_v1',
  goals: 'apm_goals_v1',
  rotation: 'apm_rotation_v1',
  dismissedReminders: 'apm_dismissed_reminders_v1',
  initialized: 'apm_initialized_v1',
};

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed saving ${key}:`, err);
  }
}

export function loadCategories() {
  const data = safeReadJson(KEYS.categories, null);
  if (Array.isArray(data) && data.length > 0) {
    return data.map((c) => ({ archived: false, ...c }));
  }
  return INITIAL_CATEGORIES;
}

export function saveCategories(categories) {
  safeWriteJson(KEYS.categories, categories);
}

export function loadTasks() {
  const initialized = localStorage.getItem(KEYS.initialized);
  const raw = localStorage.getItem(KEYS.tasks);

  if (!initialized && !raw) {
    const starter = createStarterTasks(getTodayDateString());
    saveTasks(starter);
    localStorage.setItem(KEYS.initialized, 'true');
    return starter;
  }

  const parsed = safeReadJson(KEYS.tasks, []);
  if (!Array.isArray(parsed)) return [];
  // Normalize older Phase 1 tasks if needed
  return parsed.map((t) => ({
    repeatWeekdays: [],
    repeatIntervalDays: 2,
    reminderEnabled: false,
    reminderMinutesBefore: 5,
    exceptions: {},
    ...t,
  }));
}

export function saveTasks(tasks) {
  safeWriteJson(KEYS.tasks, tasks);
  localStorage.setItem(KEYS.initialized, 'true');
}

export function loadSupplies() {
  const data = safeReadJson(KEYS.supplies, null);
  return Array.isArray(data) ? data : INITIAL_SUPPLIES_SUBJECTS;
}

export function saveSupplies(data) {
  safeWriteJson(KEYS.supplies, data);
}

export function loadAptechItems() {
  const data = safeReadJson(KEYS.aptech, null);
  return Array.isArray(data) ? data : INITIAL_APTECH_ITEMS;
}

export function saveAptechItems(items) {
  safeWriteJson(KEYS.aptech, items);
}

export function loadCoachingEntries() {
  const data = safeReadJson(KEYS.coachingEntries, null);
  if (Array.isArray(data)) return data;
  const today = getTodayDateString();
  return INITIAL_COACHING_ENTRIES.map((e) => ({ ...e, date: e.date || today }));
}

export function saveCoachingEntries(entries) {
  safeWriteJson(KEYS.coachingEntries, entries);
}

export function loadCoachingTests() {
  const data = safeReadJson(KEYS.coachingTests, null);
  if (Array.isArray(data)) return data;
  const today = getTodayDateString();
  return INITIAL_COACHING_TESTS.map((t) => ({ ...t, date: t.date || today }));
}

export function saveCoachingTests(tests) {
  safeWriteJson(KEYS.coachingTests, tests);
}

export function loadGoals() {
  const data = safeReadJson(KEYS.goals, null);
  return Array.isArray(data)
    ? data.map((g) => ({ completedDate: null, ...g }))
    : INITIAL_GOALS;
}

export function saveGoals(goals) {
  safeWriteJson(KEYS.goals, goals);
}

export function loadStudyRotation(defaultRotation) {
  const data = safeReadJson(KEYS.rotation, null);
  return data && typeof data === 'object' ? data : defaultRotation;
}

export function saveStudyRotation(rotation) {
  safeWriteJson(KEYS.rotation, rotation);
}

/**
 * Reminder dismissals are kept per day, so old keys never hide a new reminder.
 */
export function loadDismissedReminders(todayStr) {
  const data = safeReadJson(KEYS.dismissedReminders, null);
  if (!data || data.date !== todayStr || !Array.isArray(data.keys)) return [];
  return data.keys;
}

export function saveDismissedReminders(todayStr, keys) {
  safeWriteJson(KEYS.dismissedReminders, { date: todayStr, keys });
}

export function buildBackupPayload(state) {
  return {
    app: "Ahmed's Productivity Manager",
    version: 2,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}
