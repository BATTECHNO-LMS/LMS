'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const {
  isSystemWideAdmin,
  manageOpportunityListWhere,
  assertManageOpportunityAccess,
} = require('./fieldTraining.access');
const engine = require('./fieldTraining.teamProject.engine');
const ftService = require('./fieldTraining.service');

function asDate(value) {
  if (!value) return null;
  return new Date(value);
}

async function loadOpportunity(opportunityId) {
  const opportunity = await prisma.field_training_opportunities.findUnique({ where: { id: opportunityId } });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  return opportunity;
}

async function assertStaffProject(projectId, user) {
  const project = await prisma.field_training_team_projects.findUnique({ where: { id: projectId } });
  if (!project) throw new ApiError(404, 'Team project not found');
  const opportunity = await loadOpportunity(project.opportunity_id);
  await assertManageOpportunityAccess(user, opportunity);
  return { project, opportunity };
}

async function listRoles() {
  return prisma.field_training_project_roles.findMany({ where: { is_active: true }, orderBy: { code: 'asc' } });
}

async function saveRole(body) {
  const code = String(body.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_');
  if (!code) throw new ApiError(400, 'Role code is required');
  return prisma.field_training_project_roles.upsert({
    where: { code },
    update: {
      name_en: body.name_en || code,
      name_ar: body.name_ar || body.name_en || code,
      is_active: body.is_active !== false,
      updated_at: new Date(),
    },
    create: {
      code,
      name_en: body.name_en || code,
      name_ar: body.name_ar || body.name_en || code,
      is_active: body.is_active !== false,
    },
  });
}

async function listProjects(user, query = {}) {
  const opportunities = await prisma.field_training_opportunities.findMany({
    where: {
      ...manageOpportunityListWhere(user),
      ...(query.opportunity_id ? { id: query.opportunity_id } : {}),
    },
    select: { id: true },
  });
  const ids = opportunities.map((row) => row.id);
  if (!ids.length) return { projects: [] };
  const projects = await prisma.field_training_team_projects.findMany({
    where: { opportunity_id: { in: ids } },
    include: {
      field_training_project_teams: { include: { field_training_project_team_members: true } },
      field_training_project_milestones: { orderBy: { sort_order: 'asc' } },
    },
    orderBy: { created_at: 'desc' },
  });
  return {
    projects: projects.map((project) => ({
      ...project,
      team_count: project.field_training_project_teams.length,
    })),
  };
}

async function createProject(body, user) {
  const opportunity = await loadOpportunity(body.opportunity_id);
  await assertManageOpportunityAccess(user, opportunity);
  if (!String(body.title || '').trim()) throw new ApiError(400, 'Project title is required');
  const weights = engine.normalizeWeights(body.team_score_weight, body.individual_score_weight);
  const minSize = Math.max(1, Number(body.min_team_size || 2));
  const maxSize = Math.max(minSize, Number(body.max_team_size || 6));
  const project = await prisma.field_training_team_projects.create({
    data: {
      opportunity_id: opportunity.id,
      title: String(body.title).trim(),
      description: body.description || null,
      requirements: body.requirements || null,
      min_team_size: minSize,
      max_team_size: maxSize,
      team_score_weight: weights.team_score_weight,
      individual_score_weight: weights.individual_score_weight,
      required_for_completion: Boolean(body.required_for_completion),
      supervisor_id: body.supervisor_id || opportunity.assigned_instructor_id || user.userId,
      created_by_id: user.userId,
      status: 'draft',
    },
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_TEAM_PROJECT_SAVED',
    entityType: 'field_training_team_project',
    entityId: project.id,
    newValues: { title: project.title, opportunity_id: project.opportunity_id },
  });
  return { project };
}

async function publishProject(projectId, user) {
  const { project, opportunity } = await assertStaffProject(projectId, user);
  const teams = await prisma.field_training_project_teams.findMany({
    where: { project_id: project.id },
    include: { field_training_project_team_members: true },
  });
  if (!teams.length) throw new ApiError(400, 'Create at least one team before publishing');
  for (const team of teams) {
    const active = team.field_training_project_team_members.filter((row) => row.status === 'ACTIVE').length;
    if (active < project.min_team_size) {
      throw new ApiError(400, `Team ${team.name} is below the configured minimum size`);
    }
  }
  let linkedTaskId = project.linked_task_id;
  if (!linkedTaskId) {
    const created = await ftService.createOpportunityTask(
      opportunity.id,
      {
        title: project.title,
        description: project.description,
        grading_mode: 'MANUAL',
        is_required: Boolean(project.required_for_completion),
        task_type: 'TEAM_ASSIGNMENT',
        is_published: true,
      },
      user
    );
    linkedTaskId = created.task.id;
  }
  const updated = await prisma.field_training_team_projects.update({
    where: { id: project.id },
    data: { status: 'published', published_at: new Date(), linked_task_id: linkedTaskId, updated_at: new Date() },
  });
  const first = await prisma.field_training_project_milestones.findFirst({
    where: { project_id: project.id },
    orderBy: { sort_order: 'asc' },
  });
  if (first && first.status === 'LOCKED') {
    await prisma.field_training_project_milestones.update({
      where: { id: first.id },
      data: { status: 'OPEN', updated_at: new Date() },
    });
  }
  return { project: updated };
}

async function createTeam(projectId, body, user) {
  const { project } = await assertStaffProject(projectId, user);
  const team = await prisma.field_training_project_teams.create({
    data: {
      project_id: project.id,
      name: String(body.name || '').trim() || 'Team',
      supervisor_id: body.supervisor_id || project.supervisor_id,
    },
  });
  return { team };
}

async function assertEligibleStudent(project, studentId) {
  const application = await prisma.field_training_applications.findFirst({
    where: { opportunity_id: project.opportunity_id, student_id: studentId, status: 'approved' },
  });
  if (!application) throw new ApiError(400, 'Student is not an approved participant on this opportunity');
  return application;
}

async function addMember(teamId, body, user) {
  const team = await prisma.field_training_project_teams.findUnique({ where: { id: teamId } });
  if (!team) throw new ApiError(404, 'Team not found');
  const { project } = await assertStaffProject(team.project_id, user);
  const application = await assertEligibleStudent(project, body.student_id);
  const roles = await listRoles();
  if (!roles.some((row) => row.code === body.role_code)) throw new ApiError(400, 'Unknown project role');
  const activeCount = await prisma.field_training_project_team_members.count({
    where: { team_id: team.id, status: 'ACTIVE' },
  });
  if (activeCount >= project.max_team_size) throw new ApiError(409, 'Team is at maximum size');
  const existing = await prisma.field_training_project_team_members.findFirst({
    where: { project_id: project.id, student_id: body.student_id, status: 'ACTIVE' },
  });
  if (existing) throw new ApiError(409, 'Student already belongs to a team on this project');
  const member = await prisma.field_training_project_team_members.create({
    data: {
      project_id: project.id,
      team_id: team.id,
      student_id: body.student_id,
      application_id: application.id,
      role_code: body.role_code,
      responsibilities: body.responsibilities || null,
      status: 'ACTIVE',
    },
  });
  await prisma.field_training_project_membership_history.create({
    data: {
      project_id: project.id,
      student_id: body.student_id,
      to_team_id: team.id,
      action: 'JOINED',
      role_code: body.role_code,
      actor_user_id: user.userId,
      note: body.note || null,
    },
  });
  return { member };
}

async function moveMember(projectId, body, user) {
  const { project } = await assertStaffProject(projectId, user);
  const current = await prisma.field_training_project_team_members.findFirst({
    where: { project_id: project.id, student_id: body.student_id, status: 'ACTIVE' },
  });
  if (!current) throw new ApiError(404, 'Active membership not found');
  if (body.action === 'LEAVE') {
    const left = await prisma.field_training_project_team_members.update({
      where: { id: current.id },
      data: { status: 'LEFT', left_at: new Date() },
    });
    await prisma.field_training_project_membership_history.create({
      data: {
        project_id: project.id,
        student_id: body.student_id,
        from_team_id: current.team_id,
        action: 'LEFT',
        role_code: current.role_code,
        actor_user_id: user.userId,
        note: body.note || null,
      },
    });
    return { member: left };
  }
  const target = await prisma.field_training_project_teams.findUnique({ where: { id: body.to_team_id } });
  if (!target || target.project_id !== project.id) throw new ApiError(400, 'Target team is invalid');
  const activeCount = await prisma.field_training_project_team_members.count({
    where: { team_id: target.id, status: 'ACTIVE' },
  });
  if (activeCount >= project.max_team_size) throw new ApiError(409, 'Target team is at maximum size');
  await prisma.field_training_project_team_members.update({
    where: { id: current.id },
    data: { status: 'MOVED', left_at: new Date() },
  });
  const member = await prisma.field_training_project_team_members.create({
    data: {
      project_id: project.id,
      team_id: target.id,
      student_id: body.student_id,
      application_id: current.application_id,
      role_code: body.role_code || current.role_code,
      responsibilities: body.responsibilities || current.responsibilities,
      status: 'ACTIVE',
    },
  });
  await prisma.field_training_project_membership_history.create({
    data: {
      project_id: project.id,
      student_id: body.student_id,
      from_team_id: current.team_id,
      to_team_id: target.id,
      action: 'MOVED',
      role_code: member.role_code,
      actor_user_id: user.userId,
      note: body.note || null,
    },
  });
  return { member };
}

async function addMilestone(projectId, body, user) {
  await assertStaffProject(projectId, user);
  const count = await prisma.field_training_project_milestones.count({ where: { project_id: projectId } });
  const milestone = await prisma.field_training_project_milestones.create({
    data: {
      project_id: projectId,
      title: String(body.title || '').trim() || 'Milestone',
      description: body.description || null,
      due_date: asDate(body.due_date),
      sort_order: body.sort_order == null ? count : Number(body.sort_order),
      status: count === 0 ? 'OPEN' : 'LOCKED',
    },
  });
  return { milestone };
}

async function addTask(projectId, body, user) {
  await assertStaffProject(projectId, user);
  if (!['TEAM', 'INDIVIDUAL'].includes(body.scope)) throw new ApiError(400, 'Task scope must be TEAM or INDIVIDUAL');
  const task = await prisma.field_training_project_tasks.create({
    data: {
      project_id: projectId,
      team_id: body.team_id || null,
      milestone_id: body.milestone_id || null,
      assigned_student_id: body.scope === 'INDIVIDUAL' ? body.assigned_student_id : null,
      scope: body.scope,
      title: String(body.title || '').trim() || 'Task',
      description: body.description || null,
      due_date: asDate(body.due_date),
    },
  });
  return { task };
}

async function updateKanban(taskId, status, user, studentId = null) {
  if (!engine.KANBAN.includes(status)) throw new ApiError(400, 'Invalid Kanban status');
  const task = await prisma.field_training_project_tasks.findUnique({ where: { id: taskId } });
  if (!task) throw new ApiError(404, 'Project task not found');
  if (studentId) {
    const membership = await prisma.field_training_project_team_members.findFirst({
      where: { project_id: task.project_id, student_id: studentId, status: 'ACTIVE' },
    });
    if (!membership) throw new ApiError(403, 'Not a team member');
    if (task.scope === 'INDIVIDUAL' && task.assigned_student_id !== studentId) {
      throw new ApiError(403, 'Individual tasks can be updated only by the assigned student');
    }
    if (task.team_id && task.team_id !== membership.team_id) throw new ApiError(403, 'Task belongs to another team');
  } else {
    await assertStaffProject(task.project_id, user);
  }
  if (task.milestone_id) {
    const milestones = await prisma.field_training_project_milestones.findMany({ where: { project_id: task.project_id } });
    if (!engine.milestoneUnlocked(milestones, task.milestone_id)) {
      throw new ApiError(409, 'Previous milestone must be completed first');
    }
  }
  const updated = await prisma.field_training_project_tasks.update({
    where: { id: task.id },
    data: { kanban_status: status, updated_at: new Date() },
  });
  if (task.milestone_id) await refreshMilestone(task.project_id, task.milestone_id);
  return { task: updated };
}

async function refreshMilestone(projectId, milestoneId) {
  const tasks = await prisma.field_training_project_tasks.findMany({ where: { milestone_id: milestoneId } });
  if (tasks.length && tasks.every((row) => row.kanban_status === 'DONE')) {
    await prisma.field_training_project_milestones.update({
      where: { id: milestoneId },
      data: { status: 'COMPLETE', updated_at: new Date() },
    });
    const next = await prisma.field_training_project_milestones.findFirst({
      where: { project_id: projectId, status: 'LOCKED' },
      orderBy: { sort_order: 'asc' },
    });
    if (next) {
      await prisma.field_training_project_milestones.update({
        where: { id: next.id },
        data: { status: 'OPEN', updated_at: new Date() },
      });
    }
  }
}

async function activeMembership(projectId, studentId) {
  return prisma.field_training_project_team_members.findFirst({
    where: { project_id: projectId, student_id: studentId, status: 'ACTIVE' },
  });
}

async function workspaceForStaff(projectId, user, teamId) {
  const { project } = await assertStaffProject(projectId, user);
  return buildWorkspace(project, teamId || null, true);
}

async function workspaceForStudent(projectId, studentId) {
  const project = await prisma.field_training_team_projects.findUnique({ where: { id: projectId } });
  if (!project || project.status !== 'published') throw new ApiError(404, 'Team project not found');
  const membership = await activeMembership(projectId, studentId);
  if (!membership) throw new ApiError(403, 'You are not an active member of this project');
  return buildWorkspace(project, membership.team_id, false, studentId);
}

async function buildWorkspace(project, teamId, isStaff, studentId = null) {
  const teams = await prisma.field_training_project_teams.findMany({
    where: { project_id: project.id, ...(teamId && !isStaff ? { id: teamId } : {}) },
    include: { field_training_project_team_members: true },
  });
  const visibleTeamIds = teams.map((row) => row.id);
  const milestones = await prisma.field_training_project_milestones.findMany({
    where: { project_id: project.id },
    orderBy: { sort_order: 'asc' },
  });
  const tasks = await prisma.field_training_project_tasks.findMany({
    where: {
      project_id: project.id,
      AND: [
        { OR: [{ team_id: null }, { team_id: { in: visibleTeamIds } }] },
        ...(studentId ? [{ OR: [{ scope: 'TEAM' }, { assigned_student_id: studentId }] }] : []),
      ],
    },
    orderBy: { created_at: 'asc' },
  });
  const submissions = await prisma.field_training_project_submissions.findMany({
    where: { project_id: project.id, team_id: { in: visibleTeamIds } },
    orderBy: [{ project_task_id: 'asc' }, { version: 'desc' }],
  });
  const evaluations = await prisma.field_training_project_evaluations.findMany({
    where: {
      project_id: project.id,
      team_id: { in: visibleTeamIds },
      ...(studentId ? { OR: [{ student_id: studentId }, { student_id: null, published: true }] } : {}),
    },
  });
  const history = isStaff
    ? await prisma.field_training_project_membership_history.findMany({
        where: { project_id: project.id },
        orderBy: { created_at: 'asc' },
      })
    : await prisma.field_training_project_membership_history.findMany({
        where: { project_id: project.id, student_id: studentId },
        orderBy: { created_at: 'asc' },
      });
  const visibleTasks = studentId
    ? tasks.filter((row) => row.scope === 'TEAM' || row.assigned_student_id === studentId)
    : tasks;
  const namedIds = [
    ...new Set(
      [
        ...teams.flatMap((team) => team.field_training_project_team_members.map((row) => row.student_id)),
        ...teams.map((team) => team.supervisor_id),
        project.supervisor_id,
        ...evaluations.map((row) => row.student_id),
        ...history.map((row) => row.student_id),
      ].filter(Boolean)
    ),
  ];
  const namedUsers = namedIds.length
    ? await prisma.users.findMany({
        where: { id: { in: namedIds } },
        select: { id: true, full_name: true },
      })
    : [];
  const displayNames = new Map(namedUsers.map((row) => [row.id, row.full_name]));
  let eligibleStudents = [];
  if (isStaff) {
    const applications = await prisma.field_training_applications.findMany({
      where: { opportunity_id: project.opportunity_id, status: { not: 'cancelled' } },
      select: { student_id: true },
    });
    const studentIds = [...new Set(applications.map((row) => row.student_id))];
    eligibleStudents = studentIds.length
      ? (
          await prisma.users.findMany({
            where: { id: { in: studentIds } },
            select: { id: true, full_name: true },
            orderBy: { full_name: 'asc' },
          })
        ).map((row) => ({ id: row.id, full_name: row.full_name }))
      : [];
  }
  const roles = await listRoles();
  return {
    project: {
      ...project,
      supervisor_display_name: project.supervisor_id ? displayNames.get(project.supervisor_id) || null : null,
    },
    roles: roles.map((row) => ({ code: row.code, name_en: row.name_en, name_ar: row.name_ar })),
    eligible_students: isStaff ? eligibleStudents : undefined,
    teams: teams.map((team) => ({
      ...team,
      supervisor_display_name: team.supervisor_id ? displayNames.get(team.supervisor_id) || null : null,
      members: team.field_training_project_team_members.map((row) => ({
        ...row,
        display_name: displayNames.get(row.student_id) || null,
      })),
      composition_ok:
        team.field_training_project_team_members.filter((row) => row.status === 'ACTIVE').length >= project.min_team_size,
    })),
    milestones,
    tasks: visibleTasks,
    submissions: submissions.filter((row) =>
      engine.canAccessTeamSubmission({
        requesterStudentId: studentId,
        requesterTeamId: teamId,
        submissionTeamId: row.team_id,
        isStaff,
      })
    ),
    evaluations: evaluations.map((row) => ({
      ...row,
      display_name: row.student_id ? displayNames.get(row.student_id) || null : null,
    })),
    history: history.map((row) => ({
      ...row,
      display_name: row.student_id ? displayNames.get(row.student_id) || null : null,
    })),
    progress: engine.progressIndicators({ tasks: visibleTasks, submissions, milestones }),
    official_scoring_unchanged: true,
  };
}

async function submitShared(projectId, body, studentId) {
  const project = await prisma.field_training_team_projects.findUnique({ where: { id: projectId } });
  if (!project || project.status !== 'published') throw new ApiError(404, 'Team project not found');
  const membership = await activeMembership(projectId, studentId);
  if (!membership) throw new ApiError(403, 'You are not an active member of this project');
  const task = await prisma.field_training_project_tasks.findUnique({ where: { id: body.project_task_id } });
  if (!task || task.project_id !== projectId) throw new ApiError(404, 'Project task not found');
  if (task.scope !== 'TEAM' && task.assigned_student_id !== studentId) {
    throw new ApiError(403, 'This deliverable is not assigned to you');
  }
  if (task.team_id && task.team_id !== membership.team_id) throw new ApiError(403, 'Task belongs to another team');
  if (task.milestone_id) {
    const milestones = await prisma.field_training_project_milestones.findMany({ where: { project_id: projectId } });
    if (!engine.milestoneUnlocked(milestones, task.milestone_id)) {
      throw new ApiError(409, 'Previous milestone must be completed first');
    }
  }

  const submission = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${membership.team_id}:${task.id}`}))`;
    if (body.idempotency_key) {
      const duplicate = await tx.field_training_project_submissions.findFirst({
        where: { idempotency_key: String(body.idempotency_key) },
      });
      if (duplicate) return duplicate;
    }
    const current = await tx.field_training_project_submissions.findFirst({
      where: { team_id: membership.team_id, project_task_id: task.id, is_current: true },
    });
    if (current && body.replace !== true) {
      const conflict = new ApiError(409, 'A current team submission already exists', null, 'TEAM_SUBMISSION_CONFLICT');
      throw conflict;
    }
    if (current) {
      await tx.field_training_project_submissions.update({
        where: { id: current.id },
        data: { is_current: false, updated_at: new Date() },
      });
    }
    const members = await tx.field_training_project_team_members.findMany({
      where: { team_id: membership.team_id, status: 'ACTIVE' },
    });
    try {
      return await tx.field_training_project_submissions.create({
        data: {
          project_id: projectId,
          team_id: membership.team_id,
          project_task_id: task.id,
          submitted_by_id: studentId,
          membership_snapshot_json: engine.membershipSnapshot(members),
          payload_json: body.payload || {},
          notes: body.notes || null,
          repository_url: body.repository_url || null,
          attachment_name: body.attachment_name || null,
          version: current ? current.version + 1 : 1,
          is_current: true,
          idempotency_key: body.idempotency_key || null,
        },
      });
    } catch (err) {
      if (err.code === 'P2002') {
        throw new ApiError(409, 'A concurrent team submission was rejected', null, 'TEAM_SUBMISSION_CONFLICT');
      }
      throw err;
    }
  });

  if (task.kanban_status !== 'DONE') {
    await prisma.field_training_project_tasks.update({
      where: { id: task.id },
      data: { kanban_status: 'REVIEW', updated_at: new Date() },
    });
  }

  if (project.linked_task_id) {
    const members = await prisma.field_training_project_team_members.findMany({
      where: { team_id: membership.team_id, status: 'ACTIVE' },
    });
    for (const member of members) {
      const existing = await prisma.field_training_task_submissions.findFirst({
        where: { task_id: project.linked_task_id, application_id: member.application_id },
      });
      const data = {
        student_id: member.student_id,
        solution_notes: `Team submission ${submission.id}`,
        project_url: submission.repository_url,
        review_status: 'submitted',
        is_draft: false,
        submitted_at: new Date(),
      };
      if (existing) {
        if (!['approved', 'graded'].includes(existing.review_status)) {
          await prisma.field_training_task_submissions.update({ where: { id: existing.id }, data });
        }
      } else {
        await prisma.field_training_task_submissions.create({
          data: {
            task_id: project.linked_task_id,
            application_id: member.application_id,
            ...data,
          },
        });
      }
    }
  }
  return { submission };
}

async function saveEvaluation(projectId, body, user) {
  const { project } = await assertStaffProject(projectId, user);
  const assessment = engine.contributionAssessment(body);
  const weights = {
    team_score_weight: project.team_score_weight,
    individual_score_weight: project.individual_score_weight,
  };
  const teamScore = body.team_score == null ? null : Number(body.team_score);
  const individualScore = assessment.individual_score;
  const combined = body.student_id ? engine.combineScores(teamScore ?? body.team_score, individualScore, weights) : teamScore;
  const existing = await prisma.field_training_project_evaluations.findFirst({
    where: { team_id: body.team_id, student_id: body.student_id || null },
  });
  const data = {
    project_id: project.id,
    team_id: body.team_id,
    student_id: body.student_id || null,
    team_score: teamScore,
    individual_score: individualScore,
    combined_score: combined,
    responsibilities_score: body.responsibilities_score == null ? null : Number(body.responsibilities_score),
    deliverables_score: body.deliverables_score == null ? null : Number(body.deliverables_score),
    technical_understanding_score:
      body.technical_understanding_score == null ? null : Number(body.technical_understanding_score),
    instructor_evaluation_score:
      body.instructor_evaluation_score == null ? null : Number(body.instructor_evaluation_score),
    contribution_evidence: body.contribution_evidence || null,
    rubric_json: body.rubric_json || {},
    commit_count_recorded: assessment.commit_count_recorded,
    commit_count_used_as_quality: false,
    instructor_feedback: body.instructor_feedback || null,
    updated_at: new Date(),
  };
  const evaluation = existing
    ? await prisma.field_training_project_evaluations.update({ where: { id: existing.id }, data })
    : await prisma.field_training_project_evaluations.create({ data });
  return { evaluation, assessment };
}

async function publishEvaluation(evaluationId, user) {
  const evaluation = await prisma.field_training_project_evaluations.findUnique({ where: { id: evaluationId } });
  if (!evaluation) throw new ApiError(404, 'Evaluation not found');
  const { project } = await assertStaffProject(evaluation.project_id, user);
  if (evaluation.student_id && evaluation.combined_score == null) {
    throw new ApiError(400, 'Combined score is required before publication');
  }
  const published = await prisma.field_training_project_evaluations.update({
    where: { id: evaluation.id },
    data: { published: true, published_at: new Date(), updated_at: new Date() },
  });
  if (evaluation.student_id && project.linked_task_id) {
    const member = await prisma.field_training_project_team_members.findFirst({
      where: { project_id: project.id, student_id: evaluation.student_id },
      orderBy: { joined_at: 'desc' },
    });
    const submission = member
      ? await prisma.field_training_task_submissions.findFirst({
          where: { task_id: project.linked_task_id, application_id: member.application_id },
        })
      : null;
    if (submission) {
      await ftService.reviewSubmission(
        submission.id,
        {
          review_status: 'graded',
          manual_score: Number(evaluation.combined_score),
          max_score: 100,
          instructor_feedback: evaluation.instructor_feedback,
        },
        user
      );
    }
  }
  return { evaluation: published, official_scoring_unchanged: true };
}

async function listStudentProjects(studentId) {
  const memberships = await prisma.field_training_project_team_members.findMany({
    where: { student_id: studentId, status: 'ACTIVE' },
  });
  const projectIds = [...new Set(memberships.map((row) => row.project_id))];
  const projects = projectIds.length
    ? await prisma.field_training_team_projects.findMany({
        where: { id: { in: projectIds }, status: 'published' },
      })
    : [];
  return { projects, memberships };
}

async function workspaceForAcademic(projectId, user, teamId) {
  const project = await prisma.field_training_team_projects.findUnique({ where: { id: projectId } });
  if (!project) throw new ApiError(404, 'Team project not found');
  const opportunity = await loadOpportunity(project.opportunity_id);
  if (!isSystemWideAdmin(user)) {
    if (!user?.universityId) throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
    const eligible =
      String(opportunity.university_id || '') === String(user.universityId) ||
      (await prisma.field_training_opportunity_eligibility.findFirst({
        where: { opportunity_id: opportunity.id, university_id: user.universityId, is_active: true },
      }));
    if (!eligible) throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
  }
  return buildWorkspace(project, teamId || null, true);
}

async function academicReport(user, query = {}) {
  const opportunityWhere = isSystemWideAdmin(user)
    ? query.opportunity_id
      ? { id: query.opportunity_id }
      : {}
    : user?.universityId
      ? {
          AND: [
            query.opportunity_id ? { id: query.opportunity_id } : {},
            {
              OR: [
                { university_id: user.universityId },
                {
                  field_training_opportunity_eligibility: {
                    some: { is_active: true, university_id: user.universityId },
                  },
                },
              ],
            },
          ],
        }
      : { id: { in: [] } };
  const opportunities = await prisma.field_training_opportunities.findMany({
    where: opportunityWhere,
    select: { id: true },
  });
  const projects = opportunities.length
    ? await prisma.field_training_team_projects.findMany({
        where: { opportunity_id: { in: opportunities.map((row) => row.id) } },
        include: { field_training_project_teams: { include: { field_training_project_team_members: true } } },
        orderBy: { created_at: 'desc' },
      })
    : [];
  return {
    projects: projects.map((project) => ({
      id: project.id,
      title: project.title,
      status: project.status,
      team_count: project.field_training_project_teams.length,
      member_count: project.field_training_project_teams.reduce(
        (sum, team) => sum + team.field_training_project_team_members.filter((row) => row.status === 'ACTIVE').length,
        0
      ),
      weights: {
        team: project.team_score_weight,
        individual: project.individual_score_weight,
      },
    })),
  };
}

module.exports = {
  listRoles,
  saveRole,
  listProjects,
  createProject,
  publishProject,
  createTeam,
  addMember,
  moveMember,
  addMilestone,
  addTask,
  updateKanban,
  workspaceForStaff,
  workspaceForStudent,
  submitShared,
  saveEvaluation,
  publishEvaluation,
  listStudentProjects,
  academicReport,
  workspaceForAcademic,
};
