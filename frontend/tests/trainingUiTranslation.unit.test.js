import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateTrainingText } from '../src/features/training/trainingUiTranslation.js';
import { TRAINING_UI_EN } from '../src/features/training/trainingUiEn.js';
import { TRAINING_MESSAGES_EN } from '../src/features/training/trainingMessagesEn.js';

test('training UI dictionary entries resolve to non-Arabic text', () => {
  for (const [source, target] of Object.entries({ ...TRAINING_MESSAGES_EN, ...TRAINING_UI_EN })) {
    assert.ok(target.trim(), source);
    assert.doesNotMatch(target, /[\u0600-\u06FF]/, source);
  }
});

test('training UI translation keeps whitespace and interpolates patterns', () => {
  assert.equal(translateTrainingText('  نظرة عامة '), '  Overview ');
  assert.equal(translateTrainingText('تم تحديث 3 سجل حضور.'), 'Updated 3 attendance record(s).');
  assert.equal(translateTrainingText('يوجد تعارض مع الجلسة: Session A'), 'Conflicts with session: Session A');
});

test('unknown user content is left unchanged', () => {
  assert.equal(translateTrainingText('اسم دورة مخصص للمستخدم'), 'اسم دورة مخصص للمستخدم');
  assert.equal(translateTrainingText('Overview'), 'Overview');
});
