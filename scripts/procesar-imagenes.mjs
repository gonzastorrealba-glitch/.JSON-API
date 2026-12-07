/**
 * Procesa los iconos originales a WebP livianos para la web.
 *
 * Los PNG de origen son de 10.000 x 10.000 px y pesan 169 MB en total: no
 * pueden servirse así. Este script los reduce a 512 px y genera WebP con canal
 * alfa (~42 KB por icono), además de un manifiesto con las medidas que
 * consume la capa de datos del sitio.
 *
 *   node scripts/procesar-imagenes.mjs
 *
 * Requiere los originales en `imagenes/png/` y el mapeo en `imagenes/mapeo.json`.
 * No se recorta el margen transparente: hacerlo obliga a recorrer los 100
 * millones de píxeles del PNG (16 s por archivo) y alteraría el encuadre
 * original de los iconos oficiales.
 */

import sharp from 'sharp';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const origen = path.join(raiz, 'imagenes', 'png');
const destino = path.join(raiz, 'public', 'monstruos');
const destinoMeta = path.join(raiz, 'src', 'data');

const LADO = 512;
const CALIDAD = 82;
const TRABAJOS = 6;

await mkdir(destino, { recursive: true });
await mkdir(destinoMeta, { recursive: true });

const mapeo = JSON.parse(await readFile(path.join(raiz, 'imagenes', 'mapeo.json'), 'utf8'));
const entradas = Object.entries(mapeo);
const manifiesto = {};
let pesoTotal = 0;
let indice = 0;

async function trabajador() {
  while (indice < entradas.length) {
    const posicion = indice++;
    const [archivo, id] = entradas[posicion];
    const salida = path.join(destino, id + '.webp');
    const info = await sharp(path.join(origen, archivo))
      .resize(LADO, LADO, { fit: 'inside', withoutEnlargement: true, kernel: 'cubic' })
      .webp({ quality: CALIDAD, alphaQuality: 92, effort: 4 })
      .toFile(salida);

    pesoTotal += info.size;
    manifiesto[id] = {
      ruta: '/monstruos/' + id + '.webp',
      origen: archivo,
      ancho: info.width,
      alto: info.height,
      bytes: info.size,
    };
    process.stdout.write('.');
  }
}

await Promise.all(Array.from({ length: TRABAJOS }, trabajador));

await writeFile(
  path.join(destinoMeta, 'imagenes.json'),
  JSON.stringify(manifiesto, null, 2) + '\n',
  'utf8',
);

console.log('\nimágenes procesadas: ' + Object.keys(manifiesto).length);
console.log('peso total: ' + (pesoTotal / 1024 / 1024).toFixed(2) + ' MB');
console.log('manifiesto: src/data/imagenes.json');
