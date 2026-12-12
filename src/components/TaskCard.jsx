import React, { useState } from 'react';
import { formatRepeatBadge } from '../utils/recurrence';
import {
  formatTimeRange,
  getCurrentTime24,
  getPendingTimingState,
  getTodayDateString,
} from '../utils/time';

const TIMING_LABELS = {
  done: 'Done',
  missed: 'Missed',
  due: 'Due Now',
  overdue: 'Overdue',
  upcoming: 'Upcoming',
};

export default function TaskCard({
  task,
  category,
  showDate = false,
  todayStr = getTodayDateString(),
  nowTime24 = getCurrentTime24(),
  onToggleDone,
  onMarkMissed,
  onSnooze,
  onReschedule,
  onEdit,
  onDelete,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSnoozeMenu, setShowSnoozeMenu] = useState(false);

  const timingState = getPendingTimingState(task, todayStr, nowTime24);
  const repeatLabel = formatRepeatBadge(task);

  return (
    <article className={`task-card state-${timingState}`}>
      <div className="task-time-col">
        <span className="task-time-text">
          {formatTimeRange(task.startTime, task.endTime)}
        </span>
        {showDate && (
          <span className="task-date-sub">{task.date}</span>
        )}
      </div>

      <div className="task-main-col">
        <div className="task-title-row">
          <h3 className={task.status === 'done' ? 'task-title is-done' : 'task-title'}>
            {task.title}
          </h3>
          <span className={`status-badge badge-${timingState}`}>
            {TIMING_LABELS[timingState]}
          </span>
        </div>

        {task.description && <p className="task-desc">{task.description}</p>}

        <div className="task-meta-row">
          {category && (
            <span
              className="category-chip"
              style={{ '--cat-color': category.color }}
            >
              <span className="category-dot" aria-hidden="true" />
              {category.name}
            </span>
          )}

          {repeatLabel && <span className="meta-pill">↻ {repeatLabel}</span>}

          {task.reminderEnabled && task.startTime && (
            <span className="meta-pill meta-reminder">
              🔔 {task.reminderMinutesBefore > 0 ? `${task.reminderMinutesBefore}m early` : 'At time'}
            </span>
          )}

          {task.priority === 'high' && (
            <span className="meta-pill priority-high">High Priority</span>
          )}
          {task.priority === 'low' && (
            <span className="meta-pill priority-low">Low Priority</span>
          )}
        </div>
      </div>

      <div className="task-actions-col">
        <button
          type="button"
          className={`btn btn-sm ${
            task.status === 'done' ? 'btn-success-active' : 'btn-outline'
          }`}
          onClick={() => onToggleDone(task)}
          title={task.status === 'done' ? 'Mark as pending' : 'Mark as done'}
        >
          {task.status === 'done' ? '✓ Done' : 'Done'}
        </button>

        <button
          type="button"
          className={`btn btn-sm ${
            task.status === 'missed' ? 'btn-missed-active' : 'btn-outline'
          }`}
          onClick={() => onMarkMissed(task)}
          title={task.status === 'missed' ? 'Restore to pending' : 'Mark as missed'}
        >
          {task.status === 'missed' ? 'Missed' : 'Miss'}
        </button>

        {task.status !== 'done' && (
          <>
            {!task.startTime ? null : showSnoozeMenu ? (
              <div className="snooze-group">
                {[10, 30, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      onSnooze(task, mins);
                      setShowSnoozeMenu(false);
                    }}
                  >
                    +{mins === 60 ? '1h' : `${mins}m`}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setShowSnoozeMenu(false)}
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setShowSnoozeMenu(true)}
                title="Push start time forward"
              >
                Snooze
              </button>
            )}

            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => onReschedule(task)}
              title="Move to another date or time"
            >
              Reschedule
            </button>
          </>
        )}

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => onEdit(task)}
        >
          Edit
        </button>

        {confirmDelete ? (
          <div className="confirm-delete-group">
            {task.isRecurring ? (
              <>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onDelete(task, 'occurrence');
                    setConfirmDelete(false);
                  }}
                >
                  This day
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onDelete(task, 'series');
                    setConfirmDelete(false);
                  }}
                >
                  All
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onDelete(task, 'series');
                  setConfirmDelete(false);
                }}
              >
                Confirm
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-ghost-danger"
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}
