const { ApiError } = require('../../utils/apiError');

function buildStudentWhere(query, studentUniversityId, studentUniversitySpecialtyId) {
  const and = [
    {
      field_training_opportunity_eligibility: {
        some: {
          is_active: true,
          university_id: studentUniversityId,
          university_specialty_id: studentUniversitySpecialtyId,
        },
      },
    },
  ];
  if (query.training_mode) and.push({ training_mode: query.training_mode });
  if (query.search) {
    const s = query.search.trim();
    if (s) {
      and.push({
        OR: [
          { title: { contains: s, mode: 'insensitive' } },
          { organization_name: { contains: s, mode: 'insensitive' } },
          { short_description: { contains: s, mode: 'insensitive' } },
          { specialties: { name_ar: { contains: s, mode: 'insensitive' } } },
          { specialties: { name_en: { contains: s, mode: 'insensitive' } } },
        ],
      });
    }
  }
  return { AND: and };
}

const FIELD_TRAINING_READ_ERROR_MSG = 'تعذر تحميل بيانات التدريب الميداني.';

function rethrowFieldTrainingReadError(err) {
  if (err instanceof ApiError) throw err;
  const msg = String(err?.message || '');
  if (
    err?.code === 'P2022' ||
    msg.includes('does not exist in the current database') ||
    (msg.includes('column') && msg.includes('does not exist'))
  ) {
    throw new ApiError(
      503,
      `${FIELD_TRAINING_READ_ERROR_MSG} يرجى تطبيق ترحيل قاعدة البيانات (prisma migrate deploy).`,
      null,
      'FIELD_TRAINING_SCHEMA_MISMATCH'
    );
  }
  throw new ApiError(500, FIELD_TRAINING_READ_ERROR_MSG, null, 'FIELD_TRAINING_READ_ERROR');
}

module.exports = {
  buildStudentWhere,
  rethrowFieldTrainingReadError,
};