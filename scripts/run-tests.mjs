import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const cacheDir = path.join(projectRoot, 'node_modules', '.cache');
const outfile = path.join(cacheDir, 'prd46-tests.mjs');

mkdirSync(cacheDir, { recursive: true });

await build({
  entryPoints: [path.join(projectRoot, 'tests', 'prd46MenuShortDescription.test.tsx')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  outfile,
  jsx: 'automatic',
  define: {
    'import.meta.env.DEV': 'true',
    'import.meta.env.VITE_USE_MOCKS': '"true"',
    'import.meta.env.VITE_API_URL': '"http://localhost:8000"',
    'import.meta.env.VITE_API_BASE_URL': '"http://localhost:8000"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://example.supabase.co"',
    'import.meta.env.VITE_SUPABASE_ANON_KEY': '"test-anon-key"',
  },
  packages: 'external',
});

const result = spawnSync(process.execPath, ['--test', outfile], {
  cwd: projectRoot,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
