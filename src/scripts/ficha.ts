/**
 * Ficha de monstruo.
 *
 * Dos behaviours connected en vivo:
 * 1. Filtro por fase sobre la tabla de hitboxes (datos ya renderizados).
 * 2. Consulta al endpoint público /api/monstruos/{id}.json, con estados de
 *    carga y de error, para confirmar los datos contra la API.
 */

export function iniciarFicha(): void {
  const selectorFase = document.querySelector<HTMLSelectElement>('#fase');
  const tabla = document.querySelector<HTMLElement>('#tabla-hitbox');
  const estado = document.querySelector<HTMLElement>('#estado-hitbox');
  const boton = document.querySelector<HTMLButtonElement>('#consultar-api');

  if (selectorFase && tabla) {
    selectorFase.addEventListener('change', () => {
      const fase = selectorFase.value;
      tabla.querySelectorAll<HTMLElement>('[data-fase]').forEach((fila) => {
        fila.classList.toggle('hidden', fase !== '' && fila.dataset.fase !== fase);
      });
    });
  }

  const identificador = boton?.dataset.monstruo;

  boton?.addEventListener('click', async () => {
    if (!identificador) return;
    boton.disabled = true;
    boton.textContent = 'Consultando…';
    if (estado) {
      estado.textContent = 'Consultando /api/monstruos/' + identificador + '.json';
      estado.className = 'text-xs text-niebla-400';
    }

    try {
      const respuesta = await fetch('/api/monstruos/' + identificador + '.json', {
        headers: { Accept: 'application/json' },
      });
      if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
      const datos = (await respuesta.json()) as { zonas?: unknown[]; debilidades?: string[] };
      const zonas = Array.isArray(datos.zonas) ? datos.zonas.length : 0;
      if (estado) {
        estado.textContent = 'API confirmada · ' + zonas + ' zonas · ' + (datos.debilidades ?? []).join(', ');
        estado.className = 'text-xs text-jade';
      }
    } catch (error) {
      if (estado) {
        estado.textContent = 'Error al consultar la API. Los datos mostrados siguen siendo válidos.';
        estado.className = 'text-xs text-brasa-300';
      }
    } finally {
      boton.disabled = false;
      boton.textContent = 'Consultar API';
    }
  });
}
