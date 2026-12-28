'use strict';

const { ApiError } = require('../../utils/apiError');
const provider = require('./fieldTraining.aiEvaluation.provider');

function aiAvailable() {
  return provider.resolveProviderMode() !== 'disabled';
}

/**
 * Automated execution has no implemented worker client, so it stays unavailable
 * outside isolated tests regardless of environment flags.
 */
function automatedAvailable() {
  return provider.isIsolatedTestEnvironment();
}

function gradingModeAvailability() {
  const ai = aiAvailable();
  const automated = automatedAvailable();
  return {
    MANUAL: { available: true, reason: null },
    NONE: { available: true, reason: null },
    AI: { available: ai, reason: ai ? null : 'AI_PROVIDER_UNAVAILABLE' },
    HYBRID: { available: ai, reason: ai ? null : 'AI_PROVIDER_UNAVAILABLE' },
    AUTOMATED: { available: automated, reason: automated ? null : 'AUTOMATED_EXECUTION_UNAVAILABLE' },
    LIVE: { available: true, reason: null },
  };
}

/** Reject selecting a newly introduced mode whose dependencies are unavailable. */
function assertGradingModeSelectable(requested, current = null) {
  const mode = String(requested || '').trim().toUpperCase();
  const currentMode = String(current || '').trim().toUpperCase();
  if (!mode || mode === currentMode) return;
  if (mode !== 'HYBRID' && mode !== 'AUTOMATED') return;
  const state = gradingModeAvailability()[mode];
  if (!state.available) {
    throw new ApiError(
      409,
      'طريقة التصحيح هذه غير متاحة حاليًا. اختر التصحيح اليدوي.',
      { grading_mode: mode, reason: state.reason },
      'GRADING_MODE_UNAVAILABLE'
    );
  }
}

module.exports = { aiAvailable, automatedAvailable, gradingModeAvailability, assertGradingModeSelectable };
