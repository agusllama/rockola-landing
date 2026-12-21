const fs = require('node:fs');
const path = require('node:path');

const distDir = path.join(__dirname, 'dist');
const errors = [];
const warnings = [];

if (!fs.existsSync(distDir)) {
  console.error('dist/ does not exist. Run npm run build first.');
  process.exit(1);
}

function getAllFiles(dir, extList) {
  let results = [];
  for (const file of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, extList));
    } else if (!extList || extList.some((ext) => file.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

const htmlFiles = getAllFiles(distDir, ['.html']);
console.log(`Found ${htmlFiles.length} HTML files in dist/`);

const PLACEHOLDERS = ['[COMPLETAR]', 'TODO', 'FIXME', 'XXX', 'example.com', 'lorem'];
const FORBIDDEN_CDNS = ['fonts.googleapis.com', 'api.fontshare.com', 'cdn.fontshare.com'];
const MOJIBAKE = ['Ã¡', 'Ã©', 'Ã­', 'Ã³', 'Ãº', 'Ã±', 'Ã\u0091', 'Â¿', 'Â¡'];
const EXPECTED_PHONE_DIGITS = '5492216248498';
const EXPECTED_PHONE_DISPLAY = '+54 9 221 624-8498';

let siteOrigin = 'https://rockola.com.ar';
const robotsPath = path.join(distDir, 'robots.txt');
if (fs.existsSync(robotsPath)) {
  const sm = fs.readFileSync(robotsPath, 'utf8').match(/^Sitemap:\s*(https?:\/\/[^/\s]+)/m);
  if (sm) siteOrigin = sm[1];
}

// Track regular routes for orphan check vs sitemap
const regularCanonicalUrls = [];

for (const file of htmlFiles) {
  const relPath = path.relative(distDir, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');
  const is404 = relPath === '404.html';
  const isHome = relPath === 'index.html';
  const isBlogPost = relPath.startsWith('blog/') && relPath !== 'blog/index.html';

  const expectedCanonical = isHome
    ? `${siteOrigin}/`
    : is404
      ? `${siteOrigin}/404.html`
      : `${siteOrigin}/${relPath.replace(/index\.html$/, '')}`;

  if (!is404) regularCanonicalUrls.push(expectedCanonical);

  // Placeholders & mojibake in full HTML
  for (const ph of PLACEHOLDERS) {
    if (content.includes(ph)) {
      errors.push(`${relPath}: Placeholder "${ph}" found`);
    }
  }
  for (const mb of MOJIBAKE) {
    if (content.includes(mb)) {
      errors.push(`${relPath}: UTF-8 mojibake "${mb}" found`);
    }
  }

  // Forbidden external font CDNs
  for (const cdn of FORBIDDEN_CDNS) {
    if (content.includes(cdn)) {
      errors.push(`${relPath}: External font CDN reference found: ${cdn}`);
    }
  }

  // Visible text quality checks (phase0/phase1)
  const visibleText = content
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?(strong|em|b|i|a|code|span|time|abbr)\b[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ');

  if (content.includes('&amp;amp;')) {
    errors.push(`${relPath}: Broken entity token "&amp;amp;" found`);
  }
  for (const bad of ['[object Object]', '{{', '}}', '${']) {
    if (visibleText.includes(bad)) {
      errors.push(`${relPath}: Broken template token "${bad}" found in visible text`);
    }
  }
  for (const badVal of [/\bundefined\b/, /\bNaN\b/]) {
    if (badVal.test(visibleText)) {
      errors.push(`${relPath}: Suspicious literal ${badVal} in visible text`);
    }
  }
  if (/(\*\*|##|```)/.test(visibleText)) {
    errors.push(`${relPath}: Unrendered Markdown syntax found in visible text`);
  }
  if (/[A-Za-zÁÉÍÓÚáéíóúÑñ]\s+([,.:;?!])/.test(visibleText)) {
    const match = visibleText.match(/[A-Za-zÁÉÍÓÚáéíóúÑñ]\s+([,.:;?!])/);
    if (match) warnings.push(`${relPath}: Space before punctuation: "${match[0]}"`);
  }
  if (/([,;:])\1+/.test(visibleText)) {
    const match = visibleText.match(/([,;:])\1+/);
    if (match) errors.push(`${relPath}: Duplicate punctuation: "${match[0]}"`);
  }

  // Exactly 1 <h1> and 1 <main>
  const h1Matches = content.match(/<h1[\s>][\s\S]*?<\/h1>/gi) || [];
  if (h1Matches.length !== 1) {
    errors.push(`${relPath}: Expected exactly 1 <h1>, found ${h1Matches.length}`);
  }
  const mainMatches = content.match(/<main[\s>]/gi) || [];
  if (mainMatches.length !== 1) {
    errors.push(`${relPath}: Expected exactly 1 <main>, found ${mainMatches.length}`);
  }

  // Heading hierarchy check (no skipping levels like h1 -> h3)
  const headingMatches = [...content.matchAll(/<h([1-6])[\s>]/gi)].map((m) => Number(m[1]));
  for (let i = 0; i < headingMatches.length - 1; i++) {
    if (headingMatches[i + 1] > headingMatches[i] + 1) {
      errors.push(`${relPath}: Heading hierarchy skip h${headingMatches[i]} -> h${headingMatches[i + 1]}`);
    }
  }

  // Images check: alt, width, height, modern format
  for (const imgMatch of content.matchAll(/<img\s+([^>]+)>/gi)) {
    const attrs = imgMatch[1];
    const src = attrs.match(/\bsrc=["']([^"']+)["']/i)?.[1] || '';
    if (!/\balt=/i.test(attrs)) errors.push(`${relPath}: <img> missing alt attribute (${src})`);
    if (!/\bwidth=/i.test(attrs) || !/\bheight=/i.test(attrs)) {
      errors.push(`${relPath}: <img> missing width or height (${src})`);
    }
    if (src && !/\.(webp|avif|svg)$/i.test(src)) {
      warnings.push(`${relPath}: <img> not using modern format (.webp/.avif/.svg): ${src}`);
    }
  }

  // JSON-LD @graph checks
  const jsonLdMatches = content.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi) || [];
  if (jsonLdMatches.length !== 1) {
    errors.push(`${relPath}: Expected exactly 1 JSON-LD script, found ${jsonLdMatches.length}`);
  } else {
    const raw = jsonLdMatches[0].replace(/<script type="application\/ld\+json">/i, '').replace(/<\/script>/i, '');
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed['@graph'])) {
        errors.push(`${relPath}: JSON-LD missing @graph array`);
      } else {
        const graph = parsed['@graph'];
        const breadcrumbItem = graph.find((item) => item['@type'] === 'BreadcrumbList');
        const faqItem = graph.find((item) => item['@type'] === 'FAQPage');
        const articleItem = graph.find((item) => item['@type'] === 'BlogPosting');
        const orgItem = graph.find((item) => item['@type'] === 'Organization');

        if (isHome && breadcrumbItem) {
          errors.push(`${relPath}: Home page should not have BreadcrumbList`);
        }
        if (!isHome && !is404 && !breadcrumbItem) {
          errors.push(`${relPath}: Internal indexable page missing BreadcrumbList`);
        }
        const hasVisibleFaq = content.includes('<details');
        if (faqItem && !hasVisibleFaq) {
          errors.push(`${relPath}: FAQPage present without visible <details> FAQ`);
        }
        if (isBlogPost && !articleItem) {
          errors.push(`${relPath}: Blog post missing BlogPosting in JSON-LD`);
        }
        if (orgItem && Array.isArray(orgItem.sameAs) && orgItem.sameAs.length === 0) {
          errors.push(`${relPath}: Organization.sameAs must be omitted when empty`);
        }
        if (graph.some((item) => item.aggregateRating || item.review)) {
          errors.push(`${relPath}: JSON-LD must not inject unverified aggregateRating or review`);
        }
      }
    } catch (e) {
      errors.push(`${relPath}: Invalid JSON-LD: ${e.message}`);
    }
  }

  // Canonical exact match
  const canonicalMatch = content.match(/<link rel="canonical" href="([^"]+)"/);
  if (!canonicalMatch) {
    errors.push(`${relPath}: Missing canonical tag`);
  } else if (canonicalMatch[1] !== expectedCanonical) {
    errors.push(`${relPath}: Canonical mismatch (got "${canonicalMatch[1]}", expected "${expectedCanonical}")`);
  }

  // Robots
  const robotsMeta = content.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i)?.[1] || '';
  if (is404 && !robotsMeta.includes('noindex')) {
    errors.push(`${relPath}: 404 page must include noindex`);
  }
  if (!is404 && robotsMeta.includes('noindex')) {
    errors.push(`${relPath}: Indexable page unexpectedly has noindex`);
  }

  // Title & meta description
  const titleMatch = content.match(/<title>([^<]*)<\/title>/);
  if (!titleMatch) {
    errors.push(`${relPath}: Missing <title> tag`);
  } else if (!is404) {
    const tLen = titleMatch[1].trim().length;
    if (tLen < 45 || tLen > 65) {
      warnings.push(`${relPath}: Title length (${tLen}) outside 45-65: "${titleMatch[1]}"`);
    }
  }
  const descMatch = content.match(/<meta name="description" content="([^"]*)"/i);
  if (!descMatch) {
    errors.push(`${relPath}: Missing meta description`);
  } else if (!is404) {
    const dLen = descMatch[1].trim().length;
    if (dLen < 135 || dLen > 165) {
      warnings.push(`${relPath}: Meta description length (${dLen}) outside 135-165: "${descMatch[1]}"`);
    }
  }

  // OG & Twitter images
  const ogMatch = content.match(/<meta property="og:image" content="([^"]+)"/i);
  const twMatch = content.match(/<meta name="twitter:image" content="([^"]+)"/i);
  if (!ogMatch) {
    errors.push(`${relPath}: Missing og:image`);
  } else if (!ogMatch[1].startsWith(`${siteOrigin}/`)) {
    errors.push(`${relPath}: og:image must be absolute under ${siteOrigin}: ${ogMatch[1]}`);
  } else {
    const ogDiskPath = path.join(distDir, new URL(ogMatch[1]).pathname.replace(/^\//, ''));
    if (!fs.existsSync(ogDiskPath)) errors.push(`${relPath}: og:image missing in dist/: ${ogMatch[1]}`);
  }
  if (!twMatch) errors.push(`${relPath}: Missing twitter:image`);

  // Data consistency: wa.me, tel: and displayed phone
  for (const waMatch of content.matchAll(/href=["']https:\/\/wa\.me\/(\d+)/gi)) {
    if (waMatch[1] !== EXPECTED_PHONE_DIGITS) {
      errors.push(`${relPath}: Inconsistent wa.me number: ${waMatch[1]}`);
    }
  }
  for (const telMatch of content.matchAll(/href=["']tel:\+?(\d+)/gi)) {
    if (telMatch[1] !== EXPECTED_PHONE_DIGITS) {
      errors.push(`${relPath}: Inconsistent tel: number: ${telMatch[1]}`);
    }
  }
  if (!is404 && !content.includes(EXPECTED_PHONE_DISPLAY)) {
    errors.push(`${relPath}: Missing displayed phone ${EXPECTED_PHONE_DISPLAY} (footer NAP)`);
  }
  // Every wa.me link must call gtag tracking via onclick
  for (const waAnchor of content.matchAll(/<a\s+([^>]*href=["']https:\/\/wa\.me\/[^"']+["'][^>]*)>/gi)) {
    if (!/\bonclick=/i.test(waAnchor[1])) {
      errors.push(`${relPath}: wa.me link missing onclick tracking handler`);
    }
  }
}

// 2. Internal links & anchors
const allRoutes = new Set();
for (const file of htmlFiles) {
  const relPath = path.relative(distDir, file).replace(/\\/g, '/');
  if (relPath.endsWith('index.html')) {
    const route = '/' + relPath.replace(/index\.html$/, '');
    allRoutes.add(route);
    if (route !== '/') allRoutes.add(route.slice(0, -1));
  } else {
    allRoutes.add('/' + relPath);
  }
}

for (const file of htmlFiles) {
  const relPath = path.relative(distDir, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');
  for (const match of content.matchAll(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>/gi)) {
    const href = match[1];
    if (/^(https?:|tel:|mailto:)/.test(href)) {
      if (/^http:\/\/(localhost|127\.0\.0\.1)/.test(href)) {
        errors.push(`${relPath}: Link points to localhost: ${href}`);
      }
      continue;
    }
    if (href.startsWith('#')) {
      const anchor = href.slice(1);
      if (!content.includes(`id="${anchor}"`)) errors.push(`${relPath}: Broken local anchor #${anchor}`);
    } else if (href.startsWith('/')) {
      const [pathname, anchor] = href.split('#');
      let normPath = pathname || '/';
      if (!normPath.endsWith('/') && !path.extname(normPath)) normPath += '/';
      if (!allRoutes.has(pathname) && !allRoutes.has(normPath)) {
        errors.push(`${relPath}: Dead internal link: ${href}`);
      }
      if (anchor) {
        const targetFile = path.join(
          distDir,
          pathname === '/' || pathname === '' ? 'index.html' : path.join(pathname.replace(/^\//, ''), 'index.html')
        );
        if (fs.existsSync(targetFile)) {
          const targetContent = fs.readFileSync(targetFile, 'utf8');
          if (!targetContent.includes(`id="${anchor}"`)) {
            errors.push(`${relPath}: Anchor target ${href} missing id="${anchor}"`);
          }
        }
      }
    }
  }
}

// 3. Bidirectional sitemap check (no orphans)
const sitemapIndexPath = path.join(distDir, 'sitemap-index.xml');
const sitemap0Path = path.join(distDir, 'sitemap-0.xml');
if (!fs.existsSync(sitemapIndexPath)) errors.push('Missing dist/sitemap-index.xml');
if (!fs.existsSync(sitemap0Path)) {
  errors.push('Missing dist/sitemap-0.xml');
} else {
  const s0 = fs.readFileSync(sitemap0Path, 'utf8');
  const locs = [...s0.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  console.log(`Sitemap contains ${locs.length} URLs`);
  for (const loc of locs) {
    if (loc.includes('404')) errors.push(`Sitemap must not include 404: ${loc}`);
    if (!regularCanonicalUrls.includes(loc)) errors.push(`Sitemap URL not in regular dist pages: ${loc}`);
  }
  for (const reg of regularCanonicalUrls) {
    if (!locs.includes(reg)) errors.push(`Orphan page missing from sitemap: ${reg}`);
  }
}

// 4. robots.txt
const AI_BOTS = [
  'Google-Extended',
  'GPTBot',
  'OAI-SearchBot',
  'PerplexityBot',
  'ClaudeBot',
  'Applebot-Extended',
  'Amazonbot',
  'Meta-ExternalAgent',
];
if (!fs.existsSync(robotsPath)) {
  errors.push('Missing dist/robots.txt');
} else {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  if (!robots.includes(`Sitemap: ${siteOrigin}/sitemap-index.xml`)) {
    errors.push(`robots.txt missing synced Sitemap line for ${siteOrigin}`);
  }
  for (const bot of AI_BOTS) {
    if (!robots.includes(`User-agent: ${bot}`)) {
      errors.push(`robots.txt missing AI crawler allow rule: ${bot}`);
    }
  }
}

// 5. llms.txt (including Markdown table + all blog URLs)
const llmsPath = path.join(distDir, 'llms.txt');
if (!fs.existsSync(llmsPath)) {
  errors.push('Missing dist/llms.txt');
} else {
  const llms = fs.readFileSync(llmsPath, 'utf8');
  for (const ph of PLACEHOLDERS) {
    if (llms.includes(ph)) errors.push(`llms.txt contains placeholder "${ph}"`);
  }
  for (const token of [siteOrigin, EXPECTED_PHONE_DISPLAY, 'Q44059', 'Q1486', '| Componente |']) {
    if (!llms.includes(token)) errors.push(`llms.txt missing required value: ${token}`);
  }
  for (const reg of regularCanonicalUrls) {
    if (!llms.includes(reg)) errors.push(`llms.txt missing canonical URL: ${reg}`);
  }
}

// 6. Cloudflare files & fonts
const headersPath = path.join(distDir, '_headers');
if (!fs.existsSync(headersPath)) {
  errors.push('Missing dist/_headers');
} else {
  const hdrs = fs.readFileSync(headersPath, 'utf8');
  for (const required of ['X-Frame-Options: DENY', 'X-Content-Type-Options: nosniff', '/fonts/*']) {
    if (!hdrs.includes(required)) errors.push(`_headers missing: ${required}`);
  }
}
if (!fs.existsSync(path.join(distDir, '_redirects'))) {
  errors.push('Missing dist/_redirects');
}
if (!fs.existsSync(path.join(__dirname, 'wrangler.jsonc'))) {
  errors.push('Missing wrangler.jsonc');
}
for (const fontFile of [
  'gambetta-600.woff2',
  'clash-grotesk-600.woff2',
  'albert-sans-latin.woff2',
  'albert-sans-latin-ext.woff2',
]) {
  if (!fs.existsSync(path.join(distDir, 'fonts', fontFile))) {
    errors.push(`Missing font in dist/fonts/: ${fontFile}`);
  }
}

console.log(`Errors: ${errors.length}`);
console.log(`Warnings: ${warnings.length}`);
if (errors.length > 0) {
  console.error('ERRORS:');
  errors.forEach((e) => console.error('  [ERROR] ' + e));
}
if (warnings.length > 0) {
  console.error('WARNINGS:');
  warnings.forEach((w) => console.error('  [WARN]  ' + w));
}

if (errors.length > 0 || warnings.length > 0) {
  process.exit(1);
}
