/**
 * Capa de datos del bestiario.
 *
 * Fuente única de verdad: `monstruos.json` en la raíz del proyecto (el mismo
 * archivo que consume la API en Python `api.py`). Todo lo que consume el sitio
 * —páginas, endpoints `/api/*.json` y filtros del catalogo— se deriva de aquí,
 * de modo que la web y la API nunca pueden mostrar datos distintos.
 */

import crudos from '../../monstruos.json';
import imagenes from '../data/imagenes.json';

/* ──────────────────────────────────────────────────────────────
 * Tipos
 * ────────────────────────────────────────────────────────────── */

export const ELEMENTOS = ['fuego', 'agua', 'hielo', 'rayo', 'dragón'] as const;
export type Elemento = (typeof ELEMENTOS)[number];

export const JUEGOS = ['rise', 'sunbreak'] as const;
export type Juego = (typeof JUEGOS)[number];

export const FORMAS = [
  'base',
  'apex',
  'especie_rara',
  'subespecie',
  'variante',
  'elevado',
  'forma_especial',
] as const;
export type Forma = (typeof FORMAS)[number];

export const ETIQUETAS_TAMANO: Record<string, string> = {
  grande: 'Grande',
  pequeno: 'Pequeño',
};

export const ETIQUETAS_JUEGO: Record<string, string> = {
  rise: 'Rise',
  sunbreak: 'Sunbreak',
};

export const ETIQUETAS_FORMA: Record<Forma, string> = {
  base: 'Forma base',
  apex: 'Ápice',
  especie_rara: 'Especie rara',
  subespecie: 'Subespecie',
  variante: 'Variante',
  elevado: 'Forma elevada',
  forma_especial: 'Forma especial',
};

export const DESCRIPCIONES_FORMA: Record<Forma, string> = {
  base: 'Forma original del linaje, con la que seлова por primera vez.',
  apex: 'Variante reforzada que aparece enInvestaciones de nivel alto.',
  especie_rara: 'Ejemplar点灯 raro conPARAMETERS de combate singulares.',
  subespecie: 'Forma alternativa con biología y hitboxes propios.',
  variante: 'Variante regional o de época con ajustes de estadísticas.',
  elevado: 'Forma elevada: mayor tamaño, más vida y nuevos ataques.',
  forma_especial: 'Forma exclusiva con mecánicas particulares.',
};

/** Icono oficial de la criatura, procesado a WebP por el pipeline de imágenes. */
export interface ImagenMonstruo {
  ruta: string;
  origen: string;
  ancho: number;
  alto: number;
  bytes: number;
}

export interface Zona {
  zona_id: number;
  parte: string;
  fase: number | string;
  valores: {
    corte: number;
    impacto: number;
    disparo: number;
    fuego: number;
    agua: number;
    hielo: number;
    rayo: number;
    dragón: number;
    aturdimiento: number;
  };
}

export interface Monstruo {
  id: string;
  nombre: string;
  nombreEn: string;
  juego: Juego;
  tamano: 'grande' | 'pequeno';
  tipo: string;
  forma: Forma;
  familia: string;
  baseId: string | null;
  peligro: number | null;
  fuente: string;
  especieOrigen: string | null;
  zonas: Zona[];
  /** Elementos con mayor valor de golpe en la fase inicial (fase 0 / "normal"). */
  debilidades: Elemento[];
  /** Elemento más eficaz por cada parte del cuerpo. */
  elementoPorParte: Record<string, Elemento | null>;
  /** Identificadores de las variantes que comparten linaje. */
  variantes: string[];
  /** Icono oficial disponible; null cuando la criatura no tiene imagen. */
  imagen: ImagenMonstruo | null;
  /** Elementos más frecuentes en el linaje completo. */
  debilidadesFamilia: Elemento[];
}

export interface Familia {
  id: string;
  nombre: string;
  nombreEn: string;
  tipo: string;
  juego: Juego;
  miembros: string[];
  base: string | null;
  variantes: string[];
  formas: Forma[];
  elementos: Elemento[];
  peligroMax: number;
}

export interface ResumenElemento {
  elemento: Elemento;
  /** Monstruos con este elemento como debilidad principal. */
  sensibles: number;
  /** Valor medio de golpe elemental entre los monstruos sensibles. */
  valorMedio: number;
  /** Monstruos con el valor elemental más alto en la parte más débil. */
  maximo: number;
}

export interface AnalisisParte {
  parte: string;
  monstruos: number;
  valores: Record<Elemento, number>;
  mejor: Elemento;
  promedio: number;
}

/* ──────────────────────────────────────────────────────────────
 * Normalización
 * ────────────────────────────────────────────────────────────── */

interface FichaCruda {
  id: string;
  nombre: string;
  nombre_en: string;
  juego: string;
  tamano: string;
  tipo: string;
  forma: string;
  familia: string;
  base_id: string | null;
  peligro: number | null;
  fuente: string;
  especie_origen?: string;
  zonas: Zona[];
}

const ESCALAS_FASE = [0, 1, 2, 3, 4, 5, 6];

/** Fases considered "iniciales" para el cálculo de debilidades. */
function esFaseInicial(fase: number | string): boolean {
  return fase === 0 || fase === 'normal';
}

function esFaseNumerica(fase: number | string): fase is number {
  return typeof fase === 'number';
}

function valorElemento(zona: Zona, elemento: Elemento): number {
  return zona.valores[elemento] ?? 0;
}

/**
 * Debilidades elementales: se toma el valor maximo por elemento entre las
 * zonas de fase inicial (regla idéntica a la de `api.py`) y se devuelven
 * todos los elementos que empatan en ese maximo. Si el monstruo no registra
 * ninguna fase inicial se recurre a todas sus zonas para no perder
 * información.
 */
export function calcularDebilidades(zonas: Zona[]): Elemento[] {
  if (zonas.length === 0) return [];
  const iniciales = zonas.filter((zona) => esFaseInicial(zona.fase));
  const candidatas = iniciales.length > 0 ? iniciales : zonas;
  const maximos: Record<string, number> = {};
  for (const elemento of ELEMENTOS) {
    maximos[elemento] = Math.max(...candidatas.map((zona) => valorElemento(zona, elemento)));
  }
  const maximo = Math.max(...Object.values(maximos));
  if (maximo <= 0) return [];
  return ELEMENTOS.filter((elemento) => maximos[elemento] === maximo);
}

/** Elemento más eficaz por parte del cuerpo. */
export function calcularElementoPorParte(zonas: Zona[]): Record<string, Elemento | null> {
  const porParte: Record<string, Elemento | null> = {};
  for (const zona of zonas) {
    const valores = ELEMENTOS.map((elemento) => valorElemento(zona, elemento));
    const mejor = Math.max(...valores);
    const actual = porParte[zona.parte];
    if (mejor <= 0) {
      if (!(zona.parte in porParte)) porParte[zona.parte] = null;
      continue;
    }
    if (actual === null || actual === undefined) {
      porParte[zona.parte] = ELEMENTOS[valores.indexOf(mejor)];
      continue;
    }
    // Si la parte ya tiene elemento, se conserva el que acumule más valor.
    const acumulado = zonas
      .filter((z) => z.parte === zona.parte)
      .reduce((suma, z) => suma + valorElemento(z, actual), 0);
    const propuesto = ELEMENTOS[valores.indexOf(mejor)];
    const acumuladoPropuesto = zonas
      .filter((z) => z.parte === zona.parte)
      .reduce((suma, z) => suma + valorElemento(z, propuesto), 0);
    if (acumuladoPropuesto > acumulado) porParte[zona.parte] = propuesto;
  }
  return porParte;
}

function construirMonstruos(fichas: FichaCruda[]): Monstruo[] {
  const porFamilia = new Map<string, FichaCruda[]>();
  for (const ficha of fichas) {
    const grupo = porFamilia.get(ficha.familia) ?? [];
    grupo.push(ficha);
    porFamilia.set(ficha.familia, grupo);
  }

  return fichas
    .map((ficha) => {
      const familia = porFamilia.get(ficha.familia) ?? [ficha];
      const variantes = familia.filter((miembro) => miembro.forma !== 'base');
      const debilidadesFamilia = new Set<Elemento>();
      for (const miembro of familia) {
        for (const elemento of calcularDebilidades(miembro.zonas)) {
          debilidadesFamilia.add(elemento);
        }
      }
      return {
        id: ficha.id,
        nombre: ficha.nombre,
        nombreEn: ficha.nombre_en,
        juego: (ficha.juego === 'sunbreak' ? 'sunbreak' : 'rise') as Juego,
        tamano: (ficha.tamano === 'pequeno' ? 'pequeno' : 'grande') as 'grande' | 'pequeno',
        tipo: ficha.tipo,
        forma: (ficha.forma as Forma) ?? 'base',
        familia: ficha.familia,
        baseId: ficha.base_id,
        peligro: typeof ficha.peligro === 'number' ? ficha.peligro : null,
        fuente: ficha.fuente,
        especieOrigen: ficha.especie_origen ?? null,
        zonas: ficha.zonas ?? [],
        debilidades: calcularDebilidades(ficha.zonas ?? []),
        elementoPorParte: calcularElementoPorParte(ficha.zonas ?? []),
        variantes: variantes.map((variante) => variante.id),
        imagen: IMAGENES[ficha.id] ?? null,
        debilidadesFamilia: [...debilidadesFamilia],
      } satisfies Monstruo;
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

const CRUDO = crudos as unknown as {
  version_del_juego: string;
  fuentes: { nombre: string; url: string; datos: string }[];
  monstruos: FichaCruda[];
};

const FICHAS = CRUDO.monstruos;
const IMAGENES = imagenes as unknown as Record<string, ImagenMonstruo>;
export const VERSION_JUEGO = CRUDO.version_del_juego;
export const FUENTES = CRUDO.fuentes;

export const MONSTRUOS: Monstruo[] = construirMonstruos(FICHAS);

export const POR_ID = new Map<string, Monstruo>(MONSTRUOS.map((monstruo) => [monstruo.id, monstruo]));

export const FAMILIAS: Familia[] = (() => {
  const grupos = new Map<string, Monstruo[]>();
  for (const monstruo of MONSTRUOS) {
    const grupo = grupos.get(monstruo.familia) ?? [];
    grupo.push(monstruo);
    grupos.set(monstruo.familia, grupo);
  }
  return [...grupos.entries()]
    .map(([id, miembros]) => {
      const base = miembros.find((miembro) => miembro.forma === 'base') ?? miembros[0];
      const variantes = miembros.filter((miembro) => miembro.forma !== 'base');
      const elementos = new Set<Elemento>();
      for (const miembro of miembros) {
        for (const elemento of miembro.debilidades) elementos.add(elemento);
      }
      const peligros = miembros
        .map((miembro) => miembro.peligro)
        .filter((valor): valor is number => typeof valor === 'number');
      return {
        id,
        nombre: base.nombre.replace(/\s+(Apex|Elevado|Plateado|Morado|Ignis|Caótico|Primordial|Infame|Real)$/u, ''),
        nombreEn: base.nombreEn,
        tipo: base.tipo,
        juego: base.juego,
        miembros: miembros.map((miembro) => miembro.id),
        base: base.id,
        variantes: variantes.map((variante) => variante.id),
        formas: [...new Set(miembros.map((miembro) => miembro.forma))],
        elementos: [...elementos],
        peligroMax: peligros.length > 0 ? Math.max(...peligros) : 0,
      } satisfies Familia;
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
})();

export const FAMILIA_POR_ID = new Map<string, Familia>(FAMILIAS.map((familia) => [familia.id, familia]));

/* ──────────────────────────────────────────────────────────────
 * Resúmenes y agregados
 * ────────────────────────────────────────────────────────────── */

export const RESUMEN = {
  total: MONSTRUOS.length,
  familias: FAMILIAS.length,
  linajes: FAMILIAS.filter((familia) => familia.variantes.length > 0).length,
  zonas: MONSTRUOS.reduce((total, monstruo) => total + monstruo.zonas.length, 0),
  porJuego: {
    rise: MONSTRUOS.filter((monstruo) => monstruo.juego === 'rise').length,
    sunbreak: MONSTRUOS.filter((monstruo) => monstruo.juego === 'sunbreak').length,
  },
  porTamano: {
    grande: MONSTRUOS.filter((monstruo) => monstruo.tamano === 'grande').length,
    pequeno: MONSTRUOS.filter((monstruo) => monstrousPequeno(monstruo)).length,
  },
  porForma: Object.fromEntries(
    FORMAS.map((forma) => [forma, MONSTRUOS.filter((monstruo) => monstruo.forma === forma).length]),
  ),
  porPeligroMaximo: Math.max(
    ...MONSTRUOS.map((monstruo) => monstruo.peligro ?? 0),
  ),
} as const;

function monstrousPequeno(monstruo: Monstruo): boolean {
  return monstruo.tamano === 'pequeno';
}

export const TIPOS: string[] = [...new Set(MONSTRUOS.map((monstruo) => monstruo.tipo))].sort((a, b) =>
  a.localeCompare(b, 'es'),
);

export const RESUMEN_ELEMENTOS: ResumenElemento[] = ELEMENTOS.map((elemento) => {
  const sensibles = MONSTRUOS.filter((monstruo) => monstruo.debilidades.includes(elemento));
  const valores = sensibles.map((monstruo) => {
    const candidatos = monstruo.zonas.filter((zona) => esFaseInicial(zona.fase));
    const referencia = candidatos.length > 0 ? candidatos : monstruo.zonas;
    return Math.max(...referencia.map((zona) => valorElemento(zona, elemento)), 0);
  });
  return {
    elemento,
    sensibles: sensibles.length,
    valorMedio: valores.length > 0 ? Math.round(valores.reduce((a, b) => a + b, 0) / valores.length) : 0,
    maximo: valores.length > 0 ? Math.max(...valores) : 0,
  } satisfies ResumenElemento;
}).sort((a, b) => b.sensibles - a.sensibles || b.valorMedio - a.valorMedio);

/** Análisis de hitboxes por parte del cuerpo (promedios sobre fases iniciales). */
export const ANALISIS_PARTES: AnalisisParte[] = (() => {
  const acumulado = new Map<string, { valores: Record<Elemento, number[]>; monstruos: Set<string> }>();
  for (const monstruo of MONSTRUOS) {
    const iniciales = monstruo.zonas.filter((zona) => esFaseInicial(zona.fase));
    const referencia = iniciales.length > 0 ? iniciales : monstruo.zonas;
    for (const zona of referencia) {
      const registro = acumulado.get(zona.parte) ?? {
        valores: { fuego: [], agua: [], hielo: [], rayo: [], 'dragón': [] },
        monstruos: new Set<string>(),
      };
      for (const elemento of ELEMENTOS) registro.valores[elemento].push(valorElemento(zona, elemento));
      registro.monstruos.add(monstruo.id);
      acumulado.set(zona.parte, registro);
    }
  }
  return [...acumulado.entries()]
    .map(([parte, registro]) => {
      const valores = Object.fromEntries(
        ELEMENTOS.map((elemento) => {
          const lista = registro.valores[elemento];
          const media = lista.length > 0 ? lista.reduce((a, b) => a + b, 0) / lista.length : 0;
          return [elemento, Math.round(media)];
        }),
      ) as Record<Elemento, number>;
      const mejor = ELEMENTOS.reduce((acumulado, elemento) =>
        valores[elemento] > valores[acumulado] ? elemento : acumulado,
      );
      const total = ELEMENTOS.reduce((suma, elemento) => suma + valores[elemento], 0);
      return {
        parte,
        monstruos: registro.monstruos.size,
        valores,
        mejor,
        promedio: Math.round(total / ELEMENTOS.length),
      } satisfies AnalisisParte;
    })
    .sort((a, b) => b.monstruos - a.monstruos || a.parte.localeCompare(b.parte, 'es'));
})();

/** Partes con mayor cobertura de datos (top 12) para la página de analisis. */
export const PARTES_PRINCIPALES = ANALISIS_PARTES.filter((parte) => parte.monstruos >= 3).slice(0, 14);

export const FASES_NUMERICAS = ESCALAS_FASE;
export const FASES_ESPECIALES = [
  ...new Set(
    MONSTRUOS.flatMap((monstruo) => monstruo.zonas.map((zona) => zona.fase)).filter(
      (fase) => !esFaseNumerica(fase),
    ),
  ),
].sort((a, b) => String(a).localeCompare(String(b), 'es'));

/* ──────────────────────────────────────────────────────────────
 * Búsqueda y filtros (idénticos a los del endpoint /api/catalogo.json)
 * ────────────────────────────────────────────────────────────── */

export interface OpcionesFiltro {
  q?: string;
  tipo?: string;
  elemento?: string;
  tamano?: string;
  juego?: string;
  forma?: string;
  orden?: 'nombre' | 'peligro' | 'tipo' | 'familia';
  limite?: number;
  offset?: number;
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filtrarMonstruos(opciones: OpcionesFiltro = {}): Monstruo[] {
  const consulta = opciones.q ? normalizar(opciones.q) : '';
  const tipo = opciones.tipo ? normalizar(opciones.tipo) : '';
  const elemento = opciones.elemento ? normalizar(opciones.elemento) : '';
  const tamano = opciones.tamano ? normalizar(opciones.tamano) : '';
  const juego = opciones.juego ? normalizar(opciones.juego) : '';
  const forma = opciones.forma ? normalizar(opciones.forma) : '';

  const filtrados = MONSTRUOS.filter((monstruo) => {
    if (consulta) {
      const heno = [monstruo.nombre, monstruo.nombreEn, monstruo.id, monstruo.tipo, monstruo.familia]
        .map(normalizar)
        .join(' ');
      if (!heno.includes(consulta)) return false;
    }
    if (tipo && normalizar(monstruo.tipo) !== tipo) return false;
    if (tamano && normalizar(monstruo.tamano) !== tamano) return false;
    if (juego && normalizar(monstruo.juego) !== juego) return false;
    if (forma && normalizar(monstruo.forma) !== forma) return false;
    if (elemento && !monstruo.debilidades.map(normalizar).includes(elemento)) return false;
    return true;
  });

  const orden = opciones.orden ?? 'nombre';
  const ordenados = [...filtrados].sort((a, b) => {
    if (orden === 'peligro') {
      return (b.peligro ?? -1) - (a.peligro ?? -1) || a.nombre.localeCompare(b.nombre, 'es');
    }
    if (orden === 'tipo') {
      return a.tipo.localeCompare(b.tipo, 'es') || a.nombre.localeCompare(b.nombre, 'es');
    }
    if (orden === 'familia') {
      return a.familia.localeCompare(b.familia, 'es') || a.nombre.localeCompare(b.nombre, 'es');
    }
    return a.nombre.localeCompare(b.nombre, 'es');
  });

  const offset = Math.max(0, opciones.offset ?? 0);
  const limite = Math.min(112, Math.max(1, opciones.limite ?? 24));
  return ordenados.slice(offset, offset + limite);
}

/** Versión ligera para el catalogo: sin tablas de hitbox. */
export interface ResumenMonstruo {
  id: string;
  nombre: string;
  nombreEn: string;
  tipo: string;
  forma: Forma;
  familia: string;
  tamano: 'grande' | 'pequeno';
  juego: Juego;
  peligro: number | null;
  debilidades: Elemento[];
  variantes: number;
  zonas: number;
  imagen: ImagenMonstruo | null;
}

export function resumenMonstruo(monstruo: Monstruo): ResumenMonstruo {
  return {
    id: monstruo.id,
    nombre: monstruo.nombre,
    nombreEn: monstruo.nombreEn,
    tipo: monstruo.tipo,
    forma: monstruo.forma,
    familia: monstruo.familia,
    tamano: monstruo.tamano,
    juego: monstruo.juego,
    peligro: monstruo.peligro,
    debilidades: monstruo.debilidades,
    variantes: monstruo.variantes.length,
    zonas: monstruo.zonas.length,
    imagen: monstruo.imagen,
  };
}

/** Ficha completa con relaciones, usada por el endpoint de detalle. */
export function fichaCompleta(id: string) {
  const monstruo = POR_ID.get(id);
  if (!monstruo) return null;
  const familia = FAMILIA_POR_ID.get(monstruo.familia);
  return {
    ...monstruo,
    familiaNombre: familia?.nombre ?? monstruo.familia,
    miembrosFamilia: (familia?.miembros ?? []).map((miembro) => {
      const datos = POR_ID.get(miembro)!;
      return resumenMonstruo(datos);
    }),
    formasFamilia: familia?.formas ?? [],
  };
}
