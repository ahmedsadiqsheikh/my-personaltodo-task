/**
 * Shared progress calculation helpers for Supplies subjects, chapters, and topics.
 */

export function getTopicProgress(topic) {
  const subtasks = Array.isArray(topic.tasks) ? topic.tasks : [];
  const doneSubtasks = subtasks.filter((st) => st.done).length;

  if (topic.status === 'completed') {
    return {
      ratio: 1,
      pct: 100,
      doneSubtasks,
      totalSubtasks: subtasks.length,
    };
  }

  if (subtasks.length > 0) {
    const ratio = doneSubtasks / subtasks.length;
    return {
      ratio,
      pct: Math.round(ratio * 100),
      doneSubtasks,
      totalSubtasks: subtasks.length,
    };
  }

  if (topic.status === 'in_progress') {
    return { ratio: 0.5, pct: 50, doneSubtasks: 0, totalSubtasks: 0 };
  }

  return { ratio: 0, pct: 0, doneSubtasks: 0, totalSubtasks: 0 };
}

export function getSubjectProgress(subject) {
  const chapters = Array.isArray(subject?.chapters) ? subject.chapters : [];
  let totalTopics = 0;
  let completedTopics = 0;
  let progressSum = 0;
  let totalSubtasks = 0;
  let doneSubtasks = 0;

  for (const chapter of chapters) {
    for (const topic of chapter.topics || []) {
      totalTopics += 1;
      if (topic.status === 'completed') completedTopics += 1;
      const tp = getTopicProgress(topic);
      progressSum += tp.ratio;
      totalSubtasks += tp.totalSubtasks;
      doneSubtasks += tp.doneSubtasks;
    }
  }

  return {
    totalTopics,
    completedTopics,
    totalSubtasks,
    doneSubtasks,
    pct: totalTopics > 0 ? Math.round((progressSum / totalTopics) * 100) : 0,
  };
}
