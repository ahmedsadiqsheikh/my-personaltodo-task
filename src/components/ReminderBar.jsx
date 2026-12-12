import React from 'react';
import { formatTime12h } from '../utils/time';

export default function ReminderBar({
  dueReminders,
  onDone,
  onMissed,
  onSnooze,
  onOpenTask,
  onDismiss,
}) {
  if (!dueReminders || dueReminders.length === 0) return null;

  return (
    <section className="reminder-banner" aria-label="Active reminders">
      <div className="reminder-banner-header">
        <strong>
          🔔 {dueReminders.length} Active {dueReminders.length === 1 ? 'Reminder' : 'Reminders'}
        </strong>
        <span className="muted-text">
          Dismissing an alert keeps your task safely in Today&apos;s list.
        </span>
      </div>

      <div className="reminder-list">
        {dueReminders.map((task) => (
          <div key={task.reminderKey} className="reminder-item">
            <div className="reminder-info">
              <strong>{task.title}</strong>
              <span className="reminder-time">
                Scheduled at {formatTime12h(task.startTime)}
                {task.reminderMinutesBefore > 0
                  ? ` (${task.reminderMinutesBefore}m early reminder)`
                  : ''}
              </span>
            </div>

            <div className="reminder-actions">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onDone(task)}
              >
                ✓ Done
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => onMissed(task)}
              >
                Missed
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => onSnooze(task, 10)}
              >
                Snooze 10m
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => onSnooze(task, 30)}
              >
                Snooze 30m
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onOpenTask(task)}
              >
                Open
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onDismiss(task.reminderKey)}
              >
                Dismiss
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
