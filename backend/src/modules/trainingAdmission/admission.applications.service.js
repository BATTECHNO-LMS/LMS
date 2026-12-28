'use strict';

const crypto = require('crypto');
const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { assertTransition, TRANSITIONS } = require('./admission.status');
const { nextApplicationReference } = require('./admission.reference');
const { assertCampaignOpen } = require('./admission.campaigns.service');
const seats = require('./admission.seats');
const v = require('./admission.validation');

const SEAT_RELEASING = ['WAITING_FOR_SCHEDULE', 'WAITLISTED', 'WITHDRAWN', 'CANCELLED', 'REJECTED'];
const CLOSED = ['REJECTED', 'WITHDRAWN', 'CANCELLED'];

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function publicApplicationView(app) {
  if (!app) return null;
  return {
    id: app.id,
    referenceCode: app.reference_code,
    status: app.status,
    category: app.category,
    campaignId: app.campaign_id,
    pathwayId: app.pathway_id,
    fullNameAr: app.full_name_ar,
    email: app.email,
    phone: app.phone,
    universityLabel: app.university_label,
    facultyLabel: app.faculty_label,
    majorLabel: app.major_label,
    schoolLabel: app.school_label_suggested,
    requiredHours: app.required_hours,
    deliveryMode: app.delivery_mode,
    preferredStartDate: app.preferred_start_date,
    submittedAt: app.submitted_at,
    consentRequired: app.consent_required,
    consentVerified: app.consent_verified,
  };
}

function adminView(app) {
  const { tracking_token_hash: _hash, idempotency_key: _key, ...rest } = app;
  return { ...rest, allowed_transitions: (TRANSITIONS[app.status] || []).filter((s) => s !== 'SCHEDULE_PROPOSED') };
}

function duplicateError() {
  return new ApiError(
    409,
    'An application for this campaign and category already exists for this email',
    null,
    'ADMISSION_DUPLICATE'
  );
}

async function submitApplication(raw) {
  const body = v.parse(v.submitSchema, raw);
  const campaign = await assertCampaignOpen(body.campaignId);
  if (!campaign.categories.includes(body.category)) {
    throw new ApiError(400, 'Category not supported by this campaign');
  }
  if (campaign.delivery_modes?.length && !campaign.delivery_modes.includes(body.deliveryMode)) {
    throw new ApiError(400, 'Delivery mode not supported by this campaign');
  }
  if (body.consentRequired && !body.consentAccepted) {
    throw new ApiError(400, 'Required consent missing', null, 'ADMISSION_CONSENT_REQUIRED');
  }
  if (body.pathwayId) {
    const pathway = await prisma.admission_pathways.findUnique({ where: { id: body.pathwayId } });
    if (
      !pathway?.is_active ||
      (pathway.campaign_id && pathway.campaign_id !== campaign.id) ||
      (pathway.categories.length && !pathway.categories.includes(body.category))
    ) {
      throw new ApiError(400, 'Pathway is not available for this application');
    }
  }
  if (body.schoolId) {
    const school = await prisma.admission_schools.findUnique({ where: { id: body.schoolId } });
    if (!school?.is_active || !school.is_verified) throw new ApiError(400, 'School is not available');
  }
  if (body.universityId) {
    const university = await prisma.universities.findUnique({ where: { id: body.universityId }, select: { id: true } });
    if (!university) throw new ApiError(400, 'University not found');
  }

  if (body.idempotencyKey) {
    const existing = await prisma.admission_applications.findUnique({ where: { idempotency_key: body.idempotencyKey } });
    if (existing) {
      if (existing.email !== body.email || existing.campaign_id !== campaign.id || existing.category !== body.category) {
        throw duplicateError();
      }
      return { application: publicApplicationView(existing), trackingToken: null, replayed: true };
    }
  }

  const trackingToken = crypto.randomBytes(24).toString('hex');
  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      const reference = await nextApplicationReference(tx);
      if (campaign.capacity_limit) {
        const active = await tx.admission_applications.count({
          where: { campaign_id: campaign.id, status: { notIn: CLOSED } },
        });
        if (active >= campaign.capacity_limit) {
          throw new ApiError(400, 'Campaign capacity has been reached', null, 'ADMISSION_CAMPAIGN_CLOSED');
        }
      }
      const app = await tx.admission_applications.create({
        data: {
          reference_code: reference,
          campaign_id: campaign.id,
          pathway_id: body.pathwayId,
          category: body.category,
          status: 'SUBMITTED',
          full_name_ar: body.fullNameAr,
          full_name_en: body.fullNameEn,
          email: body.email,
          phone: body.phone,
          alt_phone: body.altPhone,
          governorate: body.governorate,
          city: body.city,
          university_label: body.universityLabel,
          university_id: body.universityId,
          faculty_label: body.facultyLabel,
          major_label: body.majorLabel,
          academic_year: body.academicYear,
          university_student_no: body.universityStudentNo,
          school_id: body.schoolId,
          school_label_suggested: body.schoolLabelSuggested,
          btec_grade: body.btecGrade,
          required_hours: body.requiredHours,
          preferred_start_date: body.preferredStartDate,
          earliest_start_date: body.earliestStartDate,
          latest_start_date: body.latestStartDate,
          delivery_mode: body.deliveryMode,
          availability_json: body.availability,
          hard_constraints_json: body.hardConstraints || undefined,
          soft_preferences_json: body.softPreferences || undefined,
          guardian_name: body.guardianName,
          guardian_phone: body.guardianPhone,
          consent_required: Boolean(body.consentRequired),
          consent_verified: Boolean(body.consentAccepted && body.consentRequired),
          tracking_token_hash: hashToken(trackingToken),
          tracking_token_expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          idempotency_key: body.idempotencyKey,
        },
      });
      await tx.admission_application_events.create({
        data: { application_id: app.id, from_status: null, to_status: 'SUBMITTED', reason: 'public_submit' },
      });
      return app;
    });
  } catch (err) {
    if (err?.code === 'P2002') throw duplicateError();
    throw err;
  }
  return { application: publicApplicationView(result), trackingToken, replayed: false };
}

async function trackApplication({ referenceCode, token }) {
  const forbidden = new ApiError(403, 'Verification required', null, 'ADMISSION_TRACK_FORBIDDEN');
  if (typeof referenceCode !== 'string' || typeof token !== 'string' || !token) throw forbidden;
  const app = await prisma.admission_applications.findUnique({ where: { reference_code: referenceCode.trim() } });
  const tokenOk =
    app?.tracking_token_hash &&
    app.tracking_token_expires &&
    app.tracking_token_expires > new Date() &&
    hashToken(token) === app.tracking_token_hash;
  if (!tokenOk) throw forbidden;
  return { ...publicApplicationView(app), availability: app.availability_json };
}

async function transitionApplication(applicationId, toStatus, { actorUserId, reason } = {}) {
  v.parseId(applicationId);
  await seats.expireReservations();
  const updated = await prisma.$transaction(async (tx) => {
    const app = await seats.lockApplication(tx, applicationId);
    if (!app) throw new ApiError(404, 'Application not found');
    assertTransition(app.status, toStatus);
    if (toStatus === 'SCHEDULE_PROPOSED') {
      throw new ApiError(400, 'Use the scheduling workflow to propose a schedule', null, 'ADMISSION_INVALID_TRANSITION');
    }
    if (toStatus === 'CONFIRMED' && !(await seats.confirmSeat(tx, applicationId))) {
      throw new ApiError(409, 'No active seat reservation', null, 'ADMISSION_RESERVATION_EXPIRED');
    }
    if (SEAT_RELEASING.includes(toStatus)) await seats.releaseSeats(tx, applicationId);
    if (toStatus === 'WAITLISTED') {
      await tx.admission_waitlist_entries.upsert({
        where: { application_id: applicationId },
        create: { application_id: applicationId, pathway_id: app.pathway_id, reason: reason || null, priority: 0 },
        update: { status: 'waiting', reason: reason || null, updated_at: new Date() },
      });
    } else if (app.status === 'WAITLISTED') {
      await tx.admission_waitlist_entries.updateMany({
        where: { application_id: applicationId },
        data: { status: CLOSED.includes(toStatus) ? 'cancelled' : 'accepted', updated_at: new Date() },
      });
    }
    return seats.setStatus(tx, app, toStatus, { actorUserId, reason });
  });
  return adminView(updated);
}

async function listApplicationsAdmin(rawQuery = {}) {
  const query = v.parse(v.listSchema, rawQuery);
  await seats.expireReservations();
  const { page, pageSize } = query;
  const where = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.campaignId ? { campaign_id: query.campaignId } : {}),
    ...(query.pathwayId ? { pathway_id: query.pathwayId } : {}),
    ...(query.q
      ? {
          OR: ['full_name_ar', 'email', 'reference_code', 'university_label', 'school_label_suggested'].map((field) => ({
            [field]: { contains: query.q, mode: 'insensitive' },
          })),
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.admission_applications.count({ where }),
    prisma.admission_applications.findMany({
      where,
      orderBy: { submitted_at: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        campaign: { select: { id: true, name_ar: true, name_en: true, code: true } },
        pathway: { select: { id: true, name_ar: true, name_en: true, code: true } },
      },
    }),
  ]);
  return { total, page, pageSize, rows: rows.map(adminView) };
}

async function getApplicationAdmin(id) {
  const app = await prisma.admission_applications.findUnique({
    where: { id: v.parseId(id) },
    include: {
      campaign: true,
      pathway: true,
      school: true,
      status_history: { orderBy: { created_at: 'asc' } },
      assignments: { include: { group: true } },
      reservations: true,
      waitlist_entries: true,
      reschedule_requests: { orderBy: { created_at: 'desc' } },
    },
  });
  if (!app) throw new ApiError(404, 'Application not found');
  return adminView(app);
}

async function overviewMetrics() {
  await seats.expireReservations();
  const [byStatusRows, byCategoryRows] = await Promise.all([
    prisma.admission_applications.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.admission_applications.groupBy({ by: ['category'], _count: { _all: true } }),
  ]);
  const byStatus = Object.fromEntries(byStatusRows.map((g) => [g.status, g._count._all]));
  const byCategory = Object.fromEntries(byCategoryRows.map((g) => [g.category, g._count._all]));
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  return { total, byStatus, byCategory };
}

/** Applications belong to the linked user, or to the account whose verified email matches. */
async function ownershipWhere(userId) {
  if (!userId) return null;
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { email: true, email_verified_at: true },
  });
  if (!user) return null;
  const OR = [{ linked_user_id: userId }];
  if (user.email && user.email_verified_at) {
    OR.push({ linked_user_id: null, email: String(user.email).trim().toLowerCase() });
  }
  return { OR };
}

async function listMineForUser({ userId }) {
  const where = await ownershipWhere(userId);
  if (!where) return [];
  await seats.expireReservations();
  const rows = await prisma.admission_applications.findMany({
    where,
    orderBy: { submitted_at: 'desc' },
    include: {
      pathway: { select: { id: true, name_ar: true, name_en: true, code: true } },
      assignments: {
        where: { status: { in: ['proposed', 'confirmed'] } },
        include: {
          group: {
            select: {
              id: true,
              code: true,
              name_ar: true,
              name_en: true,
              delivery_mode: true,
              starts_on: true,
              ends_on: true,
              weekly_schedule: true,
              required_hours: true,
              room: { select: { name_ar: true, name_en: true, location_ar: true, location_en: true } },
              sessions: {
                where: { status: 'scheduled' },
                select: { id: true, title_ar: true, title_en: true, starts_at: true, ends_at: true },
                orderBy: { starts_at: 'asc' },
                take: 12,
              },
            },
          },
        },
        orderBy: { created_at: 'desc' },
        take: 1,
      },
      reservations: {
        select: { status: true, holds_until: true },
        orderBy: { created_at: 'desc' },
        take: 1,
      },
    },
  });
  return rows.map((app) => ({
    ...publicApplicationView(app),
    pathway: app.pathway,
    assignment: app.assignments[0]
      ? {
          status: app.assignments[0].status,
          group: app.assignments[0].group,
          explanation_ar: app.assignments[0].explanation_ar,
          explanation_en: app.assignments[0].explanation_en,
        }
      : null,
    reservation: app.reservations[0] || null,
  }));
}

async function confirmProposedSchedule(applicationId, { actorUserId, accept = true } = {}) {
  v.parseId(applicationId);
  const where = await ownershipWhere(actorUserId);
  const owned = where && (await prisma.admission_applications.findFirst({ where: { id: applicationId, ...where } }));
  if (!owned) throw new ApiError(404, 'Application not found');
  await seats.expireReservations();
  const updated = await prisma.$transaction(async (tx) => {
    const app = await seats.lockApplication(tx, applicationId);
    if (!['SCHEDULE_PROPOSED', 'AWAITING_CONFIRMATION'].includes(app.status)) {
      throw new ApiError(400, 'No proposed schedule to confirm');
    }
    await tx.admission_applications.update({ where: { id: applicationId }, data: { linked_user_id: actorUserId } });
    if (!accept) {
      const assignment = await tx.admission_group_assignments.findFirst({
        where: { application_id: applicationId, status: 'proposed' },
      });
      await tx.admission_reschedule_requests.create({
        data: { application_id: applicationId, from_group_id: assignment?.group_id || null, reason: 'schedule_declined' },
      });
      await seats.releaseSeats(tx, applicationId);
      return seats.setStatus(tx, app, 'WAITING_FOR_SCHEDULE', { actorUserId, reason: 'schedule_declined' });
    }
    if (!(await seats.confirmSeat(tx, applicationId))) {
      throw new ApiError(409, 'Reservation expired', null, 'ADMISSION_RESERVATION_EXPIRED');
    }
    return seats.setStatus(tx, app, 'CONFIRMED', { actorUserId, reason: 'applicant_confirmed_schedule' });
  });
  return publicApplicationView(updated);
}

module.exports = {
  submitApplication,
  trackApplication,
  transitionApplication,
  listApplicationsAdmin,
  getApplicationAdmin,
  overviewMetrics,
  publicApplicationView,
  listMineForUser,
  confirmProposedSchedule,
};
