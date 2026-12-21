/**
 * scripts/audit-lighthouse.cjs
 * Ejecuta Lighthouse Mobile sobre dist/ usando un servidor preview local temporal (puerto 4397).
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, execSync } = require('node:child_process');

const PORT = 4397;
const targets = [
  { slug: 'home', url: `http://127.0.0.1:${PORT}/` },
  { slug: 'blog-post', url: `http://127.0.0.1:${PORT}/blog/rocola-digital-para-bares-sin-hardware/` },
];

const http = require('node:http');
async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await new Promise((resolve) => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      });
      req.on('error', () => resolve(false));
    });
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function main() {
  const cwd = path.join(__dirname, '..');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rockola-lh-'));
  const srv = spawn('npx.cmd', ['astro', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], {
    cwd,
    shell: true,
    stdio: 'ignore',
  });

  try {
    const ready = await waitForServer(`http://127.0.0.1:${PORT}/`);
    if (!ready) throw new Error(`Preview server did not start on port ${PORT}`);

    for (const t of targets) {
      const outPath = path.join(tmpDir, `lh-${t.slug}.json`);
      console.log(`Running Lighthouse Mobile on ${t.slug}...`);
      const cmd = `npx --yes lighthouse "${t.url}" --form-factor=mobile --screenEmulation.mobile=true --throttling-method=simulate --output=json --output-path="${outPath}" --chrome-flags="--headless=new --no-sandbox" --only-categories=performance,accessibility,best-practices,seo --quiet`;
      execSync(cmd, { stdio: 'inherit', cwd });
      const raw = JSON.parse(fs.readFileSync(outPath, 'utf8'));
      const cats = raw.categories;
      const audits = raw.audits;
      console.log(
        `  -> ${t.slug}: Perf=${Math.round(cats.performance.score * 100)} A11y=${Math.round(cats.accessibility.score * 100)} BP=${Math.round(cats['best-practices'].score * 100)} SEO=${Math.round(cats.seo.score * 100)} | FCP=${audits['first-contentful-paint']?.displayValue} LCP=${audits['largest-contentful-paint']?.displayValue} CLS=${audits['cumulative-layout-shift']?.displayValue} TBT=${audits['total-blocking-time']?.displayValue}`
      );
    }
  } finally {
    try {
      execSync(`taskkill /PID ${srv.pid} /T /F`, { stdio: 'ignore' });
    } catch {}
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Lighthouse audit failed:', err.message);
  process.exit(1);
});
