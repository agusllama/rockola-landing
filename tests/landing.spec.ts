import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const screenshotsDir = path.resolve('test-results', 'screenshots');
fs.mkdirSync(screenshotsDir, { recursive: true });

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'blog-index', path: '/blog/' },
  { name: 'blog-sin-hardware', path: '/blog/rocola-digital-para-bares-sin-hardware/' },
  { name: 'blog-spotify-youtube', path: '/blog/musica-en-bares-spotify-youtube-sin-cortes/' },
  { name: 'privacidad', path: '/privacidad/' },
  { name: 'terminos', path: '/terminos/' },
];

const CONTACT_WA_URL =
  'https://wa.me/5492216248498?text=Hola!%20Vi%20Rockola%20y%20quiero%20probarlo%20sin%20cargo%20en%20mi%20bar.';

test.describe('Rockola Landing — SEO, CWV, Blog, Reseñas y Conversión', () => {
  for (const pageInfo of PAGES) {
    test(`${pageInfo.name}: 1 h1, sin scroll horizontal, imagenes OK, sin requests externos no permitidos`, async ({
      page,
      baseURL,
    }, testInfo) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const externalRequests: string[] = [];
      const allowedOrigin = baseURL ?? 'http://localhost:4399';

      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('request', (req) => {
        const url = req.url();
        if (url.startsWith('http://') || url.startsWith('https://')) {
          if (!url.startsWith(allowedOrigin)) {
            externalRequests.push(url);
          }
        }
      });

      await page.goto(pageInfo.path, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);

      await expect(page.locator('h1')).toHaveCount(1);

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth > window.innerWidth ||
          document.body.scrollWidth > window.innerWidth
      );
      expect(overflow, `${pageInfo.path} no debe desbordar horizontalmente`).toBe(false);

      const brokenImgs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('img'))
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.getAttribute('src'))
      );
      expect(brokenImgs, 'No debe haber imagenes rotas').toEqual([]);

      expect(consoleErrors, 'Errores de consola').toEqual([]);
      expect(pageErrors, 'Errores de pagina').toEqual([]);
      expect(externalRequests, 'Sin requests externos (fuentes locales, sin GA vacio)').toEqual([]);

      if (pageInfo.name === 'home') {
        if (testInfo.project.name === 'mobile-chrome-375') {
          await page.screenshot({
            path: path.join(screenshotsDir, 'home-hero-375.png'),
            fullPage: false,
          });
          await page.screenshot({
            path: path.join(screenshotsDir, 'home-mobile-375.png'),
            fullPage: true,
          });
        } else {
          await page.screenshot({
            path: path.join(screenshotsDir, 'home-hero-1280.png'),
            fullPage: false,
          });
          await page.screenshot({
            path: path.join(screenshotsDir, 'home-desktop-1280.png'),
            fullPage: true,
          });
        }
      }

      if (pageInfo.name === 'blog-sin-hardware' && testInfo.project.name === 'desktop-chrome-1280') {
        await page.screenshot({
          path: path.join(screenshotsDir, 'blog-desktop-1280.png'),
          fullPage: true,
        });
      }
    });
  }

  test('Home: hero visible sin scroll (h1, subtitulo, CTA primario)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const vp = page.viewportSize()!;

    for (const selector of ['h1', '.rk-hero .rk-lead', '.rk-hero .rk-btn-primary']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${selector} debe existir`).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height);
    }

    // El mockup del hero asoma en el primer viewport mobile (peek above the fold)
    if (vp.width <= 800) {
      const mockup = await page.locator('.rk-hero-media').boundingBox();
      expect(mockup).not.toBeNull();
      expect(mockup!.y).toBeLessThan(vp.height);
      const peek = vp.height - mockup!.y;
      expect(peek, 'El mockup debe asomar al menos 120px').toBeGreaterThanOrEqual(120);

      const mockupOverflow = await page.evaluate(() => {
        const el = document.querySelector('.rk-hero-media');
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.left < 0 || r.right > window.innerWidth;
      });
      expect(mockupOverflow, 'El mockup no debe salirse del viewport').toBe(false);
    }

    // Sin eyebrow IA; folio superior en una línea y ledger de 3 hechos visible arriba del fold
    await expect(page.locator('.rk-eyebrow')).toHaveCount(0);
    const folio = page.locator('.rk-hero-folio');
    const folioOverflow = await folio.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(folioOverflow, 'El folio superior no debe desbordar').toBe(false);
    const folioBox = await folio.boundingBox();
    expect(folioBox).not.toBeNull();
    expect(folioBox!.height, 'El folio debe quedar en una sola línea').toBeLessThanOrEqual(28);

    const ledgerFacts = page.locator('.rk-hero-ledger .rk-hero-fact');
    await expect(ledgerFacts).toHaveCount(3);
    const ledgerBox = await page.locator('.rk-hero-ledger').boundingBox();
    expect(ledgerBox).not.toBeNull();
    expect(ledgerBox!.y + ledgerBox!.height).toBeLessThanOrEqual(vp.height);

    const ctaIcons = await page.evaluate(() =>
      ['.rk-hero-cta svg', '.rk-closing-action .rk-btn-primary svg'].map((sel) => {
        const r = document.querySelector(sel)?.getBoundingClientRect();
        return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null;
      })
    );
    expect(ctaIcons).toEqual([
      { w: 20, h: 20 },
      { w: 20, h: 20 },
    ]);
  });

  test('Home: WhatsApp unificado en todos los enlaces, sin CTAs redundantes', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page).toHaveTitle('Rockola | Facturá con la música de tu bar ($0 instalación)');
    const expectedDescription =
      'Tus clientes eligen el próximo tema desde el QR de su mesa y te pagan por Mercado Pago. Sin abono fijo ni equipos extra. Instalación sin cargo en La Plata y CABA.';
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', expectedDescription);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'Rockola | Facturá con la música de tu bar ($0 instalación)'
    );
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      'content',
      expectedDescription
    );

    await expect(page.locator('.rk-hero-cta')).toContainText('Probarlo sin cargo en mi bar');
    await expect(page.locator('#mobile-sticky-bar a')).toContainText('Probarlo sin cargo en mi bar');
    await expect(page.locator('#contacto .rk-closing-action .rk-btn-primary')).toContainText(
      'Probarlo sin cargo en mi bar'
    );
    await expect(page.locator('body')).not.toContainText(/SADAIC|AADI-CAPIF/);

    const links = page.locator('a[href^="https://wa.me/"]');
    const count = await links.count();
    expect(count).toBeGreaterThanOrEqual(4);

    for (let i = 0; i < count; i++) {
      const link = links.nth(i);
      await expect(link).toHaveAttribute('href', CONTACT_WA_URL);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      const onclick = await link.getAttribute('onclick');
      expect(onclick, 'Todo enlace wa.me debe trackear whatsapp_click').toContain('whatsapp_click');
    }

    // CTAs redundantes eliminados
    for (const label of ['Consultar por WhatsApp', 'Hacer otra consulta', 'Cómo funciona']) {
      await expect(page.getByRole('link', { name: label })).toHaveCount(0);
    }

    // Header compacto: logo + único botón WhatsApp
    await expect(page.locator('.rk-header a')).toHaveCount(2);
    await expect(page.locator('.rk-header-wa')).toHaveText('WhatsApp');

    // Footer: Guías para bares -> /blog/
    await expect(page.locator('.rk-footer a[href="/blog/"]')).toHaveText('Guías para bares');
  });

  test('Home: calculadora calcula 75% por noche y extra mensual (20 noches)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const night = page.locator('[data-result-night]');
    const month = page.locator('[data-result-month]');

    // Defaults: $1.500 x 20 temas x 75% = $22.500 / x20 = $450.000
    await expect(night).toHaveText('$22.500');
    await expect(month).toHaveText('$450.000');
    await expect(page.locator('.rk-calc-result-label').first()).toHaveText('Para tu bar por noche:');
    await expect(page.locator('.rk-calc-note')).toContainText(
      'Ingreso extra sin stock, sin merma y sin vender una pinta más. Ya descontada nuestra comisión por uso (25%). Sin abono mensual ni costos fijos.'
    );
    await expect(page.locator('[data-price-option="1500"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-orders-option="20"]')).toHaveAttribute('aria-pressed', 'true');

    // $2.000 x 35 x 75% = $52.500 / x20 = $1.050.000
    await page.locator('[data-price-option="2000"]').click();
    await page.locator('[data-orders-option="35"]').click();
    await expect(night).toHaveText('$52.500');
    await expect(month).toHaveText('$1.050.000');
    await expect(page.locator('[data-price-option="2000"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-orders-option="35"]')).toHaveAttribute('aria-pressed', 'true');

    // Promo $1.000 x 10 x 75% = $7.500 / x20 = $150.000
    await page.locator('[data-price-option="1000"]').click();
    await page.locator('[data-orders-option="10"]').click();
    await expect(night).toHaveText('$7.500');
    await expect(month).toHaveText('$150.000');

    // Sin errores de consola y targets táctiles cómodos
    const pillBox = await page.locator('[data-price-option="1000"]').boundingBox();
    expect(pillBox!.height).toBeGreaterThanOrEqual(44);
  });

  test('Home: comparativa en 2 columnas fijas + reseñas Google sin botón Pausar', async ({ page }, testInfo) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const rows = page.locator('#comparativa .rk-compare-row');
    await expect(rows).toHaveCount(3);

    // Cada fila tiene criterio full-width + 2 celdas fijas lado a lado
    for (let i = 0; i < 3; i++) {
      const row = rows.nth(i);
      await expect(row.locator('.rk-compare-cell')).toHaveCount(2);
      await expect(row.locator('.rk-compare-cell').nth(0).locator('dt')).toHaveText('Hoy en tu bar');
      await expect(row.locator('.rk-compare-cell').nth(1).locator('dt')).toHaveText('Con Rockola');

      const criterion = await row.locator('.rk-compare-criterion').boundingBox();
      const left = await row.locator('.rk-compare-cell').nth(0).boundingBox();
      const right = await row.locator('.rk-compare-cell').nth(1).boundingBox();
      expect(criterion).not.toBeNull();
      expect(left).not.toBeNull();
      expect(right).not.toBeNull();
      expect(left!.y).toBeGreaterThanOrEqual(criterion!.y + criterion!.height - 1);
      expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
      expect(right!.x).toBeGreaterThan(left!.x + left!.width - 1);
      expect(right!.x + right!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
    }

    // Reseñas: badge intacto, sin toggle Pausar
    await expect(page.locator('.rk-reviews-badge')).toContainText('4.9');
    await expect(page.locator('.rk-reviews-badge')).toContainText('Valoraciones de bares en Google');
    await expect(page.locator('[data-marquee-toggle]')).toHaveCount(0);
    await expect(page.locator('.rk-reviews button')).toHaveCount(0);
    await expect(page.locator('.rk-marquee-track .rk-review-card')).toHaveCount(16);

    if (testInfo.project.name === 'mobile-chrome-375') {
      const card = page.locator('.rk-marquee-track .rk-review-card').first();
      const cardBox = await card.boundingBox();
      expect(cardBox).not.toBeNull();
      expect(cardBox!.width).toBeCloseTo(295, 0);

      const dateBox = await card.locator('.rk-review-date').boundingBox();
      expect(dateBox).not.toBeNull();
      expect(dateBox!.x + dateBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 0.5);

      const textOverflow = await card
        .locator('.rk-review-text')
        .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
      expect(textOverflow, 'El texto de la reseña no debe recortarse').toBe(false);
    }
  });

  test('Home: tracking whatsapp_click se dispara con spy gtag', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const captured = await page.evaluate(() => {
      const calls: unknown[][] = [];
      (window as unknown as { gtag: (...args: unknown[]) => void }).gtag = (...args: unknown[]) => {
        calls.push(args);
      };
      const cta = document.querySelector<HTMLAnchorElement>('.rk-hero .rk-btn-primary');
      if (!cta) return null;
      cta.addEventListener('click', (e) => e.preventDefault(), { once: true });
      cta.click();
      return calls;
    });

    expect(captured).not.toBeNull();
    expect(captured!.length).toBeGreaterThanOrEqual(1);
    const [cmd, eventName, params] = captured![0] as [string, string, Record<string, string>];
    expect(cmd).toBe('event');
    expect(eventName).toBe('whatsapp_click');
    expect(params.ubicacion).toBe('home');
    expect(params.cta).toBe('hero');
  });

  test('Home: 9 FAQs nativas, area tactil >= 44px y paridad con FAQPage JSON-LD', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const items = page.locator('#preguntas details');
    await expect(items).toHaveCount(9);

    for (let i = 0; i < 9; i++) {
      const box = await items.nth(i).locator('summary').boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    const visibleQuestions = await page
      .locator('#preguntas summary span:first-child')
      .allTextContents();
    expect(visibleQuestions[1]).toBe('¿Cómo cobro la plata? ¿Tengo que liquidarles a fin de mes?');
    expect(visibleQuestions[2]).toBe('¿Y si lo pruebo un fin de semana y no me convence?');
    expect(visibleQuestions[8]).toBe('¿Cómo saben los clientes que pueden pedir música?');
    const ld = await page.evaluate(() => {
      const script = document.querySelector('script[type="application/ld+json"]');
      return script ? JSON.parse(script.textContent || '{}') : null;
    });
    const faqPage = ld?.['@graph']?.find((item: { '@type': string }) => item['@type'] === 'FAQPage');
    expect(faqPage, 'FAQPage debe estar en el @graph').toBeTruthy();
    const ldQuestions = faqPage.mainEntity.map(
      (q: { acceptedAnswer: { text: string }; name: string }) => q.name
    );
    expect(ldQuestions).toEqual(visibleQuestions);
    expect(faqPage.mainEntity[0].acceptedAnswer.text).toBe(
      'No tiene costo de instalación ni abono mensual fijo. Te llevás los QR impresos y la puesta en marcha sin cargo. Funcionamos a comisión sobre lo que facturás: de cada canción vendida, el 75% es para tu bar y el 25% es para Rockola, dividido en automático por Mercado Pago. Si nadie pide temas, pagás $0.'
    );
    await expect(page.locator('.rk-faq-intro .rk-body')).toHaveText(
      'Las dudas más comunes antes de instalarlo en el salón.'
    );

    const first = items.first();
    const second = items.nth(1);
    expect(await first.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);
    await first.locator('summary').click();
    expect(await first.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);
    await first.locator('summary').click();
    expect(await first.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);

    // Acordeón exclusivo: abrir la segunda pregunta cierra la primera
    await first.locator('summary').click();
    expect(await first.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);
    await second.locator('summary').click();
    expect(await second.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);
    expect(await first.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);
    await second.locator('summary').click();
    expect(await second.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);
  });

  test('Home mobile: sticky bar gobernada por IntersectionObserver (hero y cierre)', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chrome-375', 'Solo mobile');
    await page.goto('/', { waitUntil: 'networkidle' });
    const bar = page.locator('#mobile-sticky-bar');
    const cta = bar.locator('a');
    await expect(bar).toHaveAttribute('data-visible', 'false');
    await expect(cta).toHaveAttribute('href', CONTACT_WA_URL);
    // Oculto no debe ser clickeable ni visible
    await expect(bar).toHaveCSS('visibility', 'hidden');

    // La barra ocupa todo el ancho y lleva el degradé inferior; el icono mide 20px
    const barBox = await bar.boundingBox();
    expect(barBox).not.toBeNull();
    expect(Math.round(barBox!.width)).toBe(375);
    const bg = await bar.evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(bg).toContain('linear-gradient');
    const icon = await cta.locator('svg').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    expect(icon).toEqual({ w: 20, h: 20 });

    // Scroll intermedio (comparativa): ni hero CTA ni cierre visibles -> sticky visible
    await page.locator('#comparativa').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await expect(bar).toHaveAttribute('data-visible', 'true');
    await expect(bar).toHaveCSS('visibility', 'visible');

    // No debe tapar el CTA del hero ni el botón del cierre
    const overlapAt = async (selector: string) => {
      await page.locator(selector).scrollIntoViewIfNeeded();
      await page.waitForTimeout(350);
      return page.evaluate((sel) => {
        const target = document.querySelector(sel)?.getBoundingClientRect();
        const sticky = document
          .querySelector('#mobile-sticky-bar a')
          ?.getBoundingClientRect();
        if (!target || !sticky) return true;
        const visible = document.querySelector('#mobile-sticky-bar')?.getAttribute('data-visible') === 'true';
        if (!visible) return false;
        return !(
          sticky.bottom <= target.top ||
          sticky.top >= target.bottom ||
          sticky.right <= target.left ||
          sticky.left >= target.right
        );
      }, selector);
    };

    expect(await overlapAt('.rk-hero .rk-btn-primary')).toBe(false);
    await expect(bar).toHaveAttribute('data-visible', 'false');

    expect(await overlapAt('#contacto .rk-closing-well .rk-btn-primary')).toBe(false);
    await expect(bar).toHaveAttribute('data-visible', 'false');

    // Volver arriba del todo: oculta
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(350);
    await expect(bar).toHaveAttribute('data-visible', 'false');
  });

  test('Home: secciones en el orden nuevo y mockups con textos internos exactos', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const order = await page.evaluate(() =>
      Array.from(document.querySelectorAll('main > section, main > *')).map((el) => ({
        id: el.id,
        calc: el.classList.contains('rk-band') && !!el.querySelector('[data-calculator]'),
      }))
    );
    const ids = order.map((o) => (o.calc ? 'calculadora' : o.id)).filter(Boolean);
    expect(ids).toEqual([
      'calculadora',
      'como-funciona',
      'control',
      'comparativa',
      'instalacion',
      'preguntas',
      'contacto',
    ].filter((id) => ids.includes(id)));

    const idx = (id: string) => order.findIndex((o) => (o.calc ? 'calculadora' : o.id) === id);
    expect(idx('como-funciona')).toBeGreaterThan(idx('calculadora'));
    expect(idx('control')).toBeGreaterThan(idx('como-funciona'));
    expect(idx('comparativa')).toBeGreaterThan(idx('control'));
    expect(idx('instalacion')).toBeGreaterThan(idx('comparativa'));
    expect(idx('preguntas')).toBeGreaterThan(idx('instalacion'));
    expect(idx('contacto')).toBeGreaterThan(idx('preguntas'));

    // Mockup hero: promo $1.500 tachado -> $1.000 y Loco en el puesto 8
    await expect(page.locator('.rk-hero-media .rk-app-status')).toContainText('Cola libre ·');
    await expect(page.locator('.rk-hero-media .rk-app-price-old')).toHaveText('$1.500');
    await expect(page.locator('.rk-hero-media .rk-app-price-new')).toHaveText('$1.000');
    await expect(page.locator('.rk-hero-media .rk-app-promo')).toHaveText('Promo');
    const track8 = page.locator('.rk-hero-media .rk-app-track').nth(7);
    await expect(track8.locator('.rk-app-rank')).toHaveText('8');
    await expect(track8.locator('.rk-app-track-title')).toHaveText('Loco (Tu Forma de Ser)');
    await expect(track8.locator('.rk-app-track-artist')).toHaveText('Los Auténticos Decadentes');
    await expect(track8.locator('.rk-app-duration')).toHaveText('4:10');
    await expect(page.locator('.rk-hero-media .rk-app-venue')).toContainText('Mesa 1');

    // Mockup pago: promo legible y caption exacto
    await expect(page.locator('[data-slot="step-pay"] .rk-pay-price-old')).toHaveText('$1.500');
    await expect(page.locator('[data-slot="step-pay"] .rk-pay-price strong')).toHaveText('$1.000');
    await expect(page.locator('[data-slot="step-pay"] .rk-pay-btn')).toContainText(
      'Pagar $1.000 con Mercado Pago'
    );
    await expect(page.locator('[data-slot="step-pay"] .rk-shot-caption')).toHaveText(
      '1. Escanea el QR de la mesa, busca su tema y paga con Mercado Pago.'
    );

    // Mockup sonando: texto interno exacto + caption exacto
    await expect(page.locator('[data-slot="step-play"] .rk-play-lead')).toHaveText(
      'Ya está sonando tu tema en el salón.'
    );
    await expect(page.locator('[data-slot="step-play"] .rk-shot-caption')).toHaveText(
      '2. Suena en los parlantes del bar y al terminar vuelve tu playlist sola.'
    );

    // Escenarios de convivencia (3)
    const scenarios = page.locator('.rk-night-card');
    await expect(scenarios).toHaveCount(3);
    await expect(scenarios.nth(0).locator('.rk-night-label')).toHaveText('Si nadie pide nada');
    await expect(scenarios.nth(0).locator('.rk-body')).toHaveText(
      'Sigue sonando tu Spotify o YouTube normal. Rockola queda en espera sin interferir.'
    );
    await expect(scenarios.nth(2).locator('.rk-body')).toHaveText(
      'Se arman en cola automáticamente. Suenan los 10 en orden uno tras otro y, cuando termina el último, vuelve la música del bar.'
    );

    // Control total: 5 cards sin jerga técnica
    await expect(page.locator('.rk-control-card')).toHaveCount(5);
    const controlText = await page.locator('#control').textContent();
    expect(controlText).not.toMatch(/Raspberry Pi|mini PC|pestaña oficial/i);

    // Instalación: 3 pasos y 4 condiciones
    await expect(page.locator('.rk-install-step')).toHaveCount(3);
    await expect(page.locator('.rk-condition')).toHaveCount(4);
    await expect(page.locator('.rk-conditions')).toContainText('75% para tu bar · 25% comisión Rockola');
    await expect(page.locator('.rk-conditions')).toContainText(
      'Tu compu actual (Chrome o Edge) y tu cuenta de Mercado Pago. Sin contratos ni permanencia: probás un fin de semana y, si no te convence, lo desactivás en 10 segundos sin deber un peso.'
    );
    await expect(page.locator('#instalacion .rk-section-head .rk-lead')).toContainText(
      'Instalación presencial sin cargo en La Plata y CABA (cupos semanales limitados según agenda presencial). No tenés que configurar nada por tu cuenta.'
    );

    // Cierre: título, subtítulo y teléfono visible
    await expect(page.locator('#contacto .rk-closing-well')).toContainText(
      'Este fin de semana tu música ya puede empezar a facturar.'
    );
    await expect(page.locator('#contacto .rk-closing-well')).toContainText(
      'Sin costo de instalación ni abono fijo. Escribinos por WhatsApp, lo activamos en 2 minutos antes de que abras y este mismo finde probás cuánto genera en tu salón.'
    );
    await expect(page.locator('.rk-closing-phone')).toContainText(
      '+54 9 221 624-8498 · Respuesta directa'
    );
  });

  test('404: sugerencia inteligente no muestra coincidencias para rutas inexistentes', async ({
    page,
  }) => {
    await page.goto('/404.html', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      window.history.replaceState({}, '', '/pagina-inexistente');
    });
    await expect(page.locator('#smart-suggestion')).toBeHidden();
    await expect(page.locator('h1')).toHaveCount(1);
  });
});
