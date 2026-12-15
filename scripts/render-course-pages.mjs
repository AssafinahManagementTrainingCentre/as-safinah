import { chromium } from '@playwright/test';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const [source, directory, packageRoot] = process.argv.slice(2);
if (!source || !directory || !packageRoot) {
  throw new Error('Usage: node scripts/render-course-pages.mjs source.pdf output-directory pdfjs-dist-directory');
}

const origin = 'http://pdf-render.local';
const output = resolve(directory);
await mkdir(output, { recursive: true });
if ((await readdir(output)).length) throw new Error('Choose an empty directory for rendered pages.');

const browser = await chromium.launch();
try {
  const tab = await browser.newPage();
  await tab.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<title>Local PDF renderer</title>' });
    if (url.pathname === '/source.pdf') return route.fulfill({ contentType: 'application/pdf', path: resolve(source) });
    if (/^\/(?:build\/pdf(?:\.worker)?\.mjs|(?:cmaps|standard_fonts)\/[\w.-]+)$/.test(url.pathname)) {
      return route.fulfill({ path: resolve(packageRoot, '.' + url.pathname) });
    }
    return route.abort();
  });

  await tab.goto(origin);
  const count = await tab.evaluate(async () => {
    const { getDocument, GlobalWorkerOptions } = await import('/build/pdf.mjs');
    GlobalWorkerOptions.workerSrc = '/build/pdf.worker.mjs';
    const bytes = new Uint8Array(await fetch('/source.pdf').then(response => response.arrayBuffer()));
    window.sourcePdf = await getDocument({
      data: bytes,
      isEvalSupported: false,
      enableXfa: false,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
    }).promise;
    return window.sourcePdf.numPages;
  });

  console.log(`Rendering ${count} pages locally.`);
  for (let number = 1; number <= count; number += 1) {
    const jpeg = await tab.evaluate(async pageNumber => {
      const page = await window.sourcePdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(1600 / base.width, 2400 / base.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport, background: '#ffffff' }).promise;
      const jpeg = canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      return jpeg;
    }, number);
    if (!jpeg) throw new Error(`Page ${number} did not render.`);
    await writeFile(resolve(output, `${String(number).padStart(4, '0')}.jpg`), Buffer.from(jpeg, 'base64'), { flag: 'wx' });
    if (number % 20 === 0 || number === count) console.log(`Rendered ${number} of ${count} pages.`);
  }
} finally {
  await browser.close();
}
