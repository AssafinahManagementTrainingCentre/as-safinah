import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { injectPublicSettings, publicSettings } from './public-site-config.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const publicRoot = resolve(project, 'public');
const destination = process.argv[2];
if (!destination) throw new Error('Usage: node scripts/prepare-pages.mjs empty-output-directory');
const output = resolve(destination);
const fromPublic = relative(publicRoot, output);
if (!fromPublic || (!fromPublic.startsWith('..') && !isAbsolute(fromPublic))) {
  throw new Error('Choose a release directory outside public/.');
}
const settings = publicSettings(process.env, { onlineRequired: true });
await mkdir(output, { recursive: true });
if ((await readdir(output)).length) throw new Error('Choose an empty release directory.');

const publicExtensions = new Set(['.css', '.html', '.jpg', '.jpeg', '.js', '.png', '.svg', '.wav', '.webp', '.woff2']);

async function copyPublicDirectory(source, target) {
  await mkdir(target, { recursive: true });
  for (const item of await readdir(source, { withFileTypes: true })) {
    const input = resolve(source, item.name);
    const destinationPath = resolve(target, item.name);
    if (!item.name.startsWith('.') && item.isDirectory()) {
      await copyPublicDirectory(input, destinationPath);
    } else if (!item.name.startsWith('.') && item.isFile() && publicExtensions.has(extname(item.name))) {
      await copyFile(input, destinationPath);
    } else {
      throw new Error(`Unexpected client file: ${relative(publicRoot, input)}.`);
    }
  }
}

await copyPublicDirectory(publicRoot, resolve(output, 'public'));
for (const filename of ['index.html', 'welcome.html']) {
  await copyFile(resolve(project, filename), resolve(output, filename));
}
for (const name of ['index.html', 'intro-home.html']) {
  const client = resolve(output, 'public', name);
  const html = injectPublicSettings(await readFile(client, 'utf8'), settings);
  await writeFile(client, name === 'index.html' ? html.replace('</head>', '  <meta name="booking-home">\n</head>') : html);
}
await writeFile(resolve(output, '.nojekyll'), '');
console.log(`Prepared a static Pages artifact in ${output}. No deployment was performed.`);
