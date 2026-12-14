/* Atajos para leer contenidos centralizados desde las páginas */
import { getCollection, getEntry } from 'astro:content';

export async function pagina(id: string) {
  const e = await getEntry('paginas', id);
  if (!e) throw new Error(`Falta src/content/paginas/${id}.yaml`);
  return e.data;
}

export async function sitio(id: 'general' | 'navegacion' | 'footer' | 'banda-demo' | 'asistente' | 'cargador') {
  const e = await getEntry('sitio', id);
  if (!e) throw new Error(`Falta el bloque "${id}" en src/content/sitio.yaml`);
  return e.data;
}

export async function lista(id: 'cifras' | 'logos' | 'casos' | 'noticias' | 'faq') {
  const e = await getEntry('listas', id);
  if (!e) throw new Error(`Falta la lista "${id}" en src/content/listas.yaml`);
  return e.data.items;
}

/** Cifras por id, en el orden pedido */
export async function cifras(ids: string[]) {
  const todas = await lista('cifras');
  return ids.map((id) => {
    const c = todas.find((x) => x.id === id);
    if (!c) throw new Error(`Cifra desconocida "${id}" (src/content/listas.yaml)`);
    return c;
  });
}

/** Colección ordenada como en su archivo YAML */
export async function ordenada<C extends 'agentes' | 'pilares' | 'articulos' | 'areas' | 'personas'>(c: C) {
  const xs = await getCollection(c);
  return xs.sort((a, b) => (a.data as { _orden: number })._orden - (b.data as { _orden: number })._orden);
}
export const agentes = () => ordenada('agentes');
export const pilares = async () => (await ordenada('pilares')).filter((p) => !p.data.oculto);
