'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const BLOCKER =
  'Secure code execution is disabled because a hardened isolated worker is not available. Repository metadata and manual review remain available.';

function commandExists(command) {
  try {
    if (process.platform === 'win32') {
      execFileSync('where.exe', [command], { stdio: 'ignore' });
    } else {
      execFileSync('sh', ['-lc', `command -v ${command}`], { stdio: 'ignore' });
    }
    return true;
  } catch {
    return false;
  }
}

function probeIsolation(overrides = {}) {
  const docker = overrides.docker ?? commandExists('docker');
  const podman = overrides.podman ?? commandExists('podman');
  const gvisor = overrides.gvisor ?? commandExists('runsc');
  const firecracker = overrides.firecracker ?? commandExists('firecracker');
  const nsjail = overrides.nsjail ?? commandExists('nsjail');
  const bubblewrap = overrides.bubblewrap ?? commandExists('bwrap');
  const dockerSocket =
    overrides.dockerSocket ??
    (process.platform !== 'win32' && fs.existsSync('/var/run/docker.sock'));
  const workerUrl = String(overrides.workerUrl ?? process.env.FT_CODE_EXECUTION_WORKER_URL ?? '').trim();
  const isolationMode = String(overrides.isolationMode ?? process.env.FT_CODE_EXECUTION_ISOLATION ?? '').trim();
  const attestedHardened = isolationMode === 'hardened' && Boolean(workerUrl);

  const reasons = [];
  if (!docker && !podman && !gvisor && !firecracker && !nsjail && !bubblewrap) {
    reasons.push('No approved isolation runtime is installed on this host.');
  }
  if (docker && !gvisor && !firecracker && !nsjail) {
    reasons.push('Ordinary containers alone are not an approved isolation boundary.');
  }
  if (dockerSocket) {
    reasons.push('Docker socket access is present and must not be exposed to an execution worker.');
  }
  if (!attestedHardened) {
    reasons.push('A separately isolated execution worker with hardened isolation is not configured.');
  }
  reasons.push('Student code is never executed in the application process, database server, or unrestricted host.');

  const approved = attestedHardened && (gvisor || firecracker || nsjail) && !dockerSocket;
  return {
    approved: Boolean(overrides.forceApproved) ? true : approved && reasons.length <= 1,
    execution_enabled: Boolean(overrides.forceApproved) ? true : approved && reasons.length <= 1,
    docker_available: docker,
    podman_available: podman,
    gvisor_available: gvisor,
    firecracker_available: firecracker,
    nsjail_available: nsjail,
    bubblewrap_available: bubblewrap,
    docker_socket_present: dockerSocket,
    worker_configured: Boolean(workerUrl),
    isolation_mode: isolationMode || null,
    platform: process.platform,
    non_root_required: true,
    network_disabled_by_default: true,
    no_platform_secrets: true,
    no_docker_socket: true,
    no_host_filesystem: true,
    disposable_environments: true,
    blocker: approved && reasons.length <= 1 ? null : BLOCKER,
    reasons,
    probed_at: new Date().toISOString(),
  };
}

function executionLimits(raw = {}) {
  return {
    timeout_ms: Math.min(Math.max(Number(raw.timeout_ms) || 5000, 250), 30000),
    memory_mb: Math.min(Math.max(Number(raw.memory_mb) || 128, 32), 512),
    cpu_shares: Math.min(Math.max(Number(raw.cpu_shares) || 256, 64), 1024),
    max_processes: Math.min(Math.max(Number(raw.max_processes) || 16, 1), 64),
    disk_mb: Math.min(Math.max(Number(raw.disk_mb) || 32, 4), 128),
    max_log_bytes: Math.min(Math.max(Number(raw.max_log_bytes) || 65536, 1024), 262144),
    network: false,
  };
}

function evaluateExecutionPolicy({ source = '', limits = {}, requestNetwork = false, requestSecrets = false } = {}) {
  const bounded = executionLimits(limits);
  const text = String(source || '');
  return {
    allowed: false,
    executed: false,
    network_allowed: false,
    secrets_injected: false,
    refused_network: Boolean(requestNetwork) || /https?:\/\/|net\.|socket|fetch\(|urllib|requests\./i.test(text),
    refused_secrets: Boolean(requestSecrets) || /process\.env|DATABASE_URL|GITHUB_TOKEN|AWS_SECRET|API_KEY/i.test(text),
    timeout_ms: bounded.timeout_ms,
    memory_mb: bounded.memory_mb,
    max_processes: bounded.max_processes,
    disk_mb: bounded.disk_mb,
    max_log_bytes: bounded.max_log_bytes,
    reason: BLOCKER,
  };
}

async function cleanupDisposableWorkspace(target, { rm } = {}) {
  if (!target) return { cleaned: true, created: false };
  const remover = rm || fs.promises.rm;
  try {
    await remover(target, { recursive: true, force: true });
    return { cleaned: true, created: true };
  } catch (err) {
    return { cleaned: false, created: true, error: err.message || 'cleanup failed' };
  }
}

function disposableRoot() {
  return path.join(require('os').tmpdir(), 'lms-code-exec-disabled');
}

module.exports = {
  BLOCKER,
  probeIsolation,
  executionLimits,
  evaluateExecutionPolicy,
  cleanupDisposableWorkspace,
  disposableRoot,
  commandExists,
};
