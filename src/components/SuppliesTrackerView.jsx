import React, { useMemo, useState } from 'react';
import { getSubjectProgress, getTopicProgress } from '../utils/progress';

const STATUS_LABELS = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
};

export default function SuppliesTrackerView({
  subjects,
  onUpdateSubjects,
  onScheduleStudyTask,
  onLoadDemoData,
}) {
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id || '');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectYear, setNewSubjectYear] = useState('2026–2027');
  const [showAddSubject, setShowAddSubject] = useState(false);

  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [editingChapterId, setEditingChapterId] = useState(null);
  const [editingChapterTitle, setEditingChapterTitle] = useState('');
  const [confirmDeleteChapterId, setConfirmDeleteChapterId] = useState(null);

  const [addingTopicForChapter, setAddingTopicForChapter] = useState(null);
  const [topicDraft, setTopicDraft] = useState({
    title: '',
    difficulty: 'Medium',
    targetDate: '',
    notes: '',
    link: '',
  });

  const [editingTopicKey, setEditingTopicKey] = useState(null); // `${chapterId}__${topicId}`
  const [editTopicDraft, setEditTopicDraft] = useState({
    title: '',
    difficulty: 'Medium',
    targetDate: '',
    notes: '',
    link: '',
  });
  const [confirmDeleteTopicKey, setConfirmDeleteTopicKey] = useState(null);

  const [subtaskDrafts, setSubtaskDrafts] = useState({});

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || subjects[0] || null,
    [subjects, selectedSubjectId]
  );

  function handleAddSubject(e) {
    e.preventDefault();
    const trimmed = newSubjectName.trim();
    if (!trimmed) return;
    const newSubj = {
      id: `subj-${Date.now()}`,
      academicYear: newSubjectYear.trim() || '2026–2027',
      name: trimmed,
      color: '#6366f1',
      chapters: [],
    };
    onUpdateSubjects([...subjects, newSubj]);
    setSelectedSubjectId(newSubj.id);
    setNewSubjectName('');
    setShowAddSubject(false);
  }

  function handleAddChapter(e) {
    e.preventDefault();
    if (!activeSubject || !newChapterTitle.trim()) return;
    const nextChapter = {
      id: `chap-${Date.now()}`,
      title: newChapterTitle.trim(),
      topics: [],
    };
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? { ...s, chapters: [...s.chapters, nextChapter] }
          : s
      )
    );
    setNewChapterTitle('');
  }

  function handleSaveChapterEdit(chapterId) {
    const trimmed = editingChapterTitle.trim();
    if (!activeSubject || !trimmed) return;
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? {
              ...s,
              chapters: s.chapters.map((c) =>
                c.id === chapterId ? { ...c, title: trimmed } : c
              ),
            }
          : s
      )
    );
    setEditingChapterId(null);
    setEditingChapterTitle('');
  }

  function handleDeleteChapter(chapterId) {
    if (!activeSubject) return;
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? { ...s, chapters: s.chapters.filter((c) => c.id !== chapterId) }
          : s
      )
    );
    setConfirmDeleteChapterId(null);
  }

  function handleAddTopic(e, chapterId) {
    e.preventDefault();
    if (!activeSubject || !topicDraft.title.trim()) return;
    const nextTopic = {
      id: `top-${Date.now()}`,
      title: topicDraft.title.trim(),
      status: 'not_started',
      difficulty: topicDraft.difficulty,
      targetDate: topicDraft.targetDate,
      notes: topicDraft.notes.trim(),
      link: topicDraft.link.trim(),
      tasks: [],
    };
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? {
              ...s,
              chapters: s.chapters.map((c) =>
                c.id === chapterId ? { ...c, topics: [...c.topics, nextTopic] } : c
              ),
            }
          : s
      )
    );
    setTopicDraft({ title: '', difficulty: 'Medium', targetDate: '', notes: '', link: '' });
    setAddingTopicForChapter(null);
  }

  function updateTopic(chapterId, topicId, updater) {
    if (!activeSubject) return;
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? {
              ...s,
              chapters: s.chapters.map((c) =>
                c.id === chapterId
                  ? {
                      ...c,
                      topics: c.topics.map((t) =>
                        t.id === topicId ? updater(t) : t
                      ),
                    }
                  : c
              ),
            }
          : s
      )
    );
  }

  function startEditTopic(chapterId, topic) {
    setEditingTopicKey(`${chapterId}__${topic.id}`);
    setEditTopicDraft({
      title: topic.title || '',
      difficulty: topic.difficulty || 'Medium',
      targetDate: topic.targetDate || '',
      notes: topic.notes || '',
      link: topic.link || '',
    });
  }

  function saveTopicEdit(e, chapterId, topicId) {
    e.preventDefault();
    if (!editTopicDraft.title.trim()) return;
    updateTopic(chapterId, topicId, (t) => ({
      ...t,
      title: editTopicDraft.title.trim(),
      difficulty: editTopicDraft.difficulty,
      targetDate: editTopicDraft.targetDate,
      notes: editTopicDraft.notes.trim(),
      link: editTopicDraft.link.trim(),
    }));
    setEditingTopicKey(null);
  }

  function deleteTopic(chapterId, topicId) {
    if (!activeSubject) return;
    onUpdateSubjects(
      subjects.map((s) =>
        s.id === activeSubject.id
          ? {
              ...s,
              chapters: s.chapters.map((c) =>
                c.id === chapterId
                  ? { ...c, topics: c.topics.filter((t) => t.id !== topicId) }
                  : c
              ),
            }
          : s
      )
    );
    setConfirmDeleteTopicKey(null);
  }

  function handleToggleSubtask(chapterId, topicId, subtaskId) {
    updateTopic(chapterId, topicId, (t) => {
      const nextTasks = (t.tasks || []).map((x) =>
        x.id === subtaskId ? { ...x, done: !x.done } : x
      );
      const doneCount = nextTasks.filter((x) => x.done).length;
      let nextStatus = t.status;
      if (nextTasks.length > 0) {
        if (doneCount === nextTasks.length) {
          nextStatus = 'completed';
        } else if (doneCount > 0) {
          nextStatus = 'in_progress';
        } else if (t.status === 'completed') {
          nextStatus = 'not_started';
        }
      }
      return { ...t, tasks: nextTasks, status: nextStatus };
    });
  }

  function handleAddSubtask(e, chapterId, topicId) {
    e.preventDefault();
    const title = (subtaskDrafts[topicId] || '').trim();
    if (!title) return;
    updateTopic(chapterId, topicId, (t) => {
      const nextTasks = [...(t.tasks || []), { id: `st-${Date.now()}`, title, done: false }];
      return {
        ...t,
        tasks: nextTasks,
        status: t.status === 'completed' ? 'in_progress' : t.status,
      };
    });
    setSubtaskDrafts((prev) => ({ ...prev, [topicId]: '' }));
  }

  const stats = activeSubject
    ? getSubjectProgress(activeSubject)
    : { totalTopics: 0, completedTopics: 0, totalSubtasks: 0, doneSubtasks: 0, pct: 0 };

  return (
    <div className="view-stack">
      <section className="panel">
        <div className="all-tasks-header">
          <div>
            <h2>Supplies Syllabus Tracker</h2>
            <p className="muted-text">
              Academic year → Subject → Chapter → Topic / Exercise → Study task (subtask progress syncs with topic status)
            </p>
          </div>
          <div className="toolbar-right">
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setShowAddSubject((v) => !v)}
            >
              {showAddSubject ? 'Cancel' : '+ Add Subject'}
            </button>
          </div>
        </div>

        {showAddSubject && (
          <form onSubmit={handleAddSubject} className="inline-add-form">
            <input
              type="text"
              placeholder="Academic year (e.g., 2026–2027)"
              value={newSubjectYear}
              onChange={(e) => setNewSubjectYear(e.target.value)}
            />
            <input
              type="text"
              placeholder="Subject name"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
            />
            <button type="submit" className="btn btn-sm btn-primary">
              Save Subject
            </button>
          </form>
        )}

        <div className="subject-tabs">
          {subjects.map((subj) => {
            const sStats = getSubjectProgress(subj);
            const isActive = activeSubject?.id === subj.id;
            return (
              <button
                key={subj.id}
                type="button"
                className={`subject-tab ${isActive ? 'active' : ''}`}
                onClick={() => setSelectedSubjectId(subj.id)}
              >
                <span className="category-dot" style={{ backgroundColor: subj.color }} />
                <span>{subj.name}</span>
                <span className="nav-badge">{sStats.pct}%</span>
              </button>
            );
          })}
        </div>

        {activeSubject && (
          <div className="syllabus-body">
            <div className="syllabus-meta-bar">
              <div>
                <span className="eyebrow">Academic Year: {activeSubject.academicYear}</span>
                <h3>
                  {activeSubject.name} — {stats.pct}% overall ({stats.completedTopics}/{stats.totalTopics} topics
                  {stats.totalSubtasks > 0
                    ? `, ${stats.doneSubtasks}/${stats.totalSubtasks} study tasks`
                    : ''}
                  )
                </h3>
              </div>
              <div className="progress-track compact-progress">
                <div className="progress-fill" style={{ width: `${stats.pct}%` }} />
              </div>
            </div>

            <form onSubmit={handleAddChapter} className="inline-add-form">
              <input
                type="text"
                placeholder={`Add chapter to ${activeSubject.name}...`}
                value={newChapterTitle}
                onChange={(e) => setNewChapterTitle(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-primary">
                + Add Chapter
              </button>
            </form>

            {activeSubject.chapters.length === 0 ? (
              <div className="empty-state">
                <h3>No chapters added yet for {activeSubject.name}</h3>
                <p>Add your real chapters and exercises above, or preview with clearly labeled Demo Data.</p>
                {onLoadDemoData && (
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
              <div className="chapter-list">
                {activeSubject.chapters.map((chapter) => (
                  <div key={chapter.id} className="chapter-card">
                    <div className="chapter-header">
                      {editingChapterId === chapter.id ? (
                        <div className="inline-add-form" style={{ flex: 1 }}>
                          <input
                            type="text"
                            value={editingChapterTitle}
                            onChange={(e) => setEditingChapterTitle(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => handleSaveChapterEdit(chapter.id)}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => setEditingChapterId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <h4>
                          {chapter.title}
                          {chapter.isDemo && <span className="meta-pill" style={{ marginLeft: '0.5rem' }}>Demo</span>}
                        </h4>
                      )}

                      <div className="toolbar-right">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() =>
                            setAddingTopicForChapter(
                              addingTopicForChapter === chapter.id ? null : chapter.id
                            )
                          }
                        >
                          + Add Topic / Exercise
                        </button>
                        {editingChapterId !== chapter.id && (
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => {
                              setEditingChapterId(chapter.id);
                              setEditingChapterTitle(chapter.title);
                            }}
                          >
                            Edit
                          </button>
                        )}
                        {confirmDeleteChapterId === chapter.id ? (
                          <div className="confirm-delete-group">
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => handleDeleteChapter(chapter.id)}
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              onClick={() => setConfirmDeleteChapterId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost-danger"
                            onClick={() => setConfirmDeleteChapterId(chapter.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {addingTopicForChapter === chapter.id && (
                      <form
                        onSubmit={(e) => handleAddTopic(e, chapter.id)}
                        className="nested-form"
                      >
                        <div className="form-row-2">
                          <input
                            type="text"
                            placeholder="Topic or exercise name *"
                            value={topicDraft.title}
                            onChange={(e) =>
                              setTopicDraft((p) => ({ ...p, title: e.target.value }))
                            }
                          />
                          <div className="form-row-2">
                            <select
                              value={topicDraft.difficulty}
                              onChange={(e) =>
                                setTopicDraft((p) => ({ ...p, difficulty: e.target.value }))
                              }
                            >
                              <option value="Easy">Easy</option>
                              <option value="Medium">Medium</option>
                              <option value="Hard">Hard</option>
                            </select>
                            <input
                              type="date"
                              value={topicDraft.targetDate}
                              onChange={(e) =>
                                setTopicDraft((p) => ({ ...p, targetDate: e.target.value }))
                              }
                              title="Optional target date"
                            />
                          </div>
                        </div>
                        <div className="form-row-2">
                          <input
                            type="text"
                            placeholder="Notes (optional)"
                            value={topicDraft.notes}
                            onChange={(e) =>
                              setTopicDraft((p) => ({ ...p, notes: e.target.value }))
                            }
                          />
                          <input
                            type="url"
                            placeholder="Reference link (optional https://...)"
                            value={topicDraft.link}
                            onChange={(e) =>
                              setTopicDraft((p) => ({ ...p, link: e.target.value }))
                            }
                          />
                        </div>
                        <div className="modal-footer">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => setAddingTopicForChapter(null)}
                          >
                            Cancel
                          </button>
                          <button type="submit" className="btn btn-sm btn-primary">
                            Save Topic
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="topic-list">
                      {chapter.topics.length === 0 ? (
                        <p className="muted-text">No topics in this chapter yet.</p>
                      ) : (
                        chapter.topics.map((topic) => {
                          const tKey = `${chapter.id}__${topic.id}`;
                          const tp = getTopicProgress(topic);
                          const isEditingThisTopic = editingTopicKey === tKey;

                          return (
                            <div key={topic.id} className={`topic-card status-${topic.status}`}>
                              {isEditingThisTopic ? (
                                <form
                                  onSubmit={(e) => saveTopicEdit(e, chapter.id, topic.id)}
                                  className="nested-form"
                                  style={{ marginBottom: '0.5rem' }}
                                >
                                  <div className="form-row-2">
                                    <input
                                      type="text"
                                      placeholder="Topic title *"
                                      value={editTopicDraft.title}
                                      onChange={(e) =>
                                        setEditTopicDraft((p) => ({ ...p, title: e.target.value }))
                                      }
                                    />
                                    <div className="form-row-2">
                                      <select
                                        value={editTopicDraft.difficulty}
                                        onChange={(e) =>
                                          setEditTopicDraft((p) => ({
                                            ...p,
                                            difficulty: e.target.value,
                                          }))
                                        }
                                      >
                                        <option value="Easy">Easy</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Hard">Hard</option>
                                      </select>
                                      <input
                                        type="date"
                                        value={editTopicDraft.targetDate}
                                        onChange={(e) =>
                                          setEditTopicDraft((p) => ({
                                            ...p,
                                            targetDate: e.target.value,
                                          }))
                                        }
                                      />
                                    </div>
                                  </div>
                                  <div className="form-row-2">
                                    <input
                                      type="text"
                                      placeholder="Notes"
                                      value={editTopicDraft.notes}
                                      onChange={(e) =>
                                        setEditTopicDraft((p) => ({ ...p, notes: e.target.value }))
                                      }
                                    />
                                    <input
                                      type="url"
                                      placeholder="Reference link"
                                      value={editTopicDraft.link}
                                      onChange={(e) =>
                                        setEditTopicDraft((p) => ({ ...p, link: e.target.value }))
                                      }
                                    />
                                  </div>
                                  <div className="modal-footer">
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline"
                                      onClick={() => setEditingTopicKey(null)}
                                    >
                                      Cancel
                                    </button>
                                    <button type="submit" className="btn btn-sm btn-primary">
                                      Save Topic
                                    </button>
                                  </div>
                                </form>
                              ) : (
                                <div className="topic-top">
                                  <div>
                                    <strong>{topic.title}</strong>
                                    <div className="task-meta-row">
                                      <span className="meta-pill">{topic.difficulty}</span>
                                      <span className="meta-pill">
                                        {tp.totalSubtasks > 0
                                          ? `${tp.doneSubtasks}/${tp.totalSubtasks} tasks (${tp.pct}%)`
                                          : `${tp.pct}%`}
                                      </span>
                                      {topic.isDemo && <span className="meta-pill">Demo</span>}
                                      {topic.targetDate && (
                                        <span className="meta-pill">Target: {topic.targetDate}</span>
                                      )}
                                      {topic.link && (
                                        <a
                                          href={topic.link}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="meta-link"
                                        >
                                          Reference ↗
                                        </a>
                                      )}
                                    </div>
                                    {topic.notes && <p className="task-desc">{topic.notes}</p>}
                                  </div>

                                  <div className="toolbar-right">
                                    <select
                                      aria-label="Topic study status"
                                      className="compact-select"
                                      value={topic.status}
                                      onChange={(e) =>
                                        updateTopic(chapter.id, topic.id, (t) => ({
                                          ...t,
                                          status: e.target.value,
                                        }))
                                      }
                                    >
                                      {Object.entries(STATUS_LABELS).map(([val, label]) => (
                                        <option key={val} value={val}>
                                          {label}
                                        </option>
                                      ))}
                                    </select>

                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline"
                                      onClick={() =>
                                        onScheduleStudyTask({
                                          title: `${activeSubject.name}: ${topic.title}`,
                                          listId: 'supplies',
                                          description: `${chapter.title}${topic.notes ? ` — ${topic.notes}` : ''}`,
                                        })
                                      }
                                    >
                                      + Today
                                    </button>

                                    <button
                                      type="button"
                                      className="btn btn-sm btn-ghost"
                                      onClick={() => startEditTopic(chapter.id, topic)}
                                    >
                                      Edit
                                    </button>

                                    {confirmDeleteTopicKey === tKey ? (
                                      <div className="confirm-delete-group">
                                        <button
                                          type="button"
                                          className="btn btn-sm btn-danger"
                                          onClick={() => deleteTopic(chapter.id, topic.id)}
                                        >
                                          Confirm
                                        </button>
                                        <button
                                          type="button"
                                          className="btn btn-sm btn-ghost"
                                          onClick={() => setConfirmDeleteTopicKey(null)}
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-ghost-danger"
                                        onClick={() => setConfirmDeleteTopicKey(tKey)}
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              <div className="subtask-area">
                                {(topic.tasks || []).map((st) => (
                                  <div key={st.id} className="subtask-row">
                                    <label className="checkbox-row">
                                      <input
                                        type="checkbox"
                                        checked={st.done}
                                        onChange={() =>
                                          handleToggleSubtask(chapter.id, topic.id, st.id)
                                        }
                                      />
                                      <span className={st.done ? 'is-done' : ''}>{st.title}</span>
                                    </label>
                                    <button
                                      type="button"
                                      className="btn-icon"
                                      aria-label="Remove study task"
                                      onClick={() =>
                                        updateTopic(chapter.id, topic.id, (t) => ({
                                          ...t,
                                          tasks: t.tasks.filter((x) => x.id !== st.id),
                                        }))
                                      }
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ))}

                                <form
                                  onSubmit={(e) => handleAddSubtask(e, chapter.id, topic.id)}
                                  className="inline-subtask-form"
                                >
                                  <input
                                    type="text"
                                    placeholder="Add study task / exercise step..."
                                    value={subtaskDrafts[topic.id] || ''}
                                    onChange={(e) =>
                                      setSubtaskDrafts((prev) => ({
                                        ...prev,
                                        [topic.id]: e.target.value,
                                      }))
                                    }
                                  />
                                  <button type="submit" className="btn btn-sm btn-ghost">
                                    + Add
                                  </button>
                                </form>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
