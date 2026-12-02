'use strict';
const path = require('path');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
loadPhase8bEnv();
const backendRoot = path.resolve(__dirname, '..', '..', '..', 'backend');
process.chdir(backendRoot);
require(path.join(backendRoot, 'src', 'server.js'));
