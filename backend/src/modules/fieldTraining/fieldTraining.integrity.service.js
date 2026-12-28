'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const {
  isSystemWideAdmin,
  manageOpportunityListWhere,
  assertManageOpportunityAccess,
} = require('./fieldTraining.access');
const engine = require('./fieldTraining.integrity.engine');

function submissionText(submission) {
  const payload = submission?.submission_payload && typeof submission.submission_payload === 'object' ? submission.submission_payload : {};
  return [
    submission?.solution_notes,
    submission?.final_student_notes,
    submission?.file_extracted_text,
    submission?.url_extracted_text,
    payload.written_answer,
    payload.github_url,
    payload.repository_url,
  ]
    .filter(Boolean)
    .join('\n');
}

async function loadTask(taskId) {
  const task = await prisma.field_training_tasks.findUnique({ where: { id: taskId } });
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
}

async function loadOpportunity(opportunityId) {
  const opportunity = await prisma.field_training_opportunities.findUnique({ where: { id: opportunityId } });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  return opportunity;
}

async function assertStaffTask(taskId, user) {
  const task = await loadTask(taskId);
  const opportunity = await loadOpportunity(task.opportunity_id);
  await assertManageOpportunityAccess(user, opportunity);
  return { task, opportunity };
}

async function assertAcademicOpportunity(opportunity, user) {
  if (isSystemWideAdmin(user)) return;
  if (!user?.universityId) throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
  const eligible =
    String(opportunity.university_id || '') === String(user.universityId) ||
    (await prisma.field_training_opportunity_eligibility.findFirst({
      where: { opportunity_id: opportunity.id, university_id: user.universityId, is_active: true },
    }));
  if (!eligible) throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
}

async function loadOwnSubmission(submissionId, studentId) {
  const submission = await prisma.field_training_task_submissions.findUnique({ where: { id: submissionId } });
  if (!submission || submission.student_id !== studentId) throw new ApiError(404, 'Submission not found');
  return submission;
}

async function getPolicy(taskId) {
  return prisma.field_training_integrity_policies.findUnique({ where: { task_id: taskId } });
}

async function savePolicy(taskId, body, user) {
  const { task } = await assertStaffTask(taskId, user);
  if (body.ai_use_policy && !engine.AI_USE_POLICIES.includes(body.ai_use_policy)) {
    throw new ApiError(400, 'Unknown AI use policy');
  }
  const data = {
    opportunity_id: task.opportunity_id,
    require_ai_declaration: Boolean(body.require_ai_declaration),
    ai_use_policy: body.ai_use_policy || 'ALLOWED_WITH_DECLARATION',
    explicit_penalty_requires_human_review: true,
    starter_code: body.starter_code || null,
    approved_template: body.approved_template || null,
    assignment_instructions: body.assignment_instructions || task.description || null,
    reference_material: body.reference_material || null,
    common_patterns_json: Array.isArray(body.common_patterns) ? body.common_patterns : engine.DEFAULT_COMMON_PATTERNS,
    similarity_review_threshold: body.similarity_review_threshold == null ? 0.75 : Number(body.similarity_review_threshold),
    allow_generated_questions: body.allow_generated_questions !== false,
    created_by_id: user.userId,
    updated_at: new Date(),
  };
  const policy = await prisma.field_training_integrity_policies.upsert({
    where: { task_id: task.id },
    update: data,
    create: { task_id: task.id, ...data },
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_INTEGRITY_POLICY_SAVED',
    entityType: 'field_training_integrity_policy',
    entityId: policy.id,
    newValues: { task_id: task.id, require_ai_declaration: policy.require_ai_declaration },
  });
  return { policy, official_scoring_unchanged: true, automatic_penalty: false };
}

async function studentPolicy(taskId, studentId) {
  const task = await loadTask(taskId);
  const application = await prisma.field_training_applications.findFirst({
    where: { opportunity_id: task.opportunity_id, student_id: studentId, status: 'approved' },
  });
  if (!application) throw new ApiError(403, 'Not an approved participant');
  const policy = await getPolicy(taskId);
  return {
    task_id: task.id,
    title: task.title,
    require_ai_declaration: Boolean(policy?.require_ai_declaration),
    ai_use_policy: policy?.ai_use_policy || 'ALLOWED_WITH_DECLARATION',
    automatic_penalty: false,
    limitations: engine.LIMITATIONS,
  };
}

async function saveDeclaration(submissionId, body, studentId) {
  const submission = await loadOwnSubmission(submissionId, studentId);
  const declaration = await prisma.field_training_ai_declarations.upsert({
    where: { submission_id: submission.id },
    update: {
      tools_used: body.tools_used || null,
      purpose: body.purpose || null,
      sections_assisted: body.sections_assisted || null,
      verification_performed: body.verification_performed || null,
      own_contribution: body.own_contribution || null,
      updated_at: new Date(),
    },
    create: {
      submission_id: submission.id,
      task_id: submission.task_id,
      student_id: studentId,
      tools_used: body.tools_used || null,
      purpose: body.purpose || null,
      sections_assisted: body.sections_assisted || null,
      verification_performed: body.verification_performed || null,
      own_contribution: body.own_contribution || null,
    },
  });
  return { declaration, private_to_academic_staff: true, automatic_penalty: false };
}

async function saveEvidence(submissionId, body, studentId) {
  const submission = await loadOwnSubmission(submissionId, studentId);
  const evidence = await prisma.field_training_integrity_evidence.upsert({
    where: { submission_id: submission.id },
    update: {
      development_history: body.development_history || null,
      source_references: body.source_references || null,
      implementation_explanation: body.implementation_explanation || null,
      design_decisions: body.design_decisions || null,
      screenshot_names: body.screenshot_names || null,
      repository_revision: body.repository_revision || submission.submission_payload?.github_commit || null,
      updated_at: new Date(),
    },
    create: {
      submission_id: submission.id,
      student_id: studentId,
      development_history: body.development_history || null,
      source_references: body.source_references || null,
      implementation_explanation: body.implementation_explanation || null,
      design_decisions: body.design_decisions || null,
      screenshot_names: body.screenshot_names || null,
      repository_revision: body.repository_revision || null,
    },
  });
  return { evidence };
}

async function sameTeam(taskId, studentA, studentB) {
  const projects = await prisma.field_training_team_projects.findMany({
    where: { linked_task_id: taskId },
    select: { id: true },
  });
  if (!projects.length) return false;
  const memberships = await prisma.field_training_project_team_members.findMany({
    where: {
      project_id: { in: projects.map((row) => row.id) },
      student_id: { in: [studentA, studentB] },
      status: 'ACTIVE',
    },
  });
  const teams = memberships.map((row) => row.team_id);
  return teams.length >= 2 && teams[0] === teams[1];
}

async function analyzeSubmission(submissionId, user) {
  const submission = await prisma.field_training_task_submissions.findUnique({ where: { id: submissionId } });
  if (!submission) throw new ApiError(404, 'Submission not found');
  const { task } = await assertStaffTask(submission.task_id, user);
  const policy = (await getPolicy(task.id)) || {};
  const peers = await prisma.field_training_task_submissions.findMany({
    where: { task_id: task.id, id: { not: submission.id }, is_draft: false },
  });
  await prisma.field_training_similarity_reports.deleteMany({ where: { submission_id: submission.id } });
  const reports = [];
  const source = submissionText(submission);
  for (const peer of peers) {
    const comparison = engine.compareSubmissions(source, submissionText(peer), policy, {
      teamContext: await sameTeam(task.id, submission.student_id, peer.student_id),
    });
    const saved = await prisma.field_training_similarity_reports.create({
      data: {
        submission_id: submission.id,
        task_id: task.id,
        compared_submission_id: peer.id,
        raw_score: comparison.raw_score,
        adjusted_score: comparison.adjusted_score,
        indicator_level: comparison.indicator_level,
        exclusions_json: comparison.exclusions,
        limitations_json: comparison.limitations,
        team_context: comparison.team_context,
        external_service_used: false,
        indicator_only: true,
      },
    });
    reports.push(saved);
  }
  const declaration = await prisma.field_training_ai_declarations.findUnique({ where: { submission_id: submission.id } });
  const penalty = engine.declarationPenalty({ declaration, policy });
  return {
    reports,
    declaration_present: Boolean(declaration),
    missing_required_declaration: Boolean(policy.require_ai_declaration && !declaration),
    declaration_penalty: penalty,
    limitations: engine.LIMITATIONS,
    official_scoring_unchanged: true,
    automatic_penalty: false,
  };
}

async function addEvent(caseId, user, action, fromStatus, toStatus, reason, payload = {}) {
  return prisma.field_training_integrity_case_events.create({
    data: {
      case_id: caseId,
      actor_user_id: user.userId,
      action,
      from_status: fromStatus || null,
      to_status: toStatus || null,
      reason: reason || null,
      payload_json: payload,
    },
  });
}

async function openCase(body, user) {
  const submission = await prisma.field_training_task_submissions.findUnique({ where: { id: body.submission_id } });
  if (!submission) throw new ApiError(404, 'Submission not found');
  const { task } = await assertStaffTask(submission.task_id, user);
  const existing = await prisma.field_training_integrity_cases.findFirst({
    where: { submission_id: submission.id, status: { not: 'CLOSED' } },
  });
  if (existing) return { case: existing };
  const created = await prisma.field_training_integrity_cases.create({
    data: {
      opportunity_id: task.opportunity_id,
      task_id: task.id,
      submission_id: submission.id,
      student_id: submission.student_id,
      status: 'FLAGGED',
      flag_reason: body.flag_reason || 'Flagged for human review',
      reviewer_id: user.userId,
      grade_unchanged: true,
    },
  });
  await addEvent(created.id, user, 'FLAGGED', null, 'FLAGGED', created.flag_reason);
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_INTEGRITY_CASE_UPDATED',
    entityType: 'field_training_integrity_case',
    entityId: created.id,
    newValues: { status: 'FLAGGED', grade_unchanged: true },
  });
  return { case: created, official_scoring_unchanged: true };
}

async function transitionCase(caseId, body, user) {
  const current = await prisma.field_training_integrity_cases.findUnique({ where: { id: caseId } });
  if (!current) throw new ApiError(404, 'Integrity case not found');
  await assertStaffTask(current.task_id, user);
  const next = String(body.status || '').toUpperCase();
  if (!engine.CASE_STATUSES.includes(next)) throw new ApiError(400, 'Unknown review status');
  if (!engine.canTransition(current.status, next)) {
    throw new ApiError(409, `Cannot move from ${current.status} to ${next}`);
  }
  if (['CONFIRMED_ISSUE', 'REVIEWED_NO_ISSUE', 'CLOSED', 'REOPENED'].includes(next) && !String(body.reason || '').trim()) {
    throw new ApiError(400, 'A human review reason is required');
  }
  if (next === 'CONFIRMED_ISSUE' && body.human_reviewed !== true) {
    throw new ApiError(400, 'Confirmed issues require explicit human review');
  }
  const updated = await prisma.field_training_integrity_cases.update({
    where: { id: current.id },
    data: {
      status: next,
      reviewer_id: user.userId,
      decision_reason: body.reason || current.decision_reason,
      grade_unchanged: true,
      closed_at: next === 'CLOSED' ? new Date() : null,
      updated_at: new Date(),
    },
  });
  await addEvent(current.id, user, next, current.status, next, body.reason);
  const submission = await prisma.field_training_task_submissions.findUnique({ where: { id: current.submission_id } });
  return {
    case: updated,
    submission_score_unchanged: true,
    manual_score: submission?.manual_score ?? null,
    review_status: submission?.review_status ?? null,
    official_scoring_unchanged: true,
  };
}

async function requestClarification(caseId, body, user) {
  return transitionCase(caseId, { status: 'CLARIFICATION_REQUESTED', reason: body.reason || 'Student clarification requested' }, user);
}

async function submitClarification(caseId, body, studentId) {
  const current = await prisma.field_training_integrity_cases.findUnique({ where: { id: caseId } });
  if (!current || current.student_id !== studentId) throw new ApiError(404, 'Integrity case not found');
  if (current.status !== 'CLARIFICATION_REQUESTED') throw new ApiError(409, 'Clarification is not currently requested');
  if (!String(body.response || '').trim()) throw new ApiError(400, 'Clarification response is required');
  const updated = await prisma.field_training_integrity_cases.update({
    where: { id: current.id },
    data: { student_response: String(body.response).trim(), status: 'UNDER_REVIEW', updated_at: new Date() },
  });
  await addEvent(current.id, { userId: studentId }, 'STUDENT_CLARIFICATION', current.status, 'UNDER_REVIEW', body.response);
  return { case: engine.studentSafeCase(updated) };
}

async function addQuestion(caseId, body, user) {
  const current = await prisma.field_training_integrity_cases.findUnique({ where: { id: caseId } });
  if (!current) throw new ApiError(404, 'Integrity case not found');
  await assertStaffTask(current.task_id, user);
  const question = await prisma.field_training_integrity_questions.create({
    data: {
      case_id: current.id,
      question_text: engine.stripConfidential(body.question_text),
      generated: Boolean(body.generated),
      reviewed: body.generated ? false : true,
      reviewed_by_id: body.generated ? null : user.userId,
      reviewed_at: body.generated ? null : new Date(),
      confidential_stripped: true,
      created_by_id: user.userId,
    },
  });
  return { question };
}

async function generateQuestions(caseId, user) {
  const current = await prisma.field_training_integrity_cases.findUnique({ where: { id: caseId } });
  if (!current) throw new ApiError(404, 'Integrity case not found');
  const { task } = await assertStaffTask(current.task_id, user);
  const policy = await getPolicy(task.id);
  if (policy && policy.allow_generated_questions === false) {
    throw new ApiError(400, 'Generated questions are disabled for this task');
  }
  const submission = await prisma.field_training_task_submissions.findUnique({ where: { id: current.submission_id } });
  const drafts = engine.draftQuestionsFromSubmission(submissionText(submission));
  const questions = [];
  for (const questionText of drafts) {
    questions.push(
      await prisma.field_training_integrity_questions.create({
        data: {
          case_id: current.id,
          question_text: engine.stripConfidential(questionText),
          generated: true,
          reviewed: false,
          confidential_stripped: true,
          created_by_id: user.userId,
        },
      })
    );
  }
  return { questions, review_required_before_use: true };
}

async function reviewQuestion(questionId, user) {
  const question = await prisma.field_training_integrity_questions.findUnique({ where: { id: questionId } });
  if (!question) throw new ApiError(404, 'Question not found');
  const current = await prisma.field_training_integrity_cases.findUnique({ where: { id: question.case_id } });
  await assertStaffTask(current.task_id, user);
  const updated = await prisma.field_training_integrity_questions.update({
    where: { id: question.id },
    data: { reviewed: true, reviewed_by_id: user.userId, reviewed_at: new Date(), question_text: engine.stripConfidential(question.question_text) },
  });
  return { question: updated };
}

async function recordOral(caseId, body, user) {
  const current = await prisma.field_training_integrity_cases.findUnique({ where: { id: caseId } });
  if (!current) throw new ApiError(404, 'Integrity case not found');
  await assertStaffTask(current.task_id, user);
  if (!['ORAL', 'LIVE_DEMO'].includes(body.method)) throw new ApiError(400, 'Method must be ORAL or LIVE_DEMO');
  const unreviewed = await prisma.field_training_integrity_questions.count({
    where: { case_id: current.id, generated: true, reviewed: false },
  });
  if (unreviewed) throw new ApiError(409, 'Generated questions must be reviewed before use');
  const result = await prisma.field_training_integrity_oral_results.create({
    data: {
      case_id: current.id,
      method: body.method,
      result_notes: String(body.result_notes || '').trim() || 'Recorded',
      recorded_by_id: user.userId,
    },
  });
  await addEvent(current.id, user, 'TECHNICAL_VERIFICATION', current.status, current.status, result.result_notes, { method: body.method });
  return { result, grade_unchanged: true };
}

async function caseDetail(caseId, user, { academic = false, studentId = null } = {}) {
  const current = await prisma.field_training_integrity_cases.findUnique({
    where: { id: caseId },
    include: {
      field_training_integrity_case_events: { orderBy: { created_at: 'asc' } },
      field_training_integrity_questions: { orderBy: { created_at: 'asc' } },
      field_training_integrity_oral_results: { orderBy: { created_at: 'asc' } },
    },
  });
  if (!current) throw new ApiError(404, 'Integrity case not found');
  if (studentId) {
    if (current.student_id !== studentId) throw new ApiError(403, 'Not authorized');
    return { case: engine.studentSafeCase(current) };
  }
  const task = await loadTask(current.task_id);
  const opportunity = await loadOpportunity(task.opportunity_id);
  if (academic) await assertAcademicOpportunity(opportunity, user);
  else await assertManageOpportunityAccess(user, opportunity);
  const [declaration, evidence, reports, submission] = await Promise.all([
    prisma.field_training_ai_declarations.findUnique({ where: { submission_id: current.submission_id } }),
    prisma.field_training_integrity_evidence.findUnique({ where: { submission_id: current.submission_id } }),
    prisma.field_training_similarity_reports.findMany({ where: { submission_id: current.submission_id }, orderBy: { created_at: 'desc' } }),
    prisma.field_training_task_submissions.findUnique({
      where: { id: current.submission_id },
      select: { id: true, student_id: true, review_status: true, manual_score: true, max_score: true },
    }),
  ]);
  return {
    case: current,
    declaration,
    evidence,
    similarity_reports: reports,
    submission,
    limitations: engine.LIMITATIONS,
    official_scoring_unchanged: true,
  };
}

async function listCases(user, query = {}, { academic = false } = {}) {
  const opportunities = await prisma.field_training_opportunities.findMany({
    where: academic
      ? isSystemWideAdmin(user)
        ? query.opportunity_id
          ? { id: query.opportunity_id }
          : {}
        : user?.universityId
          ? {
              AND: [
                query.opportunity_id ? { id: query.opportunity_id } : {},
                {
                  OR: [
                    { university_id: user.universityId },
                    { field_training_opportunity_eligibility: { some: { is_active: true, university_id: user.universityId } } },
                  ],
                },
              ],
            }
          : { id: { in: [] } }
      : {
          ...manageOpportunityListWhere(user),
          ...(query.opportunity_id ? { id: query.opportunity_id } : {}),
        },
    select: { id: true },
  });
  const cases = opportunities.length
    ? await prisma.field_training_integrity_cases.findMany({
        where: {
          opportunity_id: { in: opportunities.map((row) => row.id) },
          ...(query.status ? { status: query.status } : {}),
        },
        orderBy: { updated_at: 'desc' },
      })
    : [];
  const studentIds = [...new Set(cases.map((row) => row.student_id).filter(Boolean))];
  const students = studentIds.length
    ? await prisma.users.findMany({
        where: { id: { in: studentIds } },
        select: { id: true, full_name: true },
      })
    : [];
  const names = new Map(students.map((row) => [row.id, row.full_name]));
  return {
    cases: cases.map((row) => ({ ...row, student_name: names.get(row.student_id) || null })),
    limitations: engine.LIMITATIONS,
    official_scoring_unchanged: true,
  };
}

async function listStudentWorkspace(studentId) {
  const submissions = await prisma.field_training_task_submissions.findMany({
    where: { student_id: studentId, is_draft: false },
    orderBy: { submitted_at: 'desc' },
    take: 50,
    select: { id: true, task_id: true, submitted_at: true, review_status: true },
  });
  const taskIds = [...new Set(submissions.map((row) => row.task_id))];
  const tasks = taskIds.length
    ? await prisma.field_training_tasks.findMany({ where: { id: { in: taskIds } }, select: { id: true, title: true } })
    : [];
  const policies = taskIds.length
    ? await prisma.field_training_integrity_policies.findMany({ where: { task_id: { in: taskIds } } })
    : [];
  const declarations = submissions.length
    ? await prisma.field_training_ai_declarations.findMany({ where: { submission_id: { in: submissions.map((row) => row.id) } } })
    : [];
  const cases = await prisma.field_training_integrity_cases.findMany({
    where: { student_id: studentId },
    orderBy: { updated_at: 'desc' },
  });
  return {
    submissions: submissions.map((row) => ({
      ...row,
      title: tasks.find((task) => task.id === row.task_id)?.title || row.task_id,
      require_ai_declaration: Boolean(policies.find((policy) => policy.task_id === row.task_id)?.require_ai_declaration),
      declaration: declarations.find((item) => item.submission_id === row.id) || null,
    })),
    cases: cases.map(engine.studentSafeCase),
    limitations: engine.LIMITATIONS,
  };
}

async function staffSubmissionBundle(submissionId, user) {
  const submission = await prisma.field_training_task_submissions.findUnique({ where: { id: submissionId } });
  if (!submission) throw new ApiError(404, 'Submission not found');
  await assertStaffTask(submission.task_id, user);
  const [declaration, evidence, reports, policy] = await Promise.all([
    prisma.field_training_ai_declarations.findUnique({ where: { submission_id: submission.id } }),
    prisma.field_training_integrity_evidence.findUnique({ where: { submission_id: submission.id } }),
    prisma.field_training_similarity_reports.findMany({ where: { submission_id: submission.id } }),
    getPolicy(submission.task_id),
  ]);
  return {
    submission: {
      id: submission.id,
      student_id: submission.student_id,
      task_id: submission.task_id,
      review_status: submission.review_status,
      manual_score: submission.manual_score,
    },
    declaration,
    evidence,
    similarity_reports: reports,
    policy,
    limitations: engine.LIMITATIONS,
  };
}

module.exports = {
  savePolicy,
  getPolicy,
  studentPolicy,
  saveDeclaration,
  saveEvidence,
  analyzeSubmission,
  openCase,
  transitionCase,
  requestClarification,
  submitClarification,
  addQuestion,
  generateQuestions,
  reviewQuestion,
  recordOral,
  caseDetail,
  listCases,
  listStudentWorkspace,
  staffSubmissionBundle,
};
