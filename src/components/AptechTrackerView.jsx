import React, { useMemo, useState } from 'react';
import { APTECH_AREAS } from '../data/defaults';

const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
];

export default function AptechTrackerView({
  items,
  onUpdateItems,
  onScheduleStudyTask,
  onLoadDemoData,
}) {
  const [areaFilter, setAreaFilter] = useState('all');
  const [draft, setDraft] = useState({
    title: '',
    area: APTECH_AREAS[0],
    deadline: '',
    priority: 'normal',
    notes: '',
  });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const filteredItems = useMemo(() => {
    return items.filter((item) => areaFilter === 'all' || item.area === areaFilter);
  }, [items, areaFilter]);

  const completedCount = items.filter((i) => i.status === 'completed').length;

  function handleAdd(e) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const next = {
      id: `apt-${Date.now()}`,
      title: draft.title.trim(),
      area: draft.area,
      deadline: draft.deadline,
      priority: draft.priority,
      status: 'not_started',
      notes: draft.notes.trim(),
      updatedAt: new Date().toISOString(),
    };
    onUpdateItems([next, ...items]);
    setDraft({
      title: '',
      area: draft.area,
      deadline: '',
      priority: 'normal',
      notes: '',
    });
  }

  function startEdit(item) {
    setEditingId(item.id);
    setEditDraft({
      title: item.title || '',
      area: item.area || APTECH_AREAS[0],
      deadline: item.deadline || '',
      priority: item.priority || 'normal',
      status: item.status || 'not_started',
      notes: item.notes || '',
    });
  }

  function saveEdit(e, id) {
    e.preventDefault();
    if (!editDraft?.title.trim()) return;
    onUpdateItems(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              title: editDraft.title.trim(),
              area: editDraft.area,
              deadline: editDraft.deadline,
              priority: editDraft.priority,
              status: editDraft.status,
              notes: editDraft.notes.trim(),
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );
    setEditingId(null);
    setEditDraft(null);
  }

  function updateItemStatus(id, status) {
    onUpdateItems(
      items.map((item) =>
        item.id === id
          ? { ...item, status, updatedAt: new Date().toISOString() }
          : item
      )
    );
  }

  function deleteItem(id) {
    onUpdateItems(items.filter((item) => item.id !== id));
    setConfirmDeleteId(null);
  }

  return (
    <div className="view-stack">
      <section className="panel">
        <div className="all-tasks-header">
          <div>
            <h2>Aptech ADSE Tracker</h2>
            <p className="muted-text">
              Track React concepts, practicals, assignments, projects, and Git/GitHub practice ({completedCount} of {items.length} completed).
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="nested-form">
          <div className="form-row-2">
            <input
              type="text"
              placeholder="New Aptech topic, practical, assignment, or project..."
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
            />
            <select
              value={draft.area}
              onChange={(e) => setDraft((p) => ({ ...p, area: e.target.value }))}
            >
              {APTECH_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row-2">
            <div className="form-row-2">
              <input
                type="date"
                value={draft.deadline}
                onChange={(e) => setDraft((p) => ({ ...p, deadline: e.target.value }))}
                title="Deadline"
              />
              <select
                value={draft.priority}
                onChange={(e) => setDraft((p) => ({ ...p, priority: e.target.value }))}
              >
                <option value="normal">Normal priority</option>
                <option value="high">High priority</option>
                <option value="low">Low priority</option>
              </select>
            </div>
            <div className="inline-add-form compact-inline">
              <input
                type="text"
                placeholder="Notes (optional)"
                value={draft.notes}
                onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
              />
              <button type="submit" className="btn btn-sm btn-primary">
                + Add Item
              </button>
            </div>
          </div>
        </form>

        <div className="filter-pills" style={{ margin: '1rem 0' }}>
          <button
            type="button"
            className={`filter-pill ${areaFilter === 'all' ? 'active' : ''}`}
            onClick={() => setAreaFilter('all')}
          >
            All Areas
          </button>
          {APTECH_AREAS.map((area) => (
            <button
              key={area}
              type="button"
              className={`filter-pill ${areaFilter === area ? 'active' : ''}`}
              onClick={() => setAreaFilter(area)}
            >
              {area}
            </button>
          ))}
        </div>

        <div className="topic-list">
          {filteredItems.length === 0 ? (
            <div className="empty-state">
              <h3>No Aptech items yet</h3>
              <p>Add your real Aptech ADSE topics, practicals, or assignments above.</p>
              {items.length === 0 && onLoadDemoData && (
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
            filteredItems.map((item) => (
              <div key={item.id} className={`topic-card status-${item.status}`}>
                {editingId === item.id && editDraft ? (
                  <form onSubmit={(e) => saveEdit(e, item.id)} className="nested-form" style={{ marginBottom: 0 }}>
                    <div className="form-row-2">
                      <input
                        type="text"
                        placeholder="Title *"
                        value={editDraft.title}
                        onChange={(e) =>
                          setEditDraft((p) => ({ ...p, title: e.target.value }))
                        }
                      />
                      <select
                        value={editDraft.area}
                        onChange={(e) =>
                          setEditDraft((p) => ({ ...p, area: e.target.value }))
                        }
                      >
                        {APTECH_AREAS.map((area) => (
                          <option key={area} value={area}>
                            {area}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-row-2">
                      <div className="form-row-2">
                        <input
                          type="date"
                          value={editDraft.deadline}
                          onChange={(e) =>
                            setEditDraft((p) => ({ ...p, deadline: e.target.value }))
                          }
                        />
                        <select
                          value={editDraft.priority}
                          onChange={(e) =>
                            setEditDraft((p) => ({ ...p, priority: e.target.value }))
                          }
                        >
                          <option value="normal">Normal priority</option>
                          <option value="high">High priority</option>
                          <option value="low">Low priority</option>
                        </select>
                      </div>
                      <select
                        value={editDraft.status}
                        onChange={(e) =>
                          setEditDraft((p) => ({ ...p, status: e.target.value }))
                        }
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      placeholder="Notes"
                      value={editDraft.notes}
                      onChange={(e) =>
                        setEditDraft((p) => ({ ...p, notes: e.target.value }))
                      }
                    />
                    <div className="modal-footer">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-sm btn-primary">
                        Save Changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="topic-top">
                    <div>
                      <strong>{item.title}</strong>
                      <div className="task-meta-row">
                        <span className="meta-pill">{item.area}</span>
                        {item.isDemo && <span className="meta-pill">Demo</span>}
                        {item.deadline && (
                          <span className="meta-pill">Due: {item.deadline}</span>
                        )}
                        {item.priority === 'high' && (
                          <span className="meta-pill priority-high">High Priority</span>
                        )}
                      </div>
                      {item.notes && <p className="task-desc">{item.notes}</p>}
                    </div>

                    <div className="toolbar-right">
                      <select
                        aria-label="Aptech item status"
                        className="compact-select"
                        value={item.status}
                        onChange={(e) => updateItemStatus(item.id, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() =>
                          onScheduleStudyTask({
                            title: `Aptech: ${item.title}`,
                            listId: 'aptech-adse',
                            description: `${item.area}${item.notes ? ` — ${item.notes}` : ''}`,
                          })
                        }
                      >
                        + Today
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>

                      {confirmDeleteId === item.id ? (
                        <div className="confirm-delete-group">
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => deleteItem(item.id)}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost-danger"
                          onClick={() => setConfirmDeleteId(item.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
