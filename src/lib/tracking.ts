/**
 * src/lib/tracking.ts
 * Funcion unica de despacho del evento whatsapp_click.
 * TODOS los botones y enlaces de WhatsApp del sitio usan esta funcion.
 * Nunca duplicar la logica de evento inline en un componente.
 */

declare global {
  function gtag(...args: unknown[]): void;
}

/**
 * Dispara el evento whatsapp_click antes de que el navegador siga el enlace.
 * @param ubicacion - Seccion o pagina de origen (ej. "home", "privacidad", "404")
 * @param cta - Identificador del control pulsado (ej. "hero", "header", "closing")
 */
export function trackWhatsappClick(ubicacion: string, cta: string = 'general'): void {
  if (typeof gtag === 'function') {
    gtag('event', 'whatsapp_click', {
      ubicacion,
      cta,
      event_category: 'conversion',
      event_label: `${ubicacion} - ${cta}`,
      transport_type: 'beacon',
    });
  }
}

/**
 * Devuelve el atributo onclick serializado para markup estatico de Astro.
 */
export function waClickHandler(ubicacion: string, cta: string = 'general'): string {
  const safeUbicacion = ubicacion.replace(/'/g, "\\'");
  const safeCta = cta.replace(/'/g, "\\'");
  return (
    "if(typeof gtag==='function'){gtag('event','whatsapp_click',{ubicacion:'" +
    safeUbicacion +
    "',cta:'" +
    safeCta +
    "',event_category:'conversion',transport_type:'beacon'})}"
  );
}
