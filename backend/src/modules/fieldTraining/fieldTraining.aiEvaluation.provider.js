'use strict';

const { ApiError } = require('../../utils/apiError');
const aiService = require('../ai/ai.service');

function resolveProviderMode() {
  if (String(process.env.NODE_ENV || '') === 'test') return 'mock';
  if (String(process.env.FT_AI_EVAL_PROVIDER || '').toLowerCase() === 'mock') return 'mock';
  if (
    String(process.env.FT_AI_EVAL_ALLOW_LIVE_PROVIDER || '') === 'true' &&
    aiService.isAiConfigured()
  ) {
    return 'live';
  }
  return 'mock';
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
  if (mode === 'mock') {
    return mockResponse({
      userInput,
      criteria,
      gradeScale,
      mode: mockMode || process.env.FT_AI_EVAL_MOCK_MODE || 'success',
    });
  }
  const result = await aiService.generateText({
    systemPrompt,
    userInput,
    maxInputLen: 100000,
  });
  return { ...result, simulated: false };
}

module.exports = {
  resolveProviderMode,
  evaluateWithProvider,
  mockResponse,
};
