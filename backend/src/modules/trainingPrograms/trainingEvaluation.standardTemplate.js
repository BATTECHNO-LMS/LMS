'use strict';

const RATING_LABELS = { 1: 'لا أوافق بشدة', 2: 'لا أوافق', 3: 'محايد', 4: 'أوافق', 5: 'أوافق بشدة' };

function ratings(prefix, prompts) {
  return prompts.map((prompt, i) => ({
    code: `${prefix}${i + 1}`,
    prompt,
    question_type: 'RATING_SCALE',
    is_required: true,
    sort_order: i,
    scale_min: 1,
    scale_max: 5,
    scale_labels_json: RATING_LABELS,
  }));
}

const STANDARD_EVALUATION_SECTIONS = [
  {
    code: 'TRAINER',
    title: 'تقييم المدرب',
    indicator_key: 'trainer_score',
    questions: ratings('T', [
      'كان المدرب متمكنًا من موضوع الدورة.',
      'شرح المدرب الأفكار بطريقة واضحة ومنظمة.',
      'أتاح المدرب فرصة كافية للمشاركة وطرح الأسئلة.',
    ]),
  },
  {
    code: 'CONTENT',
    title: 'تقييم المحتوى والمادة التدريبية',
    indicator_key: 'content_score',
    questions: ratings('C', [
      'كانت أهداف الدورة واضحة ومحددة.',
      'كان المحتوى مرتبطًا باحتياجاتي التدريبية.',
      'كانت المادة التدريبية واضحة وسهلة الفهم.',
    ]),
  },
  {
    code: 'ACTIVITIES',
    title: 'تقييم الأنشطة والتطبيق العملي',
    indicator_key: 'activities_score',
    questions: ratings('A', [
      'ساعدت الأنشطة العملية على تطبيق المعلومات.',
      'ساعدت التغذية الراجعة على تطوير أدائي.',
    ]),
  },
  {
    code: 'VENUE_ORG',
    title: 'تقييم بيئة التدريب والتنظيم',
    indicator_key: 'organization_score',
    questions: ratings('V', [
      'كانت بيئة التدريب مناسبة.',
      'كان التنظيم والالتزام بالمواعيد جيدًا.',
    ]),
  },
  {
    code: 'IMPACT',
    title: 'الأثر العام والاستفادة',
    indicator_key: 'immediate_impact_score',
    questions: ratings('I', [
      'أستطيع تطبيق ما تعلمته في عملي.',
      'حققت الدورة توقعاتي.',
    ]),
  },
  {
    code: 'NPS_FEEDBACK',
    title: 'التوصية والملاحظات',
    indicator_key: null,
    questions: [
      {
        code: 'NPS1',
        prompt: 'ما مدى احتمالية أن توصي بهذه الدورة لصديق أو زميل؟',
        question_type: 'NPS',
        is_required: true,
        sort_order: 0,
        scale_min: 0,
        scale_max: 10,
        scale_labels_json: { 0: 'غير محتمل إطلاقًا', 10: 'محتمل جدًا' },
      },
      { code: 'O1', prompt: 'ما أكثر جزء استفدت منه في الدورة؟', question_type: 'OPEN_TEXT', is_required: false, sort_order: 1, max_length: 2000 },
      { code: 'O2', prompt: 'ما التحسين الذي تقترحه على الدورة؟', question_type: 'OPEN_TEXT', is_required: false, sort_order: 2, max_length: 2000 },
    ],
  },
];

async function ensureStandardTemplate(tx, organizationId, userId) {
  const code = `STD-EVAL-${organizationId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${code}))`;
  const existing = await tx.training_evaluation_templates.findUnique({ where: { code } });
  if (existing) return existing;
  const template = await tx.training_evaluation_templates.create({
    data: {
      organization_id: organizationId,
      code,
      title: 'التقييم النهائي للدورة',
      description: 'تقييم ختامي لجودة الدورة والمدرب والمحتوى والتنظيم والأثر المباشر.',
      created_by: userId || null,
    },
  });
  for (const [index, section] of STANDARD_EVALUATION_SECTIONS.entries()) {
    const row = await tx.training_evaluation_sections.create({
      data: {
        template_id: template.id,
        code: section.code,
        title: section.title,
        indicator_key: section.indicator_key,
        sort_order: index,
      },
    });
    await tx.training_evaluation_questions.createMany({
      data: section.questions.map((q) => ({ ...q, section_id: row.id })),
    });
  }
  return template;
}

module.exports = { ensureStandardTemplate, STANDARD_EVALUATION_SECTIONS };
