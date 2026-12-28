'use strict';

const crypto = require('crypto');
const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const {
  isSystemWideAdmin,
  manageOpportunityListWhere,
  assertApplicationStudentAccess,
  isUniversityScopedFieldTrainingUser,
} = require('./fieldTraining.access');
const engine = require('./fieldTraining.careerPortfolio.engine');
const pdf = require('./fieldTraining.careerPortfolio.pdf');

const CLAIM_FIELDS = Object.freeze([
  'professional_introduction',
  'academic_background',
  'career_interests',
  'github_url',
  'portfolio_url',
  'cv_url',
  'linkedin_url',
]);

const URL_FIELDS = Object.freeze(['github_url', 'portfolio_url', 'cv_url', 'linkedin_url']);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function safeText(value, max = 8000) {
  if (value == null) return null;
  return String(value).trim().slice(0, max) || null;
}

function safeUrl(value) {
  const text = safeText(value, 2000);
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) {
    throw new ApiError(400, 'Only http(s) URLs are allowed on a career portfolio');
  }
  return text;
}

function newShareToken() {
  return crypto.randomBytes(24).toString('hex');
}

async function ensurePortfolio(studentId) {
  const existing = await prisma.field_training_career_portfolios.findUnique({
    where: { student_id: studentId },
  });
  if (existing) return existing;
  return prisma.field_training_career_portfolios.create({
    data: { student_id: studentId },
  });
}

function academicOpportunityWhere(user) {
  if (isSystemWideAdmin(user)) return {};
  if (!user?.universityId) return { id: { in: [] } };
  return {
    OR: [
      { university_id: user.universityId },
      { field_training_opportunity_eligibility: { some: { is_active: true, university_id: user.universityId } } },
    ],
  };
}

async function assertStaffStudentAccess(user, studentId, { academic = false } = {}) {
  await assertApplicationStudentAccess(user, studentId);
  if (isSystemWideAdmin(user)) return;
  if (isUniversityScopedFieldTrainingUser(user) || academic) {
    const student = await prisma.users.findUnique({
      where: { id: studentId },
      select: { primary_university_id: true },
    });
    if (!student || String(student.primary_university_id || '') !== String(user.universityId || '')) {
      throw new ApiError(403, 'You cannot view this student portfolio');
    }
  }
  const opportunityWhere = academic ? academicOpportunityWhere(user) : manageOpportunityListWhere(user);
  const linked = await prisma.field_training_applications.findFirst({
    where: {
      student_id: studentId,
      field_training_opportunities: opportunityWhere,
    },
    select: { id: true },
  });
  if (!linked) {
    throw new ApiError(403, 'You cannot view this student portfolio');
  }
}

async function collectVerified(studentId, { includeFeedback = false, includeGrades = false } = {}) {
  const [student, applications, submissions, snapshots, certificates, letters, memberships] = await Promise.all([
    prisma.users.findUnique({
      where: { id: studentId },
      select: { id: true, full_name: true, university_student_number: true, primary_university_id: true },
    }),
    prisma.field_training_applications.findMany({
      where: { student_id: studentId },
      include: { field_training_opportunities: { select: { id: true, title: true } } },
    }),
    prisma.field_training_task_submissions.findMany({
      where: { student_id: studentId, is_draft: false },
      include: { field_training_tasks: { select: { id: true, title: true, description: true, task_type: true, is_final_task: true } } },
      orderBy: { submitted_at: 'desc' },
    }),
    prisma.field_training_competency_snapshots.findMany({
      where: { student_id: studentId, is_current: true },
      include: { field_training_skills: { select: { name_en: true, name_ar: true, name: true } } },
    }),
    prisma.certificates.findMany({
      where: { student_id: studentId, status: 'issued' },
      select: { id: true, certificate_no: true, issued_at: true, verification_code: true },
    }),
    prisma.field_training_completion_letters.findMany({
      where: { student_id: studentId, status: 'issued' },
      select: { id: true, letter_no: true, issued_at: true, opportunity_id: true },
    }),
    prisma.field_training_project_team_members.findMany({
      where: { student_id: studentId, status: 'ACTIVE' },
      include: {
        team: {
          include: {
            project: { select: { id: true, title: true, status: true, opportunity_id: true } },
            field_training_project_team_members: {
              where: { status: 'ACTIVE' },
              select: { student_id: true, role_code: true },
            },
          },
        },
      },
    }),
  ]);

  if (!student) throw new ApiError(404, 'Student not found');

  const trainingPrograms = applications
    .filter((app) => app.training_status === 'completed' || app.completion_letter_issued_at)
    .map((app) => ({
      id: `program:${app.id}`,
      application_id: app.id,
      opportunity_id: app.opportunity_id,
      title: app.field_training_opportunities?.title || 'Training program',
      status: app.training_status,
      source: 'PLATFORM_VERIFIED',
    }));

  const passedAssignments = submissions
    .filter((row) => engine.isPassed(row.review_status))
    .map((row) => {
      const item = {
        id: `assignment:${row.id}`,
        task_id: row.task_id,
        submission_id: row.id,
        title: row.field_training_tasks?.title || 'Assignment',
        description: row.field_training_tasks?.description || null,
        task_type: row.field_training_tasks?.task_type || null,
        review_status: row.review_status,
        source: 'PLATFORM_VERIFIED',
      };
      if (includeFeedback) item.instructor_feedback = row.instructor_feedback || null;
      if (includeGrades) {
        item.manual_score = row.manual_score;
        item.max_score = row.max_score;
      }
      return engine.stripPrivate(item, { includeFeedback, includeGrades });
    });

  const competencies = engine.demonstratedCompetencies(
    snapshots.map((row) => ({
      ...row,
      name_en: row.field_training_skills?.name_en || row.field_training_skills?.name,
      name_ar: row.field_training_skills?.name_ar || row.field_training_skills?.name,
    }))
  );

  const verifiedProjects = memberships
    .filter((row) => ['published', 'active', 'in_progress'].includes(String(row.team?.project?.status || '')) || row.team?.project)
    .map((row) => ({
      id: `team-project:${row.team.project.id}`,
      team_project_id: row.team.project.id,
      title: row.team.project.title,
      team_name: row.team.name,
      role_code: row.role_code,
      source: 'PLATFORM_VERIFIED',
      teammate_count: (row.team.field_training_project_team_members || []).length,
    }));

  return {
    student: {
      id: student.id,
      name: student.full_name,
    },
    identity_private: {
      university_student_number: student.university_student_number || null,
    },
    verified: {
      training_programs: trainingPrograms,
      passed_assignments: passedAssignments,
      verified_projects: verifiedProjects,
      competencies,
      certificates: certificates.map((row) => ({
        id: `certificate:${row.id}`,
        certificate_no: row.certificate_no,
        issued_at: row.issued_at,
        source: 'PLATFORM_VERIFIED',
      })),
      completion_letters: letters.map((row) => ({
        id: `letter:${row.id}`,
        letter_no: row.letter_no,
        issued_at: row.issued_at,
        source: 'PLATFORM_VERIFIED',
      })),
    },
    memberships,
    passedAssignments,
  };
}

function filterSelected(items, selectedIds) {
  const selected = asArray(selectedIds);
  if (!selected.length) return items;
  return items.filter((item) => selected.includes(item.id));
}

async function decorateProjects(studentId, memberships) {
  const projects = await prisma.field_training_career_projects.findMany({
    where: { student_id: studentId },
    orderBy: { created_at: 'desc' },
  });
  return projects.map((project) => {
    const membership = memberships.find((row) => row.team?.project?.id === project.team_project_id);
    return engine.teamSafeProject(
      {
        id: project.id,
        name: project.name,
        description: project.description,
        technologies: project.technologies,
        individual_contribution: project.individual_contribution,
        screenshot_names: project.screenshot_names,
        demonstration_url: project.demonstration_url,
        repository_url: project.repository_url,
        verified_evidence_json: asArray(project.verified_evidence_json),
        team_project_id: project.team_project_id,
        include_team_member_names: project.include_team_member_names,
        source: 'STUDENT_CLAIM',
      },
      membership
        ? {
            team_name: membership.team?.name || null,
            role_code: membership.role_code || null,
            teammates: [],
          }
        : null
    );
  });
}

async function buildPortfolio(studentId, { staff = false, publicView = false } = {}) {
  const record = await ensurePortfolio(studentId);
  const collected = await collectVerified(studentId, {
    includeFeedback: staff || !publicView,
    includeGrades: false,
  });
  const rules = await prisma.field_training_career_readiness_rules.findMany({
    where: { is_active: true },
    orderBy: { activity_code: 'asc' },
  });
  const selectedIds = asArray(record.selected_achievement_ids);
  const verified = {
    training_programs: filterSelected(collected.verified.training_programs, selectedIds),
    passed_assignments: filterSelected(collected.verified.passed_assignments, selectedIds),
    verified_projects: filterSelected(collected.verified.verified_projects, selectedIds),
    competencies: collected.verified.competencies,
    certificates: filterSelected(collected.verified.certificates, selectedIds),
    completion_letters: filterSelected(collected.verified.completion_letters, selectedIds),
  };
  const readiness = engine.readinessFromEvidence(rules, collected.passedAssignments);
  const projects = await decorateProjects(studentId, collected.memberships);
  const claims = {
    source: 'STUDENT_CLAIM',
    professional_introduction: record.professional_introduction,
    academic_background: record.academic_background,
    career_interests: record.career_interests,
    github_url: record.github_url,
    portfolio_url: record.portfolio_url,
    cv_url: record.cv_url,
    linkedin_url: record.linkedin_url,
  };

  const portfolio = {
    private_by_default: true,
    share_enabled: record.share_enabled,
    share_token: staff || publicView ? undefined : record.share_token,
    share_sections_json: asArray(record.share_sections_json),
    allow_indexing: record.allow_indexing,
    include_personal_json: record.include_personal_json || {},
    selected_achievement_ids: selectedIds,
    student: collected.student,
    claims,
    verified,
    available_achievements: publicView
      ? undefined
      : {
          ...collected.verified,
          passed_assignments: collected.verified.passed_assignments.map((item) =>
            engine.stripPrivate(item, { includeFeedback: true, includeGrades: staff })
          ),
        },
    projects,
    readiness,
    readiness_complete_count: readiness.filter((row) => row.complete).length,
    readiness_total_count: readiness.length,
    employability_score: null,
    employment_guarantee: false,
    distinctions: {
      student_claim: 'STUDENT_CLAIM',
      platform_verified: 'PLATFORM_VERIFIED',
    },
  };

  if (staff) {
    portfolio.approved_instructor_feedback = collected.verified.passed_assignments
      .filter((item) => item.instructor_feedback)
      .map((item) => ({
        submission_id: item.submission_id,
        title: item.title,
        instructor_feedback: item.instructor_feedback,
        source: 'PLATFORM_VERIFIED',
      }));
  }

  if (!publicView && !staff) {
    portfolio.identity_private = collected.identity_private;
  }

  return portfolio;
}

async function getOwnPortfolio(studentId) {
  return buildPortfolio(studentId);
}

async function saveOwnClaims(studentId, body = {}) {
  await ensurePortfolio(studentId);
  const data = { updated_at: new Date() };
  for (const field of CLAIM_FIELDS) {
    if (body[field] === undefined) continue;
    data[field] = URL_FIELDS.includes(field) ? safeUrl(body[field]) : safeText(body[field]);
  }
  if (body.selected_achievement_ids !== undefined) {
    data.selected_achievement_ids = asArray(body.selected_achievement_ids).map(String);
  }
  if (body.include_personal_json && typeof body.include_personal_json === 'object') {
    data.include_personal_json = {
      name: Boolean(body.include_personal_json.name),
      cv: Boolean(body.include_personal_json.cv),
      links: Boolean(body.include_personal_json.links),
    };
  }
  await prisma.field_training_career_portfolios.update({
    where: { student_id: studentId },
    data,
  });
  await recordAudit({
    userId: studentId,
    actionType: 'FIELD_TRAINING_CAREER_PORTFOLIO_UPDATED',
    entityType: 'field_training_career_portfolios',
    entityId: studentId,
    subjectUserId: studentId,
  }).catch(() => null);
  return getOwnPortfolio(studentId);
}

async function saveProject(studentId, body = {}, projectId = null) {
  const name = safeText(body.name, 255);
  if (!name) throw new ApiError(400, 'Project name is required');
  const collected = await collectVerified(studentId);
  const allowedEvidence = new Set([
    ...collected.verified.passed_assignments.map((item) => item.id),
    ...collected.verified.verified_projects.map((item) => item.id),
    ...collected.verified.training_programs.map((item) => item.id),
  ]);
  const evidence = asArray(body.verified_evidence_json).map(String).filter((id) => allowedEvidence.has(id));
  let teamProjectId = body.team_project_id || null;
  if (teamProjectId) {
    const membership = collected.memberships.find((row) => row.team?.project?.id === teamProjectId);
    if (!membership) throw new ApiError(403, 'You can only link a team project you belong to');
  }
  const data = {
    student_id: studentId,
    name,
    description: safeText(body.description),
    technologies: safeText(body.technologies, 2000),
    individual_contribution: safeText(body.individual_contribution),
    screenshot_names: safeText(body.screenshot_names, 2000),
    demonstration_url: safeUrl(body.demonstration_url),
    repository_url: safeUrl(body.repository_url),
    verified_evidence_json: evidence,
    team_project_id: teamProjectId,
    include_team_member_names: false,
    updated_at: new Date(),
  };
  if (projectId) {
    const existing = await prisma.field_training_career_projects.findFirst({
      where: { id: projectId, student_id: studentId },
    });
    if (!existing) throw new ApiError(404, 'Project not found');
    await prisma.field_training_career_projects.update({ where: { id: projectId }, data });
  } else {
    await prisma.field_training_career_projects.create({ data });
  }
  return getOwnPortfolio(studentId);
}

async function deleteProject(studentId, projectId) {
  const existing = await prisma.field_training_career_projects.findFirst({
    where: { id: projectId, student_id: studentId },
  });
  if (!existing) throw new ApiError(404, 'Project not found');
  await prisma.field_training_career_projects.delete({ where: { id: projectId } });
  return getOwnPortfolio(studentId);
}

async function configureShare(studentId, body = {}) {
  const record = await ensurePortfolio(studentId);
  const enabled = Boolean(body.share_enabled);
  const sections = asArray(body.share_sections_json).map(String);
  const data = {
    share_enabled: enabled,
    share_sections_json: sections,
    allow_indexing: enabled ? Boolean(body.allow_indexing) : false,
    share_token: enabled ? record.share_token || newShareToken() : null,
    updated_at: new Date(),
  };
  await prisma.field_training_career_portfolios.update({
    where: { student_id: studentId },
    data,
  });
  return getOwnPortfolio(studentId);
}

async function revokeShare(studentId) {
  await ensurePortfolio(studentId);
  await prisma.field_training_career_portfolios.update({
    where: { student_id: studentId },
    data: {
      share_enabled: false,
      share_token: null,
      allow_indexing: false,
      updated_at: new Date(),
    },
  });
  return getOwnPortfolio(studentId);
}

async function previewShare(studentId) {
  const portfolio = await buildPortfolio(studentId, { publicView: true });
  return engine.publicProjection(portfolio, portfolio.share_sections_json);
}

async function getPublicShare(token) {
  const record = await prisma.field_training_career_portfolios.findFirst({
    where: { share_token: String(token || ''), share_enabled: true },
  });
  if (!record) throw new ApiError(404, 'Shared portfolio is unavailable');
  const portfolio = await buildPortfolio(record.student_id, { publicView: true });
  return {
    ...engine.publicProjection(portfolio, asArray(record.share_sections_json)),
    allow_indexing: Boolean(record.allow_indexing),
    robots: record.allow_indexing ? 'index,follow' : 'noindex,nofollow',
  };
}

async function downloadOwnPdf(studentId, query = {}) {
  const portfolio = await buildPortfolio(studentId);
  const sections = query.sections
    ? String(query.sections)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : ['introduction', 'verified', 'projects', 'readiness', 'links'];
  return pdf.generateCareerPortfolioPdf(portfolio, {
    locale: query.locale === 'ar' ? 'ar' : 'en',
    sections,
  });
}

async function getStaffPortfolio(studentId, user, { academic = false } = {}) {
  await assertStaffStudentAccess(user, studentId, { academic });
  return buildPortfolio(studentId, { staff: true });
}

async function listStaffPortfolios(user, { academic = false } = {}) {
  const opportunityWhere = academic
    ? academicOpportunityWhere(user)
    : isSystemWideAdmin(user)
      ? {}
      : manageOpportunityListWhere(user);
  const applications = await prisma.field_training_applications.findMany({
    where: {
      status: 'approved',
      field_training_opportunities: opportunityWhere,
    },
    select: {
      student_id: true,
    },
    distinct: ['student_id'],
    take: 200,
  });
  const studentIds = applications.map((row) => row.student_id);
  const universityId =
    !isSystemWideAdmin(user) && (academic || isUniversityScopedFieldTrainingUser(user)) ? user.universityId : null;
  const users = await prisma.users.findMany({
    where: {
      id: { in: studentIds },
      ...(universityId ? { primary_university_id: universityId } : {}),
    },
    select: { id: true, full_name: true },
  });
  const portfolios = await prisma.field_training_career_portfolios.findMany({
    where: { student_id: { in: studentIds } },
    select: { student_id: true, share_enabled: true, updated_at: true },
  });
  const byId = new Map(portfolios.map((row) => [row.student_id, row]));
  return {
    students: users.map((userRow) => ({
      student_id: userRow.id,
      name: userRow.full_name,
      share_enabled: Boolean(byId.get(userRow.id)?.share_enabled),
      updated_at: byId.get(userRow.id)?.updated_at || null,
    })),
  };
}

async function saveReadinessRule(body = {}, user) {
  const activityCode = safeText(body.activity_code, 60);
  if (!activityCode) throw new ApiError(400, 'Activity code is required');
  const data = {
    activity_code: activityCode,
    name_en: safeText(body.name_en, 160) || activityCode,
    name_ar: safeText(body.name_ar, 160) || activityCode,
    evidence_keywords_json: asArray(body.evidence_keywords_json).map(String),
    mapped_task_ids: asArray(body.mapped_task_ids).map(String),
    is_active: body.is_active !== false,
    updated_at: new Date(),
  };
  const saved = await prisma.field_training_career_readiness_rules.upsert({
    where: { activity_code: activityCode },
    update: data,
    create: data,
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_CAREER_READINESS_RULE_SAVED',
    entityType: 'field_training_career_readiness_rules',
    entityId: saved.id,
  }).catch(() => null);
  return { rule: saved };
}

async function listReadinessRules() {
  const rules = await prisma.field_training_career_readiness_rules.findMany({
    orderBy: { activity_code: 'asc' },
  });
  return { rules, employability_score: null, employment_guarantee: false };
}

module.exports = {
  getOwnPortfolio,
  saveOwnClaims,
  saveProject,
  deleteProject,
  configureShare,
  revokeShare,
  previewShare,
  getPublicShare,
  downloadOwnPdf,
  getStaffPortfolio,
  listStaffPortfolios,
  saveReadinessRule,
  listReadinessRules,
};
