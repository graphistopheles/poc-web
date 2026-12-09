/* =========================================================================
   EQUIPO · genera los sprites del mosaico y las fotos de la ficha
   -------------------------------------------------------------------------
   Entrada:  src/content/equipo/personas.yaml
             public/assets/team/{front,side-a,side-b}/<id>.(webp|jpg|jpeg|png)
   Salida:   public/equipo/sprite-<pose>.(avif|webp)   una celda 4:5 por persona
             public/equipo/medio/<id>.(avif|webp)      foto grande para la ficha
             (AVIF primero; WebP queda de respaldo para navegadores sin AVIF)
             src/generated/equipo-sprites.json  posición de cada persona
   Se ejecuta solo antes de `npm run dev` y `npm run build`. Si nada cambió,
   no vuelve a procesar.  Forzar:  npm run equipo -- --force
   ========================================================================= */
import { readFile, writeFile, mkdir, readdir, stat, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FOTOS = join(root, 'public/assets/team');
const SALIDA = join(root, 'public/equipo');
const MANIFIESTO = join(root, 'src/generated/equipo-sprites.json');
const PERSONAS = join(root, 'src/content/equipo/personas.yaml');

const CELDA = { w: 240, h: 300 };      // 4:5, nítido a 2x hasta 120 px de ancho
const MEDIO = { w: 720, h: 945 };      // 16:21 para la ficha
const POSES = [
  { id: 'frente', carpeta: 'front' },
  { id: 'izquierda', carpeta: 'side-a' },   // mira a la izquierda
  { id: 'derecha', carpeta: 'side-b' },     // mira a la derecha
];
const EXT = ['webp', 'jpg', 'jpeg', 'png'];
const force = process.argv.includes('--force');

const encontrar = (carpeta, id) => {
  for (const e of EXT) {
    const p = join(FOTOS, carpeta, `${id}.${e}`);
    if (existsSync(p)) return p;
  }
  return null;
};

const todas = (parse(await readFile(PERSONAS, 'utf8')) || []).filter((p) => p && p.id);
const pagina = parse(await readFile(join(root, 'src/content/paginas/nuestro-equipo.yaml'), 'utf8'));
const exigirConsentimiento = pagina?.mosaico?.exigirConsentimiento === true;
// Quien no se publica tampoco entra a los sprites ni a las fotos de la ficha
const personas = todas.filter((p) => p.visible !== false && (!exigirConsentimiento || p.consentimiento === true));

// Fotos disponibles por persona
const filas = personas.map((p) => {
  const fotos = Object.fromEntries(POSES.map((pose) => [pose.id, encontrar(pose.carpeta, p.id)]));
  return { id: p.id, fotos };
});

const avisos = [];
for (const f of filas) {
  const n = Object.values(f.fotos).filter(Boolean).length;
  if (!n) avisos.push(`  · ${f.id}: no tiene fotos en public/assets/team (se omite del mosaico)`);
}
const conFotos = filas.filter((f) => Object.values(f.fotos).some(Boolean));

// ¿Cambió algo desde la última vez?
const huella = createHash('sha1');
huella.update(JSON.stringify({ CELDA, MEDIO, v: 3, ids: conFotos.map((f) => f.id) }));
for (const f of conFotos) {
  for (const p of Object.values(f.fotos)) {
    if (!p) continue;
    const s = await stat(p);
    huella.update(`${p}:${s.size}:${s.mtimeMs}`);
  }
}
const firma = huella.digest('hex');
if (!force && existsSync(MANIFIESTO)) {
  try {
    const previo = JSON.parse(await readFile(MANIFIESTO, 'utf8'));
    if (previo.firma === firma && existsSync(join(SALIDA, 'sprite-derecha.avif'))) {
      console.log(`[equipo] sin cambios (${conFotos.length} personas)`);
      process.exit(0);
    }
  } catch {}
}

await rm(SALIDA, { recursive: true, force: true });
await mkdir(join(SALIDA, 'medio'), { recursive: true });
await mkdir(dirname(MANIFIESTO), { recursive: true });

const total = conFotos.length;
const cols = Math.max(1, Math.min(10, Math.ceil(Math.sqrt(total * 1.25))));
const rows = Math.max(1, Math.ceil(total / cols));

// Pose de respaldo cuando falta una toma: frente → derecha → izquierda
const respaldo = (fotos, pose) =>
  fotos[pose] || fotos.frente || fotos.derecha || fotos.izquierda;

// Retrato de busto: toma el 70 % superior de la foto (cabeza y hombros) y
// encuadra en 4:5 siguiendo a la persona (estrategia "attention" de sharp).
const RECORTE_ALTO = 0.7;
const celda = async (src) => {
  const base = sharp(src).rotate();
  const { width, height } = await base.metadata();
  const busto = await base
    .extract({ left: 0, top: 0, width, height: Math.round(height * RECORTE_ALTO) })
    .toBuffer();
  return sharp(busto)
    .resize(CELDA.w, CELDA.h, { fit: 'cover', position: sharp.strategy.attention })
    .toBuffer();
};

const poses = POSES.map((p) => p.id).filter((pose) => conFotos.some((f) => f.fotos[pose]));
for (const pose of poses) {
  const capas = await Promise.all(
    conFotos.map(async (f, i) => ({
      input: await celda(respaldo(f.fotos, pose)),
      left: (i % cols) * CELDA.w,
      top: Math.floor(i / cols) * CELDA.h,
    })),
  );
  const lienzo = await sharp({ create: { width: cols * CELDA.w, height: rows * CELDA.h, channels: 3, background: '#c9cfdf' } })
    .composite(capas)
    .png()
    .toBuffer();
  await Promise.all([
    sharp(lienzo).avif({ quality: 50, effort: 6 }).toFile(join(SALIDA, `sprite-${pose}.avif`)),
    sharp(lienzo).webp({ quality: 74, effort: 5 }).toFile(join(SALIDA, `sprite-${pose}.webp`)),
  ]);
}

// Foto de la ficha: de frente si existe; si no, el perfil que mira a la derecha
await Promise.all(
  conFotos.map(async (f) => {
    const medio = await sharp(f.fotos.frente || f.fotos.derecha || f.fotos.izquierda)
      .rotate()
      .resize(MEDIO.w, MEDIO.h, { fit: 'cover', position: 'top' })
      .png()
      .toBuffer();
    await Promise.all([
      sharp(medio).avif({ quality: 52, effort: 6 }).toFile(join(SALIDA, 'medio', `${f.id}.avif`)),
      sharp(medio).webp({ quality: 78 }).toFile(join(SALIDA, 'medio', `${f.id}.webp`)),
    ]);
  }),
);

const manifiesto = {
  firma,
  celda: CELDA,
  cols,
  rows,
  poses: Object.fromEntries(poses.map((p) => [p, `/equipo/sprite-${p}.webp`])),
  posesAvif: Object.fromEntries(poses.map((p) => [p, `/equipo/sprite-${p}.avif`])),
  personas: Object.fromEntries(
    conFotos.map((f, i) => [
      f.id,
      {
        celda: i,
        poses: poses.filter((p) => f.fotos[p]),
        medio: `/equipo/medio/${f.id}.webp`,
        medioAvif: `/equipo/medio/${f.id}.avif`,
      },
    ]),
  ),
};
await writeFile(MANIFIESTO, JSON.stringify(manifiesto, null, 2));

const pesos = await Promise.all(poses.map(async (p) => (await stat(join(SALIDA, `sprite-${p}.avif`))).size));
console.log(
  `[equipo] ${total} personas · sprites ${cols}×${rows} (${poses.join(', ')}) · ` +
    pesos.map((b) => `${Math.round(b / 1024)} KB`).join(' / ') + ' (AVIF)',
);
if (!poses.includes('frente')) console.log('[equipo] aún no hay fotos de frente (public/assets/team/front): se usan los perfiles');
if (avisos.length) console.warn('[equipo] avisos:\n' + avisos.join('\n'));

// Fotos en carpetas que no tienen ficha en personas.yaml
const ids = new Set(todas.map((p) => p.id));
const huerfanas = new Set();
for (const { carpeta } of POSES) {
  const dir = join(FOTOS, carpeta);
  if (!existsSync(dir)) continue;
  for (const f of await readdir(dir)) {
    const id = f.replace(/\.[^.]+$/, '');
    if (!ids.has(id)) huerfanas.add(`${carpeta}/${f}`);
  }
}
if (huerfanas.size) console.warn(`[equipo] fotos sin ficha en personas.yaml:\n  · ${[...huerfanas].join('\n  · ')}`);
