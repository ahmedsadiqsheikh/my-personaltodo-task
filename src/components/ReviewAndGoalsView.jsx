import React, { useMemo, useState } from 'react';
import { getSubjectProgress } from '../utils/progress';
import { expandTasksForDate } from '../utils/recurrence';
import { addDaysToDateString, formatShortDate, formatTime12h } from '../utils/time';

export default function ReviewAndGoalsView({
  todayStr,
  tasks,
  supplies,
  aptechItems,
  goals,
  onUpdateGoals,
  onToggleTaskDone,
  onRescheduleTask,
}) {
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState('Study');
  const [isDaily, setIsDaily] = useState(true);

  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDaysToDateString(todayStr, -6 + i));
  }, [todayStr]);

  const weeklyStats = useMemo(() => {
    const days = last7Days.map((dateStr) => {
      const items = expandTasksForDate(tasks, dateStr);
      const done = items.filter((t) => t.status === 'done').length;
      const missed = items.filter((t) => t.status === 'missed').length;
      const pending = items.filter((t) => t.status === 'pending').length;
      return {
        dateStr,
        items,
        total: items.length,
        done,
        missed,
        pending,
      };
    });

    const totals = days.reduce(
      (acc, d) => ({
        total: acc.total + d.total,
        done: acc.done + d.done,
        missed: acc.missed + d.missed,
        pending: acc.pending + d.pending,
      }),
      { total: 0, done: 0, missed: 0, pending: 0 }
    );

    const missedOrPastPending = days.flatMap((d) =>
      d.items.filter(
        (item) =>
          item.status === 'missed' ||
          (d.dateStr < todayStr && item.status === 'pending')
      )
    );

    return { days, totals, missedOrPastPending };
  }, [last7Days, tasks, todayStr]);

  const subjectProgress = useMemo(() => {
    return supplies.map((subj) => {
      const stats = getSubjectProgress(subj);
      return {
        id: subj.id,
        name: subj.name,
        color: subj.color,
        total: stats.totalTopics,
        done: stats.completedTopics,
        totalSubtasks: stats.totalSubtasks,
        doneSubtasks: stats.doneSubtasks,
        pct: stats.pct,
      };
    });
  }, [supplies]);

  const aptechDone = aptechItems.filter((i) => i.status === 'completed').length;
  const aptechPct =
    aptechItems.length > 0 ? Math.round((aptechDone / aptechItems.length) * 100) : 0;

  function isGoalDoneToday(goal) {
    if (goal.isDailyChecklist) {
      return goal.completedDate === todayStr;
    }
    return Boolean(goal.done);
  }

  function handleAddGoal(e) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const next = {
      id: `goal-${Date.now()}`,
      title: goalTitle.trim(),
      category: goalCategory.trim() || 'General',
      isDailyChecklist: isDaily,
      completedDate: null,
      done: false,
      notes: '',
    };
    onUpdateGoals([next, ...goals]);
    setGoalTitle('');
  }

  function toggleGoal(id) {
    onUpdateGoals(
      goals.map((g) => {
        if (g.id !== id) return g;
        if (g.isDailyChecklist) {
          const doneToday = g.completedDate === todayStr;
          return {
            ...g,
            completedDate: doneToday ? null : todayStr,
            done: !doneToday,
          };
        }
        return { ...g, done: !g.done };
      })
    );
  }

  function resetTodayGoals() {
    onUpdateGoals(
      goals.map((g) =>
        g.isDailyChecklist ? { ...g, completedDate: null, done: false } : g
      )
    );
  }

  return (
    <div className="view-stack">
      <section className="panel">
        <div className="all-tasks-header">
          <div>
            <h2>Daily Checklist &amp; Personal Goals</h2>
            <p className="muted-text">
              Daily checklist items automatically reset each new day (based on today&apos;s date).
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={resetTodayGoals}
          >
            Uncheck Today&apos;s Items
          </button>
        </div>

        <form onSubmit={handleAddGoal} className="inline-add-form" style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            placeholder="Add a personal goal or daily checklist item..."
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
          />
          <input
            type="text"
            placeholder="Tag (Study, Health...)"
            value={goalCategory}
            onChange={(e) => setGoalCategory(e.target.value)}
            style={{ maxWidth: '150px' }}
          />
          <label className="checkbox-row" style={{ whiteSpace: 'nowrap' }}>
            <input
              type="checkbox"
              checked={isDaily}
              onChange={(e) => setIsDaily(e.target.checked)}
            />
            <span>Auto-reset daily</span>
          </label>
          <button type="submit" className="btn btn-sm btn-primary">
            + Add Goal
          </button>
        </form>

        <div className="topic-list">
          {goals.length === 0 ? (
            <p className="muted-text">No goals added yet.</p>
          ) : (
            goals.map((goal) => {
              const checked = isGoalDoneToday(goal);
              return (
                <div key={goal.id} className="subtask-row goal-row">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleGoal(goal.id)}
                    />
                    <span className={checked ? 'is-done' : ''}>
                      <strong>{goal.title}</strong>
                    </span>
                    <span className="meta-pill">{goal.category}</span>
                    {goal.isDailyChecklist && <span className="meta-pill">Daily (auto-resets)</span>}
                    {goal.isDemo && <span className="meta-pill">Demo</span>}
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost-danger"
                    onClick={() => onUpdateGoals(goals.filter((g) => g.id !== goal.id))}
                  >
                    Delete
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="panel">
        <div className="all-tasks-header">
          <div>
            <h2>Weekly Consistency Review (Last 7 Days)</h2>
            <p className="muted-text">
              {weeklyStats.totals.done} completed, {weeklyStats.totals.missed} marked missed,{' '}
              {weeklyStats.totals.pending} pending out of {weeklyStats.totals.total} scheduled tasks.
            </p>
          </div>
        </div>

        <div className="review-bars-grid">
          {weeklyStats.days.map((day) => {
            const pct = day.total > 0 ? Math.round((day.done / day.total) * 100) : 0;
            return (
              <div key={day.dateStr} className="review-day-card">
                <span className="review-day-label">{formatShortDate(day.dateStr)}</span>
                <div className="progress-track compact-progress">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="muted-text" style={{ fontSize: '0.78rem' }}>
                  {day.done}/{day.total} done
                  {day.missed > 0 ? ` • ${day.missed} missed` : ''}
                </span>
              </div>
            );
          })}
        </div>

        {weeklyStats.missedOrPastPending.length > 0 && (
          <div style={{ marginTop: '1.25rem' }}>
            <h3>Missed &amp; Unfinished Tasks to Review</h3>
            <div className="topic-list" style={{ marginTop: '0.6rem' }}>
              {weeklyStats.missedOrPastPending.map((item) => (
                <div key={item.occurrenceId} className="topic-card status-not_started">
                  <div className="topic-top">
                    <div>
                      <strong>{item.title}</strong>
                      <div className="task-meta-row">
                        <span className="meta-pill">{item.occurrenceDate}</span>
                        {item.startTime && (
                          <span className="meta-pill">{formatTime12h(item.startTime)}</span>
                        )}
                        <span
                          className={`status-badge ${
                            item.status === 'missed' ? 'badge-missed' : 'badge-overdue'
                          }`}
                        >
                          {item.status === 'missed' ? 'Missed' : 'Unfinished'}
                        </span>
                      </div>
                    </div>
                    <div className="toolbar-right">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => onToggleTaskDone(item)}
                      >
                        ✓ Mark Done
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => onRescheduleTask(item)}
                      >
                        Reschedule
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        <h3>Subject &amp; Aptech Syllabus Progress</h3>
        <div className="syllabus-progress-grid">
          {subjectProgress.map((sp) => (
            <div key={sp.id} className="review-day-card">
              <div className="summary-card-top">
                <strong>{sp.name}</strong>
                <span>{sp.pct}%</span>
              </div>
              <div className="progress-track compact-progress">
                <div
                  className="progress-fill"
                  style={{ width: `${sp.pct}%`, background: sp.color }}
                />
              </div>
              <span className="muted-text" style={{ fontSize: '0.8rem' }}>
                {sp.done} of {sp.total} topics completed
                {sp.totalSubtasks > 0 ? ` (${sp.doneSubtasks}/${sp.totalSubtasks} subtasks)` : ''}
              </span>
            </div>
          ))}

          <div className="review-day-card">
            <div className="summary-card-top">
              <strong>Aptech ADSE</strong>
              <span>{aptechPct}%</span>
            </div>
            <div className="progress-track compact-progress">
              <div className="progress-fill" style={{ width: `${aptechPct}%` }} />
            </div>
            <span className="muted-text" style={{ fontSize: '0.8rem' }}>
              {aptechDone} of {aptechItems.length} items completed
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
