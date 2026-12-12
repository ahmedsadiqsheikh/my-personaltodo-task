import React, { useMemo, useState } from 'react';
import { getTodayDateString } from '../utils/time';

const ENTRY_TYPES = {
  lecture: 'Daily Lecture',
  homework: 'Homework',
  revision: 'Revision',
};

export default function CoachingTrackerView({
  entries,
  tests,
  onUpdateEntries,
  onUpdateTests,
  onScheduleStudyTask,
  onLoadDemoData,
}) {
  const [activeTab, setActiveTab] = useState('logs'); // 'logs' | 'tests'
  const [typeFilter, setTypeFilter] = useState('all');

  const [entryDraft, setEntryDraft] = useState({
    type: 'lecture',
    subject: 'Mathematics',
    title: '',
    date: getTodayDateString(),
    notes: '',
  });

  const [testDraft, setTestDraft] = useState({
    title: '',
    subject: 'Mathematics',
    date: getTodayDateString(),
    score: '',
    maxMarks: '20',
    weakTopics: '',
    notes: '',
  });

  const filteredEntries = useMemo(
    () => entries.filter((e) => typeFilter === 'all' || e.type === typeFilter),
    [entries, typeFilter]
  );

  const avgPercent = useMemo(() => {
    const valid = tests.filter((t) => Number(t.maxMarks) > 0);
    if (valid.length === 0) return null;
    const sum = valid.reduce(
      (acc, t) => acc + (Number(t.score) / Number(t.maxMarks)) * 100,
      0
    );
    return Math.round(sum / valid.length);
  }, [tests]);

  function handleAddEntry(e) {
    e.preventDefault();
    if (!entryDraft.title.trim()) return;
    const next = {
      id: `coach-${Date.now()}`,
      type: entryDraft.type,
      subject: entryDraft.subject.trim() || 'General',
      title: entryDraft.title.trim(),
      date: entryDraft.date || getTodayDateString(),
      status: 'pending',
      notes: entryDraft.notes.trim(),
    };
    onUpdateEntries([next, ...entries]);
    setEntryDraft((p) => ({ ...p, title: '', notes: '' }));
  }

  function toggleEntryDone(id) {
    onUpdateEntries(
      entries.map((entry) =>
        entry.id === id
          ? { ...entry, status: entry.status === 'done' ? 'pending' : 'done' }
          : entry
      )
    );
  }

  function handleAddTest(e) {
    e.preventDefault();
    if (!testDraft.title.trim() || testDraft.score === '' || !testDraft.maxMarks) return;
    const next = {
      id: `test-${Date.now()}`,
      title: testDraft.title.trim(),
      subject: testDraft.subject.trim() || 'General',
      date: testDraft.date || getTodayDateString(),
      score: Number(testDraft.score),
      maxMarks: Math.max(1, Number(testDraft.maxMarks)),
      weakTopics: testDraft.weakTopics.trim(),
      notes: testDraft.notes.trim(),
    };
    onUpdateTests([next, ...tests]);
    setTestDraft((p) => ({
      ...p,
      title: '',
      score: '',
      weakTopics: '',
      notes: '',
    }));
  }

  return (
    <div className="view-stack">
      <section className="panel">
        <div className="all-tasks-header">
          <div>
            <h2>Coaching Tracker</h2>
            <p className="muted-text">
              Log daily lecture topics, homework, revision tasks, and weekly test scores.
            </p>
          </div>
          <div className="filter-pills">
            <button
              type="button"
              className={`filter-pill ${activeTab === 'logs' ? 'active' : ''}`}
              onClick={() => setActiveTab('logs')}
            >
              Lectures &amp; Homework ({entries.length})
            </button>
            <button
              type="button"
              className={`filter-pill ${activeTab === 'tests' ? 'active' : ''}`}
              onClick={() => setActiveTab('tests')}
            >
              Weekly Tests ({tests.length})
            </button>
          </div>
        </div>

        {activeTab === 'logs' ? (
          <div>
            <form onSubmit={handleAddEntry} className="nested-form">
              <div className="form-row-2">
                <select
                  value={entryDraft.type}
                  onChange={(e) => setEntryDraft((p) => ({ ...p, type: e.target.value }))}
                >
                  <option value="lecture">Daily Lecture Topic</option>
                  <option value="homework">Homework</option>
                  <option value="revision">Revision Task</option>
                </select>
                <div className="form-row-2">
                  <input
                    type="text"
                    placeholder="Subject"
                    value={entryDraft.subject}
                    onChange={(e) =>
                      setEntryDraft((p) => ({ ...p, subject: e.target.value }))
                    }
                  />
                  <input
                    type="date"
                    value={entryDraft.date}
                    onChange={(e) => setEntryDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-row-2">
                <input
                  type="text"
                  placeholder="Topic or homework description *"
                  value={entryDraft.title}
                  onChange={(e) => setEntryDraft((p) => ({ ...p, title: e.target.value }))}
                />
                <div className="inline-add-form compact-inline">
                  <input
                    type="text"
                    placeholder="Notes (optional)"
                    value={entryDraft.notes}
                    onChange={(e) => setEntryDraft((p) => ({ ...p, notes: e.target.value }))}
                  />
                  <button type="submit" className="btn btn-sm btn-primary">
                    + Log
                  </button>
                </div>
              </div>
            </form>

            <div className="filter-pills" style={{ margin: '1rem 0' }}>
              <button
                type="button"
                className={`filter-pill ${typeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setTypeFilter('all')}
              >
                All
              </button>
              {Object.entries(ENTRY_TYPES).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`filter-pill ${typeFilter === val ? 'active' : ''}`}
                  onClick={() => setTypeFilter(val)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="topic-list">
              {filteredEntries.length === 0 ? (
                <div className="empty-state">
                  <h3>No coaching logs yet</h3>
                  <p>Log your daily lecture topics, homework, and revision tasks above.</p>
                  {entries.length === 0 && onLoadDemoData && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={onLoadDemoData}
                    >
                      Load Demo Example
                    </button>
                  )}
                </div>
              ) : (
                filteredEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className={`topic-card status-${entry.status === 'done' ? 'completed' : 'not_started'}`}
                  >
                    <div className="topic-top">
                      <div>
                        <strong className={entry.status === 'done' ? 'is-done' : ''}>
                          {entry.title}
                        </strong>
                        <div className="task-meta-row">
                          <span className="meta-pill">{ENTRY_TYPES[entry.type]}</span>
                          <span className="meta-pill">{entry.subject}</span>
                          {entry.isDemo && <span className="meta-pill">Demo</span>}
                          {entry.date && <span className="meta-pill">{entry.date}</span>}
                        </div>
                        {entry.notes && <p className="task-desc">{entry.notes}</p>}
                      </div>

                      <div className="toolbar-right">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            entry.status === 'done' ? 'btn-success-active' : 'btn-outline'
                          }`}
                          onClick={() => toggleEntryDone(entry.id)}
                        >
                          {entry.status === 'done' ? '✓ Done' : 'Done'}
                        </button>

                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() =>
                            onScheduleStudyTask({
                              title: `Coaching (${entry.subject}): ${entry.title}`,
                              listId: 'coaching',
                              description: entry.notes || ENTRY_TYPES[entry.type],
                            })
                          }
                        >
                          + Today
                        </button>

                        <button
                          type="button"
                          className="btn btn-sm btn-ghost-danger"
                          onClick={() =>
                            onUpdateEntries(entries.filter((x) => x.id !== entry.id))
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div>
            {avgPercent !== null && (
              <div className="test-summary-banner">
                <span>Weekly Test Average:</span>
                <strong>{avgPercent}%</strong>
                <span className="muted-text">across {tests.length} recorded tests</span>
              </div>
            )}

            <form onSubmit={handleAddTest} className="nested-form">
              <div className="form-row-2">
                <input
                  type="text"
                  placeholder="Test name (e.g., Sunday Math Quiz 2) *"
                  value={testDraft.title}
                  onChange={(e) => setTestDraft((p) => ({ ...p, title: e.target.value }))}
                />
                <div className="form-row-2">
                  <input
                    type="text"
                    placeholder="Subject"
                    value={testDraft.subject}
                    onChange={(e) => setTestDraft((p) => ({ ...p, subject: e.target.value }))}
                  />
                  <input
                    type="date"
                    value={testDraft.date}
                    onChange={(e) => setTestDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-row-2">
                  <input
                    type="number"
                    placeholder="Score *"
                    min={0}
                    value={testDraft.score}
                    onChange={(e) => setTestDraft((p) => ({ ...p, score: e.target.value }))}
                  />
                  <input
                    type="number"
                    placeholder="Max marks *"
                    min={1}
                    value={testDraft.maxMarks}
                    onChange={(e) =>
                      setTestDraft((p) => ({ ...p, maxMarks: e.target.value }))
                    }
                  />
                </div>
                <input
                  type="text"
                  placeholder="Weak topics to revise on Sunday"
                  value={testDraft.weakTopics}
                  onChange={(e) =>
                    setTestDraft((p) => ({ ...p, weakTopics: e.target.value }))
                  }
                />
              </div>
              <div className="inline-add-form compact-inline">
                <input
                  type="text"
                  placeholder="Notes / feedback (optional)"
                  value={testDraft.notes}
                  onChange={(e) => setTestDraft((p) => ({ ...p, notes: e.target.value }))}
                />
                <button type="submit" className="btn btn-sm btn-primary">
                  + Save Test Result
                </button>
              </div>
            </form>

            <div className="topic-list" style={{ marginTop: '1rem' }}>
              {tests.length === 0 ? (
                <div className="empty-state">
                  <h3>No weekly test scores recorded yet</h3>
                  <p>Record your real test scores and weak topics above to track progress.</p>
                </div>
              ) : (
                tests.map((test) => {
                  const pct =
                    test.maxMarks > 0
                      ? Math.round((test.score / test.maxMarks) * 100)
                      : 0;
                  return (
                    <div key={test.id} className="topic-card">
                      <div className="topic-top">
                        <div>
                          <strong>{test.title}</strong>
                          <div className="task-meta-row">
                            <span className="meta-pill">{test.subject}</span>
                            {test.isDemo && <span className="meta-pill">Demo</span>}
                            {test.date && <span className="meta-pill">{test.date}</span>}
                            <span className="status-badge badge-due">
                              {test.score}/{test.maxMarks} ({pct}%)
                            </span>
                          </div>
                          {test.weakTopics && (
                            <p className="task-desc">
                              <strong>Weak topics:</strong> {test.weakTopics}
                            </p>
                          )}
                          {test.notes && <p className="task-desc">{test.notes}</p>}
                        </div>

                        <button
                          type="button"
                          className="btn btn-sm btn-ghost-danger"
                          onClick={() =>
                            onUpdateTests(tests.filter((x) => x.id !== test.id))
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
