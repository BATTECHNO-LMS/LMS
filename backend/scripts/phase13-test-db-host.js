'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

function hostOf(name) {
  const raw = process.env[name];
  if (!raw) return { name, set: false };
  try {
    const u = new URL(raw);
    return { name, set: true, host: u.hostname, db: (u.pathname || '').replace(/^\//, '').split('?')[0] };
  } catch {
    return { name, set: true, host: 'unparseable' };
  }
}

console.log(JSON.stringify({
  DATABASE_URL: hostOf('DATABASE_URL'),
  TEST_DATABASE_URL: hostOf('TEST_DATABASE_URL'),
  NODE_ENV: process.env.NODE_ENV || null,
  ALLOW_TEST_DB_WRITES: process.env.ALLOW_TEST_DB_WRITES || null,
}));
