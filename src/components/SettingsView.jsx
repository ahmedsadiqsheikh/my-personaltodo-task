import React, { useState } from 'react';
import { buildBackupPayload } from '../utils/storage';

export default function SettingsView({
  categories,
  tasks,
  onUpdateCategories,
  onDeleteCategoryWithReassign,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
  pushState = {},
  onEnablePushReminders,
  onDisablePushReminders,
  onSyncPushReminders,
  cloudState = {},
  onCloudSignIn,
  onCloudSignOut,
  onCloudSyncNow,
  onCloudPull,
  onLoadStarterRoutine,
  onLoadDemoData,
  onClearDemoData,
  fullStateForExport,
  onImportBackup,
}) {
  const [newListName, setNewListName] = useState('');
  const [newListColor, setNewListColor] = useState('#2563eb');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [deletingCatId, setDeletingCatId] = useState(null);
  const [reassignTargetId, setReassignTargetId] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [cloudEmail, setCloudEmail] = useState(cloudState.email || '');
  const [cloudPassword, setCloudPassword] = useState('');

  const supportsNotifications =
    typeof window !== 'undefined' && 'Notification' in window;

  function handleAddCategory(e) {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed) return;
    const next = {
      id: `list-${Date.now()}`,
      name: trimmed,
      color: newListColor,
      archived: false,
    };
    onUpdateCategories([...categories, next]);
    setNewListName('');
  }

  function moveCategory(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    const copy = [...categories];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onUpdateCategories(copy);
  }

  function saveRename(id) {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    onUpdateCategories(
      categories.map((c) => (c.id === id ? { ...c, name: trimmed } : c))
    );
    setEditingId(null);
    setEditingName('');
  }

  function toggleArchive(id) {
    onUpdateCategories(
      categories.map((c) => (c.id === id ? { ...c, archived: !c.archived } : c))
    );
  }

  function startDeleteCategory(id) {
    if (categories.length <= 1) return;
    const fallback = categories.find((c) => c.id !== id);
    setDeletingCatId(id);
    setReassignTargetId(fallback?.id || '');
  }

  function confirmDeleteCategory(id) {
    if (!reassignTargetId || reassignTargetId === id) return;
    onDeleteCategoryWithReassign(id, reassignTargetId);
    setDeletingCatId(null);
    setReassignTargetId('');
  }

  function handleExportJson() {
    const payload = buildBackupPayload(fullStateForExport);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ahmed-productivity-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed?.data || !Array.isArray(parsed.data.tasks)) {
          setImportMessage('Invalid backup file format.');
          return;
        }
        onImportBackup(parsed.data);
        setImportMessage('Backup restored successfully.');
      } catch {
        setImportMessage('Could not read JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="view-stack">
      <section className="panel">
        <div className="all-tasks-header">
          <div>
            <h2>Lists &amp; Categories</h2>
            <p className="muted-text">
              Add, rename, reorder, archive, or delete lists (related tasks are safely reassigned).
            </p>
          </div>
        </div>

        <form onSubmit={handleAddCategory} className="inline-add-form" style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            placeholder="New list name..."
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
          />
          <input
            type="color"
            value={newListColor}
            onChange={(e) => setNewListColor(e.target.value)}
            aria-label="List color"
            style={{ width: '48px', padding: '0.2rem', height: '38px' }}
          />
          <button type="submit" className="btn btn-sm btn-primary">
            + Add List
          </button>
        </form>

        <div className="topic-list">
          {categories.map((cat, idx) => {
            const taskCount = tasks.filter((t) => t.listId === cat.id).length;
            const otherCategories = categories.filter((c) => c.id !== cat.id);

            return (
              <div key={cat.id} className="goal-row" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="subtask-row">
                  <div className="toolbar-right">
                    <span
                      className="category-dot"
                      style={{ backgroundColor: cat.color, width: '12px', height: '12px' }}
                    />
                    {editingId === cat.id ? (
                      <div className="toolbar-right">
                        <input
                          type="text"
                          className="compact-select"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => saveRename(cat.id)}
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <strong className={cat.archived ? 'is-done' : ''}>
                        {cat.name}
                        {cat.archived ? ' (Archived)' : ''}
                      </strong>
                    )}
                    <span className="meta-pill">{taskCount} tasks</span>
                  </div>

                  <div className="toolbar-right">
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => moveCategory(idx, -1)}
                      disabled={idx === 0}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => moveCategory(idx, 1)}
                      disabled={idx === categories.length - 1}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => {
                        setEditingId(cat.id);
                        setEditingName(cat.name);
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => toggleArchive(cat.id)}
                    >
                      {cat.archived ? 'Unarchive' : 'Archive'}
                    </button>
                    {categories.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost-danger"
                        onClick={() => startDeleteCategory(cat.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {deletingCatId === cat.id && (
                  <div className="notification-status-box">
                    <span style={{ fontSize: '0.86rem' }}>
                      Move {taskCount} {taskCount === 1 ? 'task' : 'tasks'} from{' '}
                      <strong>{cat.name}</strong> to:
                    </span>
                    <div className="toolbar-right">
                      <select
                        className="compact-select"
                        value={reassignTargetId}
                        onChange={(e) => setReassignTargetId(e.target.value)}
                      >
                        {otherCategories.map((oc) => (
                          <option key={oc.id} value={oc.id}>
                            {oc.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => confirmDeleteCategory(cat.id)}
                      >
                        Confirm Delete &amp; Move
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => setDeletingCatId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>Reminders &amp; Browser Notifications</h2>
        <p className="muted-text" style={{ marginBottom: '0.85rem' }}>
          In-app reminder alerts appear automatically while the app is open. Grant browser
          notification permission to also show OS notifications when supported.
        </p>

        <div className="notification-status-box">
          <div>
            <strong>Notification status: </strong>
            <span className="meta-pill">
              {supportsNotifications ? notificationPermission : 'Not supported in this browser'}
            </span>
          </div>

          <div className="toolbar-right">
            {supportsNotifications && notificationPermission !== 'granted' && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onRequestNotificationPermission}
              >
                Enable Browser Notifications
              </button>
            )}
            {supportsNotifications && notificationPermission === 'granted' && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={onSendTestNotification}
              >
                Send Test Notification
              </button>
            )}
          </div>
        </div>

        <p className="muted-text" style={{ marginTop: '0.75rem', fontSize: '0.84rem' }}>
          <strong>How notifications work here:</strong> While the app/browser is open, due
          reminders trigger persistent Service Worker notifications with <em>Done</em>,{' '}
          <em>Missed</em>, and <em>Snooze 10m</em> actions (compatible with mobile browsers).
          For reminders while the app is closed, turn on <strong>Background reminders</strong>{' '}
          below.
        </p>
      </section>

      <section className="panel">
        <h2>Background Reminders (app closed)</h2>
        <p className="muted-text" style={{ marginBottom: '0.85rem' }}>
          The browser keeps a push subscription and the server sends each reminder at its
          scheduled time. This works when the app and the browser are fully closed, as long
          as this device has internet.
        </p>

        {!pushState.configured ? (
          <div className="notification-status-box">
            <div>
              <strong>Status: </strong>
              <span className="meta-pill">Not configured</span>
              <p className="muted-text" style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
                Add <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code> and{' '}
                <code>VITE_VAPID_PUBLIC_KEY</code> to <code>.env.local</code>, then restart
                the app. The SQL file <code>supabase/push.sql</code> and the edge function{' '}
                <code>supabase/functions/send-reminders</code> must also be deployed.
              </p>
            </div>
          </div>
        ) : (
          <div className="notification-status-box" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div className="toolbar-right" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>Status: </strong>
                <span className="meta-pill">{pushState.enabled ? 'On for this device' : 'Off'}</span>
              </div>
              <div className="toolbar-right">
                {pushState.enabled ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={onSyncPushReminders}
                      disabled={pushState.busy}
                    >
                      {pushState.busy ? 'Working...' : 'Sync Schedule Now'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost-danger"
                      onClick={onDisablePushReminders}
                      disabled={pushState.busy}
                    >
                      Turn Off
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={onEnablePushReminders}
                    disabled={pushState.busy}
                  >
                    {pushState.busy ? 'Working...' : 'Enable Background Reminders'}
                  </button>
                )}
              </div>
            </div>

            <p className="muted-text" style={{ marginTop: '0.6rem', fontSize: '0.84rem' }}>
              {pushState.enabled
                ? `Upcoming reminders are stored on the server for the next 7 days.${
                    pushState.lastSync
                      ? ` Last sync: ${new Date(pushState.lastSync).toLocaleString()}.`
                      : ''
                  }`
                : 'Turn this on once for each device (Windows PC and Android phone).'}
            </p>

            {pushState.message && (
              <p className="muted-text" style={{ marginTop: '0.4rem', fontSize: '0.84rem', fontWeight: 600 }}>
                {pushState.message}
              </p>
            )}
            {pushState.error && (
              <p className="muted-text" style={{ marginTop: '0.4rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--danger, #dc2626)' }}>
                {pushState.error}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Cloud Sync (same data on PC and phone)</h2>
        <p className="muted-text" style={{ marginBottom: '0.85rem' }}>
          Sign in with one email on both devices. Changes upload in the background, and a new
          device downloads your tasks, study data and goals from the cloud. Without a sign-in
          this app stays local-only, so each browser keeps its own data.
        </p>

        {!cloudState.configured ? (
          <div className="notification-status-box">
            <div>
              <strong>Status: </strong>
              <span className="meta-pill">Not configured</span>
              <p className="muted-text" style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
                Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code>.env.local</code>, run <code>supabase/schema.sql</code> in the Supabase SQL
                editor, then restart the app.
              </p>
            </div>
          </div>
        ) : cloudState.email ? (
          <div className="notification-status-box" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div className="toolbar-right" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>Signed in: </strong>
                <span className="meta-pill">{cloudState.email}</span>
              </div>
              <div className="toolbar-right">
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={onCloudSyncNow}
                  disabled={cloudState.busy}
                >
                  {cloudState.busy ? 'Working...' : 'Upload All'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={onCloudPull}
                  disabled={cloudState.busy}
                >
                  Download From Cloud
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost-danger"
                  onClick={onCloudSignOut}
                  disabled={cloudState.busy}
                >
                  Sign Out
                </button>
              </div>
            </div>
            <p className="muted-text" style={{ marginTop: '0.6rem', fontSize: '0.84rem' }}>
              {cloudState.lastSync
                ? `Last sync: ${new Date(cloudState.lastSync).toLocaleString()}.`
                : 'No sync has run yet.'}
              {' '}Changes upload a few seconds after you make them.
            </p>
            {cloudState.message && (
              <p className="muted-text" style={{ marginTop: '0.4rem', fontSize: '0.84rem', fontWeight: 600 }}>
                {cloudState.message}
              </p>
            )}
            {cloudState.error && (
              <p className="muted-text" style={{ marginTop: '0.4rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--danger, #dc2626)' }}>
                {cloudState.error}
              </p>
            )}
          </div>
        ) : (
          <form
            className="notification-status-box"
            style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.6rem' }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!cloudEmail.trim() || cloudPassword.length < 6) return;
              onCloudSignIn(cloudEmail, cloudPassword, 'signin');
            }}
          >
            <div className="toolbar-right" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <input
                type="email"
                placeholder="you@email.com"
                value={cloudEmail}
                autoComplete="email"
                onChange={(e) => setCloudEmail(e.target.value)}
                required
              />
              <input
                type="password"
                placeholder="Password (6+ characters)"
                value={cloudPassword}
                autoComplete="current-password"
                minLength={6}
                onChange={(e) => setCloudPassword(e.target.value)}
                required
              />
              <button type="submit" className="btn btn-sm btn-primary" disabled={cloudState.busy}>
                {cloudState.busy ? 'Working...' : 'Sign In'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={cloudState.busy}
                onClick={() => {
                  if (!cloudEmail.trim() || cloudPassword.length < 6) return;
                  onCloudSignIn(cloudEmail, cloudPassword, 'signup');
                }}
              >
                Create Account
              </button>
            </div>
            <p className="muted-text" style={{ fontSize: '0.84rem' }}>
              Sign in on the Windows PC first so your data uploads. Then sign in on the phone and
              it downloads the same data. If email confirmation is on, open the link that
              Supabase sends before you sign in.
            </p>
            {cloudState.message && (
              <p className="muted-text" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                {cloudState.message}
              </p>
            )}
            {cloudState.error && (
              <p className="muted-text" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--danger, #dc2626)' }}>
                {cloudState.error}
              </p>
            )}
          </form>
        )}
      </section>

      <section className="panel">
        <h2>Backup, Restore &amp; Cloud Sync</h2>
        <div className="notification-status-box" style={{ marginBottom: '0.85rem' }}>
          <div>
            <strong>Sync Mode: </strong>
            <span className="meta-pill">
              {cloudState.email ? `Cloud (${cloudState.email})` : 'Local-only (localStorage)'}
            </span>
          </div>
          <span className="muted-text" style={{ fontSize: '0.82rem' }}>
            {cloudState.email
              ? 'This device reads and writes the cloud copy of your data.'
              : 'PC browser and phone data stay separate until you sign in above.'}
          </span>
        </div>

        <p className="muted-text" style={{ marginBottom: '0.85rem' }}>
          Use JSON Export/Import below as an extra offline backup. Closed-app reminders use the
          Background Reminders card above.
        </p>

        <div className="toolbar-right">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleExportJson}>
            Export Backup (.json)
          </button>

          <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
            Import Backup (.json)
            <input
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              style={{ display: 'none' }}
            />
          </label>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onLoadStarterRoutine}
          >
            Re-add Missing Starter Routine
          </button>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onLoadDemoData}
          >
            Load Demo Data
          </button>

          <button
            type="button"
            className="btn btn-ghost-danger btn-sm"
            onClick={onClearDemoData}
          >
            Remove Demo Data
          </button>
        </div>

        {importMessage && (
          <p className="muted-text" style={{ marginTop: '0.65rem', fontWeight: 600 }}>
            {importMessage}
          </p>
        )}
      </section>
    </div>
  );
}
