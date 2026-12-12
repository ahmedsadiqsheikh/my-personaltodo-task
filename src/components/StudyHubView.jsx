import React, { useState } from 'react';
import AptechTrackerView from './AptechTrackerView';
import CoachingTrackerView from './CoachingTrackerView';
import SuppliesTrackerView from './SuppliesTrackerView';

export default function StudyHubView({
  supplies,
  aptechItems,
  coachingEntries,
  coachingTests,
  onUpdateSupplies,
  onUpdateAptechItems,
  onUpdateCoachingEntries,
  onUpdateCoachingTests,
  onScheduleStudyTask,
  onLoadDemoData,
}) {
  const [studyTab, setStudyTab] = useState('supplies'); // 'supplies' | 'aptech' | 'coaching'

  return (
    <div className="view-stack">
      <div className="hub-header-bar">
        <div>
          <span className="eyebrow">Centralized Study Control</span>
          <h2 className="hub-title">Study Hub</h2>
        </div>

        <div className="filter-pills" role="tablist" aria-label="Study sections">
          <button
            type="button"
            role="tab"
            aria-selected={studyTab === 'supplies'}
            className={`filter-pill ${studyTab === 'supplies' ? 'active' : ''}`}
            onClick={() => setStudyTab('supplies')}
          >
            Supplies
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studyTab === 'aptech'}
            className={`filter-pill ${studyTab === 'aptech' ? 'active' : ''}`}
            onClick={() => setStudyTab('aptech')}
          >
            Aptech ADSE
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studyTab === 'coaching'}
            className={`filter-pill ${studyTab === 'coaching' ? 'active' : ''}`}
            onClick={() => setStudyTab('coaching')}
          >
            Coaching
          </button>
        </div>
      </div>

      {studyTab === 'supplies' && (
        <SuppliesTrackerView
          subjects={supplies}
          onUpdateSubjects={onUpdateSupplies}
          onScheduleStudyTask={onScheduleStudyTask}
          onLoadDemoData={onLoadDemoData}
        />
      )}

      {studyTab === 'aptech' && (
        <AptechTrackerView
          items={aptechItems}
          onUpdateItems={onUpdateAptechItems}
          onScheduleStudyTask={onScheduleStudyTask}
          onLoadDemoData={onLoadDemoData}
        />
      )}

      {studyTab === 'coaching' && (
        <CoachingTrackerView
          entries={coachingEntries}
          tests={coachingTests}
          onUpdateEntries={onUpdateCoachingEntries}
          onUpdateTests={onUpdateCoachingTests}
          onScheduleStudyTask={onScheduleStudyTask}
          onLoadDemoData={onLoadDemoData}
        />
      )}
    </div>
  );
}
