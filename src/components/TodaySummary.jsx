import React from 'react';
import { formatReadableDate, formatTime12h, getPendingTimingState } from '../utils/time';

function getGreeting(nowTime24) {
  const hour = Number((nowTime24 || '12:00').split(':')[0]);
  if (hour < 12) return 'Good morning, Ahmed!';
  if (hour < 17) return 'Good afternoon, Ahmed!';
  return 'Good evening, Ahmed!';
}

export default function TodaySummary({ todayStr, nowTime24, tasks, studyRotation }) {
  const total = tasks.length;
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const missedCount = tasks.filter((t) => t.status === 'missed').length;
  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const progressPct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const [year, month, day] = todayStr.split('-').map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  const rotation = studyRotation?.[weekday];

  const nextActivity =
    tasks.find((t) => {
      if (t.status !== 'pending') return false;
      const state = getPendingTimingState(t, todayStr, nowTime24);
      return state === 'due' || state === 'upcoming';
    }) ||
    tasks.find((t) => t.status === 'pending') ||
    null;

  return (
    <div className="today-hero-stack">
      <div className="greeting-banner">
        <div>
          <h2 className="greeting-title">{getGreeting(nowTime24)}</h2>
          <p className="muted-text">{formatReadableDate(todayStr)}</p>
        </div>
      </div>

      <section className="summary-grid" aria-label="Your daily overview">
        <div className="summary-card progress-card">
          <span className="eyebrow">Your Daily Overview</span>

          <div className="overview-metrics-row">
            <div className="overview-metric-box">
              <div className="overview-big-value">
                {doneCount}/{total}
              </div>
              <div className="overview-sub-label">Tasks completed ({progressPct}%)</div>
            </div>

            <div className="overview-metric-box overview-next-box">
              {nextActivity ? (
                <>
                  <div className="overview-next-time">
                    {nextActivity.startTime
                      ? formatTime12h(nextActivity.startTime)
                      : 'Anytime'}
                  </div>
                  <div className="overview-sub-label">
                    Next activity: <strong>{nextActivity.title}</strong>
                  </div>
                </>
              ) : (
                <>
                  <div className="overview-next-time">All clear</div>
                  <div className="overview-sub-label">
                    {total > 0 ? 'No remaining pending tasks' : 'No tasks scheduled yet'}
                  </div>
                </>
              )}
            </div>
          </div>

          <div
            className="progress-track"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="summary-counts">
            <span className="count-pill count-done">{doneCount} Done</span>
            <span className="count-pill count-pending">{pendingCount} Pending</span>
            <span className="count-pill count-missed">{missedCount} Missed</span>
          </div>
        </div>

        {rotation && (
          <div className="summary-card focus-card">
            <span className="eyebrow">{rotation.day} Study Focus</span>
            <div className="focus-items">
              <div className="focus-row">
                <span className="focus-label">Supplies</span>
                <span className="focus-value">{rotation.supplies}</span>
              </div>
              <div className="focus-row">
                <span className="focus-label">Aptech ADSE</span>
                <span className="focus-value">{rotation.aptech}</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
