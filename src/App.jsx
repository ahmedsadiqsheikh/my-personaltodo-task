import React, { useEffect, useMemo, useRef, useState } from 'react';
import CalendarHubView from './components/CalendarHubView';
import Header from './components/Header';
import ProgressHubView from './components/ProgressHubView';
import ReminderBar from './components/ReminderBar';
import RescheduleModal from './components/RescheduleModal';
import StudyHubView from './components/StudyHubView';
import TaskFormModal from './components/TaskFormModal';
import TodayView from './components/TodayView';
import {
  WEEKLY_STUDY_ROTATION,
  createDemoTrackerData,
  createStarterTasks,
} from './data/defaults';
import { expandTasksForDate } from './utils/recurrence';
import {
  loadAptechItems,
  loadCategories,
  loadCoachingEntries,
  loadCoachingTests,
  loadDismissedReminders,
  loadGoals,
  loadStudyRotation,
  loadSupplies,
  loadTasks,
  saveAptechItems,
  saveCategories,
  saveCoachingEntries,
  saveCoachingTests,
  saveDismissedReminders,
  saveGoals,
  saveStudyRotation,
  saveSupplies,
  saveTasks,
} from './utils/storage';
import {
  addMinutesWithRollover,
  formatTime12h,
  getCurrentTime24,
  getTodayDateString,
  timeToMinutes,
} from './utils/time';
import { showAppNotification } from './utils/notifications';
import {
  disableBackgroundReminders,
  enableBackgroundReminders,
  getLastPushSync,
  isPushConfigured,
  isPushEnabled,
  syncReminderJobs,
} from './utils/push';
import {
  CLOUD_MODULE_KEYS,
  downloadCloudModules,
  getLastCloudSync,
  getSignedInEmail,
  isCloudConfigured,
  signInWithPassword,
  signOutOfCloud,
  signUpWithPassword,
  syncCloudModules,
} from './utils/cloud';

function toModuleMap(state) {
  return {
    tasks: state.tasks,
    categories: state.categories,
    supplies: state.supplies,
    aptech: state.aptechItems,
    coaching_entries: state.coachingEntries,
    coaching_tests: state.coachingTests,
    goals: state.goals,
    rotation: state.studyRotation,
  };
}

function serializeModuleMap(map) {
  const out = {};
  for (const key of CLOUD_MODULE_KEYS) out[key] = JSON.stringify(map[key] ?? null);
  return out;
}

export default function App() {
  const [todayStr, setTodayStr] = useState(() => getTodayDateString());
  const [nowTime24, setNowTime24] = useState(() => getCurrentTime24());

  const [categories, setCategories] = useState(() => loadCategories());
  const [tasks, setTasks] = useState(() => loadTasks());
  const [supplies, setSupplies] = useState(() => loadSupplies());
  const [aptechItems, setAptechItems] = useState(() => loadAptechItems());
  const [coachingEntries, setCoachingEntries] = useState(() => loadCoachingEntries());
  const [coachingTests, setCoachingTests] = useState(() => loadCoachingTests());
  const [goals, setGoals] = useState(() => loadGoals());
  const [studyRotation, setStudyRotation] = useState(() =>
    loadStudyRotation(WEEKLY_STUDY_ROTATION)
  );

  const [activeView, setActiveView] = useState('today'); // 'today' | 'calendar' | 'study' | 'progress'
  const [progressSubTab, setProgressSubTab] = useState('review'); // 'review' | 'settings'
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [modalDefaultDate, setModalDefaultDate] = useState('');
  const [reschedulingTask, setReschedulingTask] = useState(null);

  const [dismissedReminders, setDismissedReminders] = useState(() =>
    loadDismissedReminders(getTodayDateString())
  );
  const notifiedKeysRef = useRef(new Set());
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  const [notificationPermission, setNotificationPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const [pushState, setPushState] = useState(() => ({
    configured: isPushConfigured(),
    enabled: isPushEnabled(),
    lastSync: getLastPushSync(),
    busy: false,
    message: '',
    error: '',
  }));

  const currentModules = toModuleMap({
    tasks,
    categories,
    supplies,
    aptechItems,
    coachingEntries,
    coachingTests,
    goals,
    studyRotation,
  });
  const modulesRef = useRef(currentModules);
  modulesRef.current = currentModules;
  const cloudBaselineRef = useRef(null);
  if (cloudBaselineRef.current === null) {
    cloudBaselineRef.current = serializeModuleMap(currentModules);
  }

  const [cloudState, setCloudState] = useState(() => ({
    configured: isCloudConfigured(),
    email: getSignedInEmail(),
    lastSync: getLastCloudSync(),
    busy: false,
    message: '',
    error: '',
  }));

  // Handle interactive notification actions from Service Worker (postMessage or URL params)
  useEffect(() => {
    function applyNotificationAction(action, data) {
      if (!data?.seriesId || !data?.occurrenceDate) return;
      const occDate = data.occurrenceDate;
      const baseTask = tasksRef.current.find((t) => t.id === data.seriesId);
      if (!baseTask) return;

      const override = baseTask.exceptions?.[occDate] || {};
      const currentStart = override.startTime ?? baseTask.startTime;
      const currentEnd = override.endTime ?? baseTask.endTime;

      if (action === 'done') {
        updateSingleOccurrence(data.seriesId, occDate, { status: 'done' });
        setActiveView('today');
      } else if (action === 'missed') {
        updateSingleOccurrence(data.seriesId, occDate, { status: 'missed' });
        setActiveView('today');
      } else if (action === 'snooze') {
        snoozeByIds(data.seriesId, occDate, 10, currentStart, currentEnd, baseTask);
        setActiveView('today');
      } else if (action === 'open') {
        setActiveView('today');
      }
    }

    const params = new URLSearchParams(window.location.search);
    const urlAction = params.get('notifAction');
    const urlSeriesId = params.get('seriesId');
    const urlOccDate = params.get('occurrenceDate');
    if (urlAction && urlSeriesId && urlOccDate) {
      applyNotificationAction(urlAction, {
        seriesId: urlSeriesId,
        occurrenceDate: urlOccDate,
      });
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (!('serviceWorker' in navigator)) return;
    function handleSwMessage(event) {
      if (event.data?.type === 'NOTIFICATION_ACTION') {
        applyNotificationAction(event.data.action, event.data.data);
      }
    }
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, []);

  // Tick every 20s so Due Now / Overdue & reminders stay up to date
  useEffect(() => {
    const timer = setInterval(() => {
      setTodayStr(getTodayDateString());
      setNowTime24(getCurrentTime24());
    }, 20000);
    return () => clearInterval(timer);
  }, []);

  // LocalStorage persistence
  useEffect(() => saveTasks(tasks), [tasks]);
  useEffect(() => saveCategories(categories), [categories]);
  useEffect(() => saveSupplies(supplies), [supplies]);
  useEffect(() => saveAptechItems(aptechItems), [aptechItems]);
  useEffect(() => saveCoachingEntries(coachingEntries), [coachingEntries]);
  useEffect(() => saveCoachingTests(coachingTests), [coachingTests]);
  useEffect(() => saveGoals(goals), [goals]);
  useEffect(() => saveStudyRotation(studyRotation), [studyRotation]);
  useEffect(
    () => saveDismissedReminders(todayStr, dismissedReminders),
    [todayStr, dismissedReminders]
  );

  const todayOccurrences = useMemo(
    () => expandTasksForDate(tasks, todayStr),
    [tasks, todayStr]
  );

  const dueReminders = useMemo(() => {
    const nowMins = timeToMinutes(nowTime24);
    if (nowMins === null) return [];

    return todayOccurrences
      .filter((occ) => {
        if (occ.status !== 'pending' || !occ.reminderEnabled || !occ.startTime) {
          return false;
        }
        const startMins = timeToMinutes(occ.startTime);
        if (startMins === null) return false;
        const triggerMins = startMins - (Number(occ.reminderMinutesBefore) || 0);
        if (nowMins < triggerMins) return false;
        // Stop showing the reminder after the task window ends (overnight stays open)
        const endMins = timeToMinutes(occ.endTime);
        const windowEnd =
          endMins === null ? startMins + 120 : endMins >= startMins ? endMins : 24 * 60;
        if (nowMins > windowEnd) return false;
        const key = `${occ.occurrenceId}__${occ.startTime}`;
        return !dismissedReminders.includes(key);
      })
      .map((occ) => ({
        ...occ,
        reminderKey: `${occ.occurrenceId}__${occ.startTime}`,
      }));
  }, [todayOccurrences, nowTime24, dismissedReminders]);

  // Fire persistent Service Worker Notification once per due reminder key when permission granted
  useEffect(() => {
    if (notificationPermission !== 'granted') return;

    for (const rem of dueReminders) {
      if (notifiedKeysRef.current.has(rem.reminderKey)) continue;
      notifiedKeysRef.current.add(rem.reminderKey);

      showAppNotification(`${formatTime12h(rem.startTime)} — ${rem.title}`, {
        body: rem.description || "It's time for your scheduled task!",
        tag: rem.reminderKey,
        renotify: true,
        data: {
          seriesId: rem.seriesId || rem.id,
          occurrenceDate: rem.occurrenceDate || rem.date,
          startTime: rem.startTime,
          endTime: rem.endTime || '',
        },
        actions: [
          { action: 'done', title: 'Done' },
          { action: 'missed', title: 'Missed' },
          { action: 'snooze', title: 'Snooze 10m' },
        ],
      });
    }
  }, [dueReminders, notificationPermission]);

  // Keep the server-side reminder schedule in sync so pushes work with the app closed
  useEffect(() => {
    if (!pushState.enabled || !pushState.configured) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await syncReminderJobs(tasks);
        if (cancelled) return;
        if (result.ok) {
          setPushState((prev) => ({ ...prev, lastSync: result.syncedAt, error: '' }));
        } else if (result.reason === 'no-subscription') {
          setPushState((prev) => ({
            ...prev,
            enabled: false,
            error: 'Push subscription was removed. Enable background reminders again.',
          }));
        }
      } catch (err) {
        if (!cancelled) {
          setPushState((prev) => ({ ...prev, error: err.message || 'Background reminder sync failed.' }));
        }
      }
    }, 2500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tasks, pushState.enabled, pushState.configured]);

  async function handleEnablePushReminders() {
    setPushState((prev) => ({ ...prev, busy: true, error: '', message: '' }));
    try {
      const result = await enableBackgroundReminders(tasks);
      setNotificationPermission(Notification.permission);
      setPushState((prev) => ({
        ...prev,
        busy: false,
        enabled: true,
        lastSync: result?.syncedAt || new Date().toISOString(),
        message: `Background reminders are on. ${result?.count ?? 0} upcoming reminders uploaded.`,
      }));
    } catch (err) {
      setPushState((prev) => ({
        ...prev,
        busy: false,
        enabled: isPushEnabled(),
        error: err.message || 'Could not enable background reminders.',
      }));
    }
  }

  async function handleDisablePushReminders() {
    setPushState((prev) => ({ ...prev, busy: true, error: '', message: '' }));
    try {
      await disableBackgroundReminders();
      setPushState((prev) => ({
        ...prev,
        busy: false,
        enabled: false,
        lastSync: '',
        message: 'Background reminders are off on this device.',
      }));
    } catch (err) {
      setPushState((prev) => ({
        ...prev,
        busy: false,
        error: err.message || 'Could not turn off background reminders.',
      }));
    }
  }

  async function handleSyncPushReminders() {
    setPushState((prev) => ({ ...prev, busy: true, error: '', message: '' }));
    try {
      const result = await syncReminderJobs(tasks);
      setPushState((prev) => ({
        ...prev,
        busy: false,
        lastSync: result?.syncedAt || prev.lastSync,
        message: `Schedule updated. ${result?.count ?? 0} upcoming reminders on the server.`,
      }));
    } catch (err) {
      setPushState((prev) => ({
        ...prev,
        busy: false,
        error: err.message || 'Sync failed. Check your internet connection.',
      }));
    }
  }

  // Signed in: upload module changes a few seconds after they happen
  useEffect(() => {
    if (!cloudState.configured || !cloudState.email) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      const current = modulesRef.current;
      const dirty = CLOUD_MODULE_KEYS.filter(
        (key) => JSON.stringify(current[key] ?? null) !== cloudBaselineRef.current[key]
      );
      if (dirty.length === 0) return;

      try {
        const result = await syncCloudModules(current, dirty);
        if (cancelled || !result.ok) return;
        cloudBaselineRef.current = serializeModuleMap(current);
        setCloudState((prev) => ({ ...prev, lastSync: result.syncedAt, error: '' }));
      } catch (err) {
        if (!cancelled) {
          setCloudState((prev) => ({
            ...prev,
            error: err.message || 'Cloud sync failed. Check your internet connection.',
          }));
        }
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    tasks,
    categories,
    supplies,
    aptechItems,
    coachingEntries,
    coachingTests,
    goals,
    studyRotation,
    cloudState.configured,
    cloudState.email,
  ]);

  function applyCloudModules(downloaded) {
    if (Array.isArray(downloaded.tasks)) setTasks(downloaded.tasks);
    if (Array.isArray(downloaded.categories)) setCategories(downloaded.categories);
    if (Array.isArray(downloaded.supplies)) setSupplies(downloaded.supplies);
    if (Array.isArray(downloaded.aptech)) setAptechItems(downloaded.aptech);
    if (Array.isArray(downloaded.coaching_entries)) setCoachingEntries(downloaded.coaching_entries);
    if (Array.isArray(downloaded.coaching_tests)) setCoachingTests(downloaded.coaching_tests);
    if (Array.isArray(downloaded.goals)) setGoals(downloaded.goals);
    if (downloaded.rotation && typeof downloaded.rotation === 'object') {
      setStudyRotation(downloaded.rotation);
    }
  }

  async function handleCloudAuth(email, password, mode) {
    setCloudState((prev) => ({ ...prev, busy: true, error: '', message: '' }));
    try {
      if (mode === 'signup') {
        const signUp = await signUpWithPassword(email, password);
        if (signUp.needsEmailConfirm) {
          setCloudState((prev) => ({
            ...prev,
            busy: false,
            message:
              'Account created. Open the confirmation link in your email, then sign in with the same details.',
          }));
          return;
        }
      } else {
        await signInWithPassword(email, password);
      }

      const signedInEmail = getSignedInEmail();
      const current = modulesRef.current;
      const dirty = CLOUD_MODULE_KEYS.filter(
        (key) => JSON.stringify(current[key] ?? null) !== cloudBaselineRef.current[key]
      );
      const result = await syncCloudModules(current, dirty, { pullChanges: true });
      const downloaded = result.downloaded || {};
      applyCloudModules(downloaded);
      cloudBaselineRef.current = serializeModuleMap({ ...current, ...downloaded });

      const pulledCount = Object.keys(downloaded).length;
      const uploadedCount = result.uploadedKeys?.length || 0;
      setCloudState((prev) => ({
        ...prev,
        busy: false,
        email: signedInEmail,
        lastSync: result.syncedAt,
        message: `Signed in as ${signedInEmail}. ${pulledCount} sections loaded from the cloud, ${uploadedCount} uploaded.`,
      }));
    } catch (err) {
      setCloudState((prev) => ({
        ...prev,
        busy: false,
        error: err.message || 'Sign-in failed. Check your email and password.',
      }));
    }
  }

  async function handleCloudSignOut() {
    await signOutOfCloud();
    cloudBaselineRef.current = serializeModuleMap(modulesRef.current);
    setCloudState((prev) => ({
      ...prev,
      email: '',
      busy: false,
      lastSync: '',
      error: '',
      message: 'Signed out. This device keeps its local data.',
    }));
  }

  async function handleCloudSyncNow() {
    setCloudState((prev) => ({ ...prev, busy: true, error: '', message: '' }));
    try {
      const current = modulesRef.current;
      const result = await syncCloudModules(current, CLOUD_MODULE_KEYS);
      cloudBaselineRef.current = serializeModuleMap(current);
      setCloudState((prev) => ({
        ...prev,
        busy: false,
        lastSync: result.syncedAt,
        message: 'All sections uploaded to the cloud.',
      }));
    } catch (err) {
      setCloudState((prev) => ({
        ...prev,
        busy: false,
        error: err.message || 'Cloud sync failed. Check your internet connection.',
      }));
    }
  }

  async function handleCloudPull() {
    setCloudState((prev) => ({ ...prev, busy: true, error: '', message: '' }));
    try {
      const downloaded = await downloadCloudModules();
      applyCloudModules(downloaded);
      cloudBaselineRef.current = serializeModuleMap({ ...modulesRef.current, ...downloaded });
      setCloudState((prev) => ({
        ...prev,
        busy: false,
        lastSync: new Date().toISOString(),
        message: `Downloaded ${Object.keys(downloaded).length} sections from the cloud.`,
      }));
    } catch (err) {
      setCloudState((prev) => ({
        ...prev,
        busy: false,
        error: err.message || 'Download failed. Check your internet connection.',
      }));
    }
  }

  async function handleRequestNotificationPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
  }

  function handleSendTestNotification() {
    if (notificationPermission !== 'granted') return;
    showAppNotification("Ahmed's Productivity Manager", {
      body: 'Service Worker notifications are active on this device!',
      tag: 'apm-test-notification',
      actions: [
        { action: 'done', title: 'Done' },
        { action: 'snooze', title: 'Snooze 10m' },
      ],
    });
  }

  function handleOpenNewTask(defaultDate = todayStr, prefill = null) {
    setModalDefaultDate(defaultDate);
    setEditingTask(prefill);
    setIsModalOpen(true);
  }

  function handleOpenEditTask(task) {
    setModalDefaultDate('');
    setEditingTask(task);
    setIsModalOpen(true);
  }

  function handleCloseModal() {
    setIsModalOpen(false);
    setEditingTask(null);
    setModalDefaultDate('');
  }

  function updateSingleOccurrence(seriesId, occurrenceDate, patch) {
    const nowIso = new Date().toISOString();
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== seriesId) return task;
        const isRecurring = Boolean(task.repeatRule && task.repeatRule !== 'none');
        if (!isRecurring) {
          return { ...task, ...patch, updatedAt: nowIso };
        }
        return {
          ...task,
          updatedAt: nowIso,
          exceptions: {
            ...(task.exceptions || {}),
            [occurrenceDate]: {
              ...(task.exceptions?.[occurrenceDate] || {}),
              ...patch,
            },
          },
        };
      })
    );
  }

  function handleSaveTask(formData) {
    const nowIso = new Date().toISOString();

    if (formData.id) {
      if (formData.isRecurring && formData.editScope === 'occurrence') {
        updateSingleOccurrence(formData.id, formData.occurrenceDate, {
          title: formData.title,
          description: formData.description,
          listId: formData.listId,
          startTime: formData.startTime,
          endTime: formData.endTime,
          priority: formData.priority,
          reminderEnabled: formData.reminderEnabled,
          reminderMinutesBefore: formData.reminderMinutesBefore,
        });
      } else {
        setTasks((prev) =>
          prev.map((task) =>
            task.id === formData.id
              ? {
                  ...task,
                  title: formData.title,
                  description: formData.description,
                  listId: formData.listId,
                  date: formData.seriesDate || formData.date,
                  startTime: formData.startTime,
                  endTime: formData.endTime,
                  repeatRule: formData.repeatRule,
                  repeatWeekdays: formData.repeatWeekdays,
                  repeatIntervalDays: formData.repeatIntervalDays,
                  reminderEnabled: formData.reminderEnabled,
                  reminderMinutesBefore: formData.reminderMinutesBefore,
                  priority: formData.priority,
                  updatedAt: nowIso,
                }
              : task
          )
        );
      }
    } else {
      const newTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: formData.title,
        description: formData.description,
        listId: formData.listId,
        date: formData.date,
        startTime: formData.startTime,
        endTime: formData.endTime,
        repeatRule: formData.repeatRule,
        repeatWeekdays: formData.repeatWeekdays,
        repeatIntervalDays: formData.repeatIntervalDays,
        reminderEnabled: formData.reminderEnabled,
        reminderMinutesBefore: formData.reminderMinutesBefore,
        status: 'pending',
        priority: formData.priority,
        exceptions: {},
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setTasks((prev) => [...prev, newTask]);
    }

    handleCloseModal();
  }

  function handleToggleDone(occ) {
    const nextStatus = occ.status === 'done' ? 'pending' : 'done';
    const seriesId = occ.seriesId || occ.id;
    const occDate = occ.occurrenceDate || occ.date;
    updateSingleOccurrence(seriesId, occDate, { status: nextStatus });
  }

  function handleMarkMissed(occ) {
    const nextStatus = occ.status === 'missed' ? 'pending' : 'missed';
    const seriesId = occ.seriesId || occ.id;
    const occDate = occ.occurrenceDate || occ.date;
    updateSingleOccurrence(seriesId, occDate, { status: nextStatus });
  }

  function snoozeByIds(seriesId, occDate, minutes, currentStart, currentEnd, occMeta) {
    // A task without a start time has nothing to snooze
    if (!currentStart) return;
    const baseStart = currentStart;
    const startRoll = addMinutesWithRollover(occDate, baseStart, minutes);
    const endRoll = currentEnd
      ? addMinutesWithRollover(occDate, currentEnd, minutes)
      : { date: startRoll.date, time: '' };

    const isRecurring =
      Boolean(occMeta?.isRecurring) ||
      Boolean(occMeta?.repeatRule && occMeta.repeatRule !== 'none');

    if (startRoll.dayShift === 0) {
      updateSingleOccurrence(seriesId, occDate, {
        startTime: startRoll.time,
        endTime: endRoll.time,
        status: 'pending',
      });
    } else if (isRecurring) {
      // Midnight rollover for recurring occurrence: hide today and create standalone next-day task
      const nowIso = new Date().toISOString();
      updateSingleOccurrence(seriesId, occDate, { deleted: true });
      const standalone = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: occMeta.title,
        description: occMeta.description || '',
        listId: occMeta.listId,
        date: startRoll.date,
        startTime: startRoll.time,
        endTime: endRoll.time,
        repeatRule: 'none',
        repeatWeekdays: [],
        repeatIntervalDays: 2,
        reminderEnabled: Boolean(occMeta.reminderEnabled),
        reminderMinutesBefore: occMeta.reminderMinutesBefore ?? 5,
        status: 'pending',
        priority: occMeta.priority || 'normal',
        exceptions: {},
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setTasks((prev) => [...prev, standalone]);
    } else {
      updateSingleOccurrence(seriesId, occDate, {
        date: startRoll.date,
        startTime: startRoll.time,
        endTime: endRoll.time,
        status: 'pending',
      });
    }
  }

  function handleSnooze(occ, minutes) {
    const seriesId = occ.seriesId || occ.id;
    const occDate = occ.occurrenceDate || occ.date;
    snoozeByIds(seriesId, occDate, minutes, occ.startTime, occ.endTime, occ);
  }

  function handleConfirmReschedule(occ, target) {
    const seriesId = occ.seriesId || occ.id;
    const oldDate = occ.occurrenceDate || occ.date;
    const nowIso = new Date().toISOString();

    if (occ.isRecurring && target.date !== oldDate) {
      // Hide occurrence on oldDate and create a standalone rescheduled task on target.date
      updateSingleOccurrence(seriesId, oldDate, { deleted: true });
      const standalone = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: occ.title,
        description: occ.description || '',
        listId: occ.listId,
        date: target.date,
        startTime: target.startTime,
        endTime: target.endTime,
        repeatRule: 'none',
        repeatWeekdays: [],
        repeatIntervalDays: 2,
        reminderEnabled: Boolean(occ.reminderEnabled),
        reminderMinutesBefore: occ.reminderMinutesBefore ?? 5,
        status: 'pending',
        priority: occ.priority || 'normal',
        exceptions: {},
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setTasks((prev) => [...prev, standalone]);
    } else {
      updateSingleOccurrence(seriesId, oldDate, {
        date: target.date,
        startTime: target.startTime,
        endTime: target.endTime,
        status: 'pending',
      });
    }

    setReschedulingTask(null);
  }

  function handleDeleteTask(occ, scope = 'series') {
    const seriesId = occ.seriesId || occ.id;
    const occDate = occ.occurrenceDate || occ.date;
    if (scope === 'occurrence' && occ.isRecurring) {
      updateSingleOccurrence(seriesId, occDate, { deleted: true });
    } else {
      setTasks((prev) => prev.filter((task) => task.id !== seriesId));
    }
  }

  function handleLoadStarterRoutine() {
    const starter = createStarterTasks(todayStr);
    setTasks((prev) => {
      const existingKeys = new Set(prev.map((t) => `${t.title}|${t.startTime}|${t.repeatRule}`));
      const nonDuplicates = starter.filter(
        (item) => !existingKeys.has(`${item.title}|${item.startTime}|${item.repeatRule}`)
      );
      return [...prev, ...nonDuplicates];
    });
  }

  function handleUpdateStudyRotation(dayKey, field, value) {
    setStudyRotation((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        [field]: value,
      },
    }));
  }

  function handleScheduleStudyTask(prefill) {
    handleOpenNewTask(todayStr, {
      title: prefill.title,
      description: prefill.description || '',
      listId: prefill.listId,
      date: todayStr,
      startTime: '',
      endTime: '',
      repeatRule: 'none',
      priority: 'normal',
      reminderEnabled: false,
      reminderMinutesBefore: 5,
    });
  }

  function handleDeleteCategoryWithReassign(catId, reassignToId) {
    setTasks((prev) =>
      prev.map((task) =>
        task.listId === catId ? { ...task, listId: reassignToId } : task
      )
    );
    setCategories((prev) => prev.filter((c) => c.id !== catId));
  }

  function handleLoadDemoData() {
    const demo = createDemoTrackerData(todayStr);
    setSupplies((prev) =>
      prev.map((subj) => {
        const demoSubj = demo.supplies.find((d) => d.id === subj.id);
        if (!demoSubj) return subj;
        const existingChapterIds = new Set(subj.chapters.map((c) => c.id));
        const newChapters = demoSubj.chapters.filter((c) => !existingChapterIds.has(c.id));
        return { ...subj, chapters: [...subj.chapters, ...newChapters] };
      })
    );
    setAptechItems((prev) => {
      const ids = new Set(prev.map((i) => i.id));
      return [...prev, ...demo.aptechItems.filter((i) => !ids.has(i.id))];
    });
    setCoachingEntries((prev) => {
      const ids = new Set(prev.map((i) => i.id));
      return [...prev, ...demo.coachingEntries.filter((i) => !ids.has(i.id))];
    });
    setCoachingTests((prev) => {
      const ids = new Set(prev.map((i) => i.id));
      return [...prev, ...demo.coachingTests.filter((i) => !ids.has(i.id))];
    });
    setGoals((prev) => {
      const ids = new Set(prev.map((i) => i.id));
      return [...prev, ...demo.goals.filter((i) => !ids.has(i.id))];
    });
  }

  function handleClearDemoData() {
    setSupplies((prev) =>
      prev.map((subj) => ({
        ...subj,
        chapters: subj.chapters
          .filter((c) => !c.isDemo)
          .map((c) => ({
            ...c,
            topics: c.topics.filter((t) => !t.isDemo),
          }))
      }))
    );
    setAptechItems((prev) => prev.filter((i) => !i.isDemo));
    setCoachingEntries((prev) => prev.filter((i) => !i.isDemo));
    setCoachingTests((prev) => prev.filter((i) => !i.isDemo));
    setGoals((prev) => prev.filter((i) => !i.isDemo));
  }

  function handleImportBackup(data) {
    if (Array.isArray(data.tasks)) setTasks(data.tasks);
    if (Array.isArray(data.categories)) setCategories(data.categories);
    if (Array.isArray(data.supplies)) setSupplies(data.supplies);
    if (Array.isArray(data.aptechItems)) setAptechItems(data.aptechItems);
    if (Array.isArray(data.coachingEntries)) setCoachingEntries(data.coachingEntries);
    if (Array.isArray(data.coachingTests)) setCoachingTests(data.coachingTests);
    if (Array.isArray(data.goals)) setGoals(data.goals);
    if (data.studyRotation) setStudyRotation(data.studyRotation);
  }

  return (
    <div className="app-shell">
      <Header
        todayStr={todayStr}
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenSettings={() => {
          setActiveView('progress');
          setProgressSubTab('settings');
        }}
        onOpenNewTask={() => handleOpenNewTask(todayStr)}
        todayCount={todayOccurrences.length}
        dueReminderCount={dueReminders.length}
      />

      <main className="app-main">
        <ReminderBar
          dueReminders={dueReminders}
          onDone={handleToggleDone}
          onMissed={handleMarkMissed}
          onSnooze={handleSnooze}
          onOpenTask={handleOpenEditTask}
          onDismiss={(key) => setDismissedReminders((prev) => [...prev, key])}
        />

        {activeView === 'today' && (
          <TodayView
            todayStr={todayStr}
            nowTime24={nowTime24}
            tasks={tasks}
            categories={categories}
            studyRotation={studyRotation}
            onToggleDone={handleToggleDone}
            onMarkMissed={handleMarkMissed}
            onSnooze={handleSnooze}
            onReschedule={setReschedulingTask}
            onEdit={handleOpenEditTask}
            onDelete={handleDeleteTask}
            onOpenNewTask={() => handleOpenNewTask(todayStr)}
            onLoadStarterRoutine={handleLoadStarterRoutine}
          />
        )}

        {activeView === 'calendar' && (
          <CalendarHubView
            todayStr={todayStr}
            nowTime24={nowTime24}
            tasks={tasks}
            categories={categories}
            studyRotation={studyRotation}
            onUpdateStudyRotation={handleUpdateStudyRotation}
            onToggleDone={handleToggleDone}
            onMarkMissed={handleMarkMissed}
            onSnooze={handleSnooze}
            onReschedule={setReschedulingTask}
            onEdit={handleOpenEditTask}
            onDelete={handleDeleteTask}
            onOpenNewTaskForDate={(dateStr) => handleOpenNewTask(dateStr)}
            onOpenNewTask={() => handleOpenNewTask(todayStr)}
            onLoadStarterRoutine={handleLoadStarterRoutine}
          />
        )}

        {activeView === 'study' && (
          <StudyHubView
            supplies={supplies}
            aptechItems={aptechItems}
            coachingEntries={coachingEntries}
            coachingTests={coachingTests}
            onUpdateSupplies={setSupplies}
            onUpdateAptechItems={setAptechItems}
            onUpdateCoachingEntries={setCoachingEntries}
            onUpdateCoachingTests={setCoachingTests}
            onScheduleStudyTask={handleScheduleStudyTask}
            onLoadDemoData={handleLoadDemoData}
          />
        )}

        {activeView === 'progress' && (
          <ProgressHubView
            activeSubTab={progressSubTab}
            onChangeSubTab={setProgressSubTab}
            todayStr={todayStr}
            tasks={tasks}
            supplies={supplies}
            aptechItems={aptechItems}
            goals={goals}
            categories={categories}
            notificationPermission={notificationPermission}
            pushState={pushState}
            onEnablePushReminders={handleEnablePushReminders}
            onDisablePushReminders={handleDisablePushReminders}
            onSyncPushReminders={handleSyncPushReminders}
            cloudState={cloudState}
            onCloudSignIn={handleCloudAuth}
            onCloudSignOut={handleCloudSignOut}
            onCloudSyncNow={handleCloudSyncNow}
            onCloudPull={handleCloudPull}
            onUpdateGoals={setGoals}
            onToggleTaskDone={handleToggleDone}
            onRescheduleTask={setReschedulingTask}
            onUpdateCategories={setCategories}
            onDeleteCategoryWithReassign={handleDeleteCategoryWithReassign}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onSendTestNotification={handleSendTestNotification}
            onLoadStarterRoutine={handleLoadStarterRoutine}
            onLoadDemoData={handleLoadDemoData}
            onClearDemoData={handleClearDemoData}
            fullStateForExport={{
              tasks,
              categories,
              supplies,
              aptechItems,
              coachingEntries,
              coachingTests,
              goals,
              studyRotation,
            }}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      <TaskFormModal
        isOpen={isModalOpen}
        initialTask={editingTask}
        defaultDate={modalDefaultDate || todayStr}
        categories={categories}
        onSave={handleSaveTask}
        onClose={handleCloseModal}
      />

      <RescheduleModal
        task={reschedulingTask}
        onConfirm={handleConfirmReschedule}
        onClose={() => setReschedulingTask(null)}
      />
    </div>
  );
}
