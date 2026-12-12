# Personal Routine & Study Manager — Project Blueprint

**Project owner:** Ahmed  
**Initial platform:** Responsive web app / Progressive Web App (PWA)  
**Frontend learning stack:** React.js  
**Working title:** Ahmed's Productivity Manager  
**Document purpose:** Master project brief. We will update this file as features and decisions are finalized.

---

## 1. Project vision

Build a personal productivity app that lets Ahmed plan his daily and weekly routine, organize his complete academic syllabus, track assignments and goals, and receive reminders at the scheduled time.

This should feel more like a personal schedule and study-control system than a basic alarm or to-do list.

The same account and data should eventually be usable on Ahmed's Android phone and Windows laptop/PC.

## 2. Main user flow

1. Create a task and choose its category/list.
2. Set a date, start time, optional end time, and repeat rule.
3. Choose whether a reminder is needed and how early it should appear.
4. At the scheduled time, show a notification/reminder when the device and browser support it.
5. Let Ahmed mark the task as **Done**, **Missed**, or **Snooze / Reschedule**.
6. Keep a record of completed and missed tasks so he can review his consistency.

## 3. Core modules

### A. Dashboard / Today
- Show today's date and a summary of the day.
- Show tasks in chronological order.
- Clearly distinguish upcoming, due, completed, and missed tasks.
- Show progress, for example: `5 of 8 tasks completed`.
- Provide quick actions: Done, Snooze, Reschedule, and Open details.

### B. Routine & calendar
- Create one-time and repeating tasks.
- Repeat options: every day, selected weekdays, weekly, and custom interval.
- Day view and week view.
- Optional start and end times, notes, and category.
- Edit one occurrence or the entire repeating series.

### C. Reminders and notifications
- In-app reminder panel while the app is open.
- Browser/device notifications after the user grants permission.
- Reminder actions: Done, Snooze, and Open task. Missed tasks remain visible in the app for review.
- Notification permission and device support must be explained clearly.
- Important technical limitation: reliable notifications while the app/browser is fully closed may require PWA service-worker support and, for dependable cross-device push delivery, a push service/backend. We must test this on Android and Windows rather than promise alarm-clock-level reliability.

### D. Supplies syllabus tracker
Organize study content in a hierarchy:

`Academic year → Subject → Chapter → Topic / Exercise → Study task`

Initial subjects:
- Mathematics
- Physics
- Urdu

### E. Aptech ADSE tracker
Initial areas:
- React.js concepts
- React practical exercises
- Assignments
- Projects
- Git / GitHub practice

### F. Coaching tracker
- Daily lecture topics
- Homework
- Revision tasks
- Weekly tests and test results

### G. Goals and review
- Daily checklist
- Weekly review of completed and missed tasks
- Subject-wise syllabus progress
- Optional streaks and habit tracking (later feature; do not make streaks the main measure of success).

## 4. Initial categories / lists

1. Daily Routine
2. Supplies
3. Aptech ADSE
4. Coaching
5. Personal Goals

## 5. Development roadmap

### Phase 1 — Working prototype (Current)
- Create React project.
- Build app layout and navigation.
- Add, edit, delete, and complete tasks.
- Save data locally so refresh does not erase it.
- Build Today and task-list screens.

### Phase 2 — Scheduling
- Add date and time selection.
- Add recurring tasks for daily and selected weekdays.
- Build day/week calendar views.
- Add Done, Missed, Snooze, and Reschedule actions.

### Phase 3 — Syllabus and study tracking
- Build subject, chapter, topic, and exercise structure.
- Add progress states and notes.
- Add Aptech and Coaching sections.

### Phase 4 — Notifications
- Add notification permission flow.
- Add in-app reminders and browser notifications.
- Test installed PWA notifications on Android and Windows.

**Closed-app push (implemented, needs a Supabase project):** the app uploads the next 7 days of reminders plus its Web Push subscription, and a cron edge function sends each push at the scheduled time. Files: `supabase/push.sql`, `supabase/functions/send-reminders/index.ts`, `src/utils/push.js`. VAPID keys live in `.env.local`.

### Phase 5 — Sync and polish (Supabase)
- **Chosen backend direction:** Supabase (Authentication + PostgreSQL with Row Level Security + Edge Functions).
- Sign-in (Email/Password or Magic Link) so Ahmed's Windows PC and Redmi 14C share one account.
- **Cloud sync (implemented, needs a Supabase project):** email + password sign-in, then each of the 8 modules uploads a few seconds after it changes. A device with no local changes downloads the cloud copy on sign-in. Files: `supabase/schema.sql`, `src/utils/cloud.js`, the Cloud Sync card in Settings. Test: `node scripts/cloud-check.mjs`.
- Offline-first `localStorage` cache synced to Supabase (`supabase/schema.sql` prepared).
- Store Web Push subscriptions (`push_subscriptions`) in Supabase so scheduled reminders can be pushed via Edge Functions + Cron even when the browser/PWA is closed.
- Keep JSON backup/export and accessibility improvements.
- Test time zones, missed reminders, repeating tasks, offline behavior, and real-device sync between Windows PC and Redmi 14C.
