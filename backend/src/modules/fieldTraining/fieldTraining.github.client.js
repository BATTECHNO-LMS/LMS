'use strict';

const { URL } = require('url');

const COMMIT_RE = /^[0-9a-f]{7,40}$/i;
const GITHUB_API_HOST = 'api.github.com';

const SYNTHETIC_REPOS = {
  'qa-org/accessible': {
    private: false,
    default_branch: 'main',
    head: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    commits: {
      aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa: {
        files: ['README.md', 'src/main.py', 'docs/setup.md'],
        readme: '# Synthetic accessible repository',
        history: [
          { sha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', message: 'Initial synthetic submission' },
        ],
      },
      bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb: {
        files: ['README.md', 'src/main.py', 'docs/setup.md', 'CHANGED.md'],
        readme: '# Later repository change',
        history: [
          { sha: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', message: 'Later change after submission' },
          { sha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', message: 'Initial synthetic submission' },
        ],
      },
    },
  },
  'qa-org/missing-files': {
    private: false,
    default_branch: 'main',
    head: 'cccccccccccccccccccccccccccccccccccccccc',
    commits: {
      cccccccccccccccccccccccccccccccccccccccc: {
        files: ['notes.txt'],
        readme: null,
        history: [{ sha: 'cccccccccccccccccccccccccccccccccccccccc', message: 'Incomplete synthetic repository' }],
      },
    },
  },
  'qa-org/private-locked': {
    private: true,
    default_branch: 'main',
    head: 'dddddddddddddddddddddddddddddddddddddddd',
    commits: {
      dddddddddddddddddddddddddddddddddddddddd: {
        files: ['README.md'],
        readme: '# Private synthetic repository',
        history: [{ sha: 'dddddddddddddddddddddddddddddddddddddddd', message: 'Private synthetic commit' }],
      },
    },
  },
};

let transport = null;

function setGithubTransport(fn) {
  transport = fn;
}

function resetGithubTransport() {
  transport = null;
}

function githubIntegrationMode() {
  if (String(process.env.FT_GITHUB_FIXTURE || '').toLowerCase() === 'true') {
    const isolated =
      process.env.NODE_ENV === 'test' &&
      (process.env.EPROJECTO_ISOLATED_TEST === '1' || process.env.BATTECHNO_TEST_DB_URL_APPLIED === 'true');
    return isolated ? 'fixture' : 'disabled';
  }
  if (String(process.env.FT_GITHUB_INTEGRATION || '').toLowerCase() === 'true') return 'live';
  return 'disabled';
}

function parseGithubRepositoryUrl(value) {
  const raw = String(value || '').trim();
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return { valid: false, error: 'GitHub URL is invalid' };
  }
  if (parsed.protocol !== 'https:') return { valid: false, error: 'GitHub URL must use HTTPS' };
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'GitHub URLs must not contain credentials' };
  }
  const host = String(parsed.hostname || '').toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    return { valid: false, error: 'GitHub URL must use github.com' };
  }
  const parts = parsed.pathname.replace(/\.git$/i, '').split('/').filter(Boolean);
  if (parts.length < 2) return { valid: false, error: 'GitHub URL must include owner and repository' };
  const owner = parts[0];
  const repo = parts[1];
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    return { valid: false, error: 'GitHub owner or repository is invalid' };
  }
  let branch = null;
  if (parts[2] === 'tree' && parts[3]) branch = parts.slice(3).join('/');
  return {
    valid: true,
    owner,
    repo,
    branch,
    url: `https://github.com/${owner}/${repo}`,
  };
}

function normalizeCommit(value) {
  const sha = String(value || '').trim().toLowerCase();
  if (!sha) return null;
  if (!COMMIT_RE.test(sha)) return null;
  return sha;
}

function resolveCommitKey(commits, sha) {
  if (!sha) return null;
  if (commits[sha]) return sha;
  return Object.keys(commits).find((key) => key.startsWith(sha)) || null;
}

async function githubRequest(pathname) {
  if (transport) return transport(pathname);
  const url = new URL(`https://${GITHUB_API_HOST}${pathname}`);
  if (url.hostname !== GITHUB_API_HOST || url.protocol !== 'https:') {
    throw new Error('GitHub client refused a non-approved host');
  }
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'eprojecto-v1-lms',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = String(process.env.GITHUB_READ_TOKEN || '').trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { method: 'GET', headers, redirect: 'error' });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json };
}

function fixtureLookup(owner, repo) {
  return SYNTHETIC_REPOS[`${owner}/${repo}`] || null;
}

async function verifyGithubRevision({
  repositoryUrl,
  branch,
  commit,
  requiredFiles = [],
  requireReadme = true,
  allowPrivateFixture = false,
} = {}) {
  const parsed = parseGithubRepositoryUrl(repositoryUrl);
  if (!parsed.valid) return { ok: false, status: 'invalid_url', error: parsed.error };
  const mode = githubIntegrationMode();
  const requestedCommit = normalizeCommit(commit);
  if (commit && !requestedCommit) {
    return { ok: false, status: 'invalid_commit', error: 'Commit identifier must be a Git SHA' };
  }
  const selectedBranch = String(branch || parsed.branch || 'main').trim() || 'main';

  if (mode === 'disabled') {
    if (!requestedCommit) {
      return {
        ok: false,
        status: 'commit_required',
        error: 'A commit identifier is required so later repository changes cannot alter the submission',
      };
    }
    return {
      ok: true,
      status: 'integration_not_configured',
      owner: parsed.owner,
      repo: parsed.repo,
      branch: selectedBranch,
      submitted_commit: requestedCommit,
      frozen_commit: requestedCommit,
      repository_url: parsed.url,
      accessible: null,
      readme_present: null,
      missing_files: [],
      history: [],
      integration: 'disabled',
    };
  }

  if (mode === 'fixture') {
    const fixture = fixtureLookup(parsed.owner, parsed.repo);
    if (!fixture) {
      return { ok: false, status: 'inaccessible', error: 'Repository is not accessible with the authorized read-only integration' };
    }
    if (fixture.private && !allowPrivateFixture && !process.env.GITHUB_READ_TOKEN) {
      return { ok: false, status: 'inaccessible', error: 'Repository is not accessible with the authorized read-only integration' };
    }
    const frozen = resolveCommitKey(fixture.commits, requestedCommit || fixture.head);
    if (!frozen) {
      return { ok: false, status: 'revision_not_found', error: 'Submitted revision was not found' };
    }
    const snapshot = fixture.commits[frozen];
    const missing = (requiredFiles || []).filter((file) => !snapshot.files.includes(file));
    const readmePresent = Boolean(snapshot.readme) || snapshot.files.some((file) => /^readme(\.|$)/i.test(file));
    if (requireReadme && !readmePresent) missing.push('README');
    return {
      ok: missing.length === 0,
      status: missing.length ? 'missing_files' : 'verified',
      error: missing.length ? `Required files are missing: ${missing.join(', ')}` : null,
      owner: parsed.owner,
      repo: parsed.repo,
      branch: selectedBranch,
      submitted_commit: requestedCommit || frozen,
      frozen_commit: frozen,
      current_head: fixture.head,
      repository_url: parsed.url,
      accessible: true,
      readme_present: readmePresent,
      files: snapshot.files,
      missing_files: missing,
      history: snapshot.history,
      integration: 'fixture',
      read_only: true,
    };
  }

  const repoRes = await githubRequest(`/repos/${parsed.owner}/${parsed.repo}`);
  if (repoRes.status !== 200) {
    return { ok: false, status: 'inaccessible', error: 'Repository is not accessible with the authorized read-only integration' };
  }
  const revisionRef = requestedCommit || selectedBranch || repoRes.json?.default_branch || 'main';
  const commitRes = await githubRequest(`/repos/${parsed.owner}/${parsed.repo}/commits/${encodeURIComponent(revisionRef)}`);
  if (commitRes.status !== 200 || !commitRes.json?.sha) {
    return { ok: false, status: 'revision_not_found', error: 'Submitted revision was not found' };
  }
  const frozen = String(commitRes.json.sha).toLowerCase();
  const treeRes = await githubRequest(
    `/repos/${parsed.owner}/${parsed.repo}/git/trees/${encodeURIComponent(frozen)}?recursive=1`
  );
  const files = Array.isArray(treeRes.json?.tree)
    ? treeRes.json.tree.filter((row) => row.type === 'blob').map((row) => row.path)
    : [];
  const historyRes = await githubRequest(
    `/repos/${parsed.owner}/${parsed.repo}/commits?sha=${encodeURIComponent(frozen)}&per_page=10`
  );
  const history = Array.isArray(historyRes.json)
    ? historyRes.json.map((row) => ({ sha: row.sha, message: row.commit?.message || null }))
    : [];
  const readmePresent = files.some((file) => /(^|\/)readme(\.|$)/i.test(file));
  const missing = (requiredFiles || []).filter((file) => !files.includes(file));
  if (requireReadme && !readmePresent) missing.push('README');
  return {
    ok: missing.length === 0,
    status: missing.length ? 'missing_files' : 'verified',
    error: missing.length ? `Required files are missing: ${missing.join(', ')}` : null,
    owner: parsed.owner,
    repo: parsed.repo,
    branch: selectedBranch,
    submitted_commit: requestedCommit || frozen,
    frozen_commit: frozen,
    current_head: repoRes.json?.default_branch || selectedBranch,
    repository_url: parsed.url,
    accessible: true,
    readme_present: readmePresent,
    files,
    missing_files: missing,
    history,
    integration: 'live',
    read_only: true,
  };
}

module.exports = {
  COMMIT_RE,
  SYNTHETIC_REPOS,
  setGithubTransport,
  resetGithubTransport,
  githubIntegrationMode,
  parseGithubRepositoryUrl,
  normalizeCommit,
  verifyGithubRevision,
  githubRequest,
};
