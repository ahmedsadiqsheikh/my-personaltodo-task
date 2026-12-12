import React, { useMemo, useState } from 'react';
import { sortTasksChronologically } from '../utils/time';
import TaskCard from './TaskCard';

export default function AllTasksView({
  todayStr,
  nowTime24,
  tasks,
  categories,
  onToggleDone,
  onMarkMissed,
  onSnooze,
  onReschedule,
  onEdit,
  onDelete,
  onOpenNewTask,
  onLoadStarterRoutine,
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = tasks
      .map((t) => {
        const isRecurring = Boolean(t.repeatRule && t.repeatRule !== 'none');
        // Done / Miss / Snooze on a series must apply to today's occurrence,
        // not to the series start date.
        const todayOverride = t.exceptions?.[todayStr] || {};
        return {
          ...t,
          seriesId: t.id,
          seriesDate: t.date,
          occurrenceDate: isRecurring ? todayStr : t.date,
          isRecurring,
          status: isRecurring ? todayOverride.status || 'pending' : t.status || 'pending',
        };
      })
      .filter((task) => {
        if (categoryFilter !== 'all' && task.listId !== categoryFilter) return false;
        if (statusFilter !== 'all' && task.status !== statusFilter) return false;
        if (query) {
          const inTitle = task.title.toLowerCase().includes(query);
          const inDesc = (task.description || '').toLowerCase().includes(query);
          if (!inTitle && !inDesc) return false;
        }
        return true;
      });
    return sortTasksChronologically(matches);
  }, [tasks, todayStr, search, categoryFilter, statusFilter]);

  return (
    <div className="view-stack">
      <section className="panel" aria-label="All tasks">
        <div className="all-tasks-header">
          <div>
            <h2>All Task Series &amp; One-Time Tasks</h2>
            <p className="muted-text">
              View every saved routine template and standalone task across all lists.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onLoadStarterRoutine}
          >
            + Add Starter Routine
          </button>
        </div>

        <div className="panel-toolbar wrap">
          <input
            type="search"
            className="search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or notes..."
            aria-label="Search tasks"
          />

          <div className="toolbar-right">
            <select
              aria-label="Filter by category"
              className="compact-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All lists</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {cat.archived ? ' (Archived)' : ''}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              className="compact-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="done">Done</option>
              <option value="missed">Missed</option>
            </select>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="empty-state">
            <h3>No tasks found</h3>
            <p>Create a new task or adjust your filters.</p>
            <button type="button" className="btn btn-primary" onClick={onOpenNewTask}>
              + New Task
            </button>
          </div>
        ) : (
          <div className="task-list">
            {filteredTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                category={categoryMap[task.listId]}
                showDate
                todayStr={todayStr}
                nowTime24={nowTime24}
                onToggleDone={onToggleDone}
                onMarkMissed={onMarkMissed}
                onSnooze={onSnooze}
                onReschedule={onReschedule}
                onEdit={(item) => onEdit({ ...item, isRecurring: false })}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
