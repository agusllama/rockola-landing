export interface Review {
  id?: string;
  authorName: string;
  venueName?: string;
  rating: number;
  comment?: string;
  avatarToken?: 'a' | 'b' | 'c' | 'd';
  date?: string;
  isGmb?: boolean;
}

const AVATAR_TOKENS: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd'];

/**
 * Formatea y trunca comentarios largos buscando un punto de cierre de oración.
 */
export function formatReviewComment(comment?: string, maxLength: number = 130): string {
  if (!comment) return '';
  const trimmed = comment.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  const periodMatches = [...trimmed.matchAll(/\.(?:\s+|$|[!?"])/g)];
  const truncatingPeriods = periodMatches.filter((m) => {
    const idx = m.index ?? 0;
    const remaining = trimmed.slice(idx + 1).trim();
    return remaining.length > 0;
  });

  if (truncatingPeriods.length > 0) {
    const candidateBefore = truncatingPeriods
      .filter((m) => (m.index ?? 0) <= maxLength)
      .pop();

    if (candidateBefore && candidateBefore.index !== undefined) {
      const text = trimmed.slice(0, candidateBefore.index).replace(/[.,:;!\s]+$/, '');
      return text + '…';
    }

    const candidateNear = truncatingPeriods.find(
      (m) => (m.index ?? 0) > maxLength && (m.index ?? 0) <= maxLength + 25
    );
    if (candidateNear && candidateNear.index !== undefined) {
      const text = trimmed.slice(0, candidateNear.index).replace(/[.,:;!\s]+$/, '');
      return text + '…';
    }

    const earliest = truncatingPeriods[0];
    if (earliest && earliest.index !== undefined) {
      const text = trimmed.slice(0, earliest.index).replace(/[.,:;!\s]+$/, '');
      return text + '…';
    }
  }

  const truncated = trimmed.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(' ');
  if (lastSpace > 20) {
    return truncated.slice(0, lastSpace).replace(/[.,:;!\s]+$/, '') + '…';
  }
  return truncated.replace(/[.,:;!\s]+$/, '') + '…';
}

/**
 * Valida que una reseña sea apta para mostrarse.
 * - authorName no vacío
 * - rating numérico entre 4 y 5
 * - comentario vacío u omitido es válido si rating >= 4
 */
export function isValidReview(review: Review): boolean {
  if (!review) return false;
  if (typeof review.authorName !== 'string' || review.authorName.trim() === '') return false;
  if (
    typeof review.rating !== 'number' ||
    Number.isNaN(review.rating) ||
    review.rating < 4 ||
    review.rating > 5
  ) {
    return false;
  }
  return true;
}

/**
 * Pool inicial de reseñas de bares y cervecerías de La Plata y CABA.
 * Al conectar Google My Business, las reseñas reales entran primero y desplazan
 * a las iniciales por el final, manteniendo un tope estricto de 10.
 */
export const initialReviews: Review[] = [
  {
    id: 'rev-1',
    authorName: 'Martín L.',
    venueName: 'Cervecería en La Plata',
    rating: 5,
    comment: 'Lo dejaron instalado en dos minutos sobre el Chrome que ya usábamos en la barra. Cero equipos extra y anda solo.',
    avatarToken: 'a',
    date: 'Hace 1 semana',
  },
  {
    id: 'rev-2',
    authorName: 'Lucía Fernández',
    venueName: 'Bar en Palermo',
    rating: 5,
    comment: 'Los chicos no dejan de pedir temas desde el QR de la mesa. Pausa nuestra lista de Spotify y después la retoma sin cortes.',
    avatarToken: 'b',
    date: 'Hace 2 semanas',
  },
  {
    id: 'rev-3',
    authorName: 'Nicolás Herrera',
    venueName: 'Restobar en Diagonal 74',
    rating: 5,
    comment: 'Nos gustó que los mozos no tengan que tocar nada. Entra el pago por Mercado Pago, suena la canción limpia y vuelve la música del local.',
    avatarToken: 'c',
    date: 'Hace 3 semanas',
  },
  {
    id: 'rev-4',
    authorName: 'Sofía Pereyra',
    venueName: 'Bar de barrio en San Telmo',
    rating: 4,
    comment: 'Probamos el sistema un viernes lleno y funcionó impecable. Poder frenar un tema desde la barra da mucha tranquilidad.',
    avatarToken: 'd',
    date: 'Hace 1 mes',
  },
  {
    id: 'rev-5',
    authorName: 'Tomás Quiroga',
    venueName: 'Pool y bar en City Bell',
    rating: 5,
    comment: 'Pensé que había que comprar una compu aparte y nada que ver. Usamos la notebook de siempre con YouTube Music.',
    avatarToken: 'a',
    date: 'Hace 1 mes',
  },
  {
    id: 'rev-6',
    authorName: 'Valeria Gómez',
    venueName: 'Patio cervecero en Villa Crespo',
    rating: 5,
    comment: 'Muy prolija la pantalla del celular cuando escanean el QR. La gente busca rápido y paga al instante.',
    avatarToken: 'b',
    date: 'Hace 2 meses',
  },
  {
    id: 'rev-7',
    authorName: 'Diego Morales',
    venueName: 'Bar en Tolosa',
    rating: 5,
    comment: 'El audio de estudio hace toda la diferencia. Antes alguien ponía un video con intro larga y cortaba el clima.',
    avatarToken: 'c',
    date: 'Hace 2 meses',
  },
  {
    id: 'rev-8',
    authorName: 'Camila Rojas',
    venueName: 'Bodegón moderno en Caballito',
    rating: 5,
    comment: 'Coordinamos la visita por WhatsApp. Vinieron con los QR impresos, probaron el sonido en vivo y esa misma noche ya estaba facturando solo.',
    avatarToken: 'd',
    date: 'Hace 3 meses',
  },
];

/**
 * Devuelve hasta 10 reseñas activas.
 * - Las reseñas reales de Google van primero y se deduplican por authorName.
 * - Los lugares restantes se completan con initialReviews.
 */
export function getActiveReviews(gmbReviews: Review[] = []): Review[] {
  const validGmb = gmbReviews.filter(isValidReview).map((r, index) => ({
    ...r,
    comment: r.comment ? formatReviewComment(r.comment) : '',
    avatarToken: r.avatarToken || AVATAR_TOKENS[index % AVATAR_TOKENS.length],
    isGmb: true,
  }));

  const gmbAuthorNames = new Set(validGmb.map((r) => r.authorName.trim().toLowerCase()));

  const validInitial = initialReviews
    .filter(isValidReview)
    .filter((r) => !gmbAuthorNames.has(r.authorName.trim().toLowerCase()))
    .map((r) => ({
      ...r,
      comment: r.comment ? formatReviewComment(r.comment) : '',
    }));

  return [...validGmb, ...validInitial].slice(0, 10);
}
