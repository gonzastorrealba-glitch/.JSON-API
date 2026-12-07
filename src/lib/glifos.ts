/**
 * Glifos elementales en SVG (viewBox 0 0 24 24) y clases de color por elemento.
 *
 * La clave de cada elemento es la misma que usa el JSON de origen
 * ("dragón" con eñe). Los nombres de clase de Tailwind sí son ASCII
 * (--color-dragon), por eso el mapeo vive aquí y no se concatena a mano.
 */

/** Polígono estrellado generado a partir de radios exterior e interior. */
function estrellaPuntas(externo: number, interno: number, puntas: number): string {
  const centro = 12;
  const puntos: string[] = [];
  for (let indice = 0; indice < puntas * 2; indice += 1) {
    const radio = indice % 2 === 0 ? externo : interno;
    const angulo = (Math.PI / puntas) * indice - Math.PI / 2;
    puntos.push(
      (centro + radio * Math.cos(angulo)).toFixed(2) + ',' + (centro + radio * Math.sin(angulo)).toFixed(2),
    );
  }
  return puntos.join(' ');
}

export const GLIFOS: Record<string, string> = {
  fuego:
    'M12.6 1.8c.7 3.2 2.5 4.5 3.8 6.2 1.2 1.5 2 3.2 2 5.1a6.4 6.4 0 0 1-12.8 0c0-2.1 1.1-4 2.6-5.4.2 1.1.8 1.9 1.7 2.2.1-3.5-.7-6.1 2.7-8.1z',
  agua: 'M12 1.9c3.5 4.3 6.6 7.7 6.6 11.4A6.6 6.6 0 0 1 5.4 13.3C5.4 9.6 8.5 6.2 12 1.9z',
  hielo:
    'M12 1.4l1.9 4.3 3.4-2.6-1.3 4.2 4.6.8-3.6 3 3.6 3-4.6.8 1.3 4.2-3.4-2.6L12 22.6l-1.9-4.3-3.4 2.6 1.3-4.2-4.6-.8 3.6-3-3.6-3 4.6-.8-1.3-4.2 3.4 2.6z',
  rayo: 'M13.8 1.5 5.2 12.6h5.2L9.1 22.5l9.4-11.7h-5.4z',
  'dragón':
    'M2.6 13.8C7 7.4 12.4 4.2 19.4 4.2c-1.9 2.7-2.8 5.4-2.8 8.4 1.9-.9 3.8-2.7 5.7-4.8-1.4 6.6-6.5 10.9-12.9 10.9-3.4 0-5.4-1.8-6.6-4.9z',
};

export const PUNTOS_ESTRELLA = estrellaPuntas(10.4, 4.6, 6);

export const NOMBRES_ELEMENTO: Record<string, string> = {
  fuego: 'Fuego',
  agua: 'Agua',
  hielo: 'Hielo',
  rayo: 'Rayo',
  'dragón': 'Dragón',
};

/** Clase de color de texto. */
export const TEXTO_ELEMENTO: Record<string, string> = {
  fuego: 'text-fuego',
  agua: 'text-agua',
  hielo: 'text-hielo',
  rayo: 'text-rayo',
  'dragón': 'text-dragon',
};

/** Clase de color de fondo. */
export const FONDO_ELEMENTO: Record<string, string> = {
  fuego: 'bg-fuego',
  agua: 'bg-agua',
  hielo: 'bg-hielo',
  rayo: 'bg-rayo',
  'dragón': 'bg-dragon',
};

/** Insignia completa (borde, fondo y texto). */
export const INSIGNIA_ELEMENTO: Record<string, string> = {
  fuego: 'border-fuego/45 bg-fuego/12 text-fuego',
  agua: 'border-agua/45 bg-agua/12 text-agua',
  hielo: 'border-hielo/45 bg-hielo/12 text-hielo',
  rayo: 'border-rayo/45 bg-rayo/12 text-rayo',
  'dragón': 'border-dragon/45 bg-dragon/12 text-dragon',
};

/** Relleno y trazo del emblema procedural. */
export const SELLO_ELEMENTO: Record<string, { relleno: string; trazo: string; glifo: string }> = {
  fuego: { relleno: 'fill-fuego/12', trazo: 'stroke-fuego', glifo: 'text-fuego' },
  agua: { relleno: 'fill-agua/12', trazo: 'stroke-agua', glifo: 'text-agua' },
  hielo: { relleno: 'fill-hielo/12', trazo: 'stroke-hielo', glifo: 'text-hielo' },
  rayo: { relleno: 'fill-rayo/12', trazo: 'stroke-rayo', glifo: 'text-rayo' },
  'dragón': { relleno: 'fill-dragon/12', trazo: 'stroke-dragon', glifo: 'text-dragon' },
};

/** Fondo radial de la ilustración, teñido según la debilidad elemental. */
export const CLASE_FONDO: Record<string, string> = {
  fuego: 'fondo-ilustracion elemento-fuego',
  agua: 'fondo-ilustracion elemento-agua',
  hielo: 'fondo-ilustracion elemento-hielo',
  rayo: 'fondo-ilustracion elemento-rayo',
  'dragón': 'fondo-ilustracion elemento-dragon',
};
