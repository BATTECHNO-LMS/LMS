'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  previewDistribution,
  openSeats,
  effectiveRoomCapacity,
  availabilityOverlap,
} = require('../src/modules/trainingAdmission/admission.scheduling.engine');

describe('training admission scheduling engine', () => {
  it('effective room capacity respects computers', () => {
    assert.equal(effectiveRoomCapacity({ seat_capacity: 20, computer_count: 15 }), 15);
    assert.equal(effectiveRoomCapacity({ seat_capacity: 12, computer_count: null }), 12);
  });

  it('open seats subtract reserved and confirmed', () => {
    const seats = openSeats(
      { max_capacity: 20, reserved_seats: 3, confirmed_seats: 5 },
      { seat_capacity: 20, computer_count: 18 }
    );
    assert.equal(seats, 10);
  });

  it('hard unavailable day blocks overlap', () => {
    const result = availabilityOverlap(
      { hard: { sun: 'unavailable', mon: ['morning'] } },
      { sun: ['morning'], mon: ['morning'] }
    );
    assert.equal(result.hardOk, false);
  });

  it('assigns earliest applicants into compatible groups only', () => {
    const applications = [
      {
        id: 'a1',
        reference_code: 'EP-TR-2026-000001',
        category: 'BTEC_IT',
        pathway_id: 'p-it',
        delivery_mode: 'FACE_TO_FACE',
        required_hours: 120,
        submitted_at: '2026-03-01T08:00:00.000Z',
        availability_json: { hard: { sun: ['morning'], mon: ['morning'] } },
      },
      {
        id: 'a2',
        reference_code: 'EP-TR-2026-000002',
        category: 'BTEC_BUSINESS',
        pathway_id: 'p-biz',
        delivery_mode: 'FACE_TO_FACE',
        required_hours: 120,
        submitted_at: '2026-03-01T09:00:00.000Z',
        availability_json: { hard: { sun: ['morning'] } },
      },
      {
        id: 'a3',
        reference_code: 'EP-TR-2026-000003',
        category: 'BTEC_IT',
        pathway_id: 'p-it',
        delivery_mode: 'FACE_TO_FACE',
        required_hours: 120,
        submitted_at: '2026-03-01T10:00:00.000Z',
        availability_json: { hard: { sun: ['morning'] } },
      },
    ];

    const groups = [
      {
        id: 'g1',
        code: 'BTEC-IT-01',
        category: 'BTEC_IT',
        pathway_id: 'p-it',
        delivery_mode: 'FACE_TO_FACE',
        required_hours: 160,
        max_capacity: 1,
        reserved_seats: 0,
        confirmed_seats: 0,
        weekly_schedule: { sun: ['morning'] },
        room: { seat_capacity: 10, computer_count: 10 },
        pathway: { required_trainer_tags: [] },
      },
      {
        id: 'g2',
        code: 'BTEC-BIZ-01',
        category: 'BTEC_BUSINESS',
        pathway_id: 'p-biz',
        delivery_mode: 'FACE_TO_FACE',
        required_hours: 160,
        max_capacity: 5,
        reserved_seats: 0,
        confirmed_seats: 0,
        weekly_schedule: { sun: ['morning'] },
        room: { seat_capacity: 10, computer_count: 10 },
        pathway: { required_trainer_tags: [] },
      },
    ];

    const result = previewDistribution({ applications, groups });
    assert.equal(result.assignments.length, 2);
    assert.equal(result.assignments.find((x) => x.applicationId === 'a1')?.groupCode, 'BTEC-IT-01');
    assert.equal(result.assignments.find((x) => x.applicationId === 'a2')?.groupCode, 'BTEC-BIZ-01');
    assert.ok(result.unassigned.map((u) => u.applicationId).includes('a3'));
    assert.equal(result.utilization.find((u) => u.code === 'BTEC-IT-01').remainingAfterPreview, 0);
  });

  it('does not cross-assign IT pathway to business-only group', () => {
    const result = previewDistribution({
      applications: [
        {
          id: 'x1',
          reference_code: 'EP-TR-2026-000010',
          category: 'BTEC_IT',
          pathway_id: 'p-it',
          delivery_mode: 'FACE_TO_FACE',
          required_hours: 100,
          submitted_at: '2026-03-02T08:00:00.000Z',
          availability_json: { hard: { sun: ['morning'] } },
        },
      ],
      groups: [
        {
          id: 'g-biz',
          code: 'BIZ-ONLY',
          category: 'BTEC_BUSINESS',
          pathway_id: 'p-biz',
          delivery_mode: 'FACE_TO_FACE',
          required_hours: 160,
          max_capacity: 10,
          reserved_seats: 0,
          confirmed_seats: 0,
          weekly_schedule: { sun: ['morning'] },
          room: { seat_capacity: 20, computer_count: 20 },
          pathway: { required_trainer_tags: [] },
        },
      ],
    });
    assert.equal(result.assignments.length, 0);
    assert.ok(result.unassigned[0].reasons.includes('no_eligible_group'));
  });
});
