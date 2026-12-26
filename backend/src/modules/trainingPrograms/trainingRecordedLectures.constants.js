'use strict';

const RECORDED_LECTURE_TYPE = 'RECORDED_LECTURE';

const PROVIDERS = Object.freeze({
  YOUTUBE: 'youtube',
});

const SOURCE_TYPES = Object.freeze({
  SINGLE: 'single',
  PLAYLIST: 'playlist',
  MANUAL: 'manual',
});

const STATUSES = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  HIDDEN: 'hidden',
});

const MSG = Object.freeze({
  notFound: 'المحاضرة المسجلة غير موجودة.',
  forbidden: 'لا تملك صلاحية الوصول إلى هذه المحاضرة.',
  duplicate: 'هذا الفيديو مضاف مسبقًا لهذه الدورة التدريبية.',
  sessionMismatch: 'الجلسة المحددة لا تتبع نفس الدورة التدريبية.',
  titleRequired: 'عنوان المحاضرة مطلوب.',
  youtubeUrlInvalid: 'رابط YouTube غير صالح.',
  youtubeVideoUnavailable: 'تعذر العثور على الفيديو أو الوصول إليه.',
  youtubePlaylistUnavailable: 'تعذر العثور على قائمة التشغيل أو الوصول إليها.',
  youtubePlaylistEmpty: 'لا توجد فيديوهات قابلة للاستيراد في قائمة التشغيل.',
  youtubeSelectionRequired: 'يرجى اختيار فيديوهات للاستيراد أو استيراد الكل.',
  youtubePlaylistSourceMissing: 'لا توجد قائمة تشغيل محفوظة لهذه الدورة.',
  youtubePlaylistSourceRequired: 'يرجى تحديد قائمة التشغيل المراد مزامنتها.',
  reorderFailed: 'تعذر حفظ ترتيب المحاضرات، يرجى المحاولة مرة أخرى.',
  reorderIncomplete: 'يجب أن يشمل الترتيب جميع محاضرات هذه الدورة.',
  statusInvalid: 'حالة المحاضرة غير معروفة.',
});

function statusFromMaterial(row) {
  const raw = String(row?.lecture_status || '').toLowerCase();
  if (raw === STATUSES.HIDDEN || raw === STATUSES.DRAFT || raw === STATUSES.PUBLISHED) return raw;
  return row?.is_published ? STATUSES.PUBLISHED : STATUSES.DRAFT;
}

function publishedFlagForStatus(status) {
  return String(status) === STATUSES.PUBLISHED;
}

module.exports = {
  RECORDED_LECTURE_TYPE,
  PROVIDERS,
  SOURCE_TYPES,
  STATUSES,
  MSG,
  statusFromMaterial,
  publishedFlagForStatus,
};
