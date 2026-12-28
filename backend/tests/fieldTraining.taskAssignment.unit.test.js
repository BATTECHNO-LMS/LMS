'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  resolveTaskAssignment,
  REQUIREMENT,
  ASSIGNMENT_SOURCE,
} = require('../src/modules/fieldTraining/fieldTraining.taskAssignment.resolver');
const {
  buildRequiredTaskRows,
  computeTasksComponent,
  calculateFieldTrainingFinalQualification,
} = require('../src/modules/fieldTraining/fieldTraining.qualification');
const { countProgressFromLoadedRows } = require('../src/modules/fieldTraining/fieldTraining.taskProgress');

const cyber = {
  id: 'stu-cyber',
  university_specialty_id: 'uni-cyber',
  specialty_id: 'spec-cyber',
};
const ai = {
  id: 'stu-ai',
  university_specialty_id: 'uni-ai',
  specialty_id: 'spec-ai',
};
const unmapped = { id: 'stu-unmapped' };

describe('specialization task assignment resolver', () => {
  it('keeps legacy required tasks mandatory for every student', () => {
    const task = { id: 't1', is_required: true, assignment_mode: 'ALL_SPECIALIZATIONS' };
    const result = resolveTaskAssignment({ task, student: cyber });
    assert.equal(result.mandatory, true);
    assert.equal(result.source, ASSIGNMENT_SOURCE.OPPORTUNITY_DEFAULT);
  });

  it('keeps legacy optional tasks optional and non-blocking', () => {
    const task = { id: 't2', is_required: false, assignment_mode: 'ALL_SPECIALIZATIONS' };
    const result = resolveTaskAssignment({ task, student: ai });
    assert.equal(result.optional, true);
    assert.equal(result.blocksCompletion, false);
  });

  it('applies specialization rules independently', () => {
    const task = {
      id: 't3',
      assignment_mode: 'SELECTED_SPECIALIZATIONS',
      specialization_rules: [
        { university_specialty_id: 'uni-cyber', requirement: 'MANDATORY' },
        { university_specialty_id: 'uni-ai', requirement: 'OPTIONAL' },
      ],
    };
    assert.equal(resolveTaskAssignment({ task, student: cyber }).requirement, REQUIREMENT.MANDATORY);
    assert.equal(resolveTaskAssignment({ task, student: ai }).requirement, REQUIREMENT.OPTIONAL);
    assert.equal(
      resolveTaskAssignment({
        task,
        student: { id: 'cs', university_specialty_id: 'uni-cs', specialty_id: 'spec-cs' },
      }).applies,
      false
    );
  });

  it('lets student override win over specialization rule', () => {
    const task = {
      id: 't4',
      assignment_mode: 'SELECTED_SPECIALIZATIONS',
      specialization_rules: [{ university_specialty_id: 'uni-cyber', requirement: 'MANDATORY' }],
      student_assignments: [
        { student_id: 'stu-cyber', requirement: 'OPTIONAL', kind: 'ADMIN_OVERRIDE' },
      ],
    };
    const result = resolveTaskAssignment({ task, student: cyber });
    assert.equal(result.requirement, REQUIREMENT.OPTIONAL);
    assert.equal(result.source, ASSIGNMENT_SOURCE.STUDENT_OVERRIDE);
  });

  it('does not silently drop unmapped students from mandatory specialization tasks', () => {
    const task = {
      id: 't5',
      assignment_mode: 'SELECTED_SPECIALIZATIONS',
      specialization_rules: [{ university_specialty_id: 'uni-cyber', requirement: 'MANDATORY' }],
    };
    const result = resolveTaskAssignment({ task, student: unmapped });
    assert.equal(result.mandatory, true);
    assert.equal(result.source, ASSIGNMENT_SOURCE.UNRESOLVED_MAPPING_FAIL_CLOSED);
    assert.equal(result.mappingUnresolved, true);
    assert.equal(result.reviewState, 'ADMIN_REVIEW_REQUIRED');
  });

  it('does not award full task marks when the applicable mandatory denominator is zero', () => {
    const tasks = computeTasksComponent(
      { requiredTaskRows: [], requiredTaskCount: 0 },
      { tasksWeight: 40, scoringRules: { tasksScoringMode: 'GRADE_AVERAGE' } }
    );
    assert.equal(tasks.points, null);
    assert.equal(tasks.averagePercent, null);
    assert.equal(tasks.completed, false);
    assert.equal(tasks.zeroApplicableMandatory, true);

    const result = calculateFieldTrainingFinalQualification(
      {
        attendancePercentage: 100,
        postAssessmentScore: 100,
        requiredTaskRows: [],
        requiredTaskCount: 0,
        acceptedTaskCount: 0,
      },
      {
        attendanceWeight: 20,
        postAssessmentWeight: 20,
        tasksWeight: 40,
        professionalEvaluationWeight: 20,
        minimumPassingScore: 60,
        scoringRules: { model: 'fixed_components_v1', tasksScoringMode: 'GRADE_AVERAGE' },
      },
      { application: { training_status: 'in_training' }, opportunity: {} }
    );
    assert.equal(result.tasksComponentScore, null);
    assert.notEqual(result.finalScore, 100);
    assert.equal(result.mandatoryRequirements.requiredTasksCompleted, false);
    assert.ok(result.eligibilityReasons.includes('NO_APPLICABLE_MANDATORY_TASKS'));
  });

  it('hides not-applicable tasks from scoring denominator', () => {
    const rows = buildRequiredTaskRows({
      studentId: 'stu-ai',
      tasks: [
        { id: 'common', title: 'CV', effective_requirement: 'MANDATORY', is_required: true },
        { id: 'cyber', title: 'Pentest', effective_requirement: 'NOT_APPLICABLE', is_required: true },
        { id: 'opt', title: 'Bonus', effective_requirement: 'OPTIONAL', is_required: false },
      ],
      submissions: [
        { task_id: 'common', review_status: 'approved', manual_score: 8, max_score: 10 },
        { task_id: 'opt', review_status: 'approved', manual_score: 10, max_score: 10 },
      ],
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].taskId, 'common');
  });

  it('does not let an optional or non-applicable final task block completion', () => {
    const optionalFinal = resolveTaskAssignment({
      task: {
        id: 'final-opt',
        is_final_task: true,
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        specialization_rules: [{ university_specialty_id: 'uni-cs', requirement: 'OPTIONAL' }],
      },
      student: { id: 'cs', university_specialty_id: 'uni-cs', specialty_id: 'spec-cs' },
    });
    assert.equal(optionalFinal.isFinalTask, true);
    assert.equal(optionalFinal.blocksCompletion, false);
  });

  it('does not treat a university-specific rule as a cross-university specialty match', () => {
    const task = {
      id: 'uni-specific',
      assignment_mode: 'SELECTED_SPECIALIZATIONS',
      specialization_rules: [
        { university_specialty_id: 'uni-ai-a', specialty_id: 'spec-ai', requirement: 'MANDATORY' },
      ],
    };
    assert.equal(
      resolveTaskAssignment({
        task,
        student: { id: 'b', university_specialty_id: 'uni-ai-b', specialty_id: 'spec-ai' },
      }).applies,
      false
    );
    assert.equal(
      resolveTaskAssignment({
        task: {
          ...task,
          specialization_rules: [
            {
              university_specialty_id: 'uni-ai-a',
              specialty_id: 'spec-ai',
              group_id: 'group-ai',
              requirement: 'MANDATORY',
            },
          ],
        },
        student: { id: 'b', university_specialty_id: 'uni-ai-b', specialty_id: 'spec-ai' },
        mappingIndex: { byUniversitySpecialty: { 'uni-ai-b': 'group-ai' } },
      }).mandatory,
      true
    );
  });

  it('reads Prisma include aliases on hydrated tasks', () => {
    const result = resolveTaskAssignment({
      task: {
        id: 'prisma-task',
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        field_training_task_specialization_rules: [
          { university_specialty_id: 'uni-cyber', requirement: 'MANDATORY' },
        ],
      },
      student: cyber,
    });
    assert.equal(result.mandatory, true);
  });

  it('applies selected-student mode only to listed students', () => {
    const task = {
      id: 'sel',
      assignment_mode: 'SELECTED_STUDENTS',
      student_assignments: [{ student_id: 'stu-cyber', requirement: 'MANDATORY', kind: 'MODE_ASSIGNMENT' }],
    };
    assert.equal(resolveTaskAssignment({ task, student: cyber }).mandatory, true);
    assert.equal(resolveTaskAssignment({ task, student: ai }).applies, false);
  });

  it('calculates personalized mandatory progress without optional inflation', () => {
    const progress = countProgressFromLoadedRows({
      application: { id: 'app-1', opportunity_id: 'opp-1', student_id: 'stu-cyber', status: 'approved' },
      tasks: [
        { id: 'a', opportunity_id: 'opp-1', effective_requirement: 'MANDATORY', is_required: true },
        { id: 'b', opportunity_id: 'opp-1', effective_requirement: 'OPTIONAL', is_required: false },
      ],
      submissions: [{ application_id: 'app-1', task_id: 'b', review_status: 'approved' }],
    });
    assert.equal(progress.total_required, 1);
    assert.equal(progress.submitted_required, 0);
  });
});
