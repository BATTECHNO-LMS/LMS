'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/modules/fieldTraining/fieldTraining.learningPath.engine');

const tasks = [
  { id: 't1', title: 'Stage one task', is_required: true, effective_requirement: 'MANDATORY', is_published: true },
  { id: 't2', title: 'Parallel A', is_required: true, effective_requirement: 'MANDATORY', is_published: true },
  { id: 't3', title: 'Parallel B', is_required: true, effective_requirement: 'MANDATORY', is_published: true },
  { id: 't4', title: 'Optional reading', is_required: false, effective_requirement: 'OPTIONAL', is_published: true },
  { id: 't5', title: 'Later task', is_required: true, effective_requirement: 'MANDATORY', is_published: true },
];

const stages = [
  { id: 's1', title_ar: 'مرحلة 1', title_en: 'Stage 1', sort_order: 0, is_milestone: true, milestone_condition: 'SUBMISSION', tasks: [{ task_id: 't1', sort_order: 0 }] },
  { id: 's2', title_ar: 'مرحلة 2', title_en: 'Stage 2', sort_order: 1, is_milestone: false, tasks: [{ task_id: 't2', sort_order: 0 }, { task_id: 't3', sort_order: 1 }, { task_id: 't4', sort_order: 2 }] },
  { id: 's3', title_ar: 'مرحلة 3', title_en: 'Stage 3', sort_order: 2, is_milestone: true, milestone_condition: 'PASSING', tasks: [{ task_id: 't5', sort_order: 0 }] },
];

describe('learning path prerequisite engine', () => {
  test('legacy opportunities keep every applicable task available', () => {
    const journey = engine.evaluateStudentJourney({
      path: null,
      tasks,
      submissions: [],
      studentId: 'student-1',
    });
    assert.equal(journey.path.progression_mode, 'ALL_AVAILABLE');
    assert.equal(journey.locked_tasks.length, 0);
    assert.equal(journey.recommended_next_task.optional, false);
  });

  test('sequential progression locks later stages and keeps same-stage tasks parallel', () => {
    const locked = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'SEQUENTIAL', sequential_condition: 'SUBMISSION' },
      stages,
      tasks,
      submissions: [],
      studentId: 'student-1',
    });
    assert.equal(locked.tasks.find((task) => task.id === 't1').learning_path_locked, false);
    assert.equal(locked.tasks.find((task) => task.id === 't2').learning_path_locked, true);
    assert.equal(locked.tasks.find((task) => task.id === 't3').learning_path_locked, true);

    const open = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'SEQUENTIAL', sequential_condition: 'SUBMISSION' },
      stages,
      tasks,
      submissions: [{ task_id: 't1', review_status: 'pending', submitted_at: new Date().toISOString() }],
      studentId: 'student-1',
    });
    assert.equal(open.tasks.find((task) => task.id === 't2').learning_path_locked, false);
    assert.equal(open.tasks.find((task) => task.id === 't3').learning_path_locked, false);
    assert.equal(open.tasks.find((task) => task.id === 't5').learning_path_locked, true);
  });

  test('multiple prerequisites and failed passing conditions keep dependents locked', () => {
    const prerequisites = [
      { task_id: 't5', prerequisite_task_id: 't2', condition: 'PASSING' },
      { task_id: 't5', prerequisite_task_id: 't3', condition: 'PUBLISHED_EVALUATION' },
    ];
    const failed = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'PREREQUISITE' },
      stages,
      prerequisites,
      tasks,
      submissions: [
        { task_id: 't2', review_status: 'needs_revision', submitted_at: new Date().toISOString() },
        { task_id: 't3', review_status: 'approved', submitted_at: new Date().toISOString() },
      ],
      studentId: 'student-1',
    });
    const later = failed.tasks.find((task) => task.id === 't5');
    assert.equal(later.learning_path_locked, true);
    assert.ok(later.learning_path_lock_reasons.some((reason) => reason.prerequisite_task_id === 't2' && reason.failed));

    const passed = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'PREREQUISITE' },
      stages,
      prerequisites,
      tasks,
      submissions: [
        { task_id: 't2', review_status: 'graded', submitted_at: new Date().toISOString(), manual_score: 80 },
        { task_id: 't3', review_status: 'approved', submitted_at: new Date().toISOString() },
      ],
      studentId: 'student-1',
    });
    assert.equal(passed.tasks.find((task) => task.id === 't5').learning_path_locked, false);
  });

  test('rejects circular dependencies and unavailable specialization prerequisites', () => {
    const circular = engine.validateLearningPathGraph({
      tasks,
      stages,
      prerequisites: [
        { task_id: 't2', prerequisite_task_id: 't5', condition: 'SUBMISSION' },
        { task_id: 't5', prerequisite_task_id: 't2', condition: 'SUBMISSION' },
      ],
    });
    assert.equal(circular.valid, false);
    assert.ok(circular.errors.some((error) => error.code === 'CIRCULAR_DEPENDENCY'));

    const unavailable = engine.validateLearningPathGraph({
      tasks,
      stages,
      prerequisites: [{ task_id: 't5', prerequisite_task_id: 't2', condition: 'SUBMISSION' }],
      studentApplicability: [{ student_id: 'cs-1', applicable_task_ids: ['t1', 't5'] }],
    });
    assert.equal(unavailable.valid, false);
    assert.ok(unavailable.errors.some((error) => error.code === 'PREREQUISITE_UNAVAILABLE_TO_STUDENT'));
  });

  test('authorized overrides unlock a task without changing recommendation rules', () => {
    const journey = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'SEQUENTIAL', sequential_condition: 'SUBMISSION' },
      stages,
      tasks,
      submissions: [],
      overrides: [{ student_id: 'student-1', task_id: 't2', action: 'UNLOCK' }],
      studentId: 'student-1',
    });
    assert.equal(journey.tasks.find((task) => task.id === 't2').learning_path_locked, false);
    assert.equal(journey.recommended_next_task.task_id, 't1');
    assert.equal(journey.recommended_next_task.optional, false);
  });

  test('optional recommendations are labeled optional and never required', () => {
    const journey = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'ALL_AVAILABLE' },
      stages,
      tasks: tasks.map((task) =>
        task.id === 't4' ? task : { ...task, is_required: true, effective_requirement: 'MANDATORY' }
      ),
      submissions: [
        { task_id: 't1', review_status: 'approved', submitted_at: new Date().toISOString() },
        { task_id: 't2', review_status: 'approved', submitted_at: new Date().toISOString() },
        { task_id: 't3', review_status: 'approved', submitted_at: new Date().toISOString() },
        { task_id: 't5', review_status: 'approved', submitted_at: new Date().toISOString() },
      ],
      studentId: 'student-1',
    });
    assert.equal(journey.recommended_next_task.task_id, 't4');
    assert.equal(journey.recommended_next_task.optional, true);
  });

  test('scheduled and instructor release modes lock unreleased staged tasks', () => {
    const future = new Date(Date.now() + 86400000).toISOString();
    const scheduled = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'SCHEDULED' },
      stages: [{ ...stages[0], release_at: future, tasks: [{ task_id: 't1', sort_order: 0, release_at: future }] }],
      tasks,
      studentId: 'student-1',
      now: new Date(),
    });
    assert.equal(scheduled.tasks.find((task) => task.id === 't1').learning_path_locked, true);
    assert.equal(scheduled.tasks.find((task) => task.id === 't2').learning_path_locked, false);

    const held = engine.evaluateStudentJourney({
      path: { status: 'published', progression_mode: 'INSTRUCTOR_RELEASE' },
      stages,
      tasks,
      studentId: 'student-1',
    });
    assert.equal(held.tasks.find((task) => task.id === 't1').learning_path_locked, true);
  });
});
