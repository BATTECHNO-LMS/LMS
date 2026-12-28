'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';
process.env.EMAIL_PROVIDER = 'mock';
process.env.NODE_ENV = 'test';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const app = require('../src/app');

let fixture;
const created = { projectId: null, taskIds: [] };

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('field training team projects and collaboration', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (created.projectId) {
      await prisma.field_training_team_projects.deleteMany({ where: { id: created.projectId } });
    }
    if (created.taskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: created.taskIds } } });
    }
    await prisma.$disconnect();
  });

  it('runs a multidisciplinary team through submission, concurrency, membership change, and independent grading', async () => {
    const instructorToken = await login('spec.instructor@local.test');
    const csToken = await login('spec.cs@local.test');
    const cyberToken = await login('spec.cyber@local.test');
    const aiToken = await login('spec.ai@local.test');
    const otherToken = await login('spec.other.student@local.test');
    const reviewerToken = await login('spec.reviewer@local.test');

    const roles = await request(app)
      .get('/api/v1/instructor/field-training/team-projects/roles')
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(roles.status, 200);
    assert.ok((roles.body.data.roles || []).some((row) => row.code === 'CYBERSECURITY_ENGINEER'));

    const projectRes = await request(app)
      .post('/api/v1/instructor/field-training/team-projects')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        opportunity_id: fixture.opportunityId,
        title: 'QA phase 10 multidisciplinary clinic system',
        description: 'Synthetic integrated final project',
        requirements: 'Shared repository, milestone delivery, independent contribution review',
        min_team_size: 2,
        max_team_size: 5,
        team_score_weight: 0.4,
        individual_score_weight: 0.6,
        required_for_completion: false,
      });
    assert.equal(projectRes.status, 200, projectRes.body?.message || JSON.stringify(projectRes.body));
    const projectId = projectRes.body.data.project.id;
    created.projectId = projectId;

    const teamA = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/teams`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ name: 'Team Cedar' });
    const teamB = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/teams`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ name: 'Team Olive' });
    assert.equal(teamA.status, 200);
    assert.equal(teamB.status, 200);

    for (const [studentId, role, teamId] of [
      [fixture.users.cs, 'FULL_STACK_DEVELOPER', teamA.body.data.team.id],
      [fixture.users.cyber, 'CYBERSECURITY_ENGINEER', teamA.body.data.team.id],
      [fixture.users.ai, 'AI_ENGINEER', teamA.body.data.team.id],
      [fixture.users.it, 'QA_ENGINEER', teamB.body.data.team.id],
      [fixture.users.unmapped, 'BACKEND_DEVELOPER', teamB.body.data.team.id],
    ]) {
      const added = await request(app)
        .post(`/api/v1/instructor/field-training/team-projects/teams/${teamId}/members`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ student_id: studentId, role_code: role, responsibilities: `${role} deliverables` });
      assert.equal(added.status, 200, added.body?.message || JSON.stringify(added.body));
    }

    const milestone = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/milestones`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ title: 'Architecture and threat model', due_date: '2026-12-28' });
    assert.equal(milestone.status, 200);
    const later = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/milestones`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ title: 'Integrated release', due_date: '2027-01-10' });
    assert.equal(later.status, 200);

    const teamTask = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        scope: 'TEAM',
        team_id: teamA.body.data.team.id,
        milestone_id: milestone.body.data.milestone.id,
        title: 'Shared architecture pack',
      });
    const individualTask = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        scope: 'INDIVIDUAL',
        team_id: teamA.body.data.team.id,
        assigned_student_id: fixture.users.cs,
        milestone_id: milestone.body.data.milestone.id,
        title: 'CS integration notes',
      });
    assert.equal(teamTask.status, 200);
    assert.equal(individualTask.status, 200);

    const published = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/publish`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(published.status, 200, published.body?.message || JSON.stringify(published.body));
    if (published.body.data.project.linked_task_id) created.taskIds.push(published.body.data.project.linked_task_id);
    const staffWorkspace = await request(app)
      .get(`/api/v1/instructor/field-training/team-projects/${projectId}/workspace`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(staffWorkspace.status, 200, staffWorkspace.body?.message || JSON.stringify(staffWorkspace.body));
    assert.ok(Array.isArray(staffWorkspace.body.data.eligible_students));
    assert.ok(staffWorkspace.body.data.eligible_students.every((row) => row.id && row.full_name && !row.email));
    assert.ok((staffWorkspace.body.data.teams || []).every((team) => (team.members || []).every((row) => row.display_name)));

    const locked = await request(app)
      .post(`/api/v1/student/field-training/team-projects/${projectId}/submissions`)
      .set('Authorization', `Bearer ${csToken}`)
      .send({
        project_task_id: teamTask.body.data.task.id,
        notes: 'blocked until milestone open is already open',
      });
    assert.equal(locked.status, 200, locked.body?.message || JSON.stringify(locked.body));

    const conflict = await request(app)
      .post(`/api/v1/student/field-training/team-projects/${projectId}/submissions`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ project_task_id: teamTask.body.data.task.id, notes: 'duplicate current submission' });
    assert.equal(conflict.status, 409);

    const concurrentTask = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        scope: 'TEAM',
        team_id: teamA.body.data.team.id,
        milestone_id: milestone.body.data.milestone.id,
        title: 'Shared concurrency check',
      });
    assert.equal(concurrentTask.status, 200);
    const concurrent = await Promise.all([
      request(app)
        .post(`/api/v1/student/field-training/team-projects/${projectId}/submissions`)
        .set('Authorization', `Bearer ${csToken}`)
        .send({ project_task_id: concurrentTask.body.data.task.id, notes: 'concurrent A' }),
      request(app)
        .post(`/api/v1/student/field-training/team-projects/${projectId}/submissions`)
        .set('Authorization', `Bearer ${aiToken}`)
        .send({ project_task_id: concurrentTask.body.data.task.id, notes: 'concurrent B' }),
    ]);
    assert.equal(concurrent.filter((row) => row.status === 200).length, 1);
    assert.equal(concurrent.filter((row) => row.status === 409).length, 1);

    const otherWorkspace = await request(app)
      .get(`/api/v1/student/field-training/team-projects/${projectId}/workspace`)
      .set('Authorization', `Bearer ${otherToken}`);
    assert.equal(otherWorkspace.status, 403);

    const csWorkspace = await request(app)
      .get(`/api/v1/student/field-training/team-projects/${projectId}/workspace`)
      .set('Authorization', `Bearer ${csToken}`);
    assert.equal(csWorkspace.status, 200);
    assert.equal(csWorkspace.body.data.teams.length, 1);
    assert.ok(csWorkspace.body.data.teams[0].members.every((row) => row.display_name));
    assert.ok(csWorkspace.body.data.teams[0].members.every((row) => !Object.prototype.hasOwnProperty.call(row, 'email')));
    assert.equal(csWorkspace.body.data.eligible_students, undefined);
    assert.ok(Array.isArray(csWorkspace.body.data.roles));
    assert.ok(csWorkspace.body.data.roles.every((row) => row.code && (row.name_en || row.name_ar)));
    const submittedTask = (csWorkspace.body.data.tasks || []).find((row) => row.id === teamTask.body.data.task.id);
    assert.equal(submittedTask?.kanban_status, 'REVIEW');
    assert.ok(csWorkspace.body.data.submissions.every((row) => row.team_id === teamA.body.data.team.id));
    assert.ok(csWorkspace.body.data.submissions[0].membership_snapshot_json.length >= 3);

    const itToken = await login('spec.it@local.test');
    const itWorkspace = await request(app)
      .get(`/api/v1/student/field-training/team-projects/${projectId}/workspace`)
      .set('Authorization', `Bearer ${itToken}`);
    assert.equal(itWorkspace.status, 200);
    assert.equal(itWorkspace.body.data.teams.length, 1);
    assert.equal(itWorkspace.body.data.teams[0].id, teamB.body.data.team.id);
    assert.ok((itWorkspace.body.data.submissions || []).every((row) => row.team_id === teamB.body.data.team.id));
    assert.ok((itWorkspace.body.data.tasks || []).every((row) => !row.team_id || row.team_id === teamB.body.data.team.id));

    const moved = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/membership`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ student_id: fixture.users.ai, to_team_id: teamB.body.data.team.id, note: 'Moved after architecture milestone' });
    assert.equal(moved.status, 200, moved.body?.message || JSON.stringify(moved.body));

    const historical = await prisma.field_training_project_submissions.findMany({
      where: { project_id: projectId, team_id: teamA.body.data.team.id },
    });
    assert.ok(historical.some((row) => (row.membership_snapshot_json || []).some((member) => member.student_id === fixture.users.ai)));

    const evaluation = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/${projectId}/evaluations`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        team_id: teamA.body.data.team.id,
        student_id: fixture.users.cs,
        team_score: 80,
        responsibilities_score: 88,
        deliverables_score: 90,
        technical_understanding_score: 86,
        instructor_evaluation_score: 92,
        contribution_evidence: 'Owned integration notes and explained the service boundaries in review.',
        commit_count_recorded: 47,
        instructor_feedback: 'Independent contribution verified from deliverables and oral review.',
      });
    assert.equal(evaluation.status, 200, evaluation.body?.message || JSON.stringify(evaluation.body));
    assert.equal(evaluation.body.data.evaluation.commit_count_used_as_quality, false);
    assert.equal(Number(evaluation.body.data.evaluation.combined_score), 85.4);

    const publishedEval = await request(app)
      .post(`/api/v1/instructor/field-training/team-projects/evaluations/${evaluation.body.data.evaluation.id}/publish`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(publishedEval.status, 200, publishedEval.body?.message || JSON.stringify(publishedEval.body));
    assert.equal(publishedEval.body.data.official_scoring_unchanged, true);

    const academic = await request(app)
      .get('/api/v1/academic/field-training/team-projects')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${reviewerToken}`);
    assert.equal(academic.status, 200, academic.body?.message || JSON.stringify(academic.body));
    assert.ok((academic.body.data.projects || []).some((row) => row.id === projectId));
  });
});
