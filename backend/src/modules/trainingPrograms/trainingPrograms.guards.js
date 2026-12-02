'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { isSystemWideAdmin } = require('../../utils/organizationScope');
const { isTrainerOnly, assertTrainerProgramAccess } = require('./trainerGuards');

function requireOrgWrite(requester) {
  if (isSystemWideAdmin(requester)) return;
  if (requester.roles?.includes('reviewer')) {
    throw new ApiError(403, 'Forbidden: reviewer is read-only');
  }
  if (
    !requester.roles?.includes('admin') &&
    !requester.roles?.includes('instructor') &&
    !requester.roles?.includes('trainer')
  ) {
    throw new ApiError(403, 'Forbidden');
  }
}

async function assertTrainerCohortAccess(requester, cohortId, permissionKey = null) {
  if (!isTrainerOnly(requester)) return null;
  const cohort = await prisma.training_cohorts.findUnique({
    where: { id: cohortId },
    select: { program_id: true },
  });
  if (!cohort) throw new ApiError(404, 'Cohort not found');
  return assertTrainerProgramAccess(requester, cohort.program_id, permissionKey);
}

module.exports = {
  requireOrgWrite,
  assertTrainerCohortAccess,
};