'use strict';

const VERIFIED_LEVELS = Object.freeze(['DEMONSTRATED', 'PROFICIENT', 'ADVANCED']);
const PASSED_STATUSES = Object.freeze(['approved', 'graded']);

const PRIVATE_KEYS = Object.freeze([
  'university_student_number',
  'national_id',
  'nationalId',
  'manual_score',
  'max_score',
  'instructor_feedback',
  'password_hash',
  'email',
]);

function isPassed(status) {
  return PASSED_STATUSES.includes(String(status || ''));
}

function demonstratedCompetencies(snapshots = []) {
  return (snapshots || [])
    .filter((row) => row.is_current !== false && VERIFIED_LEVELS.includes(row.level))
    .map((row) => ({
      skill_id: row.skill_id,
      name_en: row.name_en || row.skill_name_en || null,
      name_ar: row.name_ar || row.skill_name_ar || null,
      level: row.level,
      percentage: row.percentage == null ? null : Number(row.percentage),
      source: 'PLATFORM_VERIFIED',
    }));
}

function stripPrivate(record = {}, { publicView = false, includeFeedback = false, includeGrades = false } = {}) {
  const next = { ...record };
  for (const key of PRIVATE_KEYS) {
    if (key === 'instructor_feedback' && includeFeedback && !publicView) continue;
    if ((key === 'manual_score' || key === 'max_score') && includeGrades && !publicView) continue;
    delete next[key];
  }
  if (publicView) {
    delete next.manual_score;
    delete next.max_score;
    delete next.instructor_feedback;
    delete next.university_student_number;
    delete next.email;
  }
  return next;
}

function readinessFromEvidence(rules = [], passedAssignments = []) {
  return (rules || [])
    .filter((rule) => rule.is_active !== false)
    .map((rule) => {
      const mapped = Array.isArray(rule.mapped_task_ids) ? rule.mapped_task_ids : [];
      const keywords = Array.isArray(rule.evidence_keywords_json) ? rule.evidence_keywords_json : [];
      const evidence = passedAssignments.filter((item) => {
        if (mapped.length) return mapped.includes(item.task_id);
        const haystack = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        return keywords.some((keyword) => haystack.includes(String(keyword).toLowerCase()));
      });
      return {
        activity_code: rule.activity_code,
        name_en: rule.name_en,
        name_ar: rule.name_ar,
        complete: evidence.length > 0,
        evidence: evidence.map((item) => ({
          task_id: item.task_id,
          title: item.title,
          submission_id: item.submission_id,
          source: 'APPROVED_ASSIGNMENT',
        })),
      };
    });
}

function publicProjection(portfolio, sections = []) {
  const selected = new Set(sections.length ? sections : portfolio.share_sections_json || []);
  const view = {
    display_name: selected.has('name') ? portfolio.student?.name || null : null,
    professional_introduction: selected.has('introduction') ? portfolio.claims?.professional_introduction || null : null,
    academic_background: selected.has('academic') ? portfolio.claims?.academic_background || null : null,
    career_interests: selected.has('interests') ? portfolio.claims?.career_interests || null : null,
    links: selected.has('links')
      ? {
          github_url: portfolio.claims?.github_url || null,
          portfolio_url: portfolio.claims?.portfolio_url || null,
          linkedin_url: portfolio.claims?.linkedin_url || null,
        }
      : null,
    verified: selected.has('verified') ? portfolio.verified : null,
    projects: selected.has('projects') ? portfolio.projects : null,
    readiness: selected.has('readiness')
      ? (portfolio.readiness || []).map((row) => ({ activity_code: row.activity_code, complete: row.complete, name_en: row.name_en, name_ar: row.name_ar }))
      : null,
    claim_notice: 'Student-authored claims are labeled separately from platform-verified training achievements.',
    employment_guarantee: false,
  };
  return stripPrivate(view, { publicView: true });
}

function teamSafeProject(project, membership) {
  return {
    ...project,
    team_name: membership?.team_name || null,
    role_code: membership?.role_code || null,
    teammates: project.include_team_member_names ? membership?.teammates || [] : [],
    teammate_personal_information_hidden: !project.include_team_member_names,
  };
}

module.exports = {
  VERIFIED_LEVELS,
  PASSED_STATUSES,
  isPassed,
  demonstratedCompetencies,
  stripPrivate,
  readinessFromEvidence,
  publicProjection,
  teamSafeProject,
};
