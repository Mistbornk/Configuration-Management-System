// This runner owns a disposable database. It never uses DATABASE_URL from the shell.
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const frontend = fileURLToPath(new URL('../', import.meta.url));
const backend = fileURLToPath(new URL('../../backend/', import.meta.url));
const container = `cms-e2e-${randomUUID()}`;
const password = randomBytes(24).toString('hex');
const artifacts = mkdtempSync(join(tmpdir(), 'cms-e2e-artifacts-'));
const children = new Set();
let stopping = false;
let databaseCreated = false;

function run(command, args, cwd, env = {}) {
  const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit', detached: process.platform !== 'win32' });
  children.add(child);
  child.on('exit', () => children.delete(child));
  return child;
}
function complete(child) {
  return new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(`Build exited with ${code}`)));
  });
}
async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try { process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGTERM'); } catch { /* Already exited. */ }
  }
  if (databaseCreated) {
    try { execFileSync('docker', ['rm', '-f', container], { stdio: 'ignore', timeout: 10_000 }); } catch { /* Cleanup was attempted for this exact disposable container only. */ }
  }
  // This exact directory was created by this process solely for generated test artifacts.
  rmSync(artifacts, { recursive: true, force: true });
  process.exit(code);
}
process.on('SIGTERM', () => shutdown());
process.on('SIGINT', () => shutdown());

async function ready(check, description) {
  for (let attempt = 0; attempt < 120; attempt++) {
    try { if (await check()) return; } catch { /* Wait for readiness, not a fixed startup sleep. */ }
    await delay(500);
  }
  throw new Error(`${description} did not become ready`);
}

try {
  // Refuse to reuse a development service even if it happens to answer /health.
  const { createServer } = await import('node:net');
  for (const port of [18080, 14173]) await new Promise((resolve, reject) => {
    const socket = createServer();
    socket.once('error', reject);
    socket.listen(port, '127.0.0.1', () => socket.close(resolve));
  });
  execFileSync('docker', ['run', '--detach', '--rm', '--name', container,
    '--label', 'cms.e2e=true', '-e', `POSTGRES_PASSWORD=${password}`, '-e', 'POSTGRES_DB=cms_e2e',
    '-p', '127.0.0.1::5432', 'postgres:15-alpine'], { stdio: 'pipe', timeout: 90_000 });
  databaseCreated = true;
  const port = execFileSync('docker', ['port', container, '5432/tcp'], { encoding: 'utf8' }).trim().split(':').at(-1);
  await ready(() => {
    execFileSync('docker', ['exec', container, 'pg_isready', '-U', 'postgres', '-d', 'cms_e2e'], { stdio: 'ignore' });
    return true;
  }, 'PostgreSQL');
  await complete(run('mvn', ['-B', '-DskipTests', 'package'], backend));
  copyFileSync(join(backend, 'target/cloud-native-backend-0.0.1-SNAPSHOT.jar'), join(artifacts, 'backend.jar'));
  const api = run('java', ['-jar', join(artifacts, 'backend.jar')], backend, {
    SERVER_PORT: '18080', SERVER_ADDRESS: '127.0.0.1',
    DATABASE_URL: `jdbc:postgresql://127.0.0.1:${port}/cms_e2e`, DATABASE_USERNAME: 'postgres', DATABASE_PASSWORD: password,
    JWT_SECRET: randomBytes(48).toString('hex'), CORS_ALLOWED_ORIGINS: 'http://127.0.0.1:14173',
  });
  api.on('exit', code => { if (!stopping) { console.error('E2E backend stopped', code); shutdown(1); } });
  await ready(async () => (await fetch('http://127.0.0.1:18080/api/health')).ok, 'Backend');
  for (const role of ['writer', 'approver', 'reader']) {
    const response = await fetch('http://127.0.0.1:18080/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: `e2e-${role}`, password: 'Browser-test-only-123!', roleSelections: [] }),
    });
    if (!response.ok) throw new Error(`Failed to create isolated ${role} fixture: ${response.status}`);
    const account = await response.json();
    if (!/^[a-f0-9-]{36}$/.test(account.user.id)) throw new Error('Invalid fixture user id');
    // Only mutate the just-created account in the disposable E2E container.
    execFileSync('docker', ['exec', container, 'psql', '-U', 'postgres', '-d', 'cms_e2e', '-v', 'ON_ERROR_STOP=1', '-c',
      `UPDATE user_roles SET role='${role}' WHERE user_id='${account.user.id}';`], { stdio: 'ignore' });
  }
  await complete(run('npm', ['run', 'build', '--', '--outDir', join(artifacts, 'ui')], frontend, { VITE_API_BASE_URL: 'http://127.0.0.1:18080' }));
  const ui = run('npm', ['run', 'preview', '--', '--outDir', join(artifacts, 'ui'), '--host', '127.0.0.1', '--port', '14173', '--strictPort'], frontend);
  ui.on('exit', code => { if (!stopping) { console.error('E2E frontend stopped', code); shutdown(1); } });
} catch (error) {
  console.error(error.message);
  await shutdown(1);
}
