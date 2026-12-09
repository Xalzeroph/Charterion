import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const { languages } = JSON.parse(await readFile(resolve(root, 'docs/readme/LANGUAGES.json'), 'utf8'));
await Promise.all(languages.map(async ({ locale, file }) => {
  const path = resolve(root, file);
  const source = await readFile(path, 'utf8');
  const links = languages.map(item => item.locale === locale ? '<strong>' + item.name + '</strong>' : '<a href="' + item.file + '">' + item.name + '</a>');
  const nav = '<!-- readme-i18n:navigation:start -->\n<p align="center">' + links.join(' · ') + '</p>\n<!-- readme-i18n:navigation:end -->';
  const next = source.replace(/<!-- readme-i18n:navigation:start -->[\s\S]*?<!-- readme-i18n:navigation:end -->/, nav);
  if (next !== source) await writeFile(path, next, 'utf8');
}));
