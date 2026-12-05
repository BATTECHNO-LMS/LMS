'use strict';

const { normalizeRoleCodes } = require('../utils/roleCanon');
const { isWritePermissionCode } = require('../utils/permissionCatalog');
const { recordAuthorizationDenial } = require('../shared/security/securityEvents');

/**
 * Require at least one of the given permission codes on req.user.permissions.
 * Super Admin (isGlobal) bypasses. Reviewer never passes write codes.
 * @param {...string} permissionCodes
 */
function requirePermission(...permissionCodes) {
  const needed = permissionCodes.map((c) => String(c).toLowerCase()).filter(Boolean);
  return function requirePermissionMiddleware(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'يجب تسجيل الدخول للمتابعة.',
        code: 'UNAUTHORIZED',
      });
    }
    if (req.user.isGlobal) return next();

    const roles = normalizeRoleCodes(req.user.roles || []);
    const isReviewerScoped =
      roles.includes('reviewer') &&
      !roles.includes('super_admin') &&
      !roles.includes('admin');

    if (isReviewerScoped && needed.some(isWritePermissionCode)) {
      recordAuthorizationDenial(req, { reason: 'REVIEWER_READ_ONLY', code: 'FORBIDDEN', requiredPermissions: needed });
      return res.status(403).json({
        success: false,
        message: 'لا تملك صلاحية تنفيذ هذه العملية.',
        code: 'FORBIDDEN',
      });
    }

    const have = new Set(
      (Array.isArray(req.user.permissions) ? req.user.permissions : []).map((p) =>
        String(p).toLowerCase()
      )
    );
    if (have.has('*') || have.has('ui.all')) return next();
    const ok = needed.some((code) => have.has(code));
    if (!ok) {
      recordAuthorizationDenial(req, { reason: 'PERMISSION_MISSING', code: 'FORBIDDEN', requiredPermissions: needed });
      return res.status(403).json({
        success: false,
        message: 'لا تملك صلاحية تنفيذ هذه العملية.',
        code: 'FORBIDDEN',
      });
    }
    return next();
  };
}

/**
 * Writes that only touch the caller's own session/UI state (never academic or tenant data).
 * Each target route scopes the write to req.user itself.
 */
const REVIEWER_SELF_SERVICE_WRITES = [
  /^\/api\/v1\/auth\/session\/(activity|presence)$/,
  /^\/api\/v1\/auth\/sessions\/(current|[0-9a-f-]{36})\/end$/,
  /^\/api\/v1\/auth\/sessions\/end-others$/,
  /^\/api\/v1\/auth\/mfa\/(setup\/start|setup\/verify|recovery-codes\/regenerate|disable|step-up)$/,
  /^\/api\/v1\/activity\/navigation$/,
  /^\/api\/v1\/onboarding\/[\w-]+\/(progress|complete|dismiss|restart)$/,
  /^\/api\/v1\/(popups|announcements)\/[0-9a-f-]{36}\/(view|dismiss|acknowledge|click)$/,
  /^\/api\/v1\/notifications\/[0-9a-f-]{36}\/(acknowledge|archive)$/,
];

function isReviewerSelfServiceWrite(method, path) {
  if (method !== 'POST' && method !== 'PATCH') return false;
  return REVIEWER_SELF_SERVICE_WRITES.some((re) => re.test(path));
}

/**
 * Hard fail-closed: reviewer without admin/super_admin cannot mutate.
 * Exceptions: own notification read marks; own session / UI-state writes; student self-service routes if also student.
 */
function enforceReviewerReadOnly(req, res, next) {
  if (!req.user) return next();

  const roles = normalizeRoleCodes(req.user.roles || []);
  if (!roles.includes('reviewer')) return next();
  if (roles.includes('super_admin') || roles.includes('admin')) return next();

  const method = String(req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();

  const path = String(req.originalUrl || req.url || '').toLowerCase();
  if (path.includes('/notifications/') || path.endsWith('/notifications') || path.includes('/notifications?')) {
    if (method === 'PATCH' || method === 'PUT') return next();
  }
  if (roles.includes('student') && path.includes('/student/')) return next();
  if (isReviewerSelfServiceWrite(method, path.split('?')[0])) return next();

  recordAuthorizationDenial(req, { reason: 'REVIEWER_READ_ONLY', code: 'REVIEWER_READ_ONLY' });
  return res.status(403).json({
    success: false,
    message: 'Reviewer is read-only',
    code: 'REVIEWER_READ_ONLY',
  });
}

/** @deprecated alias — use enforceReviewerReadOnly */
const enforceAcademicReviewerReadOnly = enforceReviewerReadOnly;

module.exports = {
  requirePermission,
  enforceReviewerReadOnly,
  enforceAcademicReviewerReadOnly,
};
