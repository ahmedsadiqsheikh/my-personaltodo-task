import React, { useEffect, useState } from 'react';
import {
  addDaysToDateString,
  addMinutesWithRollover,
  getTodayDateString,
  timeToMinutes,
} from '../utils/time';

export default function RescheduleModal({ task, onConfirm, onClose }) {
  const [date, setDate] = useState(getTodayDateString());
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!task) return;
    setDate(task.occurrenceDate || task.date || getTodayDateString());
    setStartTime(task.startTime || '');
    setEndTime(task.endTime || '');
    setError('');
  }, [task]);

  if (!task) return null;

  function applyQuickOffset(minutes, dayOffset = 0) {
    const baseDate = date || task.occurrenceDate || task.date || getTodayDateString();
    let targetDate = dayOffset ? addDaysToDateString(baseDate, dayOffset) : baseDate;

    if (minutes && startTime) {
      const startRoll = addMinutesWithRollover(targetDate, startTime, minutes);
      targetDate = startRoll.date;
      setStartTime(startRoll.time);
      if (endTime) {
        const endRoll = addMinutesWithRollover(baseDate, endTime, minutes + dayOffset * 1440);
        setEndTime(endRoll.time);
      }
    }
    setDate(targetDate);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!date) {
      setError('Please choose a target date.');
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
    onConfirm(task, { date, startTime, endTime });
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-panel-sm">
        <div className="modal-header">
          <h2 id="reschedule-title">Reschedule Task</h2>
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
          <p className="muted-text">
            <strong>{task.title}</strong>
            {task.isRecurring && ' (moves this occurrence only)'}
          </p>

          {error && <p className="form-error">{error}</p>}

          <div className="quick-chip-row">
            {startTime && (
              <>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => applyQuickOffset(15, 0)}
                >
                  +15 min
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => applyQuickOffset(30, 0)}
                >
                  +30 min
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => applyQuickOffset(60, 0)}
                >
                  +1 hour
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => applyQuickOffset(0, 1)}
            >
              Tomorrow
            </button>
          </div>

          <div className="form-group">
            <label htmlFor="resched-date">New date</label>
            <input
              id="resched-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="resched-start">Start time</label>
              <input
                id="resched-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="resched-end">End time</label>
              <input
                id="resched-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Schedule
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
