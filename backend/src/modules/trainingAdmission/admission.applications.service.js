'use strict';

const crypto = require('crypto');
const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { assertTransition } = require('./admission.status');
const { nextApplicationReference } = require('./admission.reference');
const { assertCampaignOpen } = require('./admission.campaigns.service');
const { createNotificationForUser } = require('../../shared/services/notification.service');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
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

async function submitApplication(body) {
  const campaign = await assertCampaignOpen(body.campaignId);
  if (!campaign.categories.includes(body.category)) {
    throw new ApiError(400, 'Category not supported by this campaign');
  }

  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').trim();
  const fullNameAr = String(body.fullNameAr || '').trim();
  if (!email || !phone || !fullNameAr) {
    throw new ApiError(400, 'Name, email, and phone are required');
  }
  if (!body.availability || typeof body.availability !== 'object') {
    throw new ApiError(400, 'Availability is required');
  }
  if (body.consentRequired && !body.consentAccepted) {
    throw new ApiError(400, 'Required consent missing', null, 'ADMISSION_CONSENT_REQUIRED');
  }

  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).slice(0, 80) : null;
  if (idempotencyKey) {
    const existing = await prisma.admission_applications.findUnique({ where: { idempotency_key: idempotencyKey } });
    if (existing) {
      return { application: publicApplicationView(existing), trackingToken: null, replayed: true };
    }
  }

  const trackingToken = crypto.randomBytes(24).toString('hex');
  const result = await prisma.$transaction(async (tx) => {
    const reference = await nextApplicationReference(tx);
    try {
      const app = await tx.admission_applications.create({
        data: {
          reference_code: reference,
          campaign_id: campaign.id,
          pathway_id: body.pathwayId || null,
          category: body.category,
          status: 'SUBMITTED',
          full_name_ar: fullNameAr,
          full_name_en: body.fullNameEn || null,
          email,
          phone,
          alt_phone: body.altPhone || null,
          governorate: body.governorate || null,
          city: body.city || null,
          university_label: body.universityLabel || null,
          university_id: body.universityId || null,
          faculty_label: body.facultyLabel || null,
          major_label: body.majorLabel || null,
          academic_year: body.academicYear || null,
          university_student_no: body.universityStudentNo || null,
          school_id: body.schoolId || null,
          school_label_suggested: body.schoolLabelSuggested || null,
          btec_grade: body.btecGrade || null,
          required_hours: body.requiredHours ?? null,
          preferred_start_date: body.preferredStartDate ? new Date(body.preferredStartDate) : null,
          earliest_start_date: body.earliestStartDate ? new Date(body.earliestStartDate) : null,
          latest_start_date: body.latestStartDate ? new Date(body.latestStartDate) : null,
          delivery_mode: body.deliveryMode || 'FACE_TO_FACE',
          availability_json: body.availability,
          hard_constraints_json: body.hardConstraints || null,
          soft_preferences_json: body.softPreferences || null,
          guardian_name: body.guardianName || null,
          guardian_phone: body.guardianPhone || null,
          consent_required: Boolean(body.consentRequired),
          consent_verified: Boolean(body.consentAccepted && body.consentRequired),
          tracking_token_hash: hashToken(trackingToken),
          tracking_token_expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          idempotency_key: idempotencyKey,
        },
      });
      await tx.admission_application_events.create({
        data: {
          application_id: app.id,
          from_status: null,
          to_status: 'SUBMITTED',
          reason: 'public_submit',
        },
      });
      return app;
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new ApiError(
          409,
          'An application for this campaign and category already exists for this email',
          null,
          'ADMISSION_DUPLICATE'
        );
      }
      throw err;
    }
  });

  // Best-effort staff ping (ignore failures)
  try {
    // no global staff list here — left to notification rules later
  } catch {
    /* ignore */
  }

  return { application: publicApplicationView(result), trackingToken, replayed: false };
}

async function trackApplication({ referenceCode, token, email }) {
  const app = await prisma.admission_applications.findUnique({
    where: { reference_code: String(referenceCode || '').trim() },
  });
  if (!app) throw new ApiError(404, 'Application not found');

  const tokenOk =
    token &&
    app.tracking_token_hash &&
    app.tracking_token_expires &&
    app.tracking_token_expires > new Date() &&
    hashToken(token) === app.tracking_token_hash;
  const emailOk = email && String(email).trim().toLowerCase() === app.email;
  if (!tokenOk && !emailOk) {
    throw new ApiError(403, 'Verification required', null, 'ADMISSION_TRACK_FORBIDDEN');
  }

  return {
    ...publicApplicationView(app),
    availability: app.availability_json,
  };
}

async function transitionApplication(applicationId, toStatus, { actorUserId, reason } = {}) {
  return prisma.$transaction(async (tx) => {
    const app = await tx.admission_applications.findUnique({ where: { id: applicationId } });
    if (!app) throw new ApiError(404, 'Application not found');
    assertTransition(app.status, toStatus);
    const updated = await tx.admission_applications.update({
      where: { id: applicationId },
      data: { status: toStatus, updated_at: new Date() },
    });
    await tx.admission_application_events.create({
      data: {
        application_id: applicationId,
        from_status: app.status,
        to_status: toStatus,
        actor_user_id: actorUserId || null,
        reason: reason || null,
      },
    });
    return updated;
  });
}

async function listApplicationsAdmin(query = {}) {
  const page = Math.max(1, Number(query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize || 20)));
  const where = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.campaignId ? { campaign_id: query.campaignId } : {}),
    ...(query.pathwayId ? { pathway_id: query.pathwayId } : {}),
    ...(query.q
      ? {
          OR: [
            { full_name_ar: { contains: query.q, mode: 'insensitive' } },
            { email: { contains: query.q, mode: 'insensitive' } },
            { reference_code: { contains: query.q, mode: 'insensitive' } },
            { university_label: { contains: query.q, mode: 'insensitive' } },
            { school_label_suggested: { contains: query.q, mode: 'insensitive' } },
          ],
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
  return { total, page, pageSize, rows };
}

async function getApplicationAdmin(id) {
  const app = await prisma.admission_applications.findUnique({
    where: { id },
    include: {
      campaign: true,
      pathway: true,
      school: true,
      status_history: { orderBy: { created_at: 'asc' } },
      assignments: { include: { group: true } },
      reservations: true,
      waitlist_entries: true,
    },
  });
  if (!app) throw new ApiError(404, 'Application not found');
  return app;
}

async function overviewMetrics() {
  const groups = await prisma.admission_applications.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  const byStatus = Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  return { total, byStatus };
}

async function listMineForUser({ userId, email }) {
  const where = {
    OR: [
      ...(userId ? [{ user_id: userId }] : []),
      ...(email ? [{ email: String(email).trim().toLowerCase() }] : []),
    ],
  };
  if (!where.OR.length) return [];
  const rows = await prisma.admission_applications.findMany({
    where,
    orderBy: { submitted_at: 'desc' },
    include: {
      pathway: { select: { id: true, name_ar: true, name_en: true, code: true } },
      assignments: {
        include: {
          group: {
            include: {
              room: true,
              trainer_profile: true,
              sessions: { orderBy: { starts_at: 'asc' }, take: 12 },
            },
          },
        },
        orderBy: { created_at: 'desc' },
        take: 1,
      },
      reservations: { orderBy: { created_at: 'desc' }, take: 1 },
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
  const app = await prisma.admission_applications.findUnique({ where: { id: applicationId } });
  if (!app) throw new ApiError(404, 'Application not found');
  if (!['SCHEDULE_PROPOSED', 'AWAITING_CONFIRMATION'].includes(app.status)) {
    throw new ApiError(400, 'No proposed schedule to confirm');
  }
  if (!accept) {
    return transitionApplication(applicationId, 'WAITING_FOR_SCHEDULE', {
      actorUserId,
      reason: 'schedule_declined',
    });
  }
  return prisma.$transaction(async (tx) => {
    const reservation = await tx.admission_seat_reservations.findFirst({
      where: { application_id: applicationId, status: 'held' },
      orderBy: { created_at: 'desc' },
    });
    if (reservation?.holds_until && new Date(reservation.holds_until) < new Date()) {
      await tx.admission_seat_reservations.update({
        where: { id: reservation.id },
        data: { status: 'expired', updated_at: new Date() },
      });
      if (reservation.group_id) {
        await tx.admission_training_groups.update({
          where: { id: reservation.group_id },
          data: { reserved_seats: { decrement: 1 }, updated_at: new Date() },
        });
      }
      throw new ApiError(409, 'Reservation expired', null, 'ADMISSION_RESERVATION_EXPIRED');
    }
    if (reservation) {
      await tx.admission_seat_reservations.update({
        where: { id: reservation.id },
        data: { status: 'confirmed', updated_at: new Date() },
      });
      await tx.admission_training_groups.update({
        where: { id: reservation.group_id },
        data: {
          reserved_seats: { decrement: 1 },
          confirmed_seats: { increment: 1 },
          updated_at: new Date(),
        },
      });
    }
    await tx.admission_group_assignments.updateMany({
      where: { application_id: applicationId, status: 'proposed' },
      data: { status: 'confirmed', updated_at: new Date() },
    });
    const from = app.status;
    assertTransition(from, 'CONFIRMED');
    const updated = await tx.admission_applications.update({
      where: { id: applicationId },
      data: { status: 'CONFIRMED', updated_at: new Date() },
    });
    await tx.admission_application_events.create({
      data: {
        application_id: applicationId,
        from_status: from,
        to_status: 'CONFIRMED',
        actor_user_id: actorUserId || null,
        reason: 'applicant_confirmed_schedule',
      },
    });
    return updated;
  });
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
