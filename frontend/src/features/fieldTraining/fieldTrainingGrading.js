/**
 * Shared grading-mode helpers for field-training tasks.
 * gradingMode is independent from isFinalTask.
 */

export const GRADING_MODES = Object.freeze({
  AI: 'AI',
  MANUAL: 'MANUAL',
  NONE: 'NONE',
  AUTOMATED: 'AUTOMATED',
  HYBRID: 'HYBRID',
  LIVE: 'LIVE',
});

export function resolveTaskGradingMode(task) {
  const raw = String(task?.grading_mode || '').toUpperCase();
  if (Object.values(GRADING_MODES).includes(raw)) return raw;
  if (task?.requires_ai_self_evaluation) return 'AI';
  return 'MANUAL';
}

export function gradingModeLabelKey(mode) {
  const raw = String(mode || '').toUpperCase();
  if (Object.values(GRADING_MODES).includes(raw)) return `tasks.gradingModes.${raw}`;
  return 'tasks.gradingModes.MANUAL';
}

/** Broad accept for project delivery uploads (backend still validates). */
export const SUBMISSION_ACCEPT_ALL = '*/*';

export const SUBMISSION_UPLOAD_HINT =
  'يمكن رفع المستندات والصور والفيديو والصوت وملفات البرمجة والملفات المضغوطة.';
