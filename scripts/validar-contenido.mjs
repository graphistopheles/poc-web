/* =========================================================================
   Valida los YAML de src/content antes de dev/build.
   Detecta el error más común al editar: una coma dentro de { ... } sin
   comillas, que corta el texto y crea una clave vacía.
     MAL:   { titulo: Tus datos, protegidos por diseño }
     BIEN:  { titulo: "Tus datos, protegidos por diseño" }
   ========================================================================= */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseDocument } from 'yaml';

const base = join(process.cwd(), 'src/content');
const archivos = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivos(join(d, e.name)) : e.name.endsWith('.yaml') ? [join(d, e.name)] : [],
  );

const errores = [];
for (const f of archivos(base)) {
  const doc = parseDocument(readFileSync(f, 'utf8'));
  const rel = relative(process.cwd(), f);
  for (const e of doc.errors) errores.push(`${rel}:${e.linePos?.[0]?.line ?? '?'}  ${e.message.split('\n')[0]}`);
  const visitar = (v, ruta) => {
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (x === null && /\s/.test(k)) {
        errores.push(`${rel}  "${ruta}${k}" parece un texto cortado por una coma: pon el valor entre comillas`);
      }
      visitar(x, `${ruta}${k}.`);
    }
  };
  visitar(doc.toJS(), '');
}

if (errores.length) {
  console.error(`[contenido] ${errores.length} problema(s):\n  · ${errores.join('\n  · ')}`);
  process.exit(1);
}
console.log('[contenido] YAML válido');
