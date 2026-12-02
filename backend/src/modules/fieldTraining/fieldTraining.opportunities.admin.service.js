const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const { uniqueSlugFromTitle } = require('./fieldTraining.slug');
const { assertPublishReady } = require('./fieldTraining.publishReadiness');
const {
  scopeAdminListQuery,
  assertAdminOpportunityAccess,
  manageOpportunityListWhere,
  isSystemWideAdmin,
} = require('./fieldTraining.access');
const ftEligibility = require('./fieldTraining.eligibility');
const ftNotify = require('./fieldTraining.notifications');
const repo = require('./fieldTraining.repository');
const workflow = require('./fieldTraining.workflow');
const { defaultCompletionRulesForNewOpportunity } = require('./fieldTraining.policy.service');
const { assertActiveSpecialty } = require('../specialties/specialties.service');
const { prisma } = require('../../config/db');
const { buildListMeta } = require('../../utils/pagination');
const { rethrowFieldTrainingReadError } = require('./fieldTraining.service.shared');
function buildAdminWhere(query) {
  const where = {};
  if (query.status) where.status = query.status;
  if (query.training_mode) where.training_mode = query.training_mode;
  if (query.specialty_id) where.specialty_id = query.specialty_id;
  if (query.search) {
    const s = query.search.trim();
    if (s) {
      where.OR = [
        { title: { contains: s, mode: 'insensitive' } },
        { organization_name: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
        { location: { contains: s, mode: 'insensitive' } },
        { specialties: { name_ar: { contains: s, mode: 'insensitive' } } },
        { specialties: { name_en: { contains: s, mode: 'insensitive' } } },
      ];
    }
  }
  return where;
}

async function assertActiveInstructorUser(userId) {
  if (!userId) return null;
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { id: true, status: true },
  });
  if (!user || user.status !== 'active') {
    throw new ApiError(400, 'المدرب المحدد غير متاح', null, 'FIELD_TRAINING_INVALID_INSTRUCTOR');
  }
  const instructorRole = await prisma.roles.findFirst({ where: { code: 'instructor' } });
  if (!instructorRole) {
    throw new ApiError(400, 'المستخدم المحدد ليس مدربًا', null, 'FIELD_TRAINING_INVALID_INSTRUCTOR');
  }
  const link = await prisma.user_roles.findFirst({
    where: { user_id: userId, role_id: instructorRole.id },
    select: { id: true },
  });
  if (!link) {
    throw new ApiError(400, 'المستخدم المحدد ليس مدربًا', null, 'FIELD_TRAINING_INVALID_INSTRUCTOR');
  }
  return userId;
}

function normalizeHostOrganization(raw) {
  if (raw == null || typeof raw !== 'object') return null;
  const department = String(raw.department || raw.organization_department || '').trim();
  const email = String(raw.email || raw.organization_email || '').trim();
  const phone = String(raw.phone || raw.organization_phone || '').trim();
  const fax = String(raw.fax || raw.organization_fax || '').trim();
  const address = String(raw.address || raw.organization_address || '').trim();
  const contactPerson = String(
    raw.contact_person || raw.contactPerson || raw.contact_name || ''
  ).trim();
  const fieldSupervisor = String(raw.field_supervisor_name || raw.fieldSupervisorName || '').trim();
  const semester = String(raw.semester || '').trim();
  const academicYear = String(raw.academic_year || raw.academicYear || '').trim();
  const hoursMode = String(raw.trainingHoursDisplayMode || raw.training_hours_display_mode || '').trim();
  const expectedTrainingDaysRaw = raw.expectedTrainingDays ?? raw.expected_training_days;
  const expectedTrainingDays =
    expectedTrainingDaysRaw == null || expectedTrainingDaysRaw === ''
      ? null
      : Number(expectedTrainingDaysRaw);
  if (
    !department &&
    !email &&
    !phone &&
    !fax &&
    !address &&
    !contactPerson &&
    !fieldSupervisor &&
    !semester &&
    !academicYear &&
    !hoursMode &&
    !(Number.isInteger(expectedTrainingDays) && expectedTrainingDays > 0)
  ) {
    return null;
  }
  return {
    department: department || null,
    email: email || null,
    phone: phone || null,
    fax: fax || null,
    address: address || null,
    contact_person: contactPerson || null,
    field_supervisor_name: fieldSupervisor || null,
    semester: semester || null,
    academic_year: academicYear || null,
    trainingHoursDisplayMode: hoursMode || null,
    expectedTrainingDays:
      Number.isInteger(expectedTrainingDays) && expectedTrainingDays > 0 ? expectedTrainingDays : null,
  };
}

async function mapBodyToCreateData(body) {
  const specialty = await assertActiveSpecialty(body.specialty_id, {
    requiredMessage: 'يرجى اختيار المسار التدريبي الرئيسي.',
    invalidMessage: 'المسار التدريبي المحدد غير متاح.',
  });
  await ftEligibility.validateEligibilityRows(body.eligibility);
  const assignedInstructorId = body.assigned_instructor_id
    ? await assertActiveInstructorUser(body.assigned_instructor_id)
    : null;
  return {
    title: body.title.trim(),
    specialty_id: specialty.id,
    university_id: null,
    assigned_instructor_id: assignedInstructorId,
    organization_name: body.organization_name?.trim() || null,
    host_organization: normalizeHostOrganization(body.host_organization),
    location: body.location.trim(),
    training_mode: body.training_mode,
    short_description: body.short_description ?? null,
    description: body.description ?? null,
    requirements: body.requirements ?? null,
    benefits: body.benefits ?? null,
    seats_limit: body.seats_limit ?? null,
    required_training_hours: body.required_training_hours ?? null,
    start_date: repo.toDateOnly(body.start_date),
    end_date: repo.toDateOnly(body.end_date),
    application_deadline: repo.toDateOnly(body.application_deadline),
    requires_pre_assessment: body.requires_pre_assessment ?? true,
    requires_post_assessment: body.requires_post_assessment ?? true,
    requires_final_task: body.requires_final_task ?? true,
    minimum_attendance_percentage: body.minimum_attendance_percentage ?? null,
    minimum_post_assessment_score: body.minimum_post_assessment_score ?? null,
    completion_rules: defaultCompletionRulesForNewOpportunity(body.completion_rules),
    status: 'draft',
  };
}

async function mapBodyToUpdateData(body) {
  const data = {};
  if (body.title != null) data.title = body.title.trim();
  if (body.specialty_id != null) {
    const specialty = await assertActiveSpecialty(body.specialty_id, {
      requiredMessage: 'يرجى اختيار المسار التدريبي الرئيسي.',
      invalidMessage: 'المسار التدريبي المحدد غير متاح.',
    });
    data.specialty_id = specialty.id;
  }
  if (body.assigned_instructor_id !== undefined) {
    data.assigned_instructor_id = body.assigned_instructor_id
      ? await assertActiveInstructorUser(body.assigned_instructor_id)
      : null;
  }
  if (body.organization_name !== undefined) {
    data.organization_name = body.organization_name?.trim() || null;
  }
  if (body.host_organization !== undefined) {
    data.host_organization = normalizeHostOrganization(body.host_organization);
  }
  if (body.location != null) data.location = body.location.trim();
  if (body.training_mode != null) data.training_mode = body.training_mode;
  if (body.short_description !== undefined) data.short_description = body.short_description;
  if (body.description !== undefined) data.description = body.description;
  if (body.requirements !== undefined) data.requirements = body.requirements;
  if (body.benefits !== undefined) data.benefits = body.benefits;
  if (body.seats_limit !== undefined) data.seats_limit = body.seats_limit;
  if (body.required_training_hours !== undefined) {
    data.required_training_hours = body.required_training_hours;
  }
  if (body.start_date !== undefined) data.start_date = repo.toDateOnly(body.start_date);
  if (body.end_date !== undefined) data.end_date = repo.toDateOnly(body.end_date);
  if (body.application_deadline !== undefined) {
    data.application_deadline = repo.toDateOnly(body.application_deadline);
  }
  if (body.requires_pre_assessment !== undefined) {
    data.requires_pre_assessment = body.requires_pre_assessment;
  }
  if (body.requires_post_assessment !== undefined) {
    data.requires_post_assessment = body.requires_post_assessment;
  }
  if (body.requires_final_task !== undefined) data.requires_final_task = body.requires_final_task;
  if (body.minimum_attendance_percentage !== undefined) {
    data.minimum_attendance_percentage = body.minimum_attendance_percentage;
  }
  if (body.minimum_post_assessment_score !== undefined) {
    data.minimum_post_assessment_score = body.minimum_post_assessment_score;
  }
  if (body.completion_rules !== undefined) data.completion_rules = body.completion_rules;
  return data;
}

async function listAdminOpportunities(query, user) {
  const scopedQuery = scopeAdminListQuery(user, query);
  const page = scopedQuery.page;
  const page_size = scopedQuery.page_size;
  const skip = (page - 1) * page_size;
  const scopeWhere = manageOpportunityListWhere(user);
  const baseWhere = buildAdminWhere(scopedQuery);
  const where =
    Object.keys(scopeWhere).length && Object.keys(baseWhere).length
      ? { AND: [baseWhere, scopeWhere] }
      : { ...baseWhere, ...scopeWhere };
  try {
    const { opportunities, total } = await repo.findManyAdmin({
      where,
      skip,
      take: page_size,
    });
  const opportunityIds = opportunities.map((row) => row.id);
  const instructorIds = [
    ...new Set(opportunities.map((row) => row.assigned_instructor_id).filter(Boolean)),
  ];
  const [eligibilityCounts, eligibilitySummaries, applicationCounts, instructors, opsStats] =
    await Promise.all([
      ftEligibility.countActiveByOpportunityIds(opportunityIds),
      ftEligibility.summarizeEligibilityByOpportunityIds(opportunityIds),
      repo.aggregateApplicationCountsForOpportunities(opportunityIds, {
        studentUniversityId: user?.universityId && !isSystemWideAdmin(user) ? user.universityId : undefined,
      }),
      instructorIds.length ? repo.findUsersByIds(instructorIds) : Promise.resolve([]),
      repo.aggregateInstructorListStats(opportunityIds),
    ]);
  const instructorById = Object.fromEntries(instructors.map((instructor) => [instructor.id, instructor]));

  return {
    opportunities: opportunities.map((row) => {
      const base = attachListDisplayMeta(repo.mapOpportunityRow(row, { compact: true }), {
        eligibilityCounts,
        eligibilitySummaries,
        applicationCounts: applicationCounts[row.id] ?? { by_university: [], by_university_specialty: {}, total: 0 },
        instructor: row.assigned_instructor_id
          ? instructorById[row.assigned_instructor_id] ?? null
          : null,
      });
      const stats = opsStats[row.id] ?? {};
      return {
        ...base,
        participants_count: stats.participants_count ?? 0,
        sessions_count: stats.sessions_count ?? 0,
        pending_submissions_count: stats.pending_submissions_count ?? 0,
        average_attendance: stats.average_attendance ?? null,
        next_session: stats.next_session ?? null,
        eligible_count: stats.eligible_count ?? 0,
        at_risk_count: stats.at_risk_count ?? 0,
      };
    }),
    meta: buildListMeta(total, page, page_size),
  };
  } catch (err) {
    rethrowFieldTrainingReadError(err);
  }
}

function attachListDisplayMeta(
  opportunity,
  { eligibilityCounts = {}, eligibilitySummaries = {}, applicationCounts = null, instructor = null } = {}
) {
  const summary = eligibilitySummaries[opportunity.id] ?? {
    beneficiary_university_count: 0,
    eligible_specialty_count: 0,
  };
  const activeEligibilityCount = eligibilityCounts[opportunity.id] ?? 0;
  return {
    ...opportunity,
    active_eligibility_count: activeEligibilityCount,
    beneficiary_university_count: summary.beneficiary_university_count,
    eligible_specialty_count: summary.eligible_specialty_count,
    applications_by_university: applicationCounts?.by_university ?? [],
    needs_eligibility_setup: activeEligibilityCount < 1,
    eligibility_setup_message:
      activeEligibilityCount < 1 ? ftEligibility.ELIGIBILITY_SETUP_MSG : null,
    assigned_instructor: instructor
      ? { id: instructor.id, full_name: instructor.full_name, email: instructor.email }
      : null,
  };
}

function attachEligibilityMeta(opportunity, eligibilityCounts = {}) {
  const activeEligibilityCount = eligibilityCounts[opportunity.id] ?? 0;
  return {
    ...opportunity,
    active_eligibility_count: activeEligibilityCount,
    needs_eligibility_setup: activeEligibilityCount < 1,
    eligibility_setup_message:
      activeEligibilityCount < 1 ? ftEligibility.ELIGIBILITY_SETUP_MSG : null,
  };
}

async function getAdminStats(query, user) {
  const scopedQuery = scopeAdminListQuery(user, query);
  const scopeWhere = manageOpportunityListWhere(user);
  const filters = { ...scopedQuery };
  if (scopeWhere.assigned_instructor_id) {
    filters.assigned_instructor_id = scopeWhere.assigned_instructor_id;
  }
  const stats = await repo.getAdminAggregateStats(filters);
  return { stats };
}

async function getAdminOpportunityById(id, user) {
  try {
    const row = await repo.findById(id);
    if (!row) throw new ApiError(404, 'Opportunity not found');
    await assertAdminOpportunityAccess(user, row);

    const studentUniversityId =
      user?.universityId && !isSystemWideAdmin(user) ? user.universityId : undefined;
    const eligibility = await ftEligibility.findActiveByOpportunityId(id);
    const applicationCounts = await repo.aggregateApplicationCounts(id, { studentUniversityId });
    const opportunity = attachListDisplayMeta(repo.mapOpportunityRow(row), {
      eligibilityCounts: { [id]: eligibility.length },
      eligibilitySummaries: {
        [id]: {
          beneficiary_university_count: new Set(eligibility.map((row) => row.university_id)).size,
          eligible_specialty_count: eligibility.length,
        },
      },
      applicationCounts,
    });
    opportunity.eligibility = eligibility;
    opportunity.eligibility_grouped = ftEligibility.groupEligibilityByUniversity(
      eligibility,
      applicationCounts.by_university_specialty
    );
    if (row.assigned_instructor_id) {
      const [instructor] = await repo.findUsersByIds([row.assigned_instructor_id]);
      opportunity.assigned_instructor = instructor
        ? { id: instructor.id, full_name: instructor.full_name, email: instructor.email }
        : null;
    } else {
      opportunity.assigned_instructor = null;
    }

    return { opportunity };
  } catch (err) {
    rethrowFieldTrainingReadError(err);
  }
}

async function createAdminOpportunity(body, userId, user) {
  const slug = await uniqueSlugFromTitle(body.title, (s) => repo.slugExists(s));
  const createData = {
    ...(await mapBodyToCreateData(body)),
    slug,
    created_by_id: userId,
  };
  const eligibilityRows = await ftEligibility.validateEligibilityRows(body.eligibility);

  const opportunity = await prisma.$transaction(async (tx) => {
    const created = await tx.field_training_opportunities.create({
      data: createData,
      include: repo.opportunityInclude,
    });
    await ftEligibility.syncOpportunityEligibility(created.id, eligibilityRows, tx);
    return created;
  });

  await recordAudit({
    userId,
    actionType: 'FIELD_TRAINING_OPPORTUNITY_CREATED',
    entityType: 'field_training_opportunity',
    entityId: opportunity.id,
    newValues: { title: opportunity.title, status: opportunity.status },
  });
  if (opportunity.assigned_instructor_id) {
    await ftNotify.notifyInstructorAssigned({
      instructorId: opportunity.assigned_instructor_id,
      opportunityId: opportunity.id,
      opportunityTitle: opportunity.title,
    });
  }
  const mapped = repo.mapOpportunityRow(opportunity);
  mapped.eligibility = await ftEligibility.findActiveByOpportunityId(opportunity.id);
  try {
    const standardizedPost = require('./fieldTraining.standardizedPostAssessment');
    await standardizedPost.ensureStandardizedPostAssessmentForOpportunity(opportunity, {
      notify: ['published', 'in_progress'].includes(opportunity.status),
    });
  } catch (err) {
    console.error('Failed to attach standardized post-assessment', err);
  }
  return { opportunity: mapped };
}

async function updateAdminOpportunity(id, body, userId, user) {
  const existing = await repo.findById(id);
  if (!existing) throw new ApiError(404, 'Opportunity not found');
  await assertAdminOpportunityAccess(user, existing);

  const data = await mapBodyToUpdateData(body);
  if (data.title && data.title !== existing.title) {
    data.slug = await uniqueSlugFromTitle(data.title, (s) => repo.slugExists(s, id));
  }

  const eligibilityRows = body.eligibility
    ? await ftEligibility.validateEligibilityRows(body.eligibility)
    : null;

  const opportunity = await prisma.$transaction(async (tx) => {
    const updated = await tx.field_training_opportunities.update({
      where: { id },
      data,
      include: repo.opportunityInclude,
    });
    if (eligibilityRows) {
      await ftEligibility.syncOpportunityEligibility(id, eligibilityRows, tx);
    }
    return updated;
  });

  await recordAudit({
    userId,
    actionType: 'FIELD_TRAINING_OPPORTUNITY_UPDATED',
    entityType: 'field_training_opportunity',
    entityId: id,
    oldValues: { title: existing.title },
    newValues: data,
  });
  const policyKeys = [
    'required_training_hours',
    'minimum_attendance_percentage',
    'minimum_post_assessment_score',
    'requires_pre_assessment',
    'requires_post_assessment',
    'requires_final_task',
    'completion_rules',
  ];
  const policyValue = (v) => (v != null && typeof v === 'object' && typeof v.toNumber === 'function' ? v.toNumber() : v ?? null);
  const changedPolicyKeys = policyKeys.filter(
    (k) =>
      data[k] !== undefined && JSON.stringify(policyValue(data[k])) !== JSON.stringify(policyValue(existing[k]))
  );
  if (changedPolicyKeys.length) {
    await recordAudit({
      userId,
      actionType: 'FIELD_TRAINING_QUALIFICATION_POLICY_UPDATED',
      entityType: 'field_training_opportunity',
      entityId: id,
      oldValues: Object.fromEntries(changedPolicyKeys.map((k) => [k, policyValue(existing[k])])),
      newValues: {
        opportunityId: id,
        ...Object.fromEntries(changedPolicyKeys.map((k) => [k, policyValue(data[k])])),
      },
    });
  }
  if (
    data.assigned_instructor_id &&
    String(data.assigned_instructor_id) !== String(existing.assigned_instructor_id || '')
  ) {
    await ftNotify.notifyInstructorAssigned({
      instructorId: data.assigned_instructor_id,
      opportunityId: id,
      opportunityTitle: opportunity.title,
    });
  }
  const mapped = repo.mapOpportunityRow(opportunity);
  mapped.eligibility = await ftEligibility.findActiveByOpportunityId(id);

  if (data.required_training_hours !== undefined) {
    const participants = await repo.findActiveParticipants(id);
    await Promise.all(participants.map((p) => workflow.persistEligibility(p.id)));
  }

  return { opportunity: mapped };
}

async function publishOpportunity(id, userId, user) {
  const existing = await repo.findById(id);
  if (!existing) throw new ApiError(404, 'Opportunity not found');
  await assertAdminOpportunityAccess(user, existing);
  const activeEligibilityCount = await ftEligibility.countActiveEligibility(id);
  assertPublishReady(existing, { activeEligibilityCount });
  const opportunity = await repo.updateOpportunity(id, {
    status: 'published',
    published_at: new Date(),
  });
  await recordAudit({
    userId,
    actionType: 'FIELD_TRAINING_OPPORTUNITY_PUBLISHED',
    entityType: 'field_training_opportunity',
    entityId: id,
    newValues: { status: 'published' },
  });
  try {
    const standardizedPost = require('./fieldTraining.standardizedPostAssessment');
    await standardizedPost.ensureStandardizedPostAssessmentForOpportunity(opportunity, {
      notify: true,
    });
  } catch (err) {
    console.error('Failed to attach standardized post-assessment on publish', err);
  }
  return { opportunity: repo.mapOpportunityRow(opportunity) };
}

async function archiveOpportunity(id, userId, user) {
  const existing = await repo.findById(id);
  if (!existing) throw new ApiError(404, 'Opportunity not found');
  await assertAdminOpportunityAccess(user, existing);
  const opportunity = await repo.updateOpportunity(id, { status: 'archived' });
  await recordAudit({
    userId,
    actionType: 'FIELD_TRAINING_OPPORTUNITY_ARCHIVED',
    entityType: 'field_training_opportunity',
    entityId: id,
    newValues: { status: 'archived' },
  });
  return { opportunity: repo.mapOpportunityRow(opportunity) };
}
module.exports = {
  listAdminOpportunities,
  getAdminStats,
  getAdminOpportunityById,
  createAdminOpportunity,
  updateAdminOpportunity,
  publishOpportunity,
  archiveOpportunity,
};
