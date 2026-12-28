'use strict';

const { prisma } = require('../../config/db');

async function lockApplication(tx, id) {
  await tx.$queryRaw`SELECT id FROM admission_applications WHERE id = ${id}::uuid FOR UPDATE`;
  return tx.admission_applications.findUnique({ where: { id } });
}

async function lockGroup(tx, id) {
  await tx.$queryRaw`SELECT id FROM admission_training_groups WHERE id = ${id}::uuid FOR UPDATE`;
  return tx.admission_training_groups.findUnique({
    where: { id },
    include: { room: true, trainer_profile: true, pathway: true },
  });
}

/** Release every active seat held by an application. */
async function releaseSeats(tx, applicationId, reservationStatus = 'released') {
  const reservations = await tx.admission_seat_reservations.findMany({
    where: { application_id: applicationId, status: { in: ['held', 'confirmed'] } },
  });
  for (const reservation of reservations) {
    const field = reservation.status === 'held' ? 'reserved_seats' : 'confirmed_seats';
    await tx.admission_seat_reservations.update({
      where: { id: reservation.id },
      data: { status: reservationStatus, updated_at: new Date() },
    });
    await tx.admission_training_groups.updateMany({
      where: { id: reservation.group_id, [field]: { gt: 0 } },
      data: { [field]: { decrement: 1 }, updated_at: new Date() },
    });
  }
  await tx.admission_group_assignments.updateMany({
    where: { application_id: applicationId, status: { in: ['proposed', 'confirmed'] } },
    data: { status: reservationStatus, updated_at: new Date() },
  });
}

async function confirmSeat(tx, applicationId) {
  const reservation = await tx.admission_seat_reservations.findFirst({
    where: { application_id: applicationId, status: 'held' },
    orderBy: { created_at: 'desc' },
  });
  if (!reservation) return false;
  await tx.admission_seat_reservations.update({
    where: { id: reservation.id },
    data: { status: 'confirmed', updated_at: new Date() },
  });
  await tx.admission_training_groups.update({
    where: { id: reservation.group_id },
    data: { reserved_seats: { decrement: 1 }, confirmed_seats: { increment: 1 }, updated_at: new Date() },
  });
  await tx.admission_group_assignments.updateMany({
    where: { application_id: applicationId, status: 'proposed' },
    data: { status: 'confirmed', confirmed_at: new Date(), updated_at: new Date() },
  });
  return true;
}

async function setStatus(tx, app, toStatus, { actorUserId, reason } = {}) {
  const updated = await tx.admission_applications.update({
    where: { id: app.id },
    data: { status: toStatus, updated_at: new Date() },
  });
  await tx.admission_application_events.create({
    data: {
      application_id: app.id,
      from_status: app.status,
      to_status: toStatus,
      actor_user_id: actorUserId || null,
      reason: reason || null,
    },
  });
  return updated;
}

/** Lazily expire overdue seat holds and return those applications to the scheduling queue. */
async function expireReservations(now = new Date()) {
  const overdue = await prisma.admission_seat_reservations.findMany({
    where: { status: 'held', holds_until: { lt: now } },
    select: { application_id: true },
    take: 100,
  });
  for (const { application_id: id } of overdue) {
    await prisma.$transaction(async (tx) => {
      const app = await lockApplication(tx, id);
      if (!app) return;
      const stillOverdue = await tx.admission_seat_reservations.count({
        where: { application_id: id, status: 'held', holds_until: { lt: now } },
      });
      if (!stillOverdue) return;
      await releaseSeats(tx, id, 'expired');
      if (['SCHEDULE_PROPOSED', 'AWAITING_CONFIRMATION'].includes(app.status)) {
        await setStatus(tx, app, 'WAITING_FOR_SCHEDULE', { reason: 'reservation_expired' });
      }
    });
  }
  return overdue.length;
}

module.exports = { lockApplication, lockGroup, releaseSeats, confirmSeat, setStatus, expireReservations };
