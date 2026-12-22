// Builds both résumé PDFs from resume-data.js. Needs Playwright and the Inter font: node tools/make-resume-pdf.mjs
import { createRequire } from 'node:module'; import { printHTML } from '../resume-data.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), b = await chromium.launch({ executablePath: process.env.CHROME }), p = await b.newPage();
for (const [L, f] of [['en', 'valentino-herrera-resume.pdf'], ['es', 'valentino-herrera-curriculum.pdf']]) { await p.setContent(printHTML(L)); await p.pdf({ path: new URL('../' + f, import.meta.url).pathname, preferCSSPageSize: true, printBackground: true, tagged: true }); }
await b.close();
