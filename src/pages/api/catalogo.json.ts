import type { APIRoute } from 'astro';
import { MONSTRUOS, RESUMEN, TIPOS, VERSION_JUEGO, ELEMENTOS, FORMAS, resumenMonstruo } from '../../lib/datos';

export const prerender = true;

/**
 * Catálogo completo en JSON.
 * Es la fuente que consume el filtrado del sitio en el navegador y la que
 * documenta la API pública del proyecto (ver /guía).
 */
export const GET: APIRoute = () => {
  const cuerpo = {
    version: VERSION_JUEGO,
    total: MONSTRUOS.length,
    familias: RESUMEN.familias,
    tipos: TIPOS,
    elementos: ELEMENTOS,
    formas: FORMAS,
    juegos: ['rise', 'sunbreak'],
    monstruos: MONSTRUOS.map(resumenMonstruo),
  };

  return new Response(JSON.stringify(cuerpo), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
