'use strict';

/**
 * Deterministic constraint-based scheduling preview (no external AI).
 * Hard constraints never relaxed. Soft preferences rank valid groups.
 */

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function effectiveRoomCapacity(room) {
  if (!room) return Infinity;
  const seats = Number(room.seat_capacity || 0);
  const computers = room.computer_count == null ? seats : Number(room.computer_count);
  return Math.max(0, Math.min(seats, computers));
}

function openSeats(group, room) {
  const max = Math.min(Number(group.max_capacity || 0), effectiveRoomCapacity(room));
  return max - Number(group.reserved_seats || 0) - Number(group.confirmed_seats || 0);
}

function availabilityOverlap(applicantAvailability, groupWeekly) {
  if (!groupWeekly || typeof groupWeekly !== 'object') return { hardOk: true, softScore: 0 };
  const soft = applicantAvailability?.soft || applicantAvailability?.preferred || {};
  const hard = applicantAvailability?.hard || applicantAvailability?.mandatory || applicantAvailability;
  let softScore = 0;
  for (const day of DAY_KEYS) {
    const needed = groupWeekly[day];
    if (!needed || (Array.isArray(needed) && !needed.length)) continue;
    const hardDay = hard?.[day];
    if (hardDay === false || hardDay === 'unavailable') {
      return { hardOk: false, softScore: 0, reason: `hard_unavailable_${day}` };
    }
    if (Array.isArray(hardDay) && Array.isArray(needed)) {
      const fits = hardDay.includes('any') || needed.some((period) => period === 'any' || hardDay.includes(period));
      if (!fits) return { hardOk: false, softScore: 0, reason: `hard_unavailable_${day}` };
    }
    const preferred = soft?.[day] || hardDay;
    if (preferred && preferred !== 'unavailable') softScore += 1;
  }
  return { hardOk: true, softScore };
}

function compatibility(app, g, remaining) {
  const reasons = [];
  if (g.category !== app.category) reasons.push('category_mismatch');
  if (app.pathway_id && g.pathway_id !== app.pathway_id) reasons.push('pathway_mismatch');
  if (app.delivery_mode && g.delivery_mode !== app.delivery_mode) reasons.push('delivery_mismatch');
  if (remaining <= 0) reasons.push('capacity_full');
  if (g.required_hours && app.required_hours && g.required_hours < app.required_hours) {
    reasons.push('insufficient_planned_hours');
  }
  if (g.trainer_profile && Array.isArray(g.pathway?.required_trainer_tags)) {
    const tags = g.trainer_profile.specializations || [];
    const missing = g.pathway.required_trainer_tags.filter((t) => !tags.includes(t));
    if (missing.length) reasons.push('trainer_competency');
  }
  const overlap = availabilityOverlap(app.availability_json, g.weekly_schedule);
  if (!overlap.hardOk) reasons.push(overlap.reason || 'availability');
  return { reasons, overlap };
}

/**
 * @param {object} params
 * @param {object[]} params.applications eligible apps
 * @param {object[]} params.groups groups with room + trainer
 * @returns {{ assignments: object[], unassigned: object[], utilization: object[] }}
 */
function previewDistribution({ applications, groups }) {
  const groupState = groups.map((g) => ({
    ...g,
    _open: openSeats(g, g.room),
    _proposed: 0,
  }));

  const assignments = [];
  const unassigned = [];

  const sortedApps = [...applications].sort(
    (a, b) => new Date(a.submitted_at) - new Date(b.submitted_at)
  );

  for (const app of sortedApps) {
    const candidates = [];
    for (const g of groupState) {
      const { reasons, overlap } = compatibility(app, g, g._open - g._proposed);
      if (reasons.length) continue;

      let soft = overlap.softScore * 10;
      soft += Math.min(g._open - g._proposed, 5); // prefer filling efficiently but not overcrowding early
      if (app.preferred_start_date && g.starts_on) {
        const delta = Math.abs(new Date(g.starts_on) - new Date(app.preferred_start_date));
        soft += Math.max(0, 20 - delta / (1000 * 60 * 60 * 24));
      }
      candidates.push({
        group: g,
        soft,
        explanation_en: `Matches category ${app.category}, pathway, capacity (${g._open - g._proposed} open), and availability.`,
        explanation_ar: `يتوافق مع التصنيف والمسار والسعة والتوفر.`,
      });
    }

    candidates.sort((a, b) => b.soft - a.soft || a.group.code.localeCompare(b.group.code));
    const best = candidates[0];
    if (!best) {
      unassigned.push({
        applicationId: app.id,
        referenceCode: app.reference_code,
        reasons: ['no_eligible_group'],
      });
      continue;
    }
    best.group._proposed += 1;
    assignments.push({
      applicationId: app.id,
      referenceCode: app.reference_code,
      groupId: best.group.id,
      groupCode: best.group.code,
      score: best.soft,
      explanation_en: best.explanation_en,
      explanation_ar: best.explanation_ar,
    });
  }

  const utilization = groupState.map((g) => ({
    groupId: g.id,
    code: g.code,
    maxCapacity: g.max_capacity,
    reserved: g.reserved_seats,
    confirmed: g.confirmed_seats,
    proposedInPreview: g._proposed,
    remainingAfterPreview: g._open - g._proposed,
  }));

  return { assignments, unassigned, utilization };
}

module.exports = {
  previewDistribution,
  openSeats,
  effectiveRoomCapacity,
  availabilityOverlap,
  compatibility,
};
