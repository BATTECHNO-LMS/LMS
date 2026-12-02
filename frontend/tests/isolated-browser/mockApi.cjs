/**
 * Fail-closed API mock: only localhost preview traffic; never production Neon/APIs.
 */
const { adminUser, studentUser, SYNTH_OPP_ID, envelope } = require('./fixtures/users.cjs');

const BLOCKED_HOSTS = /eprojecto\.com|neon\.tech|amazonaws\.com|battechno/i;

function json(route, body, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

function opportunityStub() {
  return {
    id: SYNTH_OPP_ID,
    title: 'Synthetic Field Training Opportunity',
    status: 'published',
    university: { id: 'synth-uni-001', name: 'Synthetic University', name_ar: 'جامعة تجريبية' },
    host_organization: { name: 'Synth Org' },
  };
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {'admin'|'student'} role
 */
async function installIsolatedApiMocks(page, role = 'admin') {
  const user = role === 'student' ? studentUser : adminUser;

  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {
      return route.abort('failed');
    }

    if (BLOCKED_HOSTS.test(host) || BLOCKED_HOSTS.test(url)) {
      return route.abort('blockedbyclient');
    }

    // Allow Vite preview / localhost assets
    if (!/\/api(\/|$)/.test(url)) {
      return route.continue();
    }

    const path = new URL(url).pathname;

    if (path === '/api/auth/me' || path.endsWith('/auth/me')) {
      return json(route, envelope({ user }));
    }
    if (path.includes('/auth/session')) {
      return json(route, envelope({ ok: true, idleMinutes: 30 }));
    }
    if (path.includes('/auth/mfa/status')) {
      return json(route, envelope({ enabled: false, required: false }));
    }
    if (path.includes('/notifications') || path.includes('/unread')) {
      return json(route, envelope({ count: 0, items: [] }));
    }
    if (path.includes('/popups') || path.includes('/announcements') || path.includes('/onboarding')) {
      return json(route, envelope({ items: [], active: null }));
    }
    if (path.includes('/field-training/opportunities') && path.includes(SYNTH_OPP_ID)) {
      if (path.includes('/overview') || path.includes('/summary')) {
        return json(route, envelope({ summary: { applications: 0, sessions: 0 } }));
      }
      return json(route, envelope({ opportunity: opportunityStub() }));
    }
    if (path.includes('/field-training/opportunities') && !path.includes(SYNTH_OPP_ID)) {
      return json(route, envelope({ opportunities: [opportunityStub()], items: [opportunityStub()] }));
    }
    if (path.includes('/student') && path.includes('field-training')) {
      return json(
        route,
        envelope({
          opportunity: opportunityStub(),
          application: {
            id: 'synth-app-001',
            status: 'approved',
            training_status: 'in_training',
            opportunity_id: SYNTH_OPP_ID,
          },
          progress: { next_action: { code: 'continue' } },
        })
      );
    }
    if (path.includes('/dashboard')) {
      return json(route, envelope({ cards: [], summary: {} }));
    }

    // Default: empty success so UI shells can mount without Neon
    return json(route, envelope({}));
  });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {'admin'|'student'} role
 */
async function injectSyntheticSession(page, role = 'admin') {
  const { SYNTH_TOKEN } = require('./fixtures/users.cjs');
  const user = role === 'student' ? studentUser : adminUser;
  await page.addInitScript(
    ({ token, user: u }) => {
      const PREFIX = 'battechno_lms_';
      localStorage.setItem(`${PREFIX}auth_token`, JSON.stringify(token));
      localStorage.setItem(`${PREFIX}auth_user`, JSON.stringify(u));
      localStorage.setItem(`${PREFIX}tenant_scope`, JSON.stringify(null));
    },
    { token: SYNTH_TOKEN, user }
  );
}

module.exports = { installIsolatedApiMocks, injectSyntheticSession, SYNTH_OPP_ID };
