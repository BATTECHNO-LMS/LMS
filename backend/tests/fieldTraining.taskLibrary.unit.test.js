'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { snapshotFromTemplate } = require('../src/modules/fieldTraining/fieldTraining.taskLibrary.service');
const { resolveTaskAssignment } = require('../src/modules/fieldTraining/fieldTraining.taskAssignment.resolver');

describe('task library snapshot isolation', () => {
  it('copies reusable template fields into an immutable snapshot', () => {
    const snapshot = snapshotFromTemplate({
      id: 'tpl-1',
      code: 'FT-TPL-TEST',
      title: 'Library task',
      description: 'Owner supplied',
      category: 'PROFESSIONAL_DEVELOPMENT',
      tags: ['reuse'],
      difficulty: 'BEGINNER',
      assignment_mode: 'ALL_SPECIALIZATIONS',
      is_required: true,
      is_final_task: false,
      grading_mode: 'MANUAL',
      estimated_hours: 4,
      current_version: 2,
      instruction_file_path: 'private/library/instructions.pdf',
      instruction_file_name: 'instructions.pdf',
      attachment_refs: [{ file_id: 'file-1', storage_key: 'private/library/support.pdf' }],
      assignment_json: { specialization_rules: [], student_assignments: [] },
    });
    assert.equal(snapshot.version_number, 2);
    assert.equal(snapshot.instruction_file_path, 'private/library/instructions.pdf');
    assert.equal(snapshot.attachment_refs[0].storage_key, 'private/library/support.pdf');
  });

  it('hides unpublished draft assignments from students', () => {
    const resolution = resolveTaskAssignment({
      task: {
        id: 'task-draft',
        is_published: false,
        assignment_mode: 'ALL_SPECIALIZATIONS',
        is_required: true,
      },
      student: { id: 'stu-1', university_specialty_id: 'spec-1' },
      rules: [],
      assignments: [],
      mappingIndex: {},
    });
    assert.equal(resolution.applies, false);
  });
});
