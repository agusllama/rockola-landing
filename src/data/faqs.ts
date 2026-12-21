/**
 * src/data/faqs.ts
 * Fuente unica de verdad para preguntas frecuentes.
 * Consumida por index.astro, SEOHead.astro (FAQPage JSON-LD) y llms.txt.ts
 * para garantizar paridad exacta 1:1 entre HTML visible, Schema y LLMs.
 */

export interface FaqItem {
  question: string;
  answer: string;
}

export const HOME_FAQS: FaqItem[] = [
  {
    question: '¿Cuánto cuesta instalar y usar Rockola?',
    answer:
      'No tiene costo de instalación ni abono mensual fijo. Te llevás los QR impresos y la puesta en marcha sin cargo. Funcionamos a comisión sobre lo que facturás: de cada canción vendida, el 75% es para tu bar y el 25% es para Rockola, dividido en automático por Mercado Pago. Si nadie pide temas, pagás $0.',
  },
  {
    question: '¿Cómo recibo la plata y tengo que transferirles algo a fin de mes?',
    answer:
      'No tenés que liquidar ni transferir nada. Cuando el cliente paga desde la mesa, Mercado Pago divide el cobro en el momento: tu 75% entra directo en la cuenta de Mercado Pago del bar y nuestro 25% va a la nuestra. Cero papeles y cero cuentas pendientes.',
  },
  {
    question: '¿Puedo elegir cuánto sale cada canción o hacer promos?',
    answer:
      'Sí. Vos definís el precio por tema (la mayoría arranca entre $1.000 y $1.500) y lo podés ajustar cuando quieras. También podés mostrar un precio promocional de lanzamiento o Happy Hour (por ejemplo, $1.500 tachado a $1.000) para que las mesas se animen rápido.',
  },
  {
    question: '¿Qué pasa si piden 10 temas seguidos o si nadie pide en toda la noche?',
    answer:
      'Si nadie pide nada, sigue sonando tu Spotify o YouTube normal. Si entran 10 pedidos juntos, se reproducen en orden uno atrás del otro y, apenas termina el último, vuelve tu música automáticamente. Además podés fijar un tope máximo de canciones en cola.',
  },
  {
    question: '¿Qué pasa si un cliente pide un tema que nada que ver con la onda del bar?',
    answer:
      'Podés bloquear artistas, géneros o temas prohibidos de antemano. Y si igual entra uno que no va con el momento del salón, lo frenás en 1 clic desde la barra: la canción corta y al cliente le queda el saldo acreditado para elegir otro tema sin discusiones.',
  },
  {
    question: '¿Funciona si hoy uso Spotify en la compu o YouTube?',
    answer:
      'Sí. Funciona sobre Spotify Web, YouTube y YouTube Music directamente en Chrome o Edge. Si hoy usás la app de escritorio de Spotify, en la instalación te dejamos abierta tu misma cuenta y tus mismas playlists en Spotify Web en 10 segundos.',
  },
  {
    question: '¿Qué pasa si se corta internet en el bar?',
    answer:
      'Si se cae la conexión, los nuevos pedidos se pausan automáticamente para que nadie pague por un tema que no puede sonar. Apenas vuelve internet, todo retoma normal.',
  },
  {
    question: '¿Qué pasa con SADAIC y AADI-CAPIF?',
    answer:
      'Cada bar mantiene sus habilitaciones y aranceles habituales por difusión musical en el salón, igual que cuando pasás música con Spotify o YouTube. Si querés ver el detalle actualizado para Argentina, te lo pasamos por WhatsApp o en nuestra guía al pie.',
  },
];
