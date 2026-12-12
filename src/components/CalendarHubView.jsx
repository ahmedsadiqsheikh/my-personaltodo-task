import React, { useState } from 'react';
import AllTasksView from './AllTasksView';
import CalendarView from './CalendarView';

export default function CalendarHubView({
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
  onOpenNewTask,
  onLoadStarterRoutine,
}) {
  const [subTab, setSubTab] = useState('schedule'); // 'schedule' | 'all'

  return (
    <div className="view-stack">
      <div className="hub-header-bar">
        <div>
          <span className="eyebrow">Routine &amp; Schedule</span>
          <h2 className="hub-title">Calendar</h2>
        </div>

        <div className="filter-pills" role="tablist" aria-label="Calendar sections">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'schedule'}
            className={`filter-pill ${subTab === 'schedule' ? 'active' : ''}`}
            onClick={() => setSubTab('schedule')}
          >
            Day &amp; Week View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'all'}
            className={`filter-pill ${subTab === 'all' ? 'active' : ''}`}
            onClick={() => setSubTab('all')}
          >
            All Tasks &amp; Series ({tasks.length})
          </button>
        </div>
      </div>

      {subTab === 'schedule' ? (
        <CalendarView
          todayStr={todayStr}
          nowTime24={nowTime24}
          tasks={tasks}
          categories={categories}
          studyRotation={studyRotation}
          onUpdateStudyRotation={onUpdateStudyRotation}
          onToggleDone={onToggleDone}
          onMarkMissed={onMarkMissed}
          onSnooze={onSnooze}
          onReschedule={onReschedule}
          onEdit={onEdit}
          onDelete={onDelete}
          onOpenNewTaskForDate={onOpenNewTaskForDate}
        />
      ) : (
        <AllTasksView
          todayStr={todayStr}
          nowTime24={nowTime24}
          tasks={tasks}
          categories={categories}
          onToggleDone={onToggleDone}
          onMarkMissed={onMarkMissed}
          onSnooze={onSnooze}
          onReschedule={onReschedule}
          onEdit={onEdit}
          onDelete={onDelete}
          onOpenNewTask={onOpenNewTask}
          onLoadStarterRoutine={onLoadStarterRoutine}
        />
      )}
    </div>
  );
}
