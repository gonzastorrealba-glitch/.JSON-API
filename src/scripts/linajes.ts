/**
 * Búsqueda de linajes.
 * Filtra las tarjetas ya renderizadas por el servidor: sin peticiones extra y
 * con respuesta inmediata.
 */
export function iniciarBusquedaLinajes(): void {
  const entrada = document.querySelector<HTMLInputElement>('#buscar-linaje');
  const rejilla = document.querySelector<HTMLElement>('#rejilla-linajes');
  const contador = document.querySelector<HTMLElement>('#contador-linajes');
  const vacio = document.querySelector<HTMLElement>('#sin-linajes');

  if (!entrada || !rejilla) return;

  const tarjetas = Array.from(rejilla.querySelectorAll<HTMLElement>('[data-nombre]'));

  entrada.addEventListener('input', () => {
    const consulta = entrada.value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    let visibles = 0;
    for (const tarjeta of tarjetas) {
      const coincide = !consulta || (tarjeta.dataset.nombre ?? '').includes(consulta);
      tarjeta.classList.toggle('hidden', !coincide);
      if (coincide) visibles += 1;
    }

    if (contador) {
      contador.textContent = visibles + (visibles === 1 ? ' linaje' : ' linajes');
    }
    vacio?.classList.toggle('hidden', visibles > 0);
  });
}
