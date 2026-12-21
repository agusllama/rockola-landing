/**
 * scripts/audit-axe.cjs
 * Auditoria integral sobre dist/ en Chrome real (via Playwright):
 * - axe-core (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice)
 * - 0 imagenes rotas
 * - Targets tactiles >= 44x44px en elementos interactivos visibles
 * - 0 scroll horizontal en 360px, 390px, 430px y 1280px
 * - Medicion de peek above-the-fold a 375x812
 */

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('@playwright/test');

const distDir = path.join(__dirname, '..', 'dist');
if (!fs.existsSync(distDir)) {
  console.error('dist/ does not exist. Run npm run build first.');
  process.exit(1);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

const PORT = 4398;
const axeSource = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');

function discoverRoutes(dir, prefix = '') {
  const routes = [];
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) {
      routes.push(...discoverRoutes(full, `${prefix}/${entry}`));
    } else if (entry === 'index.html') {
      routes.push(`${prefix}/` || '/');
    } else if (entry === '404.html') {
      routes.push('/404.html');
    }
  }
  return routes.sort();
}

const server = http.createServer((req, res) => {
  let reqPath = decodeURI((req.url || '/').split('?')[0]);
  if (reqPath.endsWith('/')) reqPath += 'index.html';
  else if (!path.extname(reqPath)) reqPath += '/index.html';
  const filePath = path.join(distDir, reqPath.replace(/^\//, ''));
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

const VIEWPORTS = [
  { name: '360', width: 360, height: 740 },
  { name: '390', width: 390, height: 844 },
  { name: '430', width: 430, height: 932 },
  { name: '1280', width: 1280, height: 800 },
];

async function main() {
  const routes = discoverRoutes(distDir);
  console.log(`Auditing ${routes.length} routes with axe-core + responsive checks...`);

  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let totalFailures = 0;

  try {
    for (const route of routes) {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:${PORT}${route}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);

      // Broken images
      const brokenImgs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('img'))
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.getAttribute('src'))
      );
      if (brokenImgs.length > 0) {
        console.error(`[FAIL] ${route} broken images:`, brokenImgs);
        totalFailures++;
      }

      // Touch targets >= 44x44px (ignoring inline paragraph links and offscreen marquee duplicates)
      const touchIssues = await page.evaluate(() => {
        const items = Array.from(document.querySelectorAll('a, button, summary'));
        const bad = [];
        for (const el of items) {
          if (el.closest('[aria-hidden="true"]')) continue;
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          if (style.display === 'inline' && (el.closest('p') || el.closest('li'))) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (rect.width < 43.5 || rect.height < 43.5) {
            bad.push({
              tag: el.tagName.toLowerCase(),
              text: el.textContent.trim().slice(0, 40),
              w: Math.round(rect.width),
              h: Math.round(rect.height),
            });
          }
        }
        return bad;
      });
      if (touchIssues.length > 0) {
        console.error(`[FAIL] ${route} touch targets < 44px:`, touchIssues);
        totalFailures++;
      }

      // axe-core
      await page.evaluate(axeSource);
      const axeResults = await page.evaluate(async () =>
        window.axe.run(document, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
          },
        })
      );
      const violations = axeResults.violations || [];
      if (violations.length > 0) {
        console.error(`[FAIL] ${route} axe-core violations (${violations.length}):`);
        for (const v of violations) {
          console.error(`  - [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nodes)`);
          for (const n of v.nodes.slice(0, 2)) {
            console.error(`      ${n.target.join(' ')} -> ${n.html.slice(0, 110)}`);
          }
        }
        totalFailures += violations.length;
      } else {
        console.log(`[PASS] ${route} axe-core: 0 violations, touch targets OK, images OK`);
      }

      // Check hero peek at 375x812 on home
      if (route === '/') {
        await page.setViewportSize({ width: 375, height: 812 });
        const peek = await page.evaluate(() => {
          const hero = document.querySelector('.rk-hero');
          const cta = document.querySelector('.rk-hero .rk-btn-primary');
          const img = document.querySelector('.rk-hero-media');
          return {
            heroBottom: hero ? Math.round(hero.getBoundingClientRect().bottom) : null,
            ctaBottom: cta ? Math.round(cta.getBoundingClientRect().bottom) : null,
            imgTop: img ? Math.round(img.getBoundingClientRect().top) : null,
            imgPeekPx: img ? Math.max(0, Math.round(812 - img.getBoundingClientRect().top)) : 0,
          };
        });
        console.log(`  [INFO] Home 375x812 peek:`, JSON.stringify(peek));
      }

      await page.close();
      await ctx.close();

      // Overflow check across 4 viewports
      for (const vp of VIEWPORTS) {
        const vpCtx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          isMobile: vp.width <= 800,
          hasTouch: vp.width <= 800,
        });
        const vpPage = await vpCtx.newPage();
        await vpPage.goto(`http://127.0.0.1:${PORT}${route}`, { waitUntil: 'networkidle' });
        const overflow = await vpPage.evaluate(
          () =>
            document.documentElement.scrollWidth > window.innerWidth ||
            document.body.scrollWidth > window.innerWidth
        );
        if (overflow) {
          console.error(`[FAIL] ${route} horizontal overflow at ${vp.name}px`);
          totalFailures++;
        }
        await vpPage.close();
        await vpCtx.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (totalFailures > 0) {
    console.error(`axe/responsive audit FAILED with ${totalFailures} issue(s).`);
    process.exit(1);
  }
  console.log('axe-core + responsive audit passed with 0 issues.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
