'use strict';

/**
 * BUSINESS_PRE_2026 — Field Training PRE for business faculties.
 * Diagnostic only; excluded from final Field Training /100 score.
 */

const {
  prepareQuestionForStorage,
  validateAssessmentQuestions,
  normalizeCorrectAnswer,
} = require('./fieldTraining.assessmentQuestions');

const TEMPLATE_ID = 'BUSINESS_PRE_2026';
const ASSESSMENT_TITLE = 'التقييم القبلي - مسارات كلية الأعمال';
const DESCRIPTION_BODY =
  'يهدف هذا التقييم إلى قياس المستوى المعرفي الأولي للطالب في مفاهيم الأعمال والإدارة والمالية والتسويق ونظم المعلومات قبل بدء التدريب. نتيجة التقييم تشخيصية ولا تدخل ضمن الدرجة النهائية للتدريب الميداني.';
const STUDENT_HELPER =
  'هذا تقييم قبلي تشخيصي ولا تُحتسب نتيجته ضمن الدرجة النهائية للتدريب الميداني.';
const QUESTION_COUNT = 20;
const QUESTION_POINTS = 5;
const TOTAL_SCORE = 100;
const PASSING_SCORE = 60;
const TIMEZONE = 'Asia/Amman';
/** 20 November 2026 23:59 Asia/Amman */
const CLOSES_AT = '2026-11-20T23:59:00+03:00';

const RAW_QUESTIONS = Object.freeze([
  {
    question_text: 'أي من الآتي يعبّر بصورة أفضل عن وظيفة الإدارة؟',
    options: [
      'تصميم المواقع الإلكترونية',
      'تخطيط وتنظيم وتوجيه ورقابة موارد المؤسسة',
      'صيانة أجهزة الحاسوب فقط',
      'كتابة الإعلانات فقط',
    ],
    correct_answer: 'تخطيط وتنظيم وتوجيه ورقابة موارد المؤسسة',
  },
  {
    question_text: 'أي من الآتي يُعد مثالًا على أصل في المؤسسة؟',
    options: [
      'قرض مستحق على المؤسسة',
      'رأس مال المنافس',
      'النقد الموجود في حساب المؤسسة',
      'المصروفات المستقبلية فقط',
    ],
    correct_answer: 'النقد الموجود في حساب المؤسسة',
  },
  {
    question_text: 'ما الهدف الأساسي من تحليل SWOT؟',
    options: [
      'حساب الرواتب',
      'تحديد نقاط القوة والضعف والفرص والتهديدات',
      'تصميم قاعدة بيانات',
      'إعداد شبكة حاسوب',
    ],
    correct_answer: 'تحديد نقاط القوة والضعف والفرص والتهديدات',
  },
  {
    question_text: 'أي مؤشر يُستخدم عادةً لقياس نجاح حملة تسويق رقمي؟',
    options: ['CTR', 'IP Address', 'RAM', 'SQL'],
    correct_answer: 'CTR',
  },
  {
    question_text: 'ما المقصود بالجمهور المستهدف في التسويق؟',
    options: [
      'جميع سكان العالم',
      'الموظفون داخل المؤسسة فقط',
      'الفئة التي يُتوقع اهتمامها بالمنتج أو الخدمة',
      'الموردون فقط',
    ],
    correct_answer: 'الفئة التي يُتوقع اهتمامها بالمنتج أو الخدمة',
  },
  {
    question_text: 'أي قائمة مالية توضح أصول والتزامات وحقوق ملكية المؤسسة في تاريخ محدد؟',
    options: [
      'قائمة المركز المالي',
      'قائمة الحضور',
      'الخطة التسويقية',
      'تقرير المخزون اليومي فقط',
    ],
    correct_answer: 'قائمة المركز المالي',
  },
  {
    question_text: 'ما المقصود بالتدفق النقدي Cash Flow؟',
    options: [
      'عدد العملاء',
      'حركة النقد الداخل والخارج من المؤسسة',
      'عدد الموظفين',
      'حجم المنشورات على وسائل التواصل',
    ],
    correct_answer: 'حركة النقد الداخل والخارج من المؤسسة',
  },
  {
    question_text: 'ما الوظيفة الأساسية لنظام CRM؟',
    options: [
      'إدارة علاقات المؤسسة بالعملاء ومتابعة التفاعل معهم',
      'تشغيل نظام التشغيل',
      'حماية الشبكة من الفيروسات',
      'تصميم الفيديو',
    ],
    correct_answer: 'إدارة علاقات المؤسسة بالعملاء ومتابعة التفاعل معهم',
  },
  {
    question_text: 'أي من الآتي مثال على KPI؟',
    options: [
      'اسم الموظف',
      'لون شعار الشركة',
      'نسبة تحقيق هدف المبيعات الشهري',
      'كلمة مرور البريد',
    ],
    correct_answer: 'نسبة تحقيق هدف المبيعات الشهري',
  },
  {
    question_text: 'ما الهدف من إدارة المخزون؟',
    options: [
      'زيادة عدد الملفات الورقية',
      'توفير الكميات المناسبة وتقليل النقص أو التخزين الزائد',
      'حذف بيانات الموردين',
      'تغيير العلامة التجارية',
    ],
    correct_answer: 'توفير الكميات المناسبة وتقليل النقص أو التخزين الزائد',
  },
  {
    question_text: 'أي أداة تُستخدم بصورة شائعة لتحليل البيانات وإعداد الجداول في بيئة الأعمال؟',
    options: ['Microsoft Excel', 'Paint', 'Notepad فقط', 'BIOS'],
    correct_answer: 'Microsoft Excel',
  },
  {
    question_text: 'ما المقصود بنقطة التعادل Break-even Point؟',
    options: [
      'النقطة التي تتساوى فيها الإيرادات مع التكاليف',
      'أعلى راتب في الشركة',
      'أقل سعر في السوق',
      'تاريخ تأسيس الشركة',
    ],
    correct_answer: 'النقطة التي تتساوى فيها الإيرادات مع التكاليف',
  },
  {
    question_text: 'أي من الآتي يدخل ضمن عناصر المزيج التسويقي التقليدي 4Ps؟',
    options: ['Product', 'Password', 'Protocol', 'Processor'],
    correct_answer: 'Product',
  },
  {
    question_text: 'ما فائدة Power BI في مجال الأعمال؟',
    options: [
      'إصلاح أجهزة الحاسوب',
      'تحليل البيانات وإنشاء تقارير ولوحات معلومات',
      'إنشاء كلمات المرور',
      'تشغيل الشبكات فقط',
    ],
    correct_answer: 'تحليل البيانات وإنشاء تقارير ولوحات معلومات',
  },
  {
    question_text: 'ما المقصود بسلسلة التوريد Supply Chain؟',
    options: [
      'سلسلة منشورات على الإنترنت',
      'الأنشطة المرتبطة بتدفق المنتجات والمواد من المورد حتى العميل',
      'الهيكل الوظيفي فقط',
      'النظام المحاسبي فقط',
    ],
    correct_answer: 'الأنشطة المرتبطة بتدفق المنتجات والمواد من المورد حتى العميل',
  },
  {
    question_text: 'ما الغرض الأساسي من إعداد ميزانية Budget؟',
    options: [
      'التخطيط للإيرادات والمصروفات واستخدام الموارد المالية',
      'إنشاء بريد إلكتروني',
      'تغيير الهيكل التنظيمي تلقائيًا',
      'تصميم إعلان',
    ],
    correct_answer: 'التخطيط للإيرادات والمصروفات واستخدام الموارد المالية',
  },
  {
    question_text: 'في نظم المعلومات الإدارية MIS، ما الهدف الأساسي من النظام؟',
    options: [
      'توفير معلومات تدعم العمليات واتخاذ القرارات الإدارية',
      'إصلاح الشاشات',
      'إنتاج الإعلانات فقط',
      'زيادة عدد الاجتماعات',
    ],
    correct_answer: 'توفير معلومات تدعم العمليات واتخاذ القرارات الإدارية',
  },
  {
    question_text: 'ما المقصود بـ Business Process؟',
    options: [
      'مجموعة خطوات وأنشطة مترابطة لتحقيق هدف عمل محدد',
      'كلمة مرور المؤسسة',
      'نوع من أجهزة الشبكات',
      'إعلان تسويقي فقط',
    ],
    correct_answer: 'مجموعة خطوات وأنشطة مترابطة لتحقيق هدف عمل محدد',
  },
  {
    question_text: 'أي من الآتي يُعد مهارة مهمة في بيئة العمل؟',
    options: [
      'التواصل الفعال والعمل ضمن فريق',
      'تجاهل المواعيد',
      'عدم توثيق العمل',
      'مشاركة كلمات المرور',
    ],
    correct_answer: 'التواصل الفعال والعمل ضمن فريق',
  },
  {
    question_text: 'ما الاستخدام المهني الأنسب لأدوات الذكاء الاصطناعي في بيئة الأعمال؟',
    options: [
      'الاعتماد عليها دون مراجعة النتائج',
      'استخدامها للمساعدة في التحليل والبحث وصياغة المسودات مع مراجعة النتائج',
      'مشاركة المعلومات السرية معها دائمًا',
      'استبدال جميع قرارات الإدارة تلقائيًا',
    ],
    correct_answer: 'استخدامها للمساعدة في التحليل والبحث وصياغة المسودات مع مراجعة النتائج',
  },
]);

function buildDescriptionJson() {
  return JSON.stringify({
    template_id: TEMPLATE_ID,
    category: 'Field Training',
    kind: 'PRE_ASSESSMENT',
    bank: 'BUSINESS',
    language: 'ar',
    timezone: TIMEZONE,
    closes_at: CLOSES_AT,
    max_attempts: 1,
    shuffle_questions: false,
    shuffle_options: false,
    show_score_after_submit: true,
    reveal_correct_answers: false,
    auto_grade: true,
    require_all_answers: true,
    total_grade: TOTAL_SCORE,
    passing_score: PASSING_SCORE,
    diagnostic_only: true,
    contributes_to_final_score: false,
    body: DESCRIPTION_BODY,
    student_instructions: STUDENT_HELPER,
  });
}

function toBankQuestion(row, index) {
  return {
    question_text: row.question_text,
    question_type: 'multiple_choice',
    options: [...row.options],
    correct_answer: row.correct_answer,
    points: QUESTION_POINTS,
    is_required: true,
    sort_order: index,
  };
}

function toStorageQuestions() {
  return RAW_QUESTIONS.map((row, index) => prepareQuestionForStorage(toBankQuestion(row, index), index));
}

function validateBusinessPreBank() {
  if (RAW_QUESTIONS.length !== QUESTION_COUNT) {
    return `BUSINESS_PRE_2026 must contain ${QUESTION_COUNT} questions.`;
  }
  const prepared = RAW_QUESTIONS.map((row, index) => toBankQuestion(row, index));
  const validation = validateAssessmentQuestions(prepared);
  if (typeof validation === 'string') return validation;
  if (validation.totalPoints !== TOTAL_SCORE) {
    return `BUSINESS_PRE_2026 total points must equal ${TOTAL_SCORE}.`;
  }
  for (let i = 0; i < prepared.length; i += 1) {
    const q = prepared[i];
    if (!q.question_text || !String(q.question_text).trim()) {
      return `Q${i + 1}: blank question text`;
    }
    if (q.options.length !== 4) return `Q${i + 1}: must have 4 choices`;
    if (q.options.some((opt) => !String(opt || '').trim())) return `Q${i + 1}: blank choice`;
    if (q.points !== QUESTION_POINTS) return `Q${i + 1}: weight must be ${QUESTION_POINTS}`;
    const answer = normalizeCorrectAnswer(q.question_type, q.correct_answer, q.options);
    if (!q.options.includes(answer)) return `Q${i + 1}: correct answer missing from choices`;
  }
  return {
    ok: true,
    templateId: TEMPLATE_ID,
    bank: 'BUSINESS',
    questionCount: QUESTION_COUNT,
    totalPoints: TOTAL_SCORE,
  };
}

module.exports = {
  TEMPLATE_ID,
  ASSESSMENT_TITLE,
  DESCRIPTION_BODY,
  STUDENT_HELPER,
  QUESTION_COUNT,
  QUESTION_POINTS,
  TOTAL_SCORE,
  PASSING_SCORE,
  TIMEZONE,
  CLOSES_AT,
  RAW_QUESTIONS,
  buildDescriptionJson,
  toStorageQuestions,
  validateBusinessPreBank,
};
