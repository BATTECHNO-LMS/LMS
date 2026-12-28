const { z } = require('zod');

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

const opportunityIdParamSchema = z.object({
  opportunityId: z.string().uuid(),
});

const applicationIdParamSchema = z.object({
  applicationId: z.string().uuid(),
});

const opportunityApplicationParamSchema = z.object({
  id: z.string().uuid(),
  applicationId: z.string().uuid(),
});

const trainingModeSchema = z.enum(['onsite', 'remote', 'hybrid']);
const opportunityStatusSchema = z.enum(['draft', 'published', 'in_progress', 'archived']);
const applicationStatusSchema = z.enum(['pending', 'approved', 'rejected', 'cancelled']);

const optionalDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .nullable();

const submissionIdParamSchema = z.object({
  submissionId: z.string().uuid(),
});

const listAdminStatsQuerySchema = z.object({
  search: z.string().optional(),
  status: opportunityStatusSchema.optional(),
  training_mode: trainingModeSchema.optional(),
  specialty_id: z.string().uuid().optional(),
  from: optionalDateSchema,
  to: optionalDateSchema,
});

const listApplicationsQuerySchema = z.object({
  status: applicationStatusSchema.optional(),
  training_status: z
    .enum([
      'none',
      'pre_assessment_pending',
      'ready_for_training',
      'pre_assessment_completed',
      'in_training',
      'completed',
      'expelled',
    ])
    .optional(),
  university_id: z.string().uuid().optional(),
  university_specialty_id: z.string().uuid().optional(),
  specialty_id: z.string().uuid().optional(),
  search: z.string().optional(),
});

const commandCenterQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional(),
    page_size: z.coerce.number().int().min(1).max(100).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
    sort: z
      .enum([
        'highest_risk',
        'closest_to_completion',
        'lowest_score',
        'hours_remaining',
        'last_activity',
        'student_name',
      ])
      .optional(),
    quick_filter: z
      .enum([
        'all',
        'needs_attention',
        'near_completion',
        'not_ready',
        'post_incomplete',
        'tasks_overdue',
        'low_attendance',
        'lectures_incomplete',
        'ready_to_complete',
        'blocked',
      ])
      .optional(),
    quickFilter: z.string().optional(),
    risk_level: z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
    riskLevel: z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
    readiness: z.enum(['NOT_READY', 'NEARLY_READY', 'READY', 'COMPLETED']).optional(),
    completion_readiness: z.enum(['NOT_READY', 'NEARLY_READY', 'READY', 'COMPLETED']).optional(),
    risk_reason: z.string().max(80).optional(),
    riskReason: z.string().max(80).optional(),
    search: z.string().max(200).optional(),
    student: z.string().max(200).optional(),
    university_id: z.string().uuid().optional(),
    universityId: z.string().uuid().optional(),
  })
  .strict();

const listAdminQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: opportunityStatusSchema.optional(),
  training_mode: trainingModeSchema.optional(),
  specialty_id: z.string().uuid().optional(),
});

const eligibilityItemSchema = z.object({
  university_id: z.string().uuid(),
  university_specialty_id: z.string().uuid(),
  seats_limit: z.coerce.number().int().min(1).max(10000).optional().nullable(),
  is_active: z.coerce.boolean().optional(),
});

const hostOrganizationSchema = z
  .object({
    department: z.string().max(255).optional().nullable(),
    email: z.string().max(255).optional().nullable(),
    phone: z.string().max(80).optional().nullable(),
    fax: z.string().max(80).optional().nullable(),
    address: z.string().max(500).optional().nullable(),
    contact_person: z.string().max(255).optional().nullable(),
    field_supervisor_name: z.string().max(255).optional().nullable(),
    semester: z.string().max(80).optional().nullable(),
    academic_year: z.string().max(40).optional().nullable(),
    trainingHoursDisplayMode: z.enum(['TOTAL_COMPLETED_HOURS', 'DAILY_HOURS']).optional().nullable(),
    expectedTrainingDays: z.coerce.number().int().min(1).max(365).optional().nullable(),
  })
  .optional()
  .nullable();

const opportunityBodySchema = z.object({
  title: z.string().min(1).max(255),
  specialty_id: z.string().uuid(),
  eligibility: z.array(eligibilityItemSchema).min(1),
  assigned_instructor_id: z.string().uuid().optional().nullable(),
  organization_name: z.string().max(255).optional().nullable(),
  host_organization: hostOrganizationSchema,
  location: z.string().min(1).max(255),
  training_mode: trainingModeSchema,
  short_description: z.string().max(2000).optional().nullable(),
  description: z.string().max(50000).optional().nullable(),
  requirements: z.string().max(50000).optional().nullable(),
  benefits: z.string().max(50000).optional().nullable(),
  seats_limit: z.coerce.number().int().min(1).max(10000).optional().nullable(),
  required_training_hours: z.coerce
    .number({ invalid_type_error: 'عدد الساعات التدريبية المطلوبة يجب أن يكون رقمًا صحيحًا' })
    .int({ message: 'عدد الساعات التدريبية المطلوبة يجب أن يكون رقمًا صحيحًا' })
    .positive({ message: 'عدد الساعات التدريبية المطلوبة يجب أن يكون أكبر من صفر' })
    .max(10000, { message: 'عدد الساعات التدريبية المطلوبة كبير جدًا' }),
  start_date: optionalDateSchema,
  end_date: optionalDateSchema,
  application_deadline: optionalDateSchema,
  requires_pre_assessment: z.coerce.boolean().optional(),
  requires_post_assessment: z.coerce.boolean().optional(),
  requires_final_task: z.coerce.boolean().optional(),
  minimum_attendance_percentage: z.coerce.number().int().min(0).max(100).optional().nullable(),
  minimum_post_assessment_score: z.coerce.number().min(0).max(100).optional().nullable(),
  completion_rules: z.record(z.unknown()).optional().nullable(),
});

const updateOpportunityBodySchema = opportunityBodySchema.partial().extend({
  eligibility: z.array(eligibilityItemSchema).min(1).optional(),
  // Legacy opportunities may keep null; clearing is allowed on update only.
  required_training_hours: z.coerce
    .number({ invalid_type_error: 'عدد الساعات التدريبية المطلوبة يجب أن يكون رقمًا صحيحًا' })
    .int({ message: 'عدد الساعات التدريبية المطلوبة يجب أن يكون رقمًا صحيحًا' })
    .positive({ message: 'عدد الساعات التدريبية المطلوبة يجب أن يكون أكبر من صفر' })
    .max(10000, { message: 'عدد الساعات التدريبية المطلوبة كبير جدًا' })
    .optional()
    .nullable(),
});

const applyBodySchema = z.object({
  student_message: z.string().max(5000).optional().nullable(),
});

const reviewApplicationBodySchema = z.object({
  status: z.enum(['approved', 'rejected']),
  admin_note: z.string().max(5000).optional().nullable(),
});

const listStudentQuerySchema = z.object({
  search: z.string().optional(),
  training_mode: trainingModeSchema.optional(),
});

const listCompletionLettersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  issuance_status: z.enum(['issued', 'pending', 'ineligible', 'error']).optional(),
  supervisor_id: z.string().uuid().optional(),
});

const bulkIssueBodySchema = z.object({
  retry_failed_ids: z.array(z.string().uuid()).optional().default([]),
});

const bulkStudentReportsExportBodySchema = z.object({
  eligibility_status: z.string().max(64).optional().nullable(),
  training_status: z.string().max(64).optional().nullable(),
  search: z.string().max(200).optional().nullable(),
  sync: z.boolean().optional(),
});

const jobIdParamSchema = z.object({
  id: z.string().uuid(),
  jobId: z.string().uuid(),
});

const applySupervisorImportBodySchema = z.object({
  batch_id: z.string().uuid(),
  confirm_reassignments: z.boolean().optional().default(false),
  preview: z.any().optional(),
});

const resolveSupervisorImportBodySchema = z.object({
  batch_id: z.string().uuid(),
  resolutions: z.record(z.string(), z.string().uuid()),
});

const taskIdParamSchema = z.object({
  taskId: z.string().uuid(),
});

const taskBodySchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(10000).optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(10000).optional(),
  due_date: optionalDateSchema,
  ai_self_evaluation_prompt: z.string().max(20000).optional().nullable(),
  /** @deprecated prefer grading_mode */
  requires_ai_self_evaluation: z.coerce.boolean().optional(),
  grading_mode: z
    .enum(['AI', 'MANUAL', 'NONE', 'AUTOMATED', 'HYBRID', 'LIVE', 'ai', 'manual', 'none', 'automated', 'hybrid', 'live'])
    .optional()
    .transform((v) => (v == null ? undefined : String(v).toUpperCase())),
  max_attempts: z.coerce.number().int().min(1).max(100).optional().nullable(),
  unlimited_attempts: z.coerce.boolean().optional(),
  resubmission_deadline: z.string().max(40).optional().nullable(),
  passing_threshold: z.coerce.number().min(0).max(1000).optional().nullable(),
  grade_selection_policy: z.enum(['LATEST', 'HIGHEST', 'FIRST_PASSING']).optional(),
  is_final_task: z.coerce.boolean().optional(),
  is_required: z.coerce.boolean().optional(),
  instruction_file_id: z.string().uuid().optional().nullable(),
  remove_instruction_file: z.coerce.boolean().optional(),
  assignment_mode: z.enum(['ALL_SPECIALIZATIONS', 'SELECTED_SPECIALIZATIONS', 'SELECTED_STUDENTS']).optional(),
  category: z.string().max(80).optional().nullable(),
  estimated_hours: z.coerce.number().min(0).max(1000).optional().nullable(),
  unconfigured_specialization_policy: z.enum(['MANDATORY', 'OPTIONAL', 'NOT_APPLICABLE']).optional(),
  specialization_rules: z
    .array(
      z.object({
        specialty_id: z.string().uuid().optional().nullable(),
        university_specialty_id: z.string().uuid().optional().nullable(),
        group_id: z.string().uuid().optional().nullable(),
        requirement: z.enum(['MANDATORY', 'OPTIONAL', 'NOT_APPLICABLE']),
      })
    )
    .optional(),
  student_assignments: z
    .array(
      z.object({
        student_id: z.string().uuid(),
        requirement: z.enum(['MANDATORY', 'OPTIONAL', 'NOT_APPLICABLE']),
        reason: z.string().max(1000).optional().nullable(),
      })
    )
    .optional(),
  student_overrides: z
    .array(
      z.object({
        student_id: z.string().uuid(),
        requirement: z.enum(['MANDATORY', 'OPTIONAL', 'NOT_APPLICABLE']),
        reason: z.string().max(1000),
      })
    )
    .optional(),
  assignment_change_reason: z.string().max(1000).optional().nullable(),
  confirm_published_assignment_change: z.coerce.boolean().optional(),
  apply_to_completed_enrollments: z.coerce.boolean().optional(),
  library_template_id: z.string().uuid().optional().nullable(),
  task_id: z.string().uuid().optional(),
  task_type: z
    .enum([
      'DOCUMENT_ASSIGNMENT',
      'PROGRAMMING_ASSIGNMENT',
      'PRACTICAL_LAB',
      'RESEARCH_ASSIGNMENT',
      'DESIGN_ASSIGNMENT',
      'VIDEO_ASSIGNMENT',
      'ONLINE_QUIZ',
      'CASE_STUDY',
      'TEAM_ASSIGNMENT',
      'TECHNICAL_INTERVIEW',
      'FINAL_PROJECT',
    ])
    .optional()
    .nullable(),
  submission_config: z.record(z.any()).optional().nullable(),
  linked_assessment_id: z.string().uuid().optional().nullable(),
});

const updateTaskBodySchema = taskBodySchema.partial();

const sessionIdParamSchema = z.object({
  sessionId: z.string().uuid(),
});

function normalizeTimeValue(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return trimmed;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function normalizeOptionalUrl(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

const timeSchema = z.preprocess(
  (value) => normalizeTimeValue(value),
  z.string().regex(/^\d{2}:\d{2}$/, { message: 'Time must be in HH:MM format' })
);

const sessionDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Session date must be YYYY-MM-DD' });

const zoomLinkSchema = z.preprocess(
  (value) => normalizeOptionalUrl(value),
  z.union([z.string().url({ message: 'Invalid zoom link URL' }).max(2000), z.null()]).optional()
);

const sessionFieldsSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(10000).optional().nullable(),
  session_date: sessionDateSchema,
  start_time: timeSchema,
  end_time: timeSchema,
  zoom_link: zoomLinkSchema,
  is_required: z.coerce.boolean().optional(),
});

function refineSessionTimes(data, ctx) {
  if (!data.start_time || !data.end_time) return;
  const [sh, sm] = data.start_time.split(':').map(Number);
  const [eh, em] = data.end_time.split(':').map(Number);
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (!(end > start)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['end_time'],
      message: 'وقت نهاية الجلسة يجب أن يكون بعد وقت البداية',
    });
  }
}

const sessionBodySchema = sessionFieldsSchema.superRefine(refineSessionTimes);
const updateSessionBodySchema = sessionFieldsSchema.partial().superRefine(refineSessionTimes);

const attendanceRecordSchema = z.object({
  applicationId: z.string().uuid().optional(),
  application_id: z.string().uuid().optional(),
  studentId: z.string().uuid().optional(),
  student_id: z.string().uuid().optional(),
  status: z.enum(['present', 'absent', 'late', 'excused', 'unconfirmed']),
  note: z.string().max(2000).optional().nullable(),
  manual_reason: z.string().max(2000).optional().nullable(),
  reason: z.string().max(2000).optional().nullable(),
}).superRefine((data, ctx) => {
  if (!(data.applicationId || data.application_id)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'applicationId مطلوب', path: ['applicationId'] });
  }
  if (!(data.studentId || data.student_id)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'studentId مطلوب', path: ['studentId'] });
  }
});

const saveAttendanceBodySchema = z.object({
  records: z.array(attendanceRecordSchema).min(1),
});

const openAttendanceWindowBodySchema = z.object({
  duration_seconds: z.coerce.number().int().optional(),
  mode: z.enum(['normal', 'late']).optional(),
  notes: z.string().max(2000).optional().nullable(),
  code: z.string().trim().min(4).max(12).optional().nullable(),
});

const confirmAttendanceWindowBodySchema = z.object({
  windowId: z.string().uuid().optional(),
  window_id: z.string().uuid().optional(),
  code: z.string().trim().min(4).max(12),
}).superRefine((data, ctx) => {
  if (!(data.windowId || data.window_id)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'windowId مطلوب', path: ['windowId'] });
  }
});

const confirmQrAttendanceBodySchema = z.object({
  token: z.string().trim().min(8).max(4000).optional(),
  qr_token: z.string().trim().min(8).max(4000).optional(),
  t: z.string().trim().min(8).max(4000).optional(),
  sessionId: z.string().uuid().optional(),
}).superRefine((data, ctx) => {
  if (!(data.token || data.qr_token || data.t)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'token مطلوب', path: ['token'] });
  }
});

const interventionOpenBodySchema = z.object({
  application_id: z.string().uuid().optional(),
  applicationId: z.string().uuid().optional(),
  case_type: z.enum([
    'LOW_ATTENDANCE',
    'TASKS_OVERDUE',
    'LOW_PERFORMANCE',
    'MISSING_POST',
    'HOURS_INCOMPLETE',
    'INACTIVITY',
    'BEHAVIOR_CONCERN',
    'SUPERVISOR_CONCERN',
    'STUDENT_SUPPORT',
    'OTHER',
  ]),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  title: z.string().trim().min(1).max(255).optional(),
  reason: z.string().max(4000).optional().nullable(),
  description: z.string().max(8000).optional().nullable(),
  assigned_to_id: z.string().uuid().optional().nullable(),
  assignedToId: z.string().uuid().optional().nullable(),
  due_at: z.string().datetime().optional().nullable(),
  follow_up_at: z.string().datetime().optional().nullable(),
  source: z.enum(['MANUAL', 'RISK_ENGINE_SUGGESTED']).optional(),
}).superRefine((data, ctx) => {
  if (!(data.application_id || data.applicationId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'application_id مطلوب', path: ['application_id'] });
  }
});

const interventionFollowUpBodySchema = z.object({
  action: z.enum([
    'COMMENT_ADDED',
    'STUDENT_CONTACTED',
    'SUPERVISOR_CONTACTED',
    'WARNING_SENT',
    'MEETING_HELD',
    'ACTION_PLAN_CREATED',
    'FOLLOW_UP_ADDED',
    'STATUS_CHANGED',
    'ASSIGNED',
  ]).optional(),
  note: z.string().max(8000).optional().nullable(),
  next_step: z.string().max(2000).optional().nullable(),
  follow_up_at: z.string().datetime().optional().nullable(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'MONITORING']).optional(),
  assigned_to_id: z.string().uuid().optional().nullable(),
  student_visible: z.boolean().optional(),
});

const interventionAssignBodySchema = z.object({
  assigned_to_id: z.string().uuid().optional(),
  assignedToId: z.string().uuid().optional(),
  note: z.string().max(2000).optional().nullable(),
}).superRefine((data, ctx) => {
  if (!(data.assigned_to_id || data.assignedToId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'assigned_to_id مطلوب', path: ['assigned_to_id'] });
  }
});

const interventionResolveBodySchema = z.object({
  resolution: z.enum([
    'IMPROVED',
    'REQUIREMENT_COMPLETED',
    'WARNING_ISSUED',
    'REFERRED',
    'NO_FURTHER_ACTION',
    'TRAINING_ENDED',
    'OTHER',
  ]),
  resolution_note: z.string().trim().min(1).max(4000).optional(),
  note: z.string().trim().min(1).max(4000).optional(),
  close: z.boolean().optional(),
  student_visible: z.boolean().optional(),
});

const externalSupervisorAssignBodySchema = z.object({
  supervisor_user_id: z.string().uuid().optional(),
  supervisorUserId: z.string().uuid().optional(),
  application_id: z.string().uuid().optional().nullable(),
  applicationId: z.string().uuid().optional().nullable(),
  organization_label: z.string().max(255).optional().nullable(),
}).superRefine((data, ctx) => {
  if (!(data.supervisor_user_id || data.supervisorUserId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'supervisor_user_id مطلوب', path: ['supervisor_user_id'] });
  }
});

const manualAttendanceBodySchema = z.object({
  status: z.enum(['present', 'absent', 'late', 'excused', 'unconfirmed']),
  manual_reason: z.string().trim().min(1).max(2000).optional(),
  reason: z.string().trim().min(1).max(2000).optional(),
  note: z.string().max(2000).optional().nullable(),
}).superRefine((data, ctx) => {
  if (!(data.manual_reason || data.reason)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'سبب التعديل اليدوي مطلوب',
      path: ['manual_reason'],
    });
  }
});

const markAllPresentBodySchema = z.object({
  reason: z.string().trim().min(1).max(2000).optional(),
  manual_reason: z.string().trim().min(1).max(2000).optional(),
  mode: z.enum(['safe', 'replace_all']).optional().default('safe'),
}).superRefine((data, ctx) => {
  if (!(data.reason || data.manual_reason)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'سبب وضع الكل حاضر مطلوب',
      path: ['reason'],
    });
  }
});

const studentIdParamSchema = z.object({
  studentId: z.string().uuid(),
});

const assessmentTypeParamSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(['pre', 'post']),
});

const assessmentQuestionSchema = z.object({
  question_text: z.string().max(5000),
  question_type: z.enum([
    'multiple_choice',
    'true_false',
    'short_answer',
    'short_text',
    'long_text',
    'multi_select',
  ]),
  options: z.unknown().optional().nullable(),
  correct_answer: z.unknown().optional().nullable(),
  points: z.coerce.number().min(0).max(1000).optional(),
  is_required: z.coerce.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).optional(),
});

const assessmentClosesAtSchema = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (value == null || value === '') return null;
  return value;
}, z.union([z.string().min(1).max(64), z.null()]).optional());

const assessmentBodySchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(10000).optional().nullable(),
  passing_score: z.coerce.number().min(0).max(100).optional().nullable(),
  status: z.enum(['draft', 'published', 'closed']).optional(),
  closes_at: assessmentClosesAtSchema,
  questions: z.array(assessmentQuestionSchema).optional(),
});

const submitAssessmentBodySchema = z.object({
  answers: z.record(z.unknown()),
});

const expelBodySchema = z.object({
  reason: z.string().min(1).max(5000),
  allowReapply: z.coerce.boolean().optional(),
  notifyStudent: z.coerce.boolean().optional(),
});

const requestExpulsionBodySchema = z.object({
  reason: z.string().trim().min(1).max(5000),
});

const aiSelfEvalBodySchema = z
  .object({
    studentDescription: z.string().trim().min(20).max(20000).optional(),
    /** @deprecated use studentDescription */
    studentInput: z.string().trim().min(20).max(20000).optional(),
    uploadedFileId: z.string().uuid().optional().nullable(),
    uploadedFileIds: z.array(z.string().uuid()).max(10).optional(),
    projectUrl: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .nullable()
      .refine((v) => v == null || v === '' || /^https?:\/\//i.test(v), {
        message: 'الرابط يجب أن يبدأ بـ http:// أو https://',
      }),
  })
  .superRefine((data, ctx) => {
    const description = (data.studentDescription || data.studentInput || '').trim();
    if (description.length < 20) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'يجب كتابة وصف لما أنجزته (20 حرفًا على الأقل)',
        path: ['studentDescription'],
      });
    }
    const hasFile =
      Boolean(data.uploadedFileId) ||
      (Array.isArray(data.uploadedFileIds) && data.uploadedFileIds.length > 0);
    const hasUrl = Boolean(data.projectUrl?.trim());
    if (!hasFile && !hasUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'أرفق ملفًا أو أدخل رابطًا عامًا للعمل مع الوصف',
        path: ['uploadedFileId'],
      });
    }
  });

const taskSubmitFieldsSchema = z.object({
  fileId: z.string().uuid().optional().nullable(),
  fileIds: z.array(z.string().uuid()).max(10).optional(),
  project_url: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .refine((v) => v == null || v === '' || /^https?:\/\//i.test(v), {
      message: 'الرابط يجب أن يبدأ بـ http:// أو https://',
    }),
  student_self_evaluation_input: z.string().max(20000).optional().nullable(),
  solution_notes: z.string().max(20000).optional().nullable(),
  ai_prompt_used: z.string().max(50000).optional().nullable(),
  ai_model_provider: z.string().max(80).optional().nullable(),
  ai_model_name: z.string().max(120).optional().nullable(),
  ai_raw_response: z.string().max(100000).optional().nullable(),
  ai_response_inserted_text: z.string().max(100000).optional().nullable(),
  final_student_notes: z.string().max(10000).optional().nullable(),
  analysis_file_id: z.string().uuid().optional().nullable(),
  file_extraction_status: z.string().max(40).optional().nullable(),
  file_extracted_text: z.string().max(100000).optional().nullable(),
  url_extraction_status: z.string().max(40).optional().nullable(),
  url_extracted_text: z.string().max(100000).optional().nullable(),
  extraction_errors: z.string().max(10000).optional().nullable(),
  ai_evaluated_at: z
    .union([z.string().datetime(), z.string().min(1), z.null()])
    .optional()
    .nullable(),
  github_url: z.string().trim().max(2000).optional().nullable(),
  github_branch: z.string().trim().max(200).optional().nullable(),
  github_commit: z.string().trim().max(64).optional().nullable(),
  project_description: z.string().max(10000).optional().nullable(),
  setup_instructions: z.string().max(10000).optional().nullable(),
  supporting_documentation: z.string().max(20000).optional().nullable(),
  figma_url: z.string().trim().max(2000).optional().nullable(),
  video_url: z.string().trim().max(2000).optional().nullable(),
  website_url: z.string().trim().max(2000).optional().nullable(),
  written_answer: z.string().max(20000).optional().nullable(),
  structured_response: z.union([z.string().max(20000), z.record(z.any())]).optional().nullable(),
  submission_payload: z.record(z.any()).optional().nullable(),
  idempotency_key: z.string().trim().max(80).optional().nullable(),
  confirm_submit: z.coerce.boolean().optional(),
});

const reviewSubmissionBodySchema = z.object({
  review_status: z.enum([
    'approved',
    'rejected',
    'needs_revision',
    'submitted',
    'under_review',
    'graded',
    'pending',
  ]),
  instructor_feedback: z.string().max(5000).optional().nullable(),
  manual_feedback: z.string().max(5000).optional().nullable(),
  manual_score: z.coerce.number().min(0).max(1000).optional().nullable(),
  max_score: z.coerce.number().min(0).max(1000).optional().nullable(),
});

const assessmentIdParamSchema = z.object({
  assessmentId: z.string().uuid(),
});

const attemptIdParamSchema = z.object({
  attemptId: z.string().uuid(),
});

const gradeAttemptBodySchema = z.object({
  grades: z
    .array(
      z.object({
        question_id: z.string().uuid(),
        awarded_points: z.coerce.number().min(0),
      })
    )
    .min(1),
});

const createAssessmentBodySchema = assessmentBodySchema.extend({
  type: z.enum(['pre', 'post']),
});

const updateAssessmentBodySchema = assessmentBodySchema.partial();

/** Replace total completed hours for an application (Model A aggregate). */
const updateApplicationHoursBodySchema = z.object({
  completed_hours: z.coerce.number().int().min(0).max(10000),
  note: z.string().max(2000).optional().nullable(),
  /** Optimistic concurrency: must match current completed_training_hours (null-aware). */
  expected_completed_hours: z.preprocess((value) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return value;
  }, z.union([z.null(), z.coerce.number().int().min(0).max(10000)]).optional()),
});

const comprehensiveReportQuerySchema = z.object({
  activity_category: z.string().optional(),
  activity_limit: z.coerce.number().int().min(1).max(200).optional(),
});

module.exports = {
  uuidParamSchema,
  opportunityIdParamSchema,
  applicationIdParamSchema,
  opportunityApplicationParamSchema,
  comprehensiveReportQuerySchema,
  submissionIdParamSchema,
  taskIdParamSchema,
  sessionIdParamSchema,
  studentIdParamSchema,
  assessmentIdParamSchema,
  attemptIdParamSchema,
  assessmentTypeParamSchema,
  taskBodySchema,
  updateTaskBodySchema,
  sessionBodySchema,
  updateSessionBodySchema,
  saveAttendanceBodySchema,
  openAttendanceWindowBodySchema,
  confirmAttendanceWindowBodySchema,
  confirmQrAttendanceBodySchema,
  interventionOpenBodySchema,
  interventionFollowUpBodySchema,
  interventionAssignBodySchema,
  interventionResolveBodySchema,
  externalSupervisorAssignBodySchema,
  manualAttendanceBodySchema,
  markAllPresentBodySchema,
  assessmentBodySchema,
  createAssessmentBodySchema,
  updateAssessmentBodySchema,
  submitAssessmentBodySchema,
  gradeAttemptBodySchema,
  reviewSubmissionBodySchema,
  updateApplicationHoursBodySchema,
  expelBodySchema,
  requestExpulsionBodySchema,
  aiSelfEvalBodySchema,
  taskSubmitFieldsSchema,
  taskDraftFieldsSchema: taskSubmitFieldsSchema,
  listAdminQuerySchema,
  listApplicationsQuerySchema,
  commandCenterQuerySchema,
  logbookEntryBodySchema: z
    .object({
      entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      activity: z.string().min(1).max(5000),
      learning_outcome: z.string().min(1).max(5000),
      skills: z.string().max(2000).optional().nullable(),
      challenges: z.string().max(5000).optional().nullable(),
      outcome: z.string().max(5000).optional().nullable(),
      reported_hours: z.coerce.number().min(0).max(24).optional().nullable(),
    })
    .strict(),
  logbookEntryUpdateBodySchema: z
    .object({
      entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      activity: z.string().min(1).max(5000).optional(),
      learning_outcome: z.string().min(1).max(5000).optional(),
      skills: z.string().max(2000).optional().nullable(),
      challenges: z.string().max(5000).optional().nullable(),
      outcome: z.string().max(5000).optional().nullable(),
      reported_hours: z.coerce.number().min(0).max(24).optional().nullable(),
    })
    .strict(),
  logbookEntryIdParamSchema: z.object({
    entryId: z.string().uuid(),
  }),
  logbookAttachmentIdParamSchema: z.object({
    attachmentId: z.string().uuid(),
  }),
  logbookListQuerySchema: z
    .object({
      page: z.coerce.number().int().min(1).optional(),
      page_size: z.coerce.number().int().min(1).max(100).optional(),
      status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'REVISION_REQUESTED']).optional(),
      search: z.string().max(200).optional(),
      student_id: z.string().uuid().optional(),
      from: optionalDateSchema,
      to: optionalDateSchema,
      university_id: z.string().uuid().optional(),
    })
    .strict(),
  logbookRevisionBodySchema: z
    .object({
      comment: z.string().min(1).max(4000),
      revision_comment: z.string().min(1).max(4000).optional(),
    })
    .strict(),
  listAdminStatsQuerySchema,
  opportunityBodySchema,
  updateOpportunityBodySchema,
  applyBodySchema,
  reviewApplicationBodySchema,
  listStudentQuerySchema,
  listCompletionLettersQuerySchema,
  bulkIssueBodySchema,
  bulkStudentReportsExportBodySchema,
  jobIdParamSchema,
  applySupervisorImportBodySchema,
  resolveSupervisorImportBodySchema,
};
