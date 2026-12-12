import React, { useMemo, useState } from 'react';
import { expandTasksForDate } from '../utils/recurrence';
import TaskCard from './TaskCard';
import TodaySummary from './TodaySummary';

export default function TodayView({
  todayStr,
  nowTime24,
  tasks,
  categories,
  studyRotation,
  onToggleDone,
  onMarkMissed,
  onSnooze,
  onReschedule,
  onEdit,
  onDelete,
  onOpenNewTask,
  onLoadStarterRoutine,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const todayTasks = useMemo(
    () => expandTasksForDate(tasks, todayStr),
    [tasks, todayStr]
  );

  const filteredTasks = useMemo(() => {
    return todayTasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && task.listId !== categoryFilter) return false;
      return true;
    });
  }, [todayTasks, statusFilter, categoryFilter]);

  return (
    <div className="view-stack">
      <TodaySummary
        todayStr={todayStr}
        nowTime24={nowTime24}
        tasks={todayTasks}
        studyRotation={studyRotation}
      />

      <section className="panel" aria-label="Today's timeline">
        <div className="timeline-section-header">
          <h2 className="timeline-heading">Today&apos;s Timeline</h2>
        </div>

        <div className="panel-toolbar">
          <div className="filter-pills" role="group" aria-label="Filter by status">
            {[
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'done', label: 'Done' },
              { id: 'missed', label: 'Missed' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-pill ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="toolbar-right">
            <select
              aria-label="Filter by category"
              className="compact-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All lists</option>
              {categories
                .filter((c) => !c.archived)
                .map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
            </select>

            {todayTasks.length === 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={onLoadStarterRoutine}
              >
                Load Starter Routine
              </button>
            )}
          </div>
        </div>

        {todayTasks.length === 0 ? (
          <div className="empty-state">
            <h3>No tasks scheduled for today</h3>
            <p>
              Add a task for today or load your editable starter routine to get started.
            </p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={onOpenNewTask}>
                + Add Today&apos;s First Task
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={onLoadStarterRoutine}
              >
                Load Ahmed&apos;s Starter Routine
              </button>
            </div>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="empty-state">
            <h3>No matching tasks</h3>
            <p>Try switching the status or category filter.</p>
          </div>
        ) : (
          <div className="task-list timeline-list">
            {filteredTasks.map((task) => (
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
      </section>
    </div>
  );
}
