/**
 * Local time & date formatting utilities.
 */

export function getTodayDateString() {
  return toLocalDateString(new Date());
}

export function toLocalDateString(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDaysToDateString(dateStr, offsetDays) {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + offsetDays);
  return toLocalDateString(d);
}

export function daysBetweenDateStrings(startDateStr, endDateStr) {
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

export function getWeekDateStrings(anchorDateStr) {
  const anchor = parseLocalDate(anchorDateStr);
  const dayOfWeek = anchor.getDay(); // 0=Sun..6=Sat
  // Start week on Monday (1)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toLocalDateString(d);
  });
}

export function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  return parseLocalDate(dateStr).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  return parseLocalDate(dateStr).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime12h(time24) {
  if (!time24) return '';
  const [hourStr, minStr] = time24.split(':');
  const hours = Number(hourStr);
  const minutes = Number(minStr);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time24;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export function formatTimeRange(startTime, endTime) {
  if (!startTime) return 'Anytime';
  const start = formatTime12h(startTime);
  if (!endTime) return start;
  return `${start} – ${formatTime12h(endTime)}`;
}

export function getCurrentTime24() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function timeToMinutes(time24) {
  if (!time24) return null;
  const [h, m] = time24.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function minutesToTime24(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function addMinutesToTime24(time24, deltaMinutes) {
  const mins = timeToMinutes(time24);
  if (mins === null) return '';
  return minutesToTime24(mins + deltaMinutes);
}

/**
 * Adds deltaMinutes to a local dateStr + time24, rolling over into the next/previous day past midnight.
 */
export function addMinutesWithRollover(dateStr, time24, deltaMinutes) {
  const mins = timeToMinutes(time24);
  if (mins === null) {
    return { date: dateStr, time: '', dayShift: 0 };
  }
  const total = mins + deltaMinutes;
  const dayShift = Math.floor(total / 1440);
  const wrappedMins = ((total % 1440) + 1440) % 1440;
  const targetDate = dayShift === 0 ? dateStr : addDaysToDateString(dateStr, dayShift);
  const h = String(Math.floor(wrappedMins / 60)).padStart(2, '0');
  const m = String(wrappedMins % 60).padStart(2, '0');
  return {
    date: targetDate,
    time: `${h}:${m}`,
    dayShift,
  };
}

/**
 * Determines whether a pending task occurrence is due, overdue, or upcoming.
 */
export function getPendingTimingState(task, todayStr, nowTime24) {
  if (task.status !== 'pending') return task.status;
  const effectiveDate = task.occurrenceDate || task.date;
  if (effectiveDate < todayStr) return 'overdue';
  if (effectiveDate > todayStr) return 'upcoming';
  if (!task.startTime) return 'upcoming';

  if (task.endTime && task.endTime < task.startTime) {
    // Overnight task (for example 23:00 to 01:00)
    if (nowTime24 >= task.startTime || nowTime24 <= task.endTime) return 'due';
    return 'overdue';
  }

  if (task.endTime) {
    if (nowTime24 >= task.startTime && nowTime24 <= task.endTime) return 'due';
    if (nowTime24 > task.endTime) return 'overdue';
    return 'upcoming';
  }

  return nowTime24 >= task.startTime ? 'due' : 'upcoming';
}

export function sortTasksChronologically(tasks) {
  return [...tasks].sort((a, b) => {
    const dateA = a.occurrenceDate || a.date || '';
    const dateB = b.occurrenceDate || b.date || '';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    if (a.startTime && b.startTime) {
      const cmp = a.startTime.localeCompare(b.startTime);
      if (cmp !== 0) return cmp;
    } else if (a.startTime && !b.startTime) {
      return -1;
    } else if (!a.startTime && b.startTime) {
      return 1;
    }
    return (a.createdAt || '').localeCompare(b.createdAt || '');
  });
}
