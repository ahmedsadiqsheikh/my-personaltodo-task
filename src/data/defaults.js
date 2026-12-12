/**
 * Default categories, weekly study rotation, starter routine, and clean initial trackers.
 * Performance records start empty (no fake completed exercises or test scores);
 * optional sample entries are clearly marked as Demo Data.
 */

export const INITIAL_CATEGORIES = [
  { id: 'daily-routine', name: 'Daily Routine', color: '#2563eb', archived: false },
  { id: 'supplies', name: 'Supplies', color: '#7c3aed', archived: false },
  { id: 'aptech-adse', name: 'Aptech ADSE', color: '#0891b2', archived: false },
  { id: 'coaching', name: 'Coaching', color: '#d97706', archived: false },
  { id: 'personal-goals', name: 'Personal Goals', color: '#059669', archived: false },
];

export const WEEKLY_STUDY_ROTATION = {
  1: { day: 'Monday', supplies: 'Mathematics', aptech: 'React.js concepts' },
  2: { day: 'Tuesday', supplies: 'Physics', aptech: 'React.js practical' },
  3: { day: 'Wednesday', supplies: 'Urdu', aptech: 'JavaScript / React practice' },
  4: { day: 'Thursday', supplies: 'Mathematics', aptech: 'Assignments' },
  5: { day: 'Friday', supplies: 'Physics', aptech: 'React components' },
  6: { day: 'Saturday', supplies: 'Urdu', aptech: 'Project / weekly revision' },
  0: { day: 'Sunday', supplies: 'Weekly test and weak topics', aptech: 'Optional mini-project / review' },
};

const ROUTINE_TEMPLATE = [
  { title: 'Wake up', startTime: '06:30', endTime: '', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: true, reminderMinutesBefore: 0 },
  { title: 'Breakfast / get ready', startTime: '06:45', endTime: '07:15', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Gym travel / preparation', startTime: '07:15', endTime: '08:00', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: true, reminderMinutesBefore: 5 },
  { title: 'Gym', startTime: '08:00', endTime: '09:15', listId: 'personal-goals', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Return home', startTime: '09:15', endTime: '09:30', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Shower, food, Aptech preparation', startTime: '09:30', endTime: '10:15', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Leave for bus stop', startTime: '10:15', endTime: '10:30', listId: 'daily-routine', repeatRule: 'mon-sat', reminderEnabled: true, reminderMinutesBefore: 5 },
  { title: 'Aptech and commute', startTime: '10:30', endTime: '14:00', listId: 'aptech-adse', repeatRule: 'mon-sat', reminderEnabled: false, reminderMinutesBefore: 10 },
  { title: 'Lunch', startTime: '14:00', endTime: '14:30', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Short rest / power nap', startTime: '14:30', endTime: '15:00', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Supplies study', startTime: '15:15', endTime: '16:15', listId: 'supplies', repeatRule: 'daily', reminderEnabled: true, reminderMinutesBefore: 5, description: 'Follow weekly subject rotation (Math, Physics, Urdu).' },
  { title: 'Aptech self-study', startTime: '16:30', endTime: '17:30', listId: 'aptech-adse', repeatRule: 'daily', reminderEnabled: true, reminderMinutesBefore: 5, description: 'React.js concepts, practical exercises, or assignments.' },
  { title: 'Snack and get ready', startTime: '17:30', endTime: '18:00', listId: 'daily-routine', repeatRule: 'mon-sat', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Travel to coaching', startTime: '18:00', endTime: '18:30', listId: 'coaching', repeatRule: 'mon-sat', reminderEnabled: true, reminderMinutesBefore: 5 },
  { title: 'Coaching', startTime: '18:30', endTime: '21:00', listId: 'coaching', repeatRule: 'mon-sat', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Return home and dinner', startTime: '21:00', endTime: '21:30', listId: 'daily-routine', repeatRule: 'mon-sat', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Coaching revision / homework', startTime: '21:30', endTime: '22:15', listId: 'coaching', repeatRule: 'mon-sat', reminderEnabled: true, reminderMinutesBefore: 5 },
  { title: 'Prepare for next day', startTime: '22:15', endTime: '22:30', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Wind down', startTime: '22:30', endTime: '23:00', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: false, reminderMinutesBefore: 5 },
  { title: 'Sleep', startTime: '23:00', endTime: '', listId: 'daily-routine', repeatRule: 'daily', reminderEnabled: true, reminderMinutesBefore: 10 },
];

export function createStarterTasks(startDateStr) {
  const nowIso = new Date().toISOString();

  return ROUTINE_TEMPLATE.map((item, idx) => ({
    id: `starter-${idx}-${Math.random().toString(36).slice(2, 7)}`,
    title: item.title,
    description: item.description || '',
    listId: item.listId,
    date: startDateStr,
    startTime: item.startTime,
    endTime: item.endTime,
    repeatRule: item.repeatRule,
    repeatWeekdays: [],
    repeatIntervalDays: 2,
    reminderEnabled: item.reminderEnabled,
    reminderMinutesBefore: item.reminderMinutesBefore,
    status: 'pending',
    priority: 'normal',
    exceptions: {},
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

export const INITIAL_SUPPLIES_SUBJECTS = [
  {
    id: 'subj-math',
    academicYear: '2026–2027',
    name: 'Mathematics',
    color: '#7c3aed',
    chapters: [],
  },
  {
    id: 'subj-physics',
    academicYear: '2026–2027',
    name: 'Physics',
    color: '#2563eb',
    chapters: [],
  },
  {
    id: 'subj-urdu',
    academicYear: '2026–2027',
    name: 'Urdu',
    color: '#059669',
    chapters: [],
  },
];

export const APTECH_AREAS = [
  'React.js concepts',
  'React practical exercises',
  'Assignments',
  'Projects',
  'Git / GitHub practice',
];

export const INITIAL_APTECH_ITEMS = [];
export const INITIAL_COACHING_ENTRIES = [];
export const INITIAL_COACHING_TESTS = [];
export const INITIAL_GOALS = [];

/**
 * Optional clearly-labeled Demo Data for previewing how populated trackers look.
 */
export function createDemoTrackerData(todayStr) {
  const nowIso = new Date().toISOString();
  return {
    supplies: [
      {
        id: 'subj-math',
        academicYear: '2026–2027',
        name: 'Mathematics',
        color: '#7c3aed',
        chapters: [
          {
            id: 'demo-chap-math-1',
            title: 'Demo: Chapter 1 — Quadratic Equations',
            isDemo: true,
            topics: [
              {
                id: 'demo-top-math-1',
                title: 'Exercise 1.1 — Factorization (Demo)',
                status: 'not_started',
                difficulty: 'Medium',
                targetDate: '',
                notes: 'Sample demo topic — edit or replace with your real syllabus.',
                link: '',
                isDemo: true,
                tasks: [
                  { id: 'demo-st-m1', title: 'Read worked examples', done: false },
                  { id: 'demo-st-m2', title: 'Complete Q1–Q10 practice problems', done: false },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'subj-physics',
        academicYear: '2026–2027',
        name: 'Physics',
        color: '#2563eb',
        chapters: [
          {
            id: 'demo-chap-phys-1',
            title: 'Demo: Chapter 1 — Physical Quantities',
            isDemo: true,
            topics: [
              {
                id: 'demo-top-phys-1',
                title: 'SI units & significant figures (Demo)',
                status: 'not_started',
                difficulty: 'Easy',
                targetDate: '',
                notes: 'Sample demo topic.',
                link: '',
                isDemo: true,
                tasks: [
                  { id: 'demo-st-p1', title: 'Summarize key definitions', done: false },
                ],
              },
            ],
          },
        ],
      },
      {
        id: 'subj-urdu',
        academicYear: '2026–2027',
        name: 'Urdu',
        color: '#059669',
        chapters: [],
      },
    ],
    aptechItems: [
      {
        id: 'demo-apt-1',
        title: 'Demo: Components, Props & State fundamentals',
        area: 'React.js concepts',
        deadline: '',
        priority: 'normal',
        status: 'not_started',
        notes: 'Sample demo item — edit or delete anytime.',
        isDemo: true,
        updatedAt: nowIso,
      },
      {
        id: 'demo-apt-2',
        title: 'Demo: Git branching & commit practice',
        area: 'Git / GitHub practice',
        deadline: '',
        priority: 'normal',
        status: 'not_started',
        notes: 'Sample demo item.',
        isDemo: true,
        updatedAt: nowIso,
      },
    ],
    coachingEntries: [
      {
        id: 'demo-coach-1',
        type: 'lecture',
        subject: 'Mathematics',
        title: 'Demo: Quadratic formula derivation',
        date: todayStr,
        status: 'pending',
        notes: 'Sample demo lecture log.',
        isDemo: true,
      },
    ],
    coachingTests: [
      {
        id: 'demo-test-1',
        title: 'Demo: Sample Weekly Quiz',
        subject: 'Mathematics',
        date: todayStr,
        score: 18,
        maxMarks: 20,
        weakTopics: 'Word problems setup (Demo)',
        notes: 'Sample demo test entry — not your real score.',
        isDemo: true,
      },
    ],
    goals: [
      {
        id: 'demo-goal-1',
        title: 'Demo: Complete today’s Supplies & Aptech self-study blocks',
        category: 'Study',
        isDailyChecklist: true,
        completedDate: null,
        done: false,
        notes: 'Sample daily checklist item (auto-resets every new day).',
        isDemo: true,
      },
    ],
  };
}
