'use strict';

const { z } = require('zod');
const { ApiError } = require('../../utils/apiError');
const { TRANSITIONS } = require('./admission.status');

const CATEGORIES = ['UNIVERSITY_FT', 'BTEC_IT', 'BTEC_BUSINESS', 'OTHER'];
const DELIVERY = ['FACE_TO_FACE', 'ONLINE', 'HYBRID'];
const CAMPAIGN_STATUS = ['draft', 'published', 'closed', 'archived'];
const GROUP_STATUS = ['draft', 'open', 'full', 'in_progress', 'completed', 'cancelled'];
const APP_STATUS = Object.keys(TRANSITIONS);

const blankToNull = (v) => (v === '' || v === undefined ? null : v);
const uuid = z.string().uuid();
const optUuid = z.preprocess(blankToNull, uuid.nullable());
const text = (max) => z.string().trim().min(1).max(max);
const optText = (max) => z.preprocess(blankToNull, z.string().trim().max(max).nullable());
const optDate = z.preprocess(
  blankToNull,
  z.union([z.string(), z.date()]).pipe(z.coerce.date()).nullable()
);
const int = (min, max) => z.coerce.number().int().min(min).max(max);
const optInt = (min, max) => z.preprocess(blankToNull, int(min, max).nullable());
const json = z.record(z.string(), z.any()).refine((v) => JSON.stringify(v).length <= 10000, 'Value is too large');
const optJson = json.nullable().optional();

function parse(schema, value) {
  const result = schema.safeParse(value ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ApiError(400, `${issue.path.join('.') || 'body'}: ${issue.message}`, null, 'VALIDATION_ERROR');
  }
  return result.data;
}

function parseId(value) {
  if (!uuid.safeParse(value).success) throw new ApiError(404, 'Not found');
  return value;
}

const submitSchema = z.object({
  campaignId: uuid,
  category: z.enum(CATEGORIES),
  pathwayId: optUuid,
  fullNameAr: text(255),
  fullNameEn: optText(255),
  email: z.string().trim().toLowerCase().email().max(255),
  phone: z.string().trim().min(6).max(40).regex(/^[0-9+()\-\s]+$/, 'Invalid phone number'),
  altPhone: optText(40),
  governorate: optText(120),
  city: optText(120),
  universityLabel: optText(255),
  universityId: optUuid,
  facultyLabel: optText(255),
  majorLabel: optText(255),
  academicYear: optText(40),
  universityStudentNo: optText(80),
  schoolId: optUuid,
  schoolLabelSuggested: optText(255),
  btecGrade: optText(80),
  requiredHours: optInt(1, 2000),
  preferredStartDate: optDate,
  earliestStartDate: optDate,
  latestStartDate: optDate,
  deliveryMode: z.enum(DELIVERY).default('FACE_TO_FACE'),
  availability: json,
  hardConstraints: optJson,
  softPreferences: optJson,
  guardianName: optText(255),
  guardianPhone: optText(40),
  consentRequired: z.boolean().optional(),
  consentAccepted: z.boolean().optional(),
  idempotencyKey: optText(80),
});

const campaignSchema = z.object({
  id: optUuid,
  code: text(80),
  name_ar: text(255),
  name_en: text(255),
  description_ar: optText(5000),
  description_en: optText(5000),
  status: z.enum(CAMPAIGN_STATUS).default('draft'),
  opens_at: optDate,
  closes_at: optDate,
  training_starts_on: optDate,
  training_ends_on: optDate,
  categories: z.array(z.enum(CATEGORIES)).min(1).default(['UNIVERSITY_FT']),
  delivery_modes: z.array(z.enum(DELIVERY)).min(1).default(DELIVERY),
  capacity_limit: optInt(1, 100000),
  public_visible: z.boolean().default(false),
  settings_json: optJson,
});

const groupSchema = z.object({
  id: optUuid,
  campaignId: uuid,
  pathwayId: uuid,
  code: text(80),
  nameAr: text(255),
  nameEn: optText(255),
  category: z.enum(CATEGORIES),
  deliveryMode: z.enum(DELIVERY).default('FACE_TO_FACE'),
  trainerProfileId: optUuid,
  roomId: optUuid,
  startsOn: optDate,
  endsOn: optDate,
  weeklySchedule: optJson,
  requiredHours: int(0, 2000).default(0),
  minCapacity: int(1, 1000).default(1),
  maxCapacity: int(1, 1000).default(20),
  status: z.enum(GROUP_STATUS).default('open'),
});

const roomSchema = z.object({
  id: optUuid,
  nameAr: text(255),
  nameEn: optText(255),
  locationAr: optText(255),
  locationEn: optText(255),
  seatCapacity: int(1, 10000),
  computerCount: optInt(0, 10000),
  equipmentJson: optJson,
  pathwayTags: z.array(text(80)).max(50).default([]),
  operatingHours: optJson,
  isActive: z.boolean().default(true),
});

const pathwaySchema = z.object({
  id: optUuid,
  campaignId: optUuid,
  code: text(80),
  nameAr: text(255),
  nameEn: text(255),
  categories: z.array(z.enum(CATEGORIES)).min(1),
  deliveryModes: z.array(z.enum(DELIVERY)).min(1).default(DELIVERY),
  isActive: z.boolean().default(true),
});

const schoolSchema = z.object({
  id: optUuid,
  nameAr: text(255),
  nameEn: optText(255),
  governorate: optText(120),
  supportsBtecIt: z.boolean().default(true),
  supportsBtecBiz: z.boolean().default(true),
  isVerified: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

const trainerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  specializations: z.array(text(80)).max(50).default([]),
  maxWeeklyHours: int(1, 80).default(30),
  isActive: z.boolean().default(true),
});

const sessionSchema = z.object({
  groupId: uuid,
  titleAr: optText(255),
  titleEn: optText(255),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
});

const previewSchema = z.object({
  campaignId: uuid,
  applicationIds: z.array(uuid).max(500).optional(),
  groupIds: z.array(uuid).max(200).optional(),
});

const commitSchema = z.object({
  campaignId: uuid,
  holdHours: int(1, 336).default(48),
  assignments: z
    .array(
      z.object({
        applicationId: uuid,
        groupId: uuid,
        score: z.coerce.number().finite().optional(),
        explanation_ar: optText(1000),
        explanation_en: optText(1000),
      })
    )
    .min(1)
    .max(200),
});

const transitionSchema = z.object({ status: z.enum(APP_STATUS), reason: optText(1000) });

const listSchema = z.object({
  page: int(1, 10000).default(1),
  pageSize: int(1, 100).default(20),
  status: z.enum(APP_STATUS).optional(),
  category: z.enum(CATEGORIES).optional(),
  campaignId: uuid.optional(),
  pathwayId: uuid.optional(),
  q: z.string().trim().max(120).optional(),
});

module.exports = {
  parse,
  parseId,
  submitSchema,
  campaignSchema,
  groupSchema,
  roomSchema,
  pathwaySchema,
  schoolSchema,
  trainerSchema,
  sessionSchema,
  previewSchema,
  commitSchema,
  transitionSchema,
  listSchema,
  CAMPAIGN_STATUS,
  GROUP_STATUS,
};
