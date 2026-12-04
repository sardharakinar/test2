import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const t = JSON.parse(fs.readFileSync(path.join(here, 'tokens.json'), 'utf8'));

const vars = [];
for (const [group, entries] of Object.entries(t)) {
  for (const [k, v] of Object.entries(entries)) vars.push([`--jh-${group}-${k}`, v]);
}
const header = '/* Generated from packages/shared-config/tokens.json by build-tokens.mjs. Edit the JSON, then run: npm run tokens */\n';
const rootBlock = `:root {\n${vars.map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`;

const tw = [
  ...Object.keys(t.color).map((k) => `  --color-${k}: var(--jh-color-${k});`),
  `  --font-display: var(--jh-font-display);`,
  `  --font-sans: var(--jh-font-body);`,
  `  --font-mono: var(--jh-font-mono);`,
  ...Object.keys(t.radius).map((k) => `  --radius-${k}: var(--jh-radius-${k});`),
  ...Object.keys(t.shadow).map((k) => `  --shadow-${k}: var(--jh-shadow-${k});`),
];
const storefront = `${header}${rootBlock}\n@theme inline {\n${tw.join('\n')}\n}\n`;

const scssMap = Object.entries(t)
  .map(([group, entries]) => `$jh-${group}: (\n${Object.keys(entries).map((k) => `  '${k}': var(--jh-${group}-${k}),`).join('\n')}\n);`)
  .join('\n\n');
const admin = `${header}${rootBlock}\n${scssMap}\n\n@function jh($group, $key) {\n  @return var(--jh-#{$group}-#{$key});\n}\n`;

const targets = [
  [path.join(root, 'apps/storefront/src/styles/tokens.css'), storefront],
  [path.join(root, 'apps/admin/src/styles/_tokens.scss'), admin],
];
const tsTokens = `${header.replace('/*', '//').replace(' */', '')}export const tokens = ${JSON.stringify(t, null, 2)} as const;
`;
targets.push([path.join(root, 'apps/storefront/src/styles/tokens.ts'), tsTokens]);

for (const [file, content] of targets) {
  if (!fs.existsSync(path.dirname(path.dirname(file)))) continue;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log('wrote', path.relative(root, file));
}

const adminIndex = path.join(root, 'apps/admin/src/index.html');
if (fs.existsSync(adminIndex)) {
  const html = fs.readFileSync(adminIndex, 'utf8').replace(/<meta name="theme-color" content="[^"]*">/, `<meta name="theme-color" content="${t.color.primary}">`);
  fs.writeFileSync(adminIndex, html);
  console.log('updated', path.relative(root, adminIndex), 'theme-color');
}
