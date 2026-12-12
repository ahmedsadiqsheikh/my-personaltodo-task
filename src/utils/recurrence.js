import { daysBetweenDateStrings, parseLocalDate, sortTasksChronologically } from './time.js';

export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const REPEAT_RULE_LABELS = {
  none: '',
  daily: 'Daily',
  'mon-sat': 'Mon–Sat',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  'custom-weekdays': 'Selected days',
  'custom-interval': 'Every few days',
};

export function formatRepeatBadge(task) {
  if (!task.repeatRule || task.repeatRule === 'none') return '';
  if (task.repeatRule === 'custom-weekdays') {
    const days = (task.repeatWeekdays || []).map((d) => WEEKDAY_NAMES[d]).filter(Boolean);
    return days.length > 0 ? days.join(', ') : 'Custom days';
  }
  if (task.repeatRule === 'custom-interval') {
    const n = Math.max(1, Number(task.repeatIntervalDays) || 2);
    return `Every ${n} days`;
  }
  return REPEAT_RULE_LABELS[task.repeatRule] || '';
}

export function doesTaskOccurOnDate(task, targetDateStr) {
  if (!task.date || targetDateStr < task.date) return false;
  if (task.exceptions?.[targetDateStr]?.deleted) return false;

  const rule = task.repeatRule || 'none';
  if (rule === 'none') {
    return task.date === targetDateStr;
  }

  const weekday = parseLocalDate(targetDateStr).getDay();

  switch (rule) {
    case 'daily':
      return true;
    case 'mon-sat':
      return weekday >= 1 && weekday <= 6;
    case 'weekdays':
      return weekday >= 1 && weekday <= 5;
    case 'weekly': {
      const startWeekday = parseLocalDate(task.date).getDay();
      return weekday === startWeekday;
    }
    case 'custom-weekdays':
      return Array.isArray(task.repeatWeekdays) && task.repeatWeekdays.includes(weekday);
    case 'custom-interval': {
      const interval = Math.max(1, Number(task.repeatIntervalDays) || 2);
      const diff = daysBetweenDateStrings(task.date, targetDateStr);
      return diff >= 0 && diff % interval === 0;
    }
    default:
      return task.date === targetDateStr;
  }
}

/**
 * Expands task templates and one-time tasks into concrete occurrences for targetDateStr.
 */
export function expandTasksForDate(tasks, targetDateStr) {
  const occurrences = [];

  for (const task of tasks) {
    if (!doesTaskOccurOnDate(task, targetDateStr)) continue;

    const isRecurring = Boolean(task.repeatRule && task.repeatRule !== 'none');
    const override = task.exceptions?.[targetDateStr] || {};

    occurrences.push({
      ...task,
      ...override,
      seriesId: task.id,
      seriesDate: task.date,
      date: override.date || task.date,
      occurrenceDate: targetDateStr,
      occurrenceId: `${task.id}__${targetDateStr}`,
      isRecurring,
      status: isRecurring ? override.status || 'pending' : override.status || task.status || 'pending',
    });
  }

  return sortTasksChronologically(occurrences);
}
