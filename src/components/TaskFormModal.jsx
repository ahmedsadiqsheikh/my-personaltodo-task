import React, { useEffect, useState } from 'react';
import { WEEKDAY_NAMES } from '../utils/recurrence';
import { getTodayDateString, timeToMinutes } from '../utils/time';

export default function TaskFormModal({
  isOpen,
  initialTask,
  defaultDate,
  categories,
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initialTask?.id);
  const isRecurringEdit = Boolean(initialTask?.isRecurring);
  const activeCategories = categories.filter((c) => !c.archived);

  const [editScope, setEditScope] = useState('occurrence'); // 'occurrence' | 'series'
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [listId, setListId] = useState(activeCategories[0]?.id || 'daily-routine');
  const [seriesDate, setSeriesDate] = useState(getTodayDateString());
  const [occurrenceDate, setOccurrenceDate] = useState(getTodayDateString());
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [repeatRule, setRepeatRule] = useState('none');
  const [repeatWeekdays, setRepeatWeekdays] = useState([1, 3, 5]);
  const [repeatIntervalDays, setRepeatIntervalDays] = useState(2);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(5);
  const [priority, setPriority] = useState('normal');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialTask) {
      setEditScope(initialTask.isRecurring ? 'occurrence' : 'series');
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setListId(initialTask.listId || activeCategories[0]?.id || 'daily-routine');
      setSeriesDate(initialTask.seriesDate || initialTask.date || getTodayDateString());
      setOccurrenceDate(initialTask.occurrenceDate || initialTask.date || getTodayDateString());
      setStartTime(initialTask.startTime || '');
      setEndTime(initialTask.endTime || '');
      setRepeatRule(initialTask.repeatRule || 'none');
      setRepeatWeekdays(
        Array.isArray(initialTask.repeatWeekdays) && initialTask.repeatWeekdays.length > 0
          ? initialTask.repeatWeekdays
          : [1, 3, 5]
      );
      setRepeatIntervalDays(initialTask.repeatIntervalDays || 2);
      setReminderEnabled(Boolean(initialTask.reminderEnabled));
      setReminderMinutesBefore(initialTask.reminderMinutesBefore ?? 5);
      setPriority(initialTask.priority || 'normal');
    } else {
      setEditScope('series');
      setTitle('');
      setDescription('');
      setListId(activeCategories[0]?.id || 'daily-routine');
      const initialDate = defaultDate || getTodayDateString();
      setSeriesDate(initialDate);
      setOccurrenceDate(initialDate);
      setStartTime('');
      setEndTime('');
      setRepeatRule('none');
      setRepeatWeekdays([1, 3, 5]);
      setRepeatIntervalDays(2);
      setReminderEnabled(false);
      setReminderMinutesBefore(5);
      setPriority('normal');
    }
    setError('');
  }, [isOpen, initialTask, defaultDate]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function toggleWeekday(dayIndex) {
    setRepeatWeekdays((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort((a, b) => a - b)
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter a task title.');
      return;
    }
    const activeDate =
      isRecurringEdit && editScope === 'occurrence' ? occurrenceDate : seriesDate;
    if (!activeDate) {
      setError('Please select a date.');
      return;
    }
    if (startTime && endTime) {
      const startMins = timeToMinutes(startTime);
      const endMins = timeToMinutes(endTime);
      // An end time earlier than the start time means the task runs past midnight.
      const durationMins =
        endMins >= startMins ? endMins - startMins : 24 * 60 - startMins + endMins;
      if (durationMins <= 0) {
        setError('End time must be different from the start time.');
        return;
      }
      if (durationMins > 12 * 60) {
        setError('A task cannot be longer than 12 hours.');
        return;
      }
    }
    if (reminderEnabled && !startTime) {
      setError('Start time is required when a reminder is enabled (or disable the reminder).');
      return;
    }
    if (
      (editScope === 'series' || !isRecurringEdit) &&
      repeatRule === 'custom-weekdays' &&
      repeatWeekdays.length === 0
    ) {
      setError('Please select at least one weekday for a custom weekday repeat.');
      return;
    }

    onSave({
      id: initialTask?.seriesId || initialTask?.id,
      seriesDate,
      occurrenceDate,
      isRecurring: isRecurringEdit,
      editScope,
      title: trimmedTitle,
      description: description.trim(),
      listId,
      date: seriesDate,
      startTime,
      endTime,
      repeatRule,
      repeatWeekdays,
      repeatIntervalDays: Math.max(1, Number(repeatIntervalDays) || 2),
      reminderEnabled,
      reminderMinutesBefore: Number(reminderMinutesBefore) || 0,
      priority,
    });
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="task-modal-title">{isEditing ? 'Edit Task' : 'New Task'}</h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="task-form">
          {error && <p className="form-error">{error}</p>}

          {isRecurringEdit && (
            <div className="scope-selector" role="group" aria-label="Edit scope">
              <span className="scope-label">Apply changes to:</span>
              <div className="scope-buttons">
                <button
                  type="button"
                  className={`filter-pill ${editScope === 'occurrence' ? 'active' : ''}`}
                  onClick={() => setEditScope('occurrence')}
                >
                  Only {initialTask.occurrenceDate}
                </button>
                <button
                  type="button"
                  className={`filter-pill ${editScope === 'series' ? 'active' : ''}`}
                  onClick={() => setEditScope('series')}
                >
                  Entire repeating series
                </button>
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="task-title">Task title *</label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Physics Chapter 3 revision"
              autoFocus
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="task-category">Category / List</label>
              <select
                id="task-category"
                value={listId}
                onChange={(e) => setListId(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                    {cat.archived ? ' (Archived)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="task-date">
                {isRecurringEdit && editScope === 'series'
                  ? 'Series start date'
                  : isRecurringEdit
                    ? 'Occurrence date'
                    : 'Date'}
              </label>
              <input
                id="task-date"
                type="date"
                value={
                  isRecurringEdit && editScope === 'occurrence'
                    ? occurrenceDate
                    : seriesDate
                }
                onChange={(e) => setSeriesDate(e.target.value)}
                disabled={isRecurringEdit && editScope === 'occurrence'}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="task-start">
                Start time{reminderEnabled ? ' *' : ''}
              </label>
              <input
                id="task-start"
                type="time"
                value={startTime}
                required={reminderEnabled}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="task-end">End time (optional)</label>
              <input
                id="task-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          {(!isRecurringEdit || editScope === 'series') && (
            <>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="task-repeat">Repeat</label>
                  <select
                    id="task-repeat"
                    value={repeatRule}
                    onChange={(e) => setRepeatRule(e.target.value)}
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Every day</option>
                    <option value="mon-sat">Monday–Saturday</option>
                    <option value="weekdays">Weekdays (Mon–Fri)</option>
                    <option value="weekly">Weekly</option>
                    <option value="custom-weekdays">Selected weekdays</option>
                    <option value="custom-interval">Custom interval (every N days)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="task-priority">Priority</label>
                  <select
                    id="task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              {repeatRule === 'custom-weekdays' && (
                <div className="form-group">
                  <label>Select weekdays</label>
                  <div className="weekday-picker">
                    {WEEKDAY_NAMES.map((dayName, idx) => (
                      <button
                        key={dayName}
                        type="button"
                        className={`weekday-pill ${
                          repeatWeekdays.includes(idx) ? 'active' : ''
                        }`}
                        onClick={() => toggleWeekday(idx)}
                      >
                        {dayName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {repeatRule === 'custom-interval' && (
                <div className="form-group">
                  <label htmlFor="task-interval">Repeat every N days</label>
                  <input
                    id="task-interval"
                    type="number"
                    min={1}
                    max={90}
                    value={repeatIntervalDays}
                    onChange={(e) => setRepeatIntervalDays(e.target.value)}
                  />
                </div>
              )}
            </>
          )}

          {isRecurringEdit && editScope === 'occurrence' && (
            <div className="form-group">
              <label htmlFor="task-priority-occ">Priority</label>
              <select
                id="task-priority-occ"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="low">Low</option>
              </select>
            </div>
          )}

          <div className="reminder-box">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
              />
              <span>Remind me for this task (requires start time)</span>
            </label>

            {reminderEnabled ? (
              <>
                {!startTime && (
                  <p className="muted-text" style={{ margin: 0, color: '#b45309', fontSize: '0.82rem' }}>
                    Please choose a start time above so this reminder can trigger.
                  </p>
                )}
                <div className="form-group">
                  <label htmlFor="task-reminder-lead">How early?</label>
                  <select
                    id="task-reminder-lead"
                    value={reminderMinutesBefore}
                    onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                  >
                    <option value={0}>At scheduled start time</option>
                    <option value={5}>5 minutes before</option>
                    <option value={10}>10 minutes before</option>
                    <option value={15}>15 minutes before</option>
                    <option value={30}>30 minutes before</option>
                  </select>
                </div>
              </>
            ) : (
              <p className="muted-text" style={{ margin: 0, fontSize: '0.82rem' }}>
                No reminder set (you can save tasks with or without a start time).
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="task-notes">Notes (optional)</label>
            <textarea
              id="task-notes"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Chapters, exercises, links, or reminders..."
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {isEditing ? 'Save Changes' : 'Add Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
