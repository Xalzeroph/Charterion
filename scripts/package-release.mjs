import { createHash } from 'node:crypto';
import { mkdir, open, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { crc32, deflateRaw } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const outDir = join(root, 'release');
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const { languages } = JSON.parse(await readFile(join(root, 'docs/readme/LANGUAGES.json'), 'utf8'));
const compress = promisify(deflateRaw);
const utf8 = 0x800;

async function walk(dir) {
  const entries = await readdir(join(root, dir), { withFileTypes: true });
  const nested = await Promise.all(entries.sort((a, b) => a.name.localeCompare(b.name)).map(entry => {
    const path = dir + '/' + entry.name;
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
  }));
  return nested.flat();
}

async function archive(name, paths) {
  const path = join(outDir, name);
  const file = await open(path, 'w');
  const hash = createHash('sha256');
  let offset = 0;
  const central = [];
  async function append(data) {
    await file.writeFile(data);
    hash.update(data);
    offset += data.length;
  }

  try {
    for (const entry of paths) {
      const label = Buffer.from(entry, 'utf8');
      const data = await readFile(join(root, entry));
      const compressed = await compress(data);
      const method = compressed.length < data.length ? 8 : 0;
      const payload = method === 8 ? compressed : data;
      const crc = crc32(data);
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50);
      local.writeUInt16LE(20, 4);
      local.writeUInt16LE(utf8, 6);
      local.writeUInt16LE(method, 8);
      local.writeUInt16LE(0x21, 12);
      local.writeUInt32LE(crc, 14);
      local.writeUInt32LE(payload.length, 18);
      local.writeUInt32LE(data.length, 22);
      local.writeUInt16LE(label.length, 26);

      const record = Buffer.alloc(46);
      record.writeUInt32LE(0x02014b50);
      record.writeUInt16LE(20, 4);
      record.writeUInt16LE(20, 6);
      record.writeUInt16LE(utf8, 8);
      record.writeUInt16LE(method, 10);
      record.writeUInt16LE(0x21, 14);
      record.writeUInt32LE(crc, 16);
      record.writeUInt32LE(payload.length, 20);
      record.writeUInt32LE(data.length, 24);
      record.writeUInt16LE(label.length, 28);
      record.writeUInt32LE(offset, 42);
      central.push(record, label);

      await append(local);
      await append(label);
      await append(payload);
    }
    const start = offset;
    await append(Buffer.concat(central));
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt16LE(paths.length, 8);
    end.writeUInt16LE(paths.length, 10);
    end.writeUInt32LE(offset - start, 12);
    end.writeUInt32LE(start, 16);
    await append(end);
  } finally {
    await file.close();
  }
  await writeFile(path + '.sha256', hash.digest('hex') + '  ' + basename(path) + '\n');
  console.log('Packaged ' + name + ' (' + offset + ' bytes).');
}

const common = [
  'manifest.json', 'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md',
  ...languages.map(({ file }) => file),
  'docs/DEPLOYMENT.md', 'docs/CI_CD.md', 'docs/company-governance.md',
  ...await walk('dist'),
];
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await archive('charterion-v' + version + '.zip', common);
if (!process.argv.includes('--extension-only')) {
  await archive('charterion-v' + version + '-windows-runtime.zip', [
    ...common, 'GAM.cmd', 'GAMCTL.cmd', 'SETUP.cmd',
    ...await walk('dist-control'), 'dist-native-host/GamNativeHost.exe',
    ...await walk('native-host/scripts'), 'scripts/install-runtime-windows.ps1', 'scripts/extension-id.mjs',
  ]);
}
