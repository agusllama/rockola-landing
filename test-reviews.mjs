import assert from 'node:assert';
import {
  formatReviewComment,
  isValidReview,
  getActiveReviews,
  initialReviews,
} from './src/data/reviews.ts';

console.log('Running reviews unit tests...');

// 1. Truncado inteligente por oración
const longText =
  'Excelente atención. Coordinamos la visita por WhatsApp con los QR impresos y esa misma noche ya estaba funcionando sin cortes. Muy recomendable.';
const truncated = formatReviewComment(longText);
assert(truncated.endsWith('…'), 'Debe terminar con puntos suspensivos');
assert.strictEqual(
  truncated,
  'Excelente atención. Coordinamos la visita por WhatsApp con los QR impresos y esa misma noche ya estaba funcionando sin cortes…',
  'Debe truncar en el fin de oración'
);

// Texto corto sin cambios
const shortText = 'Cero equipos extra y anda solo.';
assert.strictEqual(formatReviewComment(shortText), shortText);

// Texto largo con punto temprano
const earlyPeriod =
  'Quedó perfecto. Lo instalamos un viernes a la tarde y toda la noche los clientes pidieron canciones desde las mesas sin interrumpir nuestra música.';
assert.strictEqual(formatReviewComment(earlyPeriod), 'Quedó perfecto…');

// Texto largo sin punto: corta en límite de palabra
const noPeriod =
  'Lo instalamos en nuestra cervecería de La Plata y funcionó toda la noche de diez con Spotify Web y pagos directos por Mercado Pago sin ninguna traba';
const cutNoPeriod = formatReviewComment(noPeriod, 90);
assert(cutNoPeriod.endsWith('…'));
assert(cutNoPeriod.length <= 92);

// 2. Validación de ratings y comentarios vacíos
assert.strictEqual(isValidReview({ authorName: 'Carlos M.', rating: 5, comment: '' }), true);
assert.strictEqual(isValidReview({ authorName: 'Pablo S.', rating: 4 }), true);
assert.strictEqual(isValidReview({ authorName: 'Laura D.', rating: 5, comment: '   ' }), true);
assert.strictEqual(isValidReview({ authorName: 'Bajo', rating: 3, comment: '' }), false);
assert.strictEqual(isValidReview({ authorName: 'Muy Bajo', rating: 2, comment: 'Malo' }), false);
assert.strictEqual(isValidReview({ authorName: 'NaN', rating: Number.NaN }), false);
assert.strictEqual(isValidReview({ authorName: '   ', rating: 5 }), false);

// 3. Pool inicial y prioridad GMB + deduplicación
assert.strictEqual(initialReviews.length, 8);
const defaultActive = getActiveReviews();
assert.strictEqual(defaultActive.length, 8);
assert(defaultActive[7].comment?.endsWith('…'), 'La última reseña larga debe truncarse');

const incomingGmb = [
  { authorName: 'GMB Uno', rating: 5, comment: 'Impecable.' },
  { authorName: 'GMB Dos', rating: 5 },
  { authorName: 'Martín L.', rating: 5, comment: 'Actualicé mi opinión desde Google.' },
  { authorName: 'Spam', rating: 1, comment: 'Inválida' },
];
const merged = getActiveReviews(incomingGmb);
assert.strictEqual(merged.length, 10, 'Tope estricto de 10 reseñas');
assert.strictEqual(merged[0].authorName, 'GMB Uno');
assert.strictEqual(merged[0].isGmb, true);
assert.strictEqual(merged[1].comment, '');
assert.strictEqual(merged[2].authorName, 'Martín L.');
assert.strictEqual(merged[2].comment, 'Actualicé mi opinión desde Google.');
const dupCount = merged.filter((r) => r.authorName.toLowerCase() === 'martín l.').length;
assert.strictEqual(dupCount, 1, 'No debe duplicar autores');

// 4. Más de 10 reales: solo quedan las 10 primeras GMB
const twelve = Array.from({ length: 12 }, (_, i) => ({
  authorName: `Bar ${i}`,
  rating: 5,
  comment: `Ok ${i}`,
}));
const capped = getActiveReviews(twelve);
assert.strictEqual(capped.length, 10);
assert.strictEqual(capped[0].authorName, 'Bar 0');
assert.strictEqual(capped[9].authorName, 'Bar 9');

console.log('All reviews unit tests passed.');
