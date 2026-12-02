/** Synthetic users for isolated browser smoke — never hit Neon/production. */

export const SYNTH_OPP_ID = '00000000-0000-4000-8000-000000000001';

export const adminUser = {
  id: 'synth-admin-001',
  email: 'synth.admin@example.test',
  full_name: 'Synthetic Admin',
  role: 'university_admin',
  roles: ['university_admin'],
  isGlobal: false,
  primary_university_id: 'synth-uni-001',
  tenantId: 'synth-uni-001',
  email_verified_at: '2026-01-01T00:00:00.000Z',
  status: 'active',
};

export const studentUser = {
  id: 'synth-student-001',
  email: 'synth.student@example.test',
  full_name: 'Synthetic Student',
  role: 'student',
  roles: ['student'],
  isGlobal: false,
  primary_university_id: 'synth-uni-001',
  tenantId: 'synth-uni-001',
  email_verified_at: '2026-01-01T00:00:00.000Z',
  status: 'active',
};

export const SYNTH_TOKEN = 'synth-isolated-token-not-for-production';

export function envelope(data) {
  return { success: true, data };
}
