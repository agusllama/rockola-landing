/**
 * src/config/site.ts
 * Fuente unica de verdad para constantes globales del sitio.
 * Todos los componentes que necesiten el telefono, dominio, GA4 o nombre
 * de marca DEBEN importar desde aqui. Nunca hardcodear.
 */

const readEnv = (key: 'PUBLIC_SITE_URL' | 'PUBLIC_GA_ID' | 'PUBLIC_INDEXABLE'): string => {
  const fromVite = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env[key] : undefined;
  const fromNode = typeof process !== 'undefined' && process.env ? process.env[key] : undefined;
  return String(fromVite ?? fromNode ?? '').trim();
};

const rawSiteUrl = readEnv('PUBLIC_SITE_URL') || 'https://rockola.com.ar';

/** URL canonica publica sin barra final. Cambiar PUBLIC_SITE_URL al registrar dominio definitivo. */
export const siteUrl = rawSiteUrl.replace(/\/+$/, '');

/** Numero en formato internacional E.164 sin '+' (para wa.me y tel:). */
export const whatsappNumber = '5492216248498';

/** Nombre oficial de la marca. */
export const businessName = 'Rockola';

/**
 * ID de medicion de Google Analytics 4.
 * Mientras este vacio (o contenga XXXX), NO se carga gtag.js para evitar requests invalidos.
 */
export const gtagId = readEnv('PUBLIC_GA_ID');

/** Flag de indexacion para previews/staging. Solo false bloquea indexacion. */
export const isIndexableEnv = readEnv('PUBLIC_INDEXABLE') !== 'false';

/** Formatea un numero E.164 argentino (sin '+') para lectura humana. */
export function formatPhone(num: string): string {
  if (num.startsWith('549221') && num.length === 13) {
    return `+54 9 221 ${num.slice(6, 9)}-${num.slice(9)}`;
  }
  if (num.startsWith('54911') && num.length === 13) {
    return `+54 9 11 ${num.slice(5, 9)}-${num.slice(9)}`;
  }
  if (num.length === 13) {
    return `+${num.slice(0, 2)} 9 ${num.slice(3, 6)} ${num.slice(6, 9)}-${num.slice(9)}`;
  }
  return `+${num}`;
}

export const displayPhone = formatPhone(whatsappNumber);

/** Genera el enlace oficial wa.me con mensaje precargado. */
export function whatsappUrl(message: string): string {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

/** Mensaje unico de conversion para todos los enlaces de WhatsApp del sitio. */
export const contactMessage =
  'Hola! Vi la web de Rockola y quiero consultar para instalarlo en mi bar.';

/** Enlace de WhatsApp con el mensaje precargado oficial. */
export const contactWhatsappUrl = whatsappUrl(contactMessage);

/** Cobertura presencial inicial real con entidades Wikidata verificadas. */
export interface CoverageArea {
  name: string;
  wikidataId: string;
  wikidataUrl: string;
}

export const coverageAreas: CoverageArea[] = [
  {
    name: 'La Plata',
    wikidataId: 'Q44059',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q44059',
  },
  {
    name: 'Ciudad Autónoma de Buenos Aires',
    wikidataId: 'Q1486',
    wikidataUrl: 'https://www.wikidata.org/wiki/Q1486',
  },
];

/**
 * Perfiles oficiales verificados (para sameAs en JSON-LD, footer y llms.txt).
 * Vacio hasta crear las cuentas reales: SEOHead omite sameAs si no hay URLs.
 */
export const sameAsUrls: string[] = [];
