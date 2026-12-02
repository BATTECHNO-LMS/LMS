'use strict';

/**
 * Preload for `npm run test:unit` — must run before any backend src require.
 * Skips dotenv loading of backend/.env and injects synthetic secrets only.
 */
const { applyIsolatedEnv, installNetworkGuard } = require('./isolatedEnv');

applyIsolatedEnv();
installNetworkGuard();
