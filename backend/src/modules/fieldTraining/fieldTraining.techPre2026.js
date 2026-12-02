'use strict';

/**
 * TECH_PRE_2026 — Field Training PRE for technology faculties/opportunities.
 * Diagnostic only; excluded from final Field Training /100 score.
 */

const {
  prepareQuestionForStorage,
  validateAssessmentQuestions,
  normalizeCorrectAnswer,
} = require('./fieldTraining.assessmentQuestions');

const TEMPLATE_ID = 'TECH_PRE_2026';
const ASSESSMENT_TITLE = 'التقييم القبلي - المسارات التقنية';
const DESCRIPTION_BODY =
  'يهدف هذا التقييم إلى قياس المستوى التقني الأولي للطالب في البرمجة وقواعد البيانات والشبكات والأمن السيبراني وهندسة البرمجيات والبيانات قبل بدء التدريب. نتيجة التقييم تشخيصية ولا تدخل ضمن الدرجة النهائية للتدريب الميداني.';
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
    question_text: 'ما الوظيفة الأساسية لنظام التشغيل Operating System؟',
    options: [
      'إدارة موارد الجهاز وتشغيل البرامج',
      'تصميم الشعارات فقط',
      'إنشاء الإعلانات',
      'إدارة الحسابات المالية فقط',
    ],
    correct_answer: 'إدارة موارد الجهاز وتشغيل البرامج',
  },
  {
    question_text: 'أي من الآتي يُستخدم لتخزين البيانات بصورة منظمة في قاعدة بيانات علائقية؟',
    options: ['Tables', 'Pixels', 'Frames', 'Routers'],
    correct_answer: 'Tables',
  },
  {
    question_text: 'ما وظيفة الأمر SELECT في SQL؟',
    options: [
      'حذف نظام التشغيل',
      'استرجاع البيانات من قاعدة البيانات',
      'إنشاء شبكة Wi-Fi',
      'تشفير القرص',
    ],
    correct_answer: 'استرجاع البيانات من قاعدة البيانات',
  },
  {
    question_text: 'ما المقصود بعنوان IP؟',
    options: [
      'معرف يستخدم لتحديد جهاز على الشبكة',
      'نوع من قواعد البيانات',
      'لغة برمجة',
      'برنامج تصميم',
    ],
    correct_answer: 'معرف يستخدم لتحديد جهاز على الشبكة',
  },
  {
    question_text: 'أي بروتوكول يُستخدم عادةً لتصفح مواقع الويب بصورة مشفرة؟',
    options: ['HTTPS', 'FTP فقط', 'SMTP', 'ARP'],
    correct_answer: 'HTTPS',
  },
  {
    question_text: 'ما المقصود بالخوارزمية Algorithm؟',
    options: [
      'خطوات منطقية مرتبة لحل مشكلة أو تنفيذ مهمة',
      'جهاز لتوجيه الشبكات',
      'نوع شاشة',
      'برنامج محاسبي',
    ],
    correct_answer: 'خطوات منطقية مرتبة لحل مشكلة أو تنفيذ مهمة',
  },
  {
    question_text: 'أي من الآتي مثال على لغة برمجة؟',
    options: ['Python', 'HTTP', 'RAM', 'DNS'],
    correct_answer: 'Python',
  },
  {
    question_text: 'ما وظيفة Git بصورة أساسية؟',
    options: [
      'إدارة وتتبع إصدارات وتغييرات الشيفرة البرمجية',
      'زيادة سرعة الإنترنت',
      'إنشاء قواعد البيانات تلقائيًا',
      'حماية الشاشة',
    ],
    correct_answer: 'إدارة وتتبع إصدارات وتغييرات الشيفرة البرمجية',
  },
  {
    question_text: 'ما المقصود بـ API؟',
    options: [
      'واجهة تسمح للأنظمة أو التطبيقات بالتواصل وتبادل البيانات',
      'جهاز تخزين',
      'نوع من الكابلات',
      'نظام محاسبي',
    ],
    correct_answer: 'واجهة تسمح للأنظمة أو التطبيقات بالتواصل وتبادل البيانات',
  },
  {
    question_text: 'أي من الآتي يُعد مبدأً أساسيًا في الأمن السيبراني؟',
    options: [
      'السرية والسلامة والتوافر',
      'السرعة والحجم واللون',
      'السعر والتسويق والتوزيع',
      'الرواتب والإجازات',
    ],
    correct_answer: 'السرية والسلامة والتوافر',
  },
  {
    question_text: 'ما المقصود بالتصيد الإلكتروني Phishing؟',
    options: [
      'محاولة خداع المستخدم للحصول على معلومات حساسة',
      'تحسين أداء قاعدة البيانات',
      'ضغط الملفات',
      'تحديث نظام التشغيل',
    ],
    correct_answer: 'محاولة خداع المستخدم للحصول على معلومات حساسة',
  },
  {
    question_text: 'ما أفضل ممارسة لكلمة مرور قوية؟',
    options: [
      'استخدام كلمة المرور نفسها في كل المواقع',
      'استخدام كلمة طويلة وفريدة وصعبة التخمين',
      'مشاركة كلمة المرور مع الزملاء',
      'استخدام 123456',
    ],
    correct_answer: 'استخدام كلمة طويلة وفريدة وصعبة التخمين',
  },
  {
    question_text: 'ما الهدف من Software Testing؟',
    options: [
      'اكتشاف الأخطاء والتحقق من أن النظام يعمل حسب المتطلبات',
      'زيادة حجم الملفات',
      'حذف قاعدة البيانات',
      'تغيير اسم المشروع فقط',
    ],
    correct_answer: 'اكتشاف الأخطاء والتحقق من أن النظام يعمل حسب المتطلبات',
  },
  {
    question_text: 'في تطوير البرمجيات، ما المقصود بـ Frontend؟',
    options: [
      'الجزء الذي يتفاعل معه المستخدم عادةً',
      'قاعدة البيانات فقط',
      'جهاز الراوتر',
      'نظام النسخ الاحتياطي فقط',
    ],
    correct_answer: 'الجزء الذي يتفاعل معه المستخدم عادةً',
  },
  {
    question_text: 'ما المقصود بـ Machine Learning؟',
    options: [
      'مجال يسمح للنماذج بتعلم أنماط من البيانات لتنفيذ مهام أو تنبؤات',
      'صيانة الأجهزة يدويًا',
      'إنشاء شبكات LAN فقط',
      'نوع من أنظمة المحاسبة',
    ],
    correct_answer: 'مجال يسمح للنماذج بتعلم أنماط من البيانات لتنفيذ مهام أو تنبؤات',
  },
  {
    question_text: 'لماذا يتم تقسيم البيانات إلى Training Data وTest Data عند بناء نموذج تعلم آلي؟',
    options: [
      'لتقييم أداء النموذج على بيانات لم يتدرب عليها',
      'لزيادة حجم الشاشة',
      'لتغيير لغة البرمجة',
      'لتقليل عدد المستخدمين',
    ],
    correct_answer: 'لتقييم أداء النموذج على بيانات لم يتدرب عليها',
  },
  {
    question_text: 'ما وظيفة Firewall؟',
    options: [
      'مراقبة والتحكم في حركة الشبكة وفق قواعد أمنية',
      'تصميم صفحات الويب',
      'إعداد التقارير المالية',
      'تخزين كلمات المرور كنص واضح',
    ],
    correct_answer: 'مراقبة والتحكم في حركة الشبكة وفق قواعد أمنية',
  },
  {
    question_text: 'ما المقصود بـ Debugging؟',
    options: [
      'اكتشاف وتحليل وإصلاح الأخطاء في البرامج',
      'إنشاء إعلان',
      'حذف جميع الاختبارات',
      'زيادة سرعة المعالج',
    ],
    correct_answer: 'اكتشاف وتحليل وإصلاح الأخطاء في البرامج',
  },
  {
    question_text: 'أي من الآتي يعبّر بصورة أفضل عن Database Primary Key؟',
    options: [
      'حقل يميز كل سجل بصورة فريدة',
      'كلمة مرور قاعدة البيانات',
      'عنوان موقع إلكتروني',
      'نسخة احتياطية',
    ],
    correct_answer: 'حقل يميز كل سجل بصورة فريدة',
  },
  {
    question_text: 'ما الممارسة الصحيحة عند استخدام أدوات الذكاء الاصطناعي في العمل التقني؟',
    options: [
      'نسخ أي كود يتم توليده إلى الإنتاج دون فحص',
      'مراجعة المخرجات واختبارها والتحقق منها قبل الاعتماد عليها',
      'إرسال جميع الأسرار ومفاتيح API إلى الأداة',
      'إلغاء الاختبارات لأن الذكاء الاصطناعي كتب الكود',
    ],
    correct_answer: 'مراجعة المخرجات واختبارها والتحقق منها قبل الاعتماد عليها',
  },
]);

function buildDescriptionJson() {
  return JSON.stringify({
    template_id: TEMPLATE_ID,
    category: 'Field Training',
    kind: 'PRE_ASSESSMENT',
    bank: 'TECHNOLOGY',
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

function validateTechPreBank() {
  if (RAW_QUESTIONS.length !== QUESTION_COUNT) {
    return `TECH_PRE_2026 must contain ${QUESTION_COUNT} questions.`;
  }
  const prepared = RAW_QUESTIONS.map((row, index) => toBankQuestion(row, index));
  const validation = validateAssessmentQuestions(prepared);
  if (typeof validation === 'string') return validation;
  if (validation.totalPoints !== TOTAL_SCORE) {
    return `TECH_PRE_2026 total points must equal ${TOTAL_SCORE}.`;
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
    bank: 'TECHNOLOGY',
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
  validateTechPreBank,
};
