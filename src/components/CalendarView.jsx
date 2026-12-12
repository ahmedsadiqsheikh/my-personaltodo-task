import React, { useMemo, useState } from 'react';
import { expandTasksForDate } from '../utils/recurrence';
import {
  addDaysToDateString,
  formatReadableDate,
  formatShortDate,
  formatTime12h,
  getWeekDateStrings,
  parseLocalDate,
} from '../utils/time';
import TaskCard from './TaskCard';

export default function CalendarView({
  todayStr,
  nowTime24,
  tasks,
  categories,
  studyRotation,
  onUpdateStudyRotation,
  onToggleDone,
  onMarkMissed,
  onSnooze,
  onReschedule,
  onEdit,
  onDelete,
  onOpenNewTaskForDate,
}) {
  const [calendarMode, setCalendarMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week'
  ); // 'day' | 'week'
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [editingRotation, setEditingRotation] = useState(false);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const weekDates = useMemo(
    () => getWeekDateStrings(selectedDate),
    [selectedDate]
  );

  const selectedDayTasks = useMemo(
    () => expandTasksForDate(tasks, selectedDate),
    [tasks, selectedDate]
  );

  const weekColumns = useMemo(
    () =>
      weekDates.map((dateStr) => {
        const weekday = parseLocalDate(dateStr).getDay();
        const items = expandTasksForDate(tasks, dateStr);
        const done = items.filter((t) => t.status === 'done').length;
        return {
          dateStr,
          weekday,
          rotation: studyRotation[weekday],
          items,
          done,
        };
      }),
    [weekDates, tasks, studyRotation]
  );

  function shiftRange(direction) {
    const delta = calendarMode === 'week' ? direction * 7 : direction;
    setSelectedDate((prev) => addDaysToDateString(prev, delta));
  }

  return (
    <div className="view-stack">
      <section className="panel">
        <div className="panel-toolbar">
          <div className="toolbar-left-group">
            <div className="filter-pills" role="group" aria-label="Calendar view mode">
              <button
                type="button"
                className={`filter-pill ${calendarMode === 'day' ? 'active' : ''}`}
                onClick={() => setCalendarMode('day')}
              >
                Day View
              </button>
              <button
                type="button"
                className={`filter-pill ${calendarMode === 'week' ? 'active' : ''}`}
                onClick={() => setCalendarMode('week')}
              >
                Week View
              </button>
            </div>

            <div className="date-nav-group">
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => shiftRange(-1)}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => setSelectedDate(todayStr)}
              >
                Today
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => shiftRange(1)}
              >
                Next →
              </button>
            </div>
          </div>

          <div className="toolbar-right">
            <input
              type="date"
              className="compact-select"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              aria-label="Jump to date"
            />
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onOpenNewTaskForDate(selectedDate)}
            >
              + Add on {formatShortDate(selectedDate)}
            </button>
          </div>
        </div>

        {calendarMode === 'day' ? (
          <div>
            <div className="day-heading-bar">
              <h2>{formatReadableDate(selectedDate)}</h2>
              <span className="muted-text">
                {selectedDayTasks.filter((t) => t.status === 'done').length} of{' '}
                {selectedDayTasks.length} completed
              </span>
            </div>

            {selectedDayTasks.length === 0 ? (
              <div className="empty-state">
                <h3>Nothing scheduled on {formatShortDate(selectedDate)}</h3>
                <p>Add a one-time task or recurring routine starting on or before this date.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onOpenNewTaskForDate(selectedDate)}
                >
                  + Add Task
                </button>
              </div>
            ) : (
              <div className="task-list">
                {selectedDayTasks.map((task) => (
                  <TaskCard
                    key={task.occurrenceId}
                    task={task}
                    category={categoryMap[task.listId]}
                    todayStr={todayStr}
                    nowTime24={nowTime24}
                    onToggleDone={onToggleDone}
                    onMarkMissed={onMarkMissed}
                    onSnooze={onSnooze}
                    onReschedule={onReschedule}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="week-grid">
            {weekColumns.map((col) => {
              const isToday = col.dateStr === todayStr;
              return (
                <div
                  key={col.dateStr}
                  className={`week-day-col ${isToday ? 'is-today' : ''}`}
                >
                  <div className="week-day-header">
                    <button
                      type="button"
                      className="week-day-title-btn"
                      onClick={() => {
                        setSelectedDate(col.dateStr);
                        setCalendarMode('day');
                      }}
                    >
                      <span className="week-day-name">{formatShortDate(col.dateStr)}</span>
                      {isToday && <span className="today-tag">Today</span>}
                    </button>
                    <span className="week-count-badge">
                      {col.done}/{col.items.length}
                    </span>
                  </div>

                  {col.rotation && (
                    <div className="week-rotation-mini">
                      <span>{col.rotation.supplies}</span>
                      <span>• {col.rotation.aptech}</span>
                    </div>
                  )}

                  <div className="week-day-items">
                    {col.items.length === 0 ? (
                      <p className="week-empty-text">No tasks</p>
                    ) : (
                      col.items.map((item) => {
                        const cat = categoryMap[item.listId];
                        return (
                          <div
                            key={item.occurrenceId}
                            className={`week-mini-card status-${item.status}`}
                          >
                            <div className="week-mini-top">
                              <span className="week-mini-time">
                                {item.startTime ? formatTime12h(item.startTime) : 'Anytime'}
                              </span>
                              <button
                                type="button"
                                className="week-mini-check"
                                onClick={() => onToggleDone(item)}
                                title={item.status === 'done' ? 'Mark pending' : 'Mark done'}
                              >
                                {item.status === 'done' ? '✓' : '○'}
                              </button>
                            </div>
                            <button
                              type="button"
                              className={`week-mini-title ${
                                item.status === 'done' ? 'is-done' : ''
                              }`}
                              onClick={() => onEdit(item)}
                            >
                              {item.title}
                            </button>
                            {cat && (
                              <span
                                className="week-mini-dot-bar"
                                style={{ backgroundColor: cat.color }}
                              />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="all-tasks-header">
          <div>
            <h3>Weekly Study Rotation</h3>
            <p className="muted-text">
              Your Supplies and Aptech focus across the week (editable anytime).
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => setEditingRotation((v) => !v)}
          >
            {editingRotation ? 'Done Editing' : 'Edit Rotation'}
          </button>
        </div>

        <div className="rotation-table-wrap">
          <table className="rotation-table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Supplies Focus</th>
                <th>Aptech ADSE Focus</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5, 6, 0].map((dayKey) => {
                const row = studyRotation[dayKey] || { day: '', supplies: '', aptech: '' };
                return (
                  <tr key={dayKey}>
                    <td>
                      <strong>{row.day}</strong>
                    </td>
                    <td>
                      {editingRotation ? (
                        <input
                          type="text"
                          className="table-input"
                          value={row.supplies}
                          onChange={(e) =>
                            onUpdateStudyRotation(dayKey, 'supplies', e.target.value)
                          }
                        />
                      ) : (
                        row.supplies
                      )}
                    </td>
                    <td>
                      {editingRotation ? (
                        <input
                          type="text"
                          className="table-input"
                          value={row.aptech}
                          onChange={(e) =>
                            onUpdateStudyRotation(dayKey, 'aptech', e.target.value)
                          }
                        />
                      ) : (
                        row.aptech
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
