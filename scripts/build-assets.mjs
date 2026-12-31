// Makes the small versions of the stylesheet and script that the live pages load:
//   assets/css/styles.css → assets/dist/styles.<hash>.css
//   assets/js/main.js     → assets/dist/main.<hash>.js
// The hash comes from the file's contents, so a changed file gets a new name and browsers can keep the old one
// for a year (vercel.json). This also points index.html, 404.html and solar-king-installation.html at the new
// names, then writes the service pages again (they take the names from index.html).
//
// Run from the repo root after changing styles.css or main.js:  node scripts/build-assets.mjs
// It gets esbuild through npx. The files to edit are still assets/css/styles.css and assets/js/main.js.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const DIST = 'assets/dist';
const TARGET = 'chrome90,edge90,firefox90,safari14'; // keeps older phones working
const minify = (src) => execFileSync('npx', ['--yes', 'esbuild@0.28.2', src, '--minify', `--target=${TARGET}`, '--charset=utf8'], { encoding: 'utf8' });

mkdirSync(DIST, { recursive: true });
const made = {};
for (const [src, name, ext] of [['assets/css/styles.css', 'styles', 'css'], ['assets/js/main.js', 'main', 'js']]) {
  const out = minify(src);
  const file = `${name}.${createHash('sha256').update(out).digest('hex').slice(0, 10)}.${ext}`;
  for (const f of readdirSync(DIST)) if (f.startsWith(`${name}.`) && f.endsWith(`.${ext}`) && f !== file) rmSync(`${DIST}/${f}`);
  writeFileSync(`${DIST}/${file}`, out);
  made[name] = `${DIST}/${file}`;
  console.log(`${src} → ${made[name]} (${Math.round(out.length / 1024)} KB)`);
}

for (const page of ['index.html', '404.html', 'solar-king-installation.html']) {
  const html = readFileSync(page, 'utf8');
  const next = html
    .replace(/(<link rel="stylesheet" href="\/?)assets\/(?:css\/styles|dist\/styles\.[0-9a-f]+)\.css"/, `$1${made.styles}"`)
    .replace(/(<script src="\/?)assets\/(?:js\/main|dist\/main\.[0-9a-f]+)\.js"/, `$1${made.main}"`);
  if (!next.includes(made.styles)) throw new Error(`${page}: no stylesheet link to update`);
  if (next !== html) writeFileSync(page, next);
}
execFileSync('node', ['scripts/service-pages.mjs'], { stdio: 'inherit' });
