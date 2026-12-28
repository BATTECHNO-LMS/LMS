'use strict';

const { performance } = require('perf_hooks');
const analyticsEngine = require('../src/modules/fieldTraining/fieldTraining.analytics.engine');

function buildSyntheticDataset(studentCount) {
  const specializations = ['IT', 'CYBER', 'AI', 'CS'];
  const universities = ['u1', 'u2', 'u3', 'u4'];
  const tasks = [
    { id: 't-common', title: 'Common CV Task', assignment_mode: 'ALL_SPECIALIZATIONS', is_required: true, due_date: '2026-12-01' },
    { id: 't-cyber', title: 'Cyber Lab', assignment_mode: 'SELECTED_SPECIALIZATIONS', is_required: true, due_date: '2026-12-10', rules: [{ specialization_group_id: 'CYBER', requirement: 'MANDATORY' }] },
    { id: 't-ai', title: 'AI Lab', assignment_mode: 'SELECTED_SPECIALIZATIONS', is_required: true, due_date: '2026-12-15', rules: [{ specialization_group_id: 'AI', requirement: 'MANDATORY' }] },
    { id: 't-opt', title: 'Optional Workshop', assignment_mode: 'ALL_SPECIALIZATIONS', is_required: false, due_date: '2026-12-20' },
  ];
  const instances = [];
  const students = [];
  for (let i = 0; i < studentCount; i += 1) {
    const spec = specializations[i % specializations.length];
    const uni = universities[i % universities.length];
    const studentId = `s-${i}`;
    students.push({ id: studentId, university_id: uni, specialization_group_id: spec });
    for (const task of tasks) {
      const applies =
        task.assignment_mode === 'ALL_SPECIALIZATIONS' ||
        (task.rules || []).some((r) => r.specialization_group_id === spec);
      if (!applies) continue;
      const req = task.is_required ? 'MANDATORY' : 'OPTIONAL';
      const submitted = i % 5 !== 0;
      const passed = submitted && i % 7 !== 0;
      const failed = submitted && !passed && i % 2 === 0;
      instances.push({
        student_id: studentId,
        application_id: `app-${i}`,
        opportunity_id: 'opp-1',
        university_id: uni,
        specialization_id: spec,
        task_id: task.id,
        requirement: req,
        effective_requirement: req,
        due_date: task.due_date,
        passing_threshold: 60,
        attempt_count: submitted ? (i % 6 === 0 ? 2 : 1) : 0,
        submission: submitted
          ? {
              is_draft: false,
              review_status: passed ? 'graded' : failed ? 'rejected' : 'submitted',
              manual_score: passed ? 82 + (i % 15) : failed ? 45 : null,
              max_score: 100,
              submitted_at: '2026-12-01T10:00:00.000Z',
              reviewed_at: passed || failed ? '2026-12-01T16:00:00.000Z' : null,
            }
          : null,
      });
    }
  }
  return { students, tasks, instances };
}

function measure(studentCount) {
  const memBefore = process.memoryUsage().heapUsed;
  const genStart = performance.now();
  const { students, instances } = buildSyntheticDataset(studentCount);
  const genMs = performance.now() - genStart;

  const aggStart = performance.now();
  const metrics = analyticsEngine.aggregateMetrics(instances, {
    milestoneDelays: Math.floor(studentCount * 0.08),
    competencyGaps: Math.floor(studentCount * 0.12),
  });
  const aggMs = performance.now() - aggStart;

  const pageStart = performance.now();
  const page = analyticsEngine.paginate(instances, 1, 25);
  const pageMs = performance.now() - pageStart;

  const memAfter = process.memoryUsage().heapUsed;
  return {
    student_count: studentCount,
    instance_count: instances.length,
    generate_ms: Number(genMs.toFixed(2)),
    aggregate_ms: Number(aggMs.toFixed(2)),
    paginate_ms: Number(pageMs.toFixed(2)),
    heap_delta_mb: Number(((memAfter - memBefore) / (1024 * 1024)).toFixed(2)),
    metrics_sample: {
      unique_students: metrics.unique_students,
      mandatory_assignments: metrics.mandatory_assignments,
      optional_assignments: metrics.optional_assignments,
      completion_rate: metrics.completion_rate,
      page_rows: page.rows.length,
    },
  };
}

const results = [100, 1000, 5000, 10000].map(measure);
console.log(JSON.stringify({
  note: 'In-memory engine scalability benchmark on synthetic datasets (100, 1000, 5000, 10000 students). Not a production concurrent-user capacity claim.',
  node_version: process.version,
  results,
}, null, 2));
