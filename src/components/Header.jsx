import React from 'react';
import { formatReadableDate } from '../utils/time';

export const PRIMARY_NAV_ITEMS = [
  { id: 'today', label: 'Today', icon: '☀️' },
  { id: 'calendar', label: 'Calendar', icon: '📅' },
  { id: 'study', label: 'Study', icon: '📚' },
  { id: 'progress', label: 'Progress', icon: '📈' },
];

export default function Header({
  todayStr,
  activeView,
  onChangeView,
  onOpenSettings,
  onOpenNewTask,
  todayCount,
  dueReminderCount,
}) {
  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-block">
            <div className="brand-title-row">
              <span className="brand-dot" aria-hidden="true" />
              <h1>Ahmed&apos;s Productivity Manager</h1>
              {dueReminderCount > 0 && (
                <span className="header-alert-pill" title="Active reminders">
                  🔔 {dueReminderCount}
                </span>
              )}
            </div>
            <p className="brand-date">{formatReadableDate(todayStr)}</p>
          </div>

          <nav className="header-nav desktop-nav" aria-label="Main navigation">
            {PRIMARY_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-tab ${activeView === item.id ? 'active' : ''}`}
                onClick={() => onChangeView(item.id)}
              >
                <span>{item.label}</span>
                {item.id === 'today' && (
                  <span className="nav-badge">{todayCount}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="header-actions-right">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onOpenSettings}
              title="Lists, Notification Settings & Backup"
            >
              ⚙ Lists &amp; Backup
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenNewTask}>
              + New Task
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {PRIMARY_NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-btn ${activeView === item.id ? 'active' : ''}`}
            onClick={() => onChangeView(item.id)}
          >
            <span className="mobile-nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="mobile-nav-label">{item.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
