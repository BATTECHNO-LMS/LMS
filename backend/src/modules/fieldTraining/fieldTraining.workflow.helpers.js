const { ApiError } = require('../../utils/apiError');
const assessmentDeadline = require('./fieldTraining.assessmentDeadline');
const standardizedPost = require('./fieldTraining.standardizedPostAssessment');

function resolveIncomingClosesAt(body, existing = null, settings = null) {
  if (body && Object.prototype.hasOwnProperty.call(body, 'closes_at')) {
    return assessmentDeadline.parseClosesAtOrThrow(body.closes_at);
  }
  return assessmentDeadline.resolveClosesAt(existing, settings);
}

function assertPublishingDeadline(existing, closesAt, now = new Date()) {
  const isInitialPublish = !existing || (existing.status !== 'published' && existing.status !== 'closed');
  assessmentDeadline.assertPublishDeadline(closesAt, { now, isInitialPublish });
}

function mapStudentAttempt(attempt, settings = null) {
  if (!attempt) return null;
  const status = standardizedPost.resolveAttemptStatus(attempt, attempt.score);
  return {
    id: attempt.id,
    score: attempt.score != null ? Number(attempt.score) : null,
    max_score: attempt.max_score != null ? Number(attempt.max_score) : null,
    level: attempt.level,
    submitted_at: attempt.submitted_at,
    started_at: attempt.created_at,
    answers: attempt.submitted_at ? undefined : attempt.answers ?? {},
    attempt_status: status.key,
    attempt_status_label: status.label_ar,
    remaining_seconds: attempt.submitted_at
      ? 0
      : standardizedPost.remainingSeconds(attempt.created_at, settings?.duration_minutes),
  };
}

function assertRequiredAnswers(questions, answers) {
  for (const q of questions || []) {
    if (q.is_required === false) continue;
    const v = answers?.[q.id];
    const empty = v == null || v === '' || (Array.isArray(v) && v.length === 0);
    if (empty) {
      throw new ApiError(400, 'يجب الإجابة عن جميع الأسئلة قبل التسليم');
    }
  }
}

function combineFileExtracedText(fileExtractions) {
  const readable = fileExtractions.filter((f) => f.status === 'ok' || f.status === 'partial');
  if (!readable.length) return null;
  const text = readable
    .map((f) => (f.text ? `--- ${f.fileName || 'file'} ---\n${f.text}` : null))
    .filter(Boolean)
    .join('\n\n');
  const hasPartial = readable.some((f) => f.status === 'partial');
  return {
    status: hasPartial ? 'partial' : 'ok',
    text: text || null,
    error: null,
  };
}

module.exports = {
  resolveIncomingClosesAt,
  assertPublishingDeadline,
  mapStudentAttempt,
  assertRequiredAnswers,
  combineFileExtracedText,
};