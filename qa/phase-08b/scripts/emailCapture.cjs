/**
 * Local email delivery sink — captures OTP payloads without calling Resend.
 * Never writes OTP values to disk artifacts (memory only for the test process).
 */
'use strict';

const captured = [];

function install(emailModule) {
  if (!emailModule || typeof emailModule.sendEmailVerificationOtp !== 'function') {
    throw new Error('emailCapture: sendEmailVerificationOtp missing');
  }
  const origVerify = emailModule.sendEmailVerificationOtp;
  const resetKey =
    typeof emailModule.sendPasswordResetOtpEmail === 'function'
      ? 'sendPasswordResetOtpEmail'
      : typeof emailModule.sendPasswordResetOtp === 'function'
        ? 'sendPasswordResetOtp'
        : null;
  const origReset = resetKey ? emailModule[resetKey] : null;

  emailModule.sendEmailVerificationOtp = async function captureVerify(params) {
    captured.push({
      purpose: 'EMAIL_VERIFICATION',
      to: String(params?.to || '').toLowerCase(),
      otp: String(params?.otp || ''),
      at: Date.now(),
    });
    return { id: 'phase8b-local-capture', skipped: false };
  };

  if (resetKey && origReset) {
    emailModule[resetKey] = async function captureReset(params) {
      captured.push({
        purpose: 'PASSWORD_RESET',
        to: String(params?.to || '').toLowerCase(),
        otp: String(params?.otp || ''),
        at: Date.now(),
      });
      return { id: 'phase8b-local-capture', skipped: false };
    };
  }

  return {
    origVerify,
    origReset,
    takeLatest(purpose, to) {
      const email = String(to || '').toLowerCase();
      for (let i = captured.length - 1; i >= 0; i -= 1) {
        const row = captured[i];
        if (row.purpose === purpose && row.to === email && row.otp) return row;
      }
      return null;
    },
    count: () => captured.length,
    /** Sanitized inventory for reports — never includes OTP */
    sanitized() {
      return captured.map((c) => ({
        purpose: c.purpose,
        toMasked: String(c.to).replace(/(.{2}).+(@.+)/, '$1***$2'),
        at: c.at,
        otpDigits: c.otp ? c.otp.length : 0,
      }));
    },
  };
}

module.exports = { install, captured };
