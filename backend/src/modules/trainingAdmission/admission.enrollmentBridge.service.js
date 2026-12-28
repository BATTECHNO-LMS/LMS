'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');

/**
 * Bridge confirmed admission applications into existing Field Training enrollment
 * without inventing a second enrollment system.
 *
 * University FT: requires a verified user_id and an existing opportunity application path.
 * BTEC: keeps school linkage on admission records; does not invent university tenants.
 */
async function linkConfirmedApplicationToEnrollment(applicationId, { actorUserId } = {}) {
  const app = await prisma.admission_applications.findUnique({
    where: { id: applicationId },
    include: {
      assignments: {
        where: { status: { in: ['proposed', 'confirmed'] } },
        include: { group: true },
        orderBy: { created_at: 'desc' },
        take: 1,
      },
    },
  });
  if (!app) throw new ApiError(404, 'Application not found');
  if (!['CONFIRMED', 'ENROLLED'].includes(app.status)) {
    throw new ApiError(400, 'Application must be confirmed before enrollment bridge');
  }
  if (!app.linked_user_id) {
    return {
      linked: false,
      reason: 'NO_LINKED_USER',
      message:
        'Invite or link a verified EPROJECTO account before executing Field Training enrollment.',
    };
  }

  if (app.category === 'UNIVERSITY_FT') {
    return {
      linked: false,
      deferred: true,
      reason: 'REQUIRES_EXISTING_FT_WORKFLOW',
      userId: app.linked_user_id,
      groupId: app.assignments[0]?.group_id || null,
      message:
        'Use the existing Field Training opportunity enrollment services with this verified user and approved group context. Admission does not duplicate FT enrollment rows.',
      actorUserId: actorUserId || null,
    };
  }

  return {
    linked: false,
    deferred: true,
    reason: 'BTEC_USES_SCHOOL_STRUCTURE',
    schoolId: app.school_id,
    groupId: app.assignments[0]?.group_id || null,
    message:
      'BTEC trainees remain on school/admission structures; do not attach fake university tenants.',
  };
}

module.exports = { linkConfirmedApplicationToEnrollment };
