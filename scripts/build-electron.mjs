/**
 * Bundles the Electron main/preload TypeScript entry points to CommonJS.
 *
 * The frontend package is `"type": "module"`, so the outputs use the `.cjs`
 * extension. `__API_ORIGIN__` is injected from the active env file so the
 * renderer CSP allows exactly the configured backend origin.
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const isDev = process.argv.includes('--dev');
const root = process.cwd();

function readEnvFile(fileName) {
  const filePath = path.join(root, fileName);
  const values = {};
  if (!fs.existsSync(filePath)) return values;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!match || line.trim().startsWith('#')) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

const env = readEnvFile(isDev ? '.env' : '.env.electron');
const configuredOrigin = process.env.MYDASH_API_ORIGIN || env.VITE_BASE_URL;
const apiOrigin = (configuredOrigin || 'https://my-dash-backend.vercel.app').replace(
  /\/+$/,
  '',
);

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  sourcemap: isDev,
  minify: !isDev,
  logLevel: 'info',
  define: {
    __API_ORIGIN__: JSON.stringify(apiOrigin),
    'process.env.NODE_ENV': JSON.stringify(isDev ? 'development' : 'production'),
  },
};

await build({
  ...shared,
  entryPoints: [path.join(root, 'electron', 'main.ts')],
  outfile: path.join(root, 'electron-dist', 'main.cjs'),
});

await build({
  ...shared,
  entryPoints: [path.join(root, 'electron', 'preload.ts')],
  outfile: path.join(root, 'electron-dist', 'preload.cjs'),
});

console.log(`[electron] bundled main/preload (API origin: ${apiOrigin})`);
