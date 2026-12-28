'use strict';

/**
 * Create / publish BUSINESS + TECHNOLOGY PRE assessments for exactly four
 * published Field Training opportunities (Israa Business, Israa IT,
 * Aqaba Tech, Amman Ahliyya). Idempotent.
 *
 * Usage:
 *   node scripts/seed-and-publish-four-pre-assessments-2026.js
 *   node scripts/seed-and-publish-four-pre-assessments-2026.js --apply
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { PrismaClient } = require('@prisma/client');
const { recordAudit } = require('../src/utils/auditRecorder');
const {
  CURRENT_DEFAULT_SCORING_POLICY,
} = require('../src/modules/fieldTraining/fieldTraining.policy.service');
const business = require('../src/modules/fieldTraining/fieldTraining.businessPre2026');
const tech = require('../src/modules/fieldTraining/fieldTraining.techPre2026');
const { normalizeCorrectAnswer } = require('../src/modules/fieldTraining/fieldTraining.assessmentQuestions');
const assessmentDeadline = require('../src/modules/fieldTraining/fieldTraining.assessmentDeadline');

const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)();
const APPLY = process.argv.includes('--apply');

/** Exact production targets — do not expand. */
const TARGETS = Object.freeze([
  {
    key: 'israa_business',
    opportunityId: '8e271049-6e1d-4d18-a41e-199d71fbb6c7',
    universityName: 'جامعة الإسراء',
    facultyHint: 'كلية الأعمال',
    titleContains: ['كلية الاعمال', 'كلية الأعمال'],
    bank: 'BUSINESS',
    module: business,
  },
  {
    key: 'israa_informatics',
    opportunityId: '93a56909-b2dc-4195-8bb7-a10bd6fe927d',
    universityName: 'جامعة الإسراء',
    facultyHint: 'كلية المعلوماتية / كلية تكنولوجيا المعلومات',
    titleContains: ['كلية المعلوماتية', 'المعلوماتية'],
    bank: 'TECHNOLOGY',
    module: tech,
  },
  {
    key: 'aqaba_tech',
    opportunityId: '94cce9ce-9b99-4600-be00-3e0236e3a2c8',
    universityName: 'جامعة العقبة للتكنولوجيا',
    facultyHint: 'Technical',
    titleContains: ['جامعة العقبة للتكنولوجيا'],
    bank: 'TECHNOLOGY',
    module: tech,
  },
  {
    key: 'amman_ahliyya',
    opportunityId: 'bfba3642-8338-4c37-89f2-705d585a6f90',
    universityName: 'جامعة عمان الأهلية',
    facultyHint: 'Technical',
    titleContains: ['جامعة عمان الاهلية', 'جامعة عمان الأهلية'],
    bank: 'TECHNOLOGY',
    module: tech,
  },
]);

const EXPECTED_CLOSES_AT_MS = new Date(business.CLOSES_AT).getTime();

function parseTemplateId(description) {
  if (!description || typeof description !== 'string') return null;
  const trimmed = description.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed?.template_id || null;
  } catch {
    return null;
  }
}

function validateStoredQuestions(questions) {
  const issues = [];
  if (questions.length !== 20) {
    issues.push(`questionCount=${questions.length} (expected 20)`);
  }
  let total = 0;
  const orders = new Set();
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const points = Number(q.points);
    total += points;
    if (!q.question_text || !String(q.question_text).trim()) {
      issues.push(`Q${i + 1}: blank text`);
    }
    const options = Array.isArray(q.options) ? q.options : [];
    if (options.length !== 4) issues.push(`Q${i + 1}: choices=${options.length}`);
    if (options.some((opt) => !String(opt || '').trim())) issues.push(`Q${i + 1}: blank choice`);
    if (points !== 5) issues.push(`Q${i + 1}: weight=${points}`);
    if (orders.has(q.sort_order)) issues.push(`Q${i + 1}: duplicate order ${q.sort_order}`);
    orders.add(q.sort_order);
    const answer = normalizeCorrectAnswer(q.question_type, q.correct_answer, options);
    if (!options.includes(answer)) issues.push(`Q${i + 1}: missing correct answer`);
  }
  if (total !== 100 && questions.length > 0) {
    issues.push(`totalPoints=${total} (expected 100)`);
  }
  return { ok: issues.length === 0, issues, totalPoints: total, questionCount: questions.length };
}

async function loadOpportunity(target) {
  const opp = await prisma.field_training_opportunities.findUnique({
    where: { id: target.opportunityId },
    select: {
      id: true,
      title: true,
      status: true,
      requires_pre_assessment: true,
      completion_rules: true,
      specialty_id: true,
      specialties: { select: { code: true, name_ar: true } },
      field_training_opportunity_eligibility: {
        where: { is_active: true },
        select: {
          universities: { select: { name: true, code: true } },
          university_specialties: { select: { college_name_ar: true, name_ar: true } },
        },
      },
      field_training_assessments: {
        select: {
          id: true,
          type: true,
          status: true,
          title: true,
          description: true,
          closes_at: true,
          passing_score: true,
          _count: {
            select: {
              field_training_assessment_questions: true,
              field_training_assessment_attempts: true,
            },
          },
        },
      },
    },
  });
  return opp;
}

function assertTargetMatch(target, opp) {
  if (!opp) return { ok: false, reason: 'OPPORTUNITY_NOT_FOUND' };
  if (!['published', 'in_progress'].includes(opp.status)) {
    return { ok: false, reason: `STATUS_${opp.status}` };
  }
  const eligUnis = [
    ...new Set(
      (opp.field_training_opportunity_eligibility || [])
        .map((e) => e.universities?.name)
        .filter(Boolean)
    ),
  ];
  if (!eligUnis.includes(target.universityName)) {
    return { ok: false, reason: 'UNIVERSITY_MISMATCH', eligUnis };
  }
  const titleOk = target.titleContains.some((frag) => opp.title.includes(frag.replace(/أ/g, 'ا').replace(/ة/g, 'ه')) || opp.title.includes(frag));
  // Soft title check — ID + university are authoritative
  return {
    ok: true,
    titleSoftMatch: titleOk || target.titleContains.some((frag) => opp.title.includes(frag)),
    eligUnis,
  };
}

async function applyOne({ target, opp, existingPre }) {
  const mod = target.module;
  const prepared = mod.toStorageQuestions();
  const description = mod.buildDescriptionJson();
  const closesAt = new Date(mod.CLOSES_AT);

  const submittedAttempts = existingPre
    ? await prisma.field_training_assessment_attempts.count({
        where: { assessment_id: existingPre.id, submitted_at: { not: null } },
      })
    : 0;

  if (existingPre) {
    const existingQuestions = await prisma.field_training_assessment_questions.findMany({
      where: { assessment_id: existingPre.id },
      orderBy: { sort_order: 'asc' },
    });
    const validation = validateStoredQuestions(existingQuestions);
    const templateId = parseTemplateId(existingPre.description);
    const deadlineOk =
      existingPre.closes_at &&
      Math.abs(new Date(existingPre.closes_at).getTime() - EXPECTED_CLOSES_AT_MS) < 60_000;
    const titleOk = existingPre.title === mod.ASSESSMENT_TITLE;
    const alreadyOk =
      existingPre.status === 'published' &&
      templateId === mod.TEMPLATE_ID &&
      validation.ok &&
      deadlineOk &&
      titleOk;

    if (alreadyOk) {
      return {
        action: 'NO_ACTION_REQUIRED',
        assessmentId: existingPre.id,
        status: existingPre.status,
        closesAt: existingPre.closes_at,
        questionCount: validation.questionCount,
        totalPoints: validation.totalPoints,
        templateId,
        bank: target.bank,
        submittedAttempts,
        note: 'assessment already exists; 20/20 questions valid; already published; deadline correct; no action required',
      };
    }

    if (submittedAttempts > 0) {
      return {
        stop: true,
        reason: 'EXISTING_PRE_ATTEMPTS',
        assessmentId: existingPre.id,
        submittedAttempts,
        templateId,
        validation,
        deadlineOk,
      };
    }
  }

  if (existingPre) {
    const templateId = parseTemplateId(existingPre.description);
    if (
      templateId &&
      templateId !== mod.TEMPLATE_ID &&
      !String(templateId).includes('PRE_2026') &&
      existingPre._count.field_training_assessment_questions > 0
    ) {
      // Unrelated PRE with content — do not overwrite blindly
      if (templateId !== 'BUSINESS_PRE_2026' && templateId !== 'TECH_PRE_2026') {
        return {
          stop: true,
          reason: 'UNRELATED_PRE_CONFLICT',
          assessmentId: existingPre.id,
          templateId,
          title: existingPre.title,
          questionCount: existingPre._count.field_training_assessment_questions,
          status: existingPre.status,
        };
      }
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const assessment = await tx.field_training_assessments.upsert({
      where: {
        opportunity_id_type: {
          opportunity_id: opp.id,
          type: 'pre',
        },
      },
      create: {
        opportunity_id: opp.id,
        type: 'pre',
        title: mod.ASSESSMENT_TITLE,
        description,
        passing_score: mod.PASSING_SCORE,
        status: 'published',
        closes_at: closesAt,
      },
      update: {
        title: mod.ASSESSMENT_TITLE,
        description,
        passing_score: mod.PASSING_SCORE,
        status: 'published',
        closes_at: closesAt,
        updated_at: new Date(),
      },
    });

    await tx.field_training_assessment_questions.deleteMany({
      where: { assessment_id: assessment.id },
    });
    await tx.field_training_assessment_questions.createMany({
      data: prepared.map((q, i) => ({
        assessment_id: assessment.id,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options ?? null,
        correct_answer: q.correct_answer ?? null,
        points: q.points ?? 5,
        is_required: q.is_required !== false,
        sort_order: q.sort_order ?? i,
      })),
    });

    const questions = await tx.field_training_assessment_questions.findMany({
      where: { assessment_id: assessment.id },
      orderBy: { sort_order: 'asc' },
    });
    const validation = validateStoredQuestions(questions);
    if (!validation.ok) {
      throw new Error(`Validation failed for ${target.key}: ${validation.issues.join('; ')}`);
    }

    return {
      action: existingPre ? 'RECONCILED_AND_PUBLISHED' : 'CREATED_AND_PUBLISHED',
      assessmentId: assessment.id,
      status: assessment.status,
      closesAt: assessment.closes_at,
      questionCount: validation.questionCount,
      totalPoints: validation.totalPoints,
      templateId: mod.TEMPLATE_ID,
      bank: target.bank,
    };
  });

  try {
    await recordAudit({
      userId: null,
      actionType: 'FIELD_TRAINING_ASSESSMENT_PUBLISHED',
      entityType: 'field_training_assessment',
      entityId: result.assessmentId,
      newValues: {
        type: 'pre',
        template_id: mod.TEMPLATE_ID,
        bank: target.bank,
        opportunity_id: opp.id,
        source: 'seed-and-publish-four-pre-assessments-2026',
        action: result.action,
      },
    });
  } catch (err) {
    result.auditWarning = err.message;
  }

  return result;
}

async function verifyIsolation(targetRows) {
  const byOpp = new Map(targetRows.map((r) => [r.opportunityId, r]));
  const checks = [];
  for (const row of targetRows) {
    const pre = await prisma.field_training_assessments.findUnique({
      where: {
        opportunity_id_type: { opportunity_id: row.opportunityId, type: 'pre' },
      },
      select: { id: true, opportunity_id: true, description: true },
    });
    const templateId = parseTemplateId(pre?.description);
    const expectedBank = byOpp.get(row.opportunityId).bank;
    const expectedTemplate = expectedBank === 'BUSINESS' ? business.TEMPLATE_ID : tech.TEMPLATE_ID;
    checks.push({
      opportunityId: row.opportunityId,
      assessmentId: pre?.id || null,
      templateId,
      expectedTemplate,
      bankMatch: templateId === expectedTemplate,
      scopedToOpportunity: pre?.opportunity_id === row.opportunityId,
    });
  }
  return {
    ok: checks.every((c) => c.bankMatch && c.scopedToOpportunity),
    checks,
  };
}

async function countPrePerOpportunity(opportunityIds) {
  const rows = await prisma.field_training_assessments.groupBy({
    by: ['opportunity_id'],
    where: { opportunity_id: { in: opportunityIds }, type: 'pre' },
    _count: { _all: true },
  });
  return rows;
}

async function main() {
  const businessBank = business.validateBusinessPreBank();
  const techBank = tech.validateTechPreBank();
  if (typeof businessBank === 'string') throw new Error(businessBank);
  if (typeof techBank === 'string') throw new Error(techBank);

  const report = {
    apply: APPLY,
    banks: { business: businessBank, technology: techBank },
    closesAt: business.CLOSES_AT,
    timezone: business.TIMEZONE,
    scoringPolicyUntouched: {
      preAssessmentInScore: CURRENT_DEFAULT_SCORING_POLICY.preAssessmentInScore,
      attendanceMax: CURRENT_DEFAULT_SCORING_POLICY.attendanceMax,
      postMax: CURRENT_DEFAULT_SCORING_POLICY.postMax,
      tasksMax: CURRENT_DEFAULT_SCORING_POLICY.tasksMax,
      behaviorMax: CURRENT_DEFAULT_SCORING_POLICY.behaviorMax,
      total: CURRENT_DEFAULT_SCORING_POLICY.total,
    },
    targets: [],
    unexpectedModified: [],
    summary: {},
  };

  for (const target of TARGETS) {
    const opp = await loadOpportunity(target);
    const match = assertTargetMatch(target, opp);
    const existingPre = opp?.field_training_assessments?.find((a) => a.type === 'pre') || null;
    const post = opp?.field_training_assessments?.find((a) => a.type === 'post') || null;

    const entry = {
      key: target.key,
      universityName: target.universityName,
      facultyHint: target.facultyHint,
      bank: target.bank,
      opportunityId: target.opportunityId,
      match,
      opportunity: opp
        ? {
            id: opp.id,
            title: opp.title,
            status: opp.status,
            specialty: opp.specialties,
            requires_pre_assessment: opp.requires_pre_assessment,
            eligibilityColleges: [
              ...new Set(
                (opp.field_training_opportunity_eligibility || [])
                  .map((e) => e.university_specialties?.college_name_ar)
                  .filter(Boolean)
              ),
            ],
          }
        : null,
      existingPre: existingPre
        ? {
            id: existingPre.id,
            status: existingPre.status,
            title: existingPre.title,
            templateId: parseTemplateId(existingPre.description),
            closes_at: existingPre.closes_at,
            questions: existingPre._count.field_training_assessment_questions,
            attempts: existingPre._count.field_training_assessment_attempts,
          }
        : null,
      postUntouched: post
        ? { id: post.id, status: post.status, questions: post._count.field_training_assessment_questions }
        : null,
      result: null,
    };

    if (!match.ok) {
      entry.result = { stop: true, reason: match.reason, detail: match };
      report.targets.push(entry);
      continue;
    }

    if (!APPLY) {
      entry.result = {
        dryRun: true,
        wouldAction: existingPre ? 'RECONCILE_AND_PUBLISH' : 'CREATE_AND_PUBLISH',
        title: target.module.ASSESSMENT_TITLE,
        templateId: target.module.TEMPLATE_ID,
        closesAt: target.module.CLOSES_AT,
      };
      report.targets.push(entry);
      continue;
    }

    entry.result = await applyOne({ target, opp, existingPre });
    report.targets.push(entry);
  }

  if (APPLY) {
    const opportunityIds = TARGETS.map((t) => t.opportunityId);
    const preCounts = await countPrePerOpportunity(opportunityIds);
    report.preCounts = preCounts;
    report.isolation = await verifyIsolation(
      report.targets.map((t) => ({
        opportunityId: t.opportunityId,
        bank: t.bank,
      }))
    );

    // Ensure Zarqa / others untouched for this run
    const zarqaPre = await prisma.field_training_assessments.findFirst({
      where: {
        opportunity_id: 'cbe032b3-e7ef-475f-851e-faa7e61264b2',
        type: 'pre',
      },
      select: { id: true, title: true, status: true, closes_at: true },
    });
    report.zarqaUntouched = zarqaPre;

    // Re-validate each published assessment
    for (const entry of report.targets) {
      if (entry.result?.stop || !entry.result?.assessmentId) continue;
      const questions = await prisma.field_training_assessment_questions.findMany({
        where: { assessment_id: entry.result.assessmentId },
        orderBy: { sort_order: 'asc' },
      });
      const assessment = await prisma.field_training_assessments.findUnique({
        where: { id: entry.result.assessmentId },
      });
      entry.verification = {
        ...validateStoredQuestions(questions),
        status: assessment.status,
        closesAt: assessment.closes_at,
        closesAtIsoAmman: assessment.closes_at
          ? assessmentDeadline.parseClosesAt(assessment.closes_at)?.toISOString()
          : null,
        deadlineMatches:
          assessment.closes_at &&
          Math.abs(new Date(assessment.closes_at).getTime() - EXPECTED_CLOSES_AT_MS) < 60_000,
        templateId: parseTemplateId(assessment.description),
        published: assessment.status === 'published',
      };
    }
  }

  const publishedOk = report.targets.filter(
    (t) =>
      t.result &&
      !t.result.stop &&
      (APPLY
        ? t.verification?.ok && t.verification?.published && t.verification?.deadlineMatches
        : true)
  ).length;

  report.summary = {
    targetsFound: report.targets.filter((t) => t.opportunity).length,
    expected: 4,
    publishedOk,
    businessTechCollision: report.targets.some(
      (t) =>
        (t.bank === 'BUSINESS' && t.result?.templateId === tech.TEMPLATE_ID) ||
        (t.bank === 'TECHNOLOGY' && t.result?.templateId === business.TEMPLATE_ID) ||
        (t.verification &&
          ((t.bank === 'BUSINESS' && t.verification.templateId !== business.TEMPLATE_ID) ||
            (t.bank === 'TECHNOLOGY' && t.verification.templateId !== tech.TEMPLATE_ID)))
    ),
    duplicatePres: (report.preCounts || []).filter((r) => r._count._all > 1).length,
    stops: report.targets.filter((t) => t.result?.stop).map((t) => ({ key: t.key, reason: t.result.reason })),
  };

  console.log(JSON.stringify(report, null, 2));

  if (!APPLY) {
    console.error('\nDry-run only. Re-run with --apply to create/publish.');
    return;
  }

  if (report.summary.stops.length || publishedOk !== 4) {
    process.exitCode = 2;
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
