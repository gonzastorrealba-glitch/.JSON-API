import type { APIRoute } from 'astro';
import { MONSTRUOS, fichaCompleta } from '../../../lib/datos';

export const prerender = true;

/** Ficha completa de un monstruo: hitboxes, linaje y relaciones. */
export function getStaticPaths() {
  return MONSTRUOS.map((monstruo) => ({
    params: { id: monstruo.id },
    props: { id: monstruo.id },
  }));
}

export const GET: APIRoute = ({ props }) => {
  const ficha = fichaCompleta(props.id);
  if (!ficha) {
    return new Response(JSON.stringify({ error: 'Monstruo no encontrado.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  return new Response(JSON.stringify(ficha), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
