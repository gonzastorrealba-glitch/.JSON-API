/**
 * Catálogo interactivo.
 *
 * Consume el endpoint público /api/catalogo.json y resuelve busqueda, filtros
 * cruzados, orden y paginación en el navegador. El HTML llega renderizado desde
 * Astro como respaldo: si el script falla o el usuario no tiene JavaScript, el
 * catalogo sigue siendo legible.
 */

import { CLASE_FONDO, GLIFOS, INSIGNIA_ELEMENTO, NOMBRES_ELEMENTO as NOMBRES, TEXTO_ELEMENTO } from '../lib/glifos';

type Elemento = 'fuego' | 'agua' | 'hielo' | 'rayo' | 'dragón';

interface ImagenMonstruo {
  ruta: string;
  origen: string;
  ancho: number;
  alto: number;
  bytes: number;
}

interface MonstruoResumen {
  id: string;
  nombre: string;
  nombreEn: string;
  tipo: string;
  forma: string;
  familia: string;
  tamano: 'grande' | 'pequeno';
  juego: 'rise' | 'sunbreak';
  peligro: number | null;
  debilidades: Elemento[];
  variantes: number;
  zonas: number;
  imagen: ImagenMonstruo | null;
}

interface RespuestaCatalogo {
  total: number;
  monstruos: MonstruoResumen[];
}

interface Filtros {
  q: string;
  tipo: string;
  elementos: Elemento[];
  tamano: string;
  juego: string;
  forma: string;
  orden: string;
}

const ORDENES: Record<string, (a: MonstruoResumen, b: MonstruoResumen) => number> = {
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
  peligro: (a, b) => (b.peligro ?? -1) - (a.peligro ?? -1) || a.nombre.localeCompare(b.nombre, 'es'),
  tipo: (a, b) => a.tipo.localeCompare(b.tipo, 'es') || a.nombre.localeCompare(b.nombre, 'es'),
  familia: (a, b) => a.familia.localeCompare(b.familia, 'es') || a.nombre.localeCompare(b.nombre, 'es'),
};

const POR_PAGINA = 24;

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function iniciarCatalogo(): void {
  const formulario = document.querySelector<HTMLFormElement>('#filtros');
  const grid = document.querySelector<HTMLElement>('#resultados');
  const contador = document.querySelector<HTMLElement>('#contador');
  const paginacion = document.querySelector<HTMLElement>('#paginacion');
  const vacio = document.querySelector<HTMLElement>('#estado-vacio');
  const error = document.querySelector<HTMLElement>('#estado-error');
  const cargando = document.querySelector<HTMLElement>('#cargando');
  const limpiar = document.querySelector<HTMLButtonElement>('#limpiar-filtros');

  if (!formulario || !grid || !contador) return;

  /* Alias constantes: conservan el estrechamiento de tipo dentro de las
     funciones auxiliares declaradas más abajo. */
  const form = formulario;
  const contenedor = grid;
  const cuenta = contador;

  const url = new URL(window.location.href);
  const estado: Filtros = {
    q: url.searchParams.get('q') ?? '',
    tipo: url.searchParams.get('tipo') ?? '',
    elementos: (url.searchParams.get('elemento') ?? '').split(',').filter(Boolean) as Elemento[],
    tamano: url.searchParams.get('tamano') ?? '',
    juego: url.searchParams.get('juego') ?? '',
    forma: url.searchParams.get('forma') ?? '',
    orden: url.searchParams.get('orden') ?? 'nombre',
  };
  let pagina = Math.max(1, Number(url.searchParams.get('pagina') ?? '1') || 1);
  let datos: MonstruoResumen[] = [];
  let totalDatos = 0;

  /* ── Sincronización de los controles con la URL ─────────────── */
  const campo = <T extends HTMLElement>(selector: string) => form.querySelector<T>(selector);

  const entrada = campo<HTMLInputElement>('#q');
  if (entrada) entrada.value = estado.q;
  const selTipo = campo<HTMLSelectElement>('#tipo');
  if (selTipo) selTipo.value = estado.tipo;
  const selForma = campo<HTMLSelectElement>('#forma');
  if (selForma) selForma.value = estado.forma;
  const selOrden = campo<HTMLSelectElement>('#orden');
  if (selOrden) selOrden.value = estado.orden;
  const selTamano = campo<HTMLInputElement>('input[name="tamano"][value="' + estado.tamano + '"]');
  if (selTamano) selTamano.checked = true;
  const selJuego = campo<HTMLInputElement>('input[name="juego"][value="' + estado.juego + '"]');
  if (selJuego) selJuego.checked = true;
  form
    .querySelectorAll<HTMLInputElement>('input[name="elemento"]')
    .forEach((casilla) => {
      casilla.checked = estado.elementos.includes(casilla.value as Elemento);
    });

  /* ── Filtrado ────────────────────────────────────────────────── */
  function leerFiltros(): Filtros {
    const activos = new Set<Elemento>();
    form.querySelectorAll<HTMLInputElement>('input[name="elemento"]').forEach((casilla) => {
      if (casilla.checked) activos.add(casilla.value as Elemento);
    });
    const tamanoMarcado = form.querySelector<HTMLInputElement>('input[name="tamano"]:checked');
    const juegoMarcado = form.querySelector<HTMLInputElement>('input[name="juego"]:checked');
    return {
      q: (campo<HTMLInputElement>('#q')?.value ?? '').trim(),
      tipo: campo<HTMLSelectElement>('#tipo')?.value ?? '',
      elementos: [...activos],
      tamano: tamanoMarcado?.value ?? '',
      juego: juegoMarcado?.value ?? '',
      forma: campo<HTMLSelectElement>('#forma')?.value ?? '',
      orden: campo<HTMLSelectElement>('#orden')?.value ?? 'nombre',
    };
  }

  function aplicar(filtros: Filtros): MonstruoResumen[] {
    const consulta = normalizar(filtros.q);
    const resultado = datos.filter((monstruo) => {
      if (consulta) {
        const heno = [monstruo.nombre, monstruo.nombreEn, monstruo.id, monstruo.tipo, monstruo.familia]
          .map(normalizar)
          .join(' ');
        if (!heno.includes(consulta)) return false;
      }
      if (filtros.tipo && monstruo.tipo !== filtros.tipo) return false;
      if (filtros.tamano && monstruo.tamano !== filtros.tamano) return false;
      if (filtros.juego && monstruo.juego !== filtros.juego) return false;
      if (filtros.forma && monstruo.forma !== filtros.forma) return false;
      if (
        filtros.elementos.length > 0 &&
        !filtros.elementos.some((elemento) => monstruo.debilidades.includes(elemento))
      ) {
        return false;
      }
      return true;
    });
    const comparar = ORDENES[filtros.orden] ?? ORDENES.nombre;
    return resultado.sort(comparar);
  }

  /* ── Pintado ─────────────────────────────────────────────────── */
  function tarjeta(monstruo: MonstruoResumen): string {
    const elemento = monstruo.debilidades[0];
    const color = INSIGNIA_ELEMENTO[elemento] ?? 'border-noche-600 bg-noche-800 text-niebla-300';
    const glifo = GLIFOS[elemento] ?? GLIFOS.fuego;
    const fondo = CLASE_FONDO[elemento] ?? 'fondo-ilustracion';
    const nivel = monstruo.peligro ?? 0;

    const pips = Array.from({ length: 10 }, (_, indice) => {
      const activo = indice < nivel;
      const tono = !activo
        ? 'bg-noche-700/70'
        : nivel >= 9
          ? 'bg-brasa-500'
          : nivel >= 7
            ? 'bg-brasa-400'
            : nivel >= 4
              ? 'bg-brasa-400/70'
              : 'bg-jade/70';
      return '<span class="' + tono + ' h-3 w-1.5 rounded-[1px]"></span>';
    }).join('');

    const insignias = monstruo.debilidades.length
      ? monstruo.debilidades
          .map(
            (nombre) =>
              '<span class="etiqueta ' +
              (INSIGNIA_ELEMENTO[nombre] ?? color) +
              ' px-2 py-0.5 text-[0.6rem]"><svg viewBox="0 0 24 24" class="size-3 shrink-0" fill="currentColor" aria-hidden="true"><path d="' +
              (GLIFOS[nombre] ?? glifo) +
              '"/></svg>' +
              (NOMBRES[nombre] ?? nombre) +
              '</span>',
          )
          .join('')
      : '<span class="etiqueta border-noche-700 bg-noche-850/60 text-niebla-500">Sin debilidad elemental</span>';

    const ilustracion = monstruo.imagen
      ? '<img src="' +
        escapar(monstruo.imagen.ruta) +
        '" alt="" width="' +
        monstruo.imagen.ancho +
        '" height="' +
        monstruo.imagen.alto +
        '" loading="lazy" decoding="async" data-ilustracion class="absolute inset-0 size-full object-contain p-7 drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)]" />'
      : '<svg viewBox="0 0 120 120" class="absolute inset-0 size-full p-8 opacity-40" fill="none" aria-hidden="true">' +
        '<circle cx="60" cy="60" r="50" stroke="currentColor" stroke-width="1" opacity="0.3" stroke-dasharray="2 7"/>' +
        '<circle cx="60" cy="60" r="38" stroke="currentColor" stroke-width="1.4" opacity="0.45"/>' +
        '<path d="' +
        glifo +
        '" transform="translate(43 43) scale(1.42)" fill="currentColor" class="' +
        (TEXTO_ELEMENTO[elemento] ?? 'text-brasa-400') +
        '" opacity="0.9"/></svg>';

    const variantes =
      monstruo.variantes > 0
        ? monstruo.variantes +
          (monstruo.variantes === 1 ? ' variante' : ' variantes')
        : monstruo.juego === 'rise'
          ? 'Rise'
          : 'Sunbreak';

    return (
      '<a href="/monstruos/' +
      escapar(monstruo.id) +
      '" class="group panel panel-interactiva relative flex flex-col overflow-hidden">' +
      '<div class="relative aspect-square overflow-hidden border-b border-noche-800 ' +
      fondo +
      '">' +
      ilustracion +
      '</div>' +
      '<div class="flex flex-1 flex-col gap-3 p-5">' +
      '<div><h3 class="font-display text-lg leading-tight text-niebla-100 transition-colors group-hover:text-brasa-200">' +
      escapar(monstruo.nombre) +
      '</h3>' +
      '<p class="mt-0.5 break-words text-[0.68rem] uppercase tracking-[0.18em] text-niebla-500">' +
      escapar(monstruo.nombreEn) +
      '</p></div>' +
      '<div class="flex flex-wrap gap-1.5">' +
      '<span class="etiqueta border-noche-600 bg-noche-850/70 text-niebla-400">' +
      escapar(monstruo.tipo) +
      '</span>' +
      '<span class="etiqueta border-noche-600 bg-noche-850/70 text-niebla-400">' +
      (monstruo.tamano === 'grande' ? 'Grande' : 'Pequeño') +
      '</span></div>' +
      '<div class="flex flex-wrap items-center gap-1.5">' +
      insignias +
      '</div>' +
      '<div class="mt-auto flex items-center justify-between gap-3 border-t border-noche-800 pt-3">' +
      '<div class="flex items-center gap-2"><div class="flex items-center gap-0.5">' +
      pips +
      '</div><span class="font-mono text-[0.68rem] tracking-wider text-niebla-500">' +
      (monstruo.peligro ? 'PEL ' + String(monstruo.peligro).padStart(2, '0') : 'SIN NIVEL') +
      '</span></div>' +
      '<span class="text-[0.68rem] uppercase tracking-[0.16em] text-niebla-500 transition-colors group-hover:text-brasa-300">' +
      variantes +
      '</span></div></div></a>'
    );
  }

  function pintarPaginacion(totalPaginas: number): void {
    if (!paginacion) return;
    if (totalPaginas <= 1) {
      paginacion.innerHTML = '';
      return;
    }
    const botones: string[] = [];
    const inicio = Math.max(1, Math.min(pagina - 2, totalPaginas - 4));
    const fin = Math.min(totalPaginas, inicio + 4);
    botones.push(
      '<button type="button" data-pagina="' +
        (pagina - 1) +
        '" class="btn-fantasma px-3 py-1.5 text-xs' +
        (pagina === 1 ? ' pointer-events-none opacity-40' : '') +
        '" aria-label="Página anterior">Anterior</button>',
    );
    for (let indice = inicio; indice <= fin; indice += 1) {
      const activa = indice === pagina;
      botones.push(
        '<button type="button" data-pagina="' +
          indice +
          '" class="min-w-9 rounded-full border px-3 py-1.5 text-xs transition ' +
          (activa
            ? 'border-brasa-500 bg-brasa-500/15 text-brasa-200'
            : 'border-noche-700 text-niebla-400 hover:border-brasa-600 hover:text-niebla-100') +
          '" aria-current="' +
          (activa ? 'page' : 'false') +
          '">' +
          indice +
          '</button>',
      );
    }
    botones.push(
      '<button type="button" data-pagina="' +
        (pagina + 1) +
        '" class="btn-fantasma px-3 py-1.5 text-xs' +
        (pagina === totalPaginas ? ' pointer-events-none opacity-40' : '') +
        '" aria-label="Página siguiente">Siguiente</button>',
    );
    paginacion.innerHTML = botones.join('');
    paginacion.querySelectorAll<HTMLButtonElement>('button[data-pagina]').forEach((boton) => {
      boton.addEventListener('click', () => {
        pagina = Number(boton.dataset.pagina ?? '1');
        render();
        contenedor.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function escribirUrl(filtros: Filtros): void {
    const destino = new URL(window.location.href);
    const parametros = destino.searchParams;
    parametros.delete('q');
    parametros.delete('tipo');
    parametros.delete('elemento');
    parametros.delete('tamano');
    parametros.delete('juego');
    parametros.delete('forma');
    parametros.delete('orden');
    parametros.delete('pagina');
    if (filtros.q) parametros.set('q', filtros.q);
    if (filtros.tipo) parametros.set('tipo', filtros.tipo);
    if (filtros.elementos.length) parametros.set('elemento', filtros.elementos.join(','));
    if (filtros.tamano) parametros.set('tamano', filtros.tamano);
    if (filtros.juego) parametros.set('juego', filtros.juego);
    if (filtros.forma) parametros.set('forma', filtros.forma);
    if (filtros.orden && filtros.orden !== 'nombre') parametros.set('orden', filtros.orden);
    if (pagina > 1) parametros.set('pagina', String(pagina));
    window.history.replaceState({}, '', destino.pathname + (parametros.toString() ? '?' + parametros : ''));
  }

  function render(): void {
    const filtros = leerFiltros();
    const filtrados = aplicar(filtros);
    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
    if (pagina > totalPaginas) pagina = totalPaginas;
    const visibles = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

    cuenta.innerHTML =
      'Mostrando <strong class="text-niebla-100">' +
      visibles.length +
      '</strong> de <strong class="text-niebla-100">' +
      filtrados.length +
      '</strong> criaturas' +
      (filtrados.length !== totalDatos ? ' de ' + totalDatos : '');

    if (filtrados.length === 0) {
      contenedor.innerHTML = '';
      contenedor.classList.add('hidden');
      vacio?.classList.remove('hidden');
    } else {
      vacio?.classList.add('hidden');
      contenedor.classList.remove('hidden');
      contenedor.innerHTML = visibles.map(tarjeta).join('');
    }

    pintarPaginacion(totalPaginas);
    escribirUrl(filtros);
    error?.classList.add('hidden');
  }

  /* ── Carga de datos con estados de carga y error ──────────────── */
  async function cargar(): Promise<void> {
    cargando?.classList.remove('hidden');
    error?.classList.add('hidden');
    try {
      const respuesta = await fetch('/api/catalogo.json', { headers: { Accept: 'application/json' } });
      if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
      const cuerpo = (await respuesta.json()) as RespuestaCatalogo;
      datos = cuerpo.monstruos ?? [];
      totalDatos = cuerpo.total ?? datos.length;
      render();
    } catch (fallo) {
      error?.classList.remove('hidden');
      cuenta.textContent = 'No se pudo consultar el catalogo en vivo. Se mantiene la lista estática.';
    } finally {
      cargando?.classList.add('hidden');
    }
  }

  /* ── Eventos ─────────────────────────────────────────────────── */
  let temporizador = 0;
  form.addEventListener('input', (evento) => {
    const destino = evento.target as HTMLElement;
    if (destino.id === 'q') {
      window.clearTimeout(temporizador);
      temporizador = window.setTimeout(() => {
        pagina = 1;
        render();
      }, 220);
      return;
    }
    pagina = 1;
    render();
  });

  form.addEventListener('change', () => {
    pagina = 1;
    render();
  });

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    pagina = 1;
    render();
  });

  /* ── Panel de filtros en móvil ────────────────────────────── */
  const botonFiltros = document.querySelector<HTMLButtonElement>('#toggle-filtros');
  const panelFiltros = document.querySelector<HTMLElement>('#panel-filtros');

  function fijarPanel(abierto: boolean): void {
    if (!panelFiltros || !botonFiltros) return;
    panelFiltros.classList.toggle('hidden', !abierto);
    botonFiltros.setAttribute('aria-expanded', abierto ? 'true' : 'false');
  }

  botonFiltros?.addEventListener('click', () => {
    fijarPanel(panelFiltros?.classList.contains('hidden') ?? true);
  });

  const hayFiltros =
    estado.q !== '' ||
    estado.tipo !== '' ||
    estado.elementos.length > 0 ||
    estado.tamano !== '' ||
    estado.juego !== '' ||
    estado.forma !== '';
  if (hayFiltros) fijarPanel(true);

  limpiar?.addEventListener('click', () => {
    form.reset();
    estado.q = '';
    estado.elementos = [];
    pagina = 1;
    render();
  });

  document.querySelector('#reintentar')?.addEventListener('click', () => {
    void cargar();
  });

  void cargar();
}
