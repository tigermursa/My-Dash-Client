/**
 * Desktop development: starts the existing Vite dev server programmatically
 * and launches Electron pointed at it. No extra dev-server dependency.
 */
import { spawn } from 'node:child_process';
import electronPath from 'electron';
import { createServer } from 'vite';

const server = await createServer({
  server: { strictPort: false },
});
await server.listen();

const devServerUrl = server.resolvedUrls?.local?.[0];
if (!devServerUrl) {
  await server.close();
  throw new Error('Vite did not report a local dev server URL');
}

console.log(`\n[desktop] Vite dev server: ${devServerUrl}`);
console.log('[desktop] launching Electron...\n');

// Ubuntu 24.04 restricts unprivileged user namespaces (AppArmor), so the
// node_modules chrome-sandbox helper cannot be used without a setuid install.
// The packaged .deb ships a correctly configured sandbox; dev runs without the
// OS-level sandbox unless MYDASH_DEV_SANDBOX=1 is set.
const sandboxArgs = process.env.MYDASH_DEV_SANDBOX === '1' ? [] : ['--no-sandbox'];

const child = spawn(electronPath, ['.', ...sandboxArgs], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: devServerUrl },
});

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  await server.close();
  process.exit(code);
}

child.on('exit', (code) => {
  void shutdown(code ?? 0);
});
process.on('SIGINT', () => {
  child.kill('SIGINT');
  void shutdown(0);
});
process.on('SIGTERM', () => {
  child.kill('SIGTERM');
  void shutdown(0);
});
