import { build } from 'esbuild';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const controlOnly = process.argv.includes('--control');
const browserDir = resolve(root, 'dist');
const controlDir = resolve(root, 'dist-control');

async function prepare(dir) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
}

async function buildBrowser() {
  await prepare(browserDir);
  await Promise.all([
    build({ entryPoints: ['background', 'content', 'sidepanel'].map(name => resolve(root, 'src', name + '.ts')),
      outdir: browserDir, bundle: true, platform: 'browser', target: 'chrome114', format: 'iife', minify: true }),
    ...['sidepanel.html', 'sidepanel.css'].map(name => copyFile(resolve(root, 'src', name), resolve(browserDir, name))),
  ]);
}

async function buildControl() {
  await prepare(controlDir);
  await build({ entryPoints: ['gamd', 'gamctl', 'gam'].map(name => resolve(root, 'control/src', name + '.ts')),
    outdir: controlDir, outExtension: { '.js': '.cjs' }, bundle: true, platform: 'node', target: 'node22', format: 'cjs' });
}

await Promise.all([buildControl(), ...(!controlOnly ? [buildBrowser()] : [])]);
console.log(controlOnly ? 'Built control runtime.' : 'Built browser extension and control runtime.');
