# Bestiario de Cazadores · Monster Hunter Rise y Sunbreak

Bestiario interactivo de **112 criaturas** con sus debilidades elementales, **1.159 tablas de hitbox**
por parte del cuerpo y **85 linajes** completos (formas base, ápices, formas elevadas, especies raras y
formas especiales).

WebApp estática construida con **Astro 7** y **Tailwind CSS v4.3** en configuración nativa, sobre el
catálogo de datos abiertos `monstruos.json` que también consume la API local en Python (`api.py`).

![Stack](https://img.shields.io/badge/Astro-7.4-ff5d3b) ![Stack](https://img.shields.io/badge/Tailwind-4.3-38bdf8) ![Licencia](https://img.shields.io/badge/Licencia-MIT-8f9a6c)

---

## 1. Qué incluye

| Área | Implementación |
| --- | --- |
| **5 secciones dinámicas interconectadas** | Catálogo → ficha dinámica `[id]` → linaje `[familia]` → análisis de hitboxes → guía/API, con enlaces cruzados en ambos sentidos |
| **203 páginas generadas** | 1 portada · 1 catálogo · 112 fichas de criatura · 1 índice de linajes · 85 linajes · 1 análisis · 1 guía · 1 error 404 · 113 endpoints JSON |
| **Rutas estáticas y dinámicas** | Enrutamiento estático de Astro con `getStaticPaths()` para las 197 rutas parametrizadas |
| **Consumo de API propia** | `/api/catalogo.json` y `/api/monstruos/{id}.json` generados en build y consumidos en vivo por el navegador |
| **Estados de carga, vacío y error** | Catálogo con esqueleto de carga, estado vacío con filtros activos y estado de error con reintento; ficha con confirmación contra la API |
| **Filtros cruzados** | Búsqueda + elemento + tipo + tamaño + juego + forma + orden, combinables y reflejados en la URL |
| **Iconos oficiales** | 68 criaturas con icono oficial en WebP de 512 px (2,2 MB); las 44 restantes usan el emblema procedural como respaldo |
| **Diseño 2026** | Tokens `@theme` de Tailwind v4.3 en `oklch()`, tipografía display Bricolage Grotesque + Geist Variable autoalojadas, micro-interacciones y emblemas SVG procedurales |
| **Responsive mobile-first** | Verificado en 360 px, 768 px y 1440 px: cero desbordamiento horizontal en las 8 rutas principales |

---

## 2. Puesta en marcha

Requisitos: **Bun ≥ 1.4** o **Node.js ≥ 22.23.4**, y **Python 3.10+** (solo para la API local opcional).

### Con Bun (recomendado)

```bash
bun install       # instala dependencias a partir de bun.lock
bun run dev       # servidor de desarrollo en http://localhost:4321
bun run build     # genera el sitio estático en dist/
bun run preview   # sirve dist/ localmente
bun run check     # verificación de tipos (bunx astro check)
bun run imagenes  # regenera los iconos WebP desde los PNG originales
bun run api       # API local en Python en http://127.0.0.1:8000
```

### Con npm

```bash
npm install       # instala dependencias a partir de package-lock.json
npm run dev
npm run build
npm run preview
npm run check
npm run imagenes
npm run api
```

El proyecto es idéntico con ambos gestores: `bun.lock` y `package-lock.json` se mantienen en sincronía y el
despliegue en GitHub Pages usa `npm ci`, que no requiere instalar Bun en el runner.

> No hace falta ningún servicio externo: el catálogo se compila desde `monstruos.json` y los endpoints
> JSON se generan en el mismo build.

---

## 3. Estructura del proyecto

```
├── api.py                    API local en Python (servicio original, opcional)
├── monstruos.json            Catálogo de 112 criaturas — fuente única de verdad
├── astro.config.mjs          Astro + plugin oficial de Tailwind v4.3
├── imagenes/
│   ├── mapeo.json          Correspondencia entre archivo PNG e identificador
│   └── png/                Originales de 10.000 x 10.000 px (no versionados)
├── public/
│   ├── monstruos/          68 iconos en WebP con canal alfa
│   ├── favicon.svg
│   └── og-cover.svg
└── src/
    ├── components/           Componentes reutilizables (14)
    │   ├── Sigilo.astro          Emblema SVG procedural por criatura
    │   ├── TarjetaMonstruo.astro Tarjeta del catálogo
    │   ├── TablaHitbox.astro     Tabla de valores por parte y fase
    │   └── …
    ├── layouts/Base.astro    Layout raíz (metadatos, fuentes, skip link)
    ├── lib/
    │   ├── datos.ts          Normalización, agregados, búsqueda y filtros
    │   └── glifos.ts         Glifos elementales y mapas de color
    ├── pages/
    │   ├── index.astro           Portada
    │   ├── monstruos/            Catálogo + 112 fichas dinámicas
    │   ├── familias/             Índice + 85 linajes dinámicos
    │   ├── zonas/                Análisis de hitboxes
    │   ├── guia/                 Documentación y API
    │   ├── 404.astro
    │   └── api/                  Endpoints JSON (build)
    ├── data/imagenes.json   Manifiesto de imágenes (generado)
    ├── scripts/             Interactividad del navegador (TypeScript)
    └── styles/global.css    Sistema de diseño Tailwind v4.3 (@theme)
```

---

## 4. Datos y metodología

El catálogo combina cuatro fuentes públicas (enlazadas en el pie de cada página):

| Fuente | Aporta |
| --- | --- |
| [MHRice](https://mhrise.mhrice.info/monster.html) | Nombres y tablas por parte y fase |
| [Kiranico](https://mhrise.kiranico.com/data/monsters/1869529590) | Zonas de Pyrantula |
| [Monster Hunter Wiki](https://monsterhunterwiki.org/wiki/MHRS/Monsters) | Catálogo y apariciones |
| [CrimsonNynja / monster-hunter-DB](https://github.com/CrimsonNynja/monster-hunter-DB/tree/566883a729757a83b596b6ba9963132a9d19afca) | Tipos, tamaños y nivel de peligro (MIT) |

**Cálculo de debilidades** (idéntico al de `api.py`): se toman las zonas de fase inicial (fase `0` o
`"normal"`), se busca el valor máximo por elemento y se conservan todos los elementos que empatan en ese
máximo. Si una criatura no registra fase inicial se usan todas sus zonas.

La web y la API nunca muestran datos distintos: ambas leen el mismo `monstruos.json` a través de la capa
`src/lib/datos.ts`.

---

## 5. API

### Endpoints de la web (generados en build)

| Ruta | Devuelve |
| --- | --- |
| `GET /api/catalogo.json` | Catálogo completo con tipo, forma, linaje, peligro, debilidades e icono oficial |
| `GET /api/monstruos/{id}.json` | Ficha completa: zonas, fases, valores elementales, linaje e imagen |

Cada criatura expone su icono en el campo `imagen` (`null` si no tiene):

```json
"imagen": {
  "ruta": "/monstruos/rathalos.webp",
  "origen": "MHRise-Rathalos_Icon.png",
  "ancho": 512,
  "alto": 512,
  "bytes": 39516
}
```

```bash
curl https://<dominio>/api/catalogo.json
curl https://<dominio>/api/monstruos/rathalos.json
```

### API local en Python (`api.py`)

```bash
npm run api
curl "http://127.0.0.1:8000/monstruos?debilidad=fuego&limite=10"
```

| Ruta | Descripción |
| --- | --- |
| `/` | Metadatos del servicio y rutas disponibles |
| `/catalogo` | Totales por juego, tamaño, tipo y forma |
| `/monstruos` | Listado con filtros `q`, `juego`, `tamano`, `tipo`, `forma`, `debilidad`, `limite`, `offset` |
| `/monstruos/{id}` | Ficha completa |
| `/monstruos/{id}/variantes` | Forma base y variantes del linaje |
| `/monstruos/{id}/zonas` | Zonas de hitbox, opcionalmente por `fase` |

---

## 6. Sistema de diseño

Todo el sistema visual vive en `src/styles/global.css`, con **Tailwind CSS v4.3 en configuración nativa**
(sin `tailwind.config.js`):

- `@import "tailwindcss";` — motor sin configuración heredada de v3.
- `@theme` — tokens de diseño: escala `oklch()` (obsidiana, brasa, jade), tipografías display y de texto,
  radios, sombras y animaciones propias (`--animate-brasa`, `--animate-giro-lento`…).
- `@utility` — utilidades propias (`ancho-dato`, `texto-metalico`, `rejilla-cazador`, `borde-brasa`…).
- `@custom-variant hocus` — variantes accesibles para hover y foco.
- `@view-transition` — transiciones de navegación nativas, sin dependencias.

Las clases de componente (`.panel`, `.btn-brasa`, `.chip`, `.campo`…) viven en `@layer components`.
**No hay CSS inline** en las plantillas: los únicos estilos en línea son la variable `--ancho` de las barras
de datos, cuyo valor depende de la información y no puede declararse como clase.

Cada criatura tiene un **emblema SVG procedural** generado a partir de su identificador. Cuando existe icono
oficial se muestra el WebP (512 px, canal alfa) y el emblema queda detrás como estado de carga y como
respaldo si la imagen falla: nunca hay un hueco vacío ni un icono roto, y no se depende de ningún servidor
externo. Los PNG originales de 10.000 x 10.000 px (169 MB) no se versionan; `npm run imagenes` los reduce
y regenera `src/data/imagenes.json`, que es lo que consume el sitio.

---

## 7. Accesibilidad y responsive

- Enlace de salto al contenido, `<main>` semántico y `aria-current` en la navegación.
- Foco visible en todos los elementos interactivos, con variante `hocus` para hover + foco.
- `prefers-reduced-motion` respetado en todo el sistema de animaciones.
- Contraste verificado sobre fondo `noche-950`; las tablas de datos llevan `scope` y `caption`.
- Sin desbordamiento horizontal en 360 px, 768 px ni 1440 px; las tablas anchas desplazan dentro de su
  propio contenedor y en móvil se sustituyen por listas apiladas.

---

## 8. Publicación en GitHub

El repositorio queda listo para publicarse. Como la entrega se evalúa desde un repositorio **público** en
GitHub, con estos pasos:

```bash
# 1. Configura tu identidad de Git (si no la tienes)
git config user.name "TU NOMBRE"
git config user.email "TU CORREO"

# 2. Crea el repositorio público desde GitHub (vacío, sin README) y conéctalo
git remote add origin https://github.com/TU-USUARIO/bestiario-monster-hunter.git

# 3. Publica
git push -u origin main

# 4. (Opcional) GitHub Pages: Settings → Pages → Source: GitHub Actions
```

El workflow `.github/workflows/deploy.yml` incluido publica el sitio en GitHub Pages en cada push a
`main`. Para que las URLs canónicas apunten a tu dominio, define el secreto `SITE_URL`:

```bash
SITE_URL=https://tu-usuario.github.io/bestiario-monster-hunter npm run build
```

Finally, registra el enlace del repositorio en la planilla Excel compartida.

---

## 9. Reglas de la entrega

- **Plazo máximo: lunes 7 de diciembre, 23:59 h.** Un retraso de 1 min a 12 h descuenta 1,5 puntos; de 12 a
  24 h, 3,0 puntos; más de 24 h o sin registro en el Excel, la nota es 1,0.
- **No hagas ningún commit en `main` después de ese plazo**: invalida la evaluación.
- El repositorio debe ser **público** y accesible en el momento de la revisión.

---

## 10. Licencia

MIT. Proyecto fan no oficial: *Monster Hunter Rise* y *Sunbreak* pertenecen a Capcom Co., Ltd.
Los datos provienen de las fuentes abiertas citadas en la sección 4.
