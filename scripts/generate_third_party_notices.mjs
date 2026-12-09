import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).sort();
const rows = await Promise.all(names.map(async (name) => {
  const meta = JSON.parse(await readFile(resolve(root, 'node_modules', name, 'package.json'), 'utf8'));
  return '| `' + name + '` | `' + meta.version + '` | ' + (meta.license ?? 'See package metadata') + ' |';
}));
const out = ['# Third-Party Notices', '', 'Direct dependencies used by Charterion. Exact dependency resolutions are recorded in `pnpm-lock.yaml`; consult each package for its license terms.', '', '| Package | Version | License |', '| --- | --- | --- |', ...rows, '', 'Charterion itself is licensed under Apache-2.0; see `LICENSE`.', ''].join('\n');
await writeFile(resolve(root, 'THIRD_PARTY_NOTICES.md'), out, 'utf8');
console.log('THIRD_PARTY_NOTICES_WRITTEN direct_dependencies=' + rows.length);
