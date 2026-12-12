import React from 'react';
import ReviewAndGoalsView from './ReviewAndGoalsView';
import SettingsView from './SettingsView';

export default function ProgressHubView({
  activeSubTab,
  onChangeSubTab,
  todayStr,
  tasks,
  supplies,
  aptechItems,
  goals,
  categories,
  notificationPermission,
  pushState,
  onEnablePushReminders,
  onDisablePushReminders,
  onSyncPushReminders,
  cloudState,
  onCloudSignIn,
  onCloudSignOut,
  onCloudSyncNow,
  onCloudPull,
  onUpdateGoals,
  onToggleTaskDone,
  onRescheduleTask,
  onUpdateCategories,
  onDeleteCategoryWithReassign,
  onRequestNotificationPermission,
  onSendTestNotification,
  onLoadStarterRoutine,
  onLoadDemoData,
  onClearDemoData,
  fullStateForExport,
  onImportBackup,
}) {
  return (
    <div className="view-stack">
      <div className="hub-header-bar">
        <div>
          <span className="eyebrow">Consistency, Goals &amp; Settings</span>
          <h2 className="hub-title">Progress</h2>
        </div>

        <div className="filter-pills" role="tablist" aria-label="Progress sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'review'}
            className={`filter-pill ${activeSubTab === 'review' ? 'active' : ''}`}
            onClick={() => onChangeSubTab('review')}
          >
            Review &amp; Goals
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'settings'}
            className={`filter-pill ${activeSubTab === 'settings' ? 'active' : ''}`}
            onClick={() => onChangeSubTab('settings')}
          >
            Lists, Alerts &amp; Backup
          </button>
        </div>
      </div>

      {activeSubTab === 'review' ? (
        <ReviewAndGoalsView
          todayStr={todayStr}
          tasks={tasks}
          supplies={supplies}
          aptechItems={aptechItems}
          goals={goals}
          onUpdateGoals={onUpdateGoals}
          onToggleTaskDone={onToggleTaskDone}
          onRescheduleTask={onRescheduleTask}
        />
      ) : (
        <SettingsView
          categories={categories}
          tasks={tasks}
          onUpdateCategories={onUpdateCategories}
          onDeleteCategoryWithReassign={onDeleteCategoryWithReassign}
          notificationPermission={notificationPermission}
          pushState={pushState}
          onEnablePushReminders={onEnablePushReminders}
          onDisablePushReminders={onDisablePushReminders}
          onSyncPushReminders={onSyncPushReminders}
          cloudState={cloudState}
          onCloudSignIn={onCloudSignIn}
          onCloudSignOut={onCloudSignOut}
          onCloudSyncNow={onCloudSyncNow}
          onCloudPull={onCloudPull}
          onRequestNotificationPermission={onRequestNotificationPermission}
          onSendTestNotification={onSendTestNotification}
          onLoadStarterRoutine={onLoadStarterRoutine}
          onLoadDemoData={onLoadDemoData}
          onClearDemoData={onClearDemoData}
          fullStateForExport={fullStateForExport}
          onImportBackup={onImportBackup}
        />
      )}
    </div>
  );
}
