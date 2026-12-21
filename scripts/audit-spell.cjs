/**
 * scripts/audit-spell.cjs
 * Extrae el texto visible de todas las paginas HTML compiladas en dist/
 * y ejecuta cspell con el diccionario espanol (@cspell/dict-es-es) + cspell-custom.txt.
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const distDir = path.join(__dirname, '..', 'dist');
if (!fs.existsSync(distDir)) {
  console.error('dist/ does not exist. Run npm run build first.');
  process.exit(1);
}

function getAllHtml(dir) {
  let res = [];
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) res = res.concat(getAllHtml(full));
    else if (entry.endsWith('.html')) res.push(full);
  }
  return res;
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rockola-spell-'));
try {
  const htmlFiles = getAllHtml(distDir);
  const txtFiles = [];
  for (const file of htmlFiles) {
    const rel = path.relative(distDir, file).replace(/[\\/]/g, '__').replace(/\.html$/, '.txt');
    const html = fs.readFileSync(file, 'utf8');
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/&copy;/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&#?\w+;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const outPath = path.join(tmpDir, rel);
    fs.writeFileSync(outPath, text, 'utf8');
    txtFiles.push(outPath);
  }

  const cspellBin = path.join(__dirname, '..', 'node_modules', 'cspell', 'bin.mjs');
  const configPath = path.join(__dirname, '..', 'cspell.json');
  const relFiles = txtFiles.map((f) => path.basename(f));
  console.log(`Spell-checking ${txtFiles.length} rendered pages with cspell (es-ES + rockola-custom)...`);
  execFileSync(
    process.execPath,
    [cspellBin, 'lint', '--config', configPath, '--no-progress', '--root', tmpDir, ...relFiles],
    {
      cwd: tmpDir,
      stdio: 'inherit',
    }
  );
  console.log('Spell audit passed.');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
