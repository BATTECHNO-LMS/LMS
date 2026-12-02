'use strict';

const { prisma } = require('../../config/db');

async function nextApplicationReference(tx = prisma) {
  const year = new Date().getFullYear();
  const row = await tx.admission_reference_counters.upsert({
    where: { year },
    create: { year, last_value: 1 },
    update: { last_value: { increment: 1 }, updated_at: new Date() },
  });
  const seq = String(row.last_value).padStart(6, '0');
  return `EP-TR-${year}-${seq}`;
}

module.exports = { nextApplicationReference };
