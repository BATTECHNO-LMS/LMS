'use strict';

const { ApiError } = require('../../utils/apiError');
const aiService = require('../ai/ai.service');
const { parseTarget } = require('../../config/databaseGuard');

const PROVIDER_TIMEOUT_MS = 60_000;

/** Simulated evaluation is confined to explicitly isolated test processes. */
function isIsolatedTestEnvironment(env = process.env) {
  if (env.NODE_ENV !== 'test') return false;
  const isolated = env.EPROJECTO_ISOLATED_TEST === '1' || env.BATTECHNO_TEST_DB_URL_APPLIED === 'true';
  return isolated && Boolean(parseTarget(env.DATABASE_URL).loopback);
}

function resolveProviderMode() {
  const requested = String(process.env.FT_AI_EVAL_PROVIDER || '').trim().toLowerCase();
  const liveFlag = String(process.env.FT_AI_EVAL_ALLOW_LIVE_PROVIDER || '').trim().toLowerCase();
  if (requested === 'disabled' || liveFlag === 'false') return 'disabled';
  if (isIsolatedTestEnvironment()) {
    if (liveFlag === 'true' && aiService.isAiConfigured()) return 'live';
    return 'mock';
  }
  if (requested === 'mock') return 'disabled';
  if (process.env.NODE_ENV === 'test') return 'disabled';
  return aiService.isAiConfigured() ? 'live' : 'disabled';
}

function providerUnavailableError() {
  return new ApiError(
    409,
    'التقييم بمساعدة الذكاء الاصطناعي غير متاح حاليًا. استخدم التصحيح اليدوي.',
    { reason: 'AI_PROVIDER_UNAVAILABLE' },
    'AI_PROVIDER_UNAVAILABLE'
  );
}

function mockResponse({ userInput, criteria = [], gradeScale = 100, mode = 'success' }) {
  if (mode === 'fail' || /PROVIDER_FAIL/.test(userInput)) {
    throw new ApiError(502, 'Simulated AI provider failure', null, 'AI_PROVIDER_ERROR');
  }
  if (mode === 'malformed' || /MALFORMED_AI_RESPONSE/.test(userInput)) {
    return { text: 'not-json proposed score 100', provider: 'mock', model: 'mock-eval', simulated: true };
  }
  const scores = (criteria.length ? criteria : [{ id: 'overall', max_marks: gradeScale, weight: 100 }]).map(
    (criterion) => ({
      criterion_id: criterion.id || criterion.criterion_id || 'overall',
      score: Math.min(Number(criterion.max_marks || gradeScale), 8),
      evidence: 'Synthetic extracted evidence from the submitted notes.',
      feedback: 'Meets the stated criterion with minor gaps.',
    })
  );
  const calculationTotal = scores.reduce((sum, row, index) => {
    const criterion = criteria[index] || { max_marks: gradeScale, weight: 100 };
    const ratio = Number(criterion.max_marks) > 0 ? row.score / Number(criterion.max_marks) : 0;
    return sum + ratio * Number(criterion.weight || 0);
  }, 0);
  const proposed = criteria.length ? Math.round((calculationTotal / 100) * gradeScale * 100) / 100 : 80;
  return {
    text: JSON.stringify({
      criterion_scores: scores,
      missing_requirements: [],
      identified_mistakes: [],
      recommended_improvements: ['Clarify the remaining acceptance evidence.'],
      proposed_total: proposed,
      uncertainty: 'Simulated provider; no live model was called.',
      extraction_limitations: [],
      strengths: ['Addresses the assignment request.'],
      weaknesses: ['Some acceptance evidence is thin.'],
    }),
    provider: 'mock',
    model: 'mock-eval',
    simulated: true,
  };
}

async function evaluateWithProvider({ systemPrompt, userInput, criteria, gradeScale, mockMode }) {
  const mode = resolveProviderMode();
  if (mode === 'disabled') throw providerUnavailableError();
  if (mode === 'mock') {
    return mockResponse({
      userInput,
      criteria,
      gradeScale,
      mode: mockMode || process.env.FT_AI_EVAL_MOCK_MODE || 'success',
    });
  }
  let timer;
  try {
    const result = await Promise.race([
      aiService.generateText({ systemPrompt, userInput, maxInputLen: 100000 }),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new ApiError(504, 'AI provider timed out', null, 'AI_PROVIDER_TIMEOUT')),
          PROVIDER_TIMEOUT_MS
        );
      }),
    ]);
    return { ...result, simulated: false };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  isIsolatedTestEnvironment,
  providerUnavailableError,
  resolveProviderMode,
  evaluateWithProvider,
  mockResponse,
};
