'use strict';

const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const {
  getExtension,
  isBlockedExtension,
  isAllowedSubmissionFile,
  MAX_FILE_BYTES,
  MAX_FILES_PER_SUBMISSION,
} = require('./fieldTraining.submissionFileRules');

const TASK_TYPES = Object.freeze([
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
]);

const FIELD_KINDS = Object.freeze([
  'pdf',
  'word',
  'zip',
  'source',
  'image',
  'github',
  'figma',
  'video',
  'website',
  'written',
  'structured',
  'attachment',
]);

const FORMAT_EXTENSIONS = Object.freeze({
  pdf: ['.pdf'],
  word: ['.doc', '.docx'],
  zip: ['.zip'],
  source: ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.c', '.cpp', '.cs', '.php', '.html', '.css', '.json', '.sql', '.md'],
  image: ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
  video: ['.mp4', '.webm', '.mov'],
  attachment: null,
});

const BLOCKED_URL_SCHEMES = new Set(['javascript:', 'data:', 'file:', 'vbscript:', 'about:']);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function field(kind, { required = false, label = null, maxBytes = null, instructions = null } = {}) {
  return {
    id: kind,
    kind,
    required: Boolean(required),
    label: label || kind,
    permitted_formats: FORMAT_EXTENSIONS[kind] || null,
    max_bytes: maxBytes || MAX_FILE_BYTES,
    instructions: instructions || null,
  };
}

function defaultConfigForType(taskType) {
  const type = TASK_TYPES.includes(taskType) ? taskType : null;
  const common = {
    max_files: MAX_FILES_PER_SUBMISSION,
    allow_draft: true,
    fields: [],
  };
  switch (type) {
    case 'DOCUMENT_ASSIGNMENT':
    case 'RESEARCH_ASSIGNMENT':
      return { ...common, fields: [field('pdf', { required: true }), field('word'), field('written')] };
    case 'PROGRAMMING_ASSIGNMENT':
      return {
        ...common,
        fields: [field('source'), field('zip', { required: true }), field('github'), field('written')],
      };
    case 'PRACTICAL_LAB':
      return { ...common, fields: [field('image', { required: true }), field('pdf'), field('written', { required: true })] };
    case 'DESIGN_ASSIGNMENT':
      return { ...common, fields: [field('image', { required: true }), field('figma'), field('pdf')] };
    case 'VIDEO_ASSIGNMENT':
      return { ...common, fields: [field('video'), field('website', { required: true }), field('written')] };
    case 'ONLINE_QUIZ':
      return { ...common, allow_draft: false, fields: [field('written')] };
    case 'CASE_STUDY':
      return { ...common, fields: [field('written', { required: true }), field('pdf'), field('attachment')] };
    case 'TEAM_ASSIGNMENT':
      return { ...common, fields: [field('attachment', { required: true }), field('written'), field('github')] };
    case 'TECHNICAL_INTERVIEW':
      return { ...common, fields: [field('written', { required: true }), field('structured'), field('attachment')] };
    case 'FINAL_PROJECT':
      return {
        ...common,
        fields: [
          field('pdf'),
          field('zip'),
          field('github'),
          field('website', { required: true }),
          field('written', { required: true }),
          field('attachment'),
        ],
      };
    default:
      return {
        legacy: true,
        max_files: MAX_FILES_PER_SUBMISSION,
        allow_draft: true,
        fields: [
          field('attachment'),
          field('website'),
          field('written'),
        ],
      };
  }
}

function normalizeTaskType(value) {
  const raw = String(value || '').trim().toUpperCase();
  return TASK_TYPES.includes(raw) ? raw : null;
}

function resolveTaskSubmissionConfig(task = {}) {
  const taskType = normalizeTaskType(task.task_type);
  const stored = task.submission_config && typeof task.submission_config === 'object' ? task.submission_config : null;
  const defaults = defaultConfigForType(taskType);
  if (!taskType && !stored) return { ...defaults, task_type: null, legacy: true };
  const fields = asArray(stored?.fields).length ? stored.fields : defaults.fields;
  return {
    task_type: taskType,
    legacy: Boolean(!taskType && !stored),
    max_files: stored?.max_files || defaults.max_files,
    allow_draft: stored?.allow_draft !== false && defaults.allow_draft !== false,
    linked_assessment_id: task.linked_assessment_id || stored?.linked_assessment_id || null,
    capability: capabilityForType(taskType),
    fields: fields.map((row) => ({
      id: row.id || row.kind,
      kind: FIELD_KINDS.includes(row.kind) ? row.kind : 'attachment',
      required: Boolean(row.required),
      label: row.label || row.kind,
      permitted_formats: row.permitted_formats || FORMAT_EXTENSIONS[row.kind] || null,
      max_bytes: row.max_bytes || MAX_FILE_BYTES,
      instructions: row.instructions || null,
    })),
  };
}

function capabilityForType(taskType) {
  if (taskType === 'TEAM_ASSIGNMENT') {
    return {
      team_collaboration: true,
      automated_code_testing: false,
      notice: 'Team assignments use the integrated Field Training team-project workspace.',
    };
  }
  if (taskType === 'PROGRAMMING_ASSIGNMENT') {
    return {
      team_collaboration: false,
      automated_code_testing: false,
      notice: 'GitHub revision tracking is available. Automated code execution stays disabled until a hardened isolated worker is configured.',
    };
  }
  return { team_collaboration: false, automated_code_testing: false, notice: null };
}

function validateSafeUrl(value, { kind } = {}) {
  const raw = String(value || '').trim();
  if (!raw) return { valid: false, error: 'URL is required' };
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return { valid: false, error: 'URL is invalid' };
  }
  const scheme = String(parsed.protocol || '').toLowerCase();
  if (BLOCKED_URL_SCHEMES.has(scheme) || !['http:', 'https:'].includes(scheme)) {
    return { valid: false, error: 'URL scheme is not allowed' };
  }
  const host = String(parsed.hostname || '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local')) {
    return { valid: false, error: 'URL host is not allowed' };
  }
  if (kind === 'github' && host !== 'github.com' && !host.endsWith('.github.com')) {
    return { valid: false, error: 'GitHub URL must use github.com' };
  }
  if (kind === 'figma' && host !== 'figma.com' && !host.endsWith('.figma.com')) {
    return { valid: false, error: 'Figma URL must use figma.com' };
  }
  if (kind === 'video') {
    const allowed = ['youtube.com', 'www.youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com'];
    if (!allowed.includes(host)) {
      return { valid: false, error: 'Video URL host is not approved' };
    }
  }
  return { valid: true, url: parsed.toString(), host };
}

function fileMatchesField(file, fieldRow) {
  const ext = getExtension(file.file_name || file.fileName);
  if (isBlockedExtension(file.file_name || file.fileName)) return false;
  if (!fieldRow.permitted_formats) return true;
  return fieldRow.permitted_formats.includes(ext);
}

function inspectZipBuffer(buffer) {
  const errors = [];
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) {
    return { valid: false, errors: ['archive is empty or unreadable'] };
  }
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    return { valid: false, errors: ['archive signature is invalid'] };
  }
  const localHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
  let offset = 0;
  let entries = 0;
  let uncompressedTotal = 0;
  while (offset + 30 <= buffer.length && entries < 500) {
    const signature = buffer.readUInt32LE(offset);
    if (signature === 0x02014b50 || signature === 0x06054b50) break;
    if (signature !== 0x04034b50) {
      const next = buffer.indexOf(localHeader, offset + 1);
      if (next < 0) break;
      offset = next;
      continue;
    }
    const flags = buffer.readUInt16LE(offset + 6);
    const compressed = buffer.readUInt32LE(offset + 18);
    const uncompressed = buffer.readUInt32LE(offset + 22);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    if (offset + 30 + nameLen > buffer.length) break;
    const name = buffer.slice(offset + 30, offset + 30 + nameLen).toString('utf8');
    if (flags & 0x1) errors.push('encrypted archives are not allowed');
    if (name.includes('\0') || name.includes('..') || name.startsWith('/') || name.includes('\\') || /^[a-zA-Z]:/.test(name)) {
      errors.push('archive contains an unsafe path');
    }
    if (isBlockedExtension(name)) errors.push('archive contains a blocked file type');
    uncompressedTotal += uncompressed;
    if (uncompressedTotal > 400 * 1024 * 1024) errors.push('archive uncompressed size exceeds limit');
    entries += 1;
    if (flags & 0x8) {
      const next = buffer.indexOf(localHeader, offset + 30 + nameLen + extraLen);
      offset = next < 0 ? buffer.length : next;
    } else {
      offset += 30 + nameLen + extraLen + compressed;
    }
  }
  if (!entries) errors.push('archive contains no readable entries');
  return { valid: errors.length === 0, errors: [...new Set(errors)], entries };
}

function inspectLocalFile(filePath, fileName) {
  if (!filePath || !fs.existsSync(filePath)) return { valid: true, errors: [] };
  const ext = getExtension(fileName || filePath);
  const fd = fs.openSync(filePath, 'r');
  const header = Buffer.alloc(8);
  fs.readSync(fd, header, 0, 8, 0);
  fs.closeSync(fd);
  if (ext === '.pdf' && header.slice(0, 4).toString() !== '%PDF') {
    return { valid: false, errors: ['PDF content does not match the file type'] };
  }
  if (ext === '.doc' && !(header[0] === 0xd0 && header[1] === 0xcf && header[2] === 0x11 && header[3] === 0xe0)) {
    return { valid: false, errors: ['Word content does not match the file type'] };
  }
  if (['.png'].includes(ext) && !(header[0] === 0x89 && header[1] === 0x50)) {
    return { valid: false, errors: ['image content does not match the file type'] };
  }
  if (['.jpg', '.jpeg'].includes(ext) && !(header[0] === 0xff && header[1] === 0xd8)) {
    return { valid: false, errors: ['image content does not match the file type'] };
  }
  if (ext === '.zip' || ext === '.docx') {
    const buf = fs.readFileSync(filePath);
    if (ext === '.zip') return inspectZipBuffer(buf);
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
      return { valid: false, errors: ['Word content does not match the file type'] };
    }
  }
  return { valid: true, errors: [] };
}

function payloadValue(payload, kind) {
  if (!payload || typeof payload !== 'object') return '';
  if (kind === 'written') return String(payload.written_answer || payload.written || '').trim();
  if (kind === 'structured') return payload.structured_response || payload.structured || null;
  return String(payload[`${kind}_url`] || payload[kind] || '').trim();
}

function validateSubmissionAgainstConfig({ task, files = [], payload = {}, legacyFallback = {} }) {
  const config = resolveTaskSubmissionConfig(task);
  const errors = [];
  if (files.length > (config.max_files || MAX_FILES_PER_SUBMISSION)) {
    errors.push('maximum files exceeded');
  }
  for (const file of files) {
    const check = isAllowedSubmissionFile({
      fileName: file.file_name || file.fileName,
      mimeType: file.mime_type || file.mimeType,
      size: file.file_size || file.size || 1,
    });
    if (!check.valid) errors.push(check.errors[0]);
    const maxBytes = Math.min(
      ...config.fields.filter((row) => ['pdf', 'word', 'zip', 'source', 'image', 'video', 'attachment'].includes(row.kind)).map((row) => row.max_bytes || MAX_FILE_BYTES),
      MAX_FILE_BYTES
    );
    if ((file.file_size || file.size || 0) > maxBytes) errors.push('file size exceeds configured limit');
  }

  if (config.legacy) {
    const hasLegacy =
      files.length ||
      String(legacyFallback.project_url || '').trim() ||
      String(legacyFallback.solution_notes || legacyFallback.written_answer || '').trim();
    if (!hasLegacy) errors.push('أرفق ملف الحل أو أدخل رابط المشروع أو وصف الحل');
    if (legacyFallback.project_url) {
      const urlCheck = validateSafeUrl(legacyFallback.project_url, { kind: 'website' });
      if (!urlCheck.valid) errors.push(urlCheck.error);
    }
    return { valid: errors.length === 0, errors, config };
  }

  const fileFields = config.fields.filter((row) =>
    ['pdf', 'word', 'zip', 'source', 'image', 'video', 'attachment'].includes(row.kind)
  );
  for (const file of files) {
    const matched = fileFields.some((row) => fileMatchesField(file, row));
    if (!matched) errors.push(`file type is not permitted: ${file.file_name || file.fileName}`);
  }

  for (const row of config.fields) {
    if (['pdf', 'word', 'zip', 'source', 'image', 'video', 'attachment'].includes(row.kind)) {
      const matched = files.filter((file) => fileMatchesField(file, row));
      if (row.required && !matched.length) errors.push(`${row.kind} submission is required`);
      continue;
    }
    const value = payloadValue(payload, row.kind);
    const videoFile = row.kind === 'video' && files.some((file) => fileMatchesField(file, { ...row, permitted_formats: FORMAT_EXTENSIONS.video }));
    if (row.required && !videoFile && (value == null || value === '' || (typeof value === 'object' && !Object.keys(value).length))) {
      errors.push(`${row.kind} submission is required`);
    }
    if (['github', 'figma', 'video', 'website'].includes(row.kind) && value) {
      const urlCheck = validateSafeUrl(value, { kind: row.kind });
      if (!urlCheck.valid) errors.push(urlCheck.error);
    }
  }

  return { valid: errors.length === 0, errors, config };
}

function receiptCode() {
  return `FT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

module.exports = {
  TASK_TYPES,
  FIELD_KINDS,
  FORMAT_EXTENSIONS,
  defaultConfigForType,
  normalizeTaskType,
  resolveTaskSubmissionConfig,
  capabilityForType,
  validateSafeUrl,
  inspectZipBuffer,
  inspectLocalFile,
  validateSubmissionAgainstConfig,
  receiptCode,
  payloadValue,
};
