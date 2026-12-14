/* =========================================================================
   COLECCIONES DE CONTENIDO
   Todo el texto editable del sitio vive en src/content/*.yaml.
   Aquí se declara cada archivo y se valida su forma: si falta un campo
   obligatorio, `npm run dev` / `npm run build` avisa con el archivo y la línea.
   ========================================================================= */
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { parse } from 'yaml';

/** Carga una lista YAML conservando el orden del archivo (campo _orden) */
const lista = (ruta: string) =>
  file(ruta, { parser: (texto) => (parse(texto) as Record<string, unknown>[]).map((x, i) => ({ ...x, _orden: i })) });
const orden = { _orden: z.number() };

/** Bloques de texto libres (títulos, leads, listas pequeñas) */
const bloques = z.record(z.string(), z.any());

const sitio = defineCollection({
  loader: file('src/content/sitio.yaml'),
  schema: bloques,
});

const listas = defineCollection({
  loader: file('src/content/listas.yaml'),
  schema: z.object({ items: z.array(z.record(z.string(), z.any())) }),
});

const paginas = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/paginas' }),
  schema: z
    .object({ seo: z.object({ titulo: z.string(), descripcion: z.string() }) })
    .catchall(z.any()),
});

const tarjetaUi = z.object({
  icono: z.string().optional(),
  imagen: z.string().optional(),
  titulo: z.string(),
  detalle: z.string(),
  posicion: z.enum(['at-tr', 'at-bl']).optional(),
});

const pilares = defineCollection({
  loader: lista('src/content/pilares.yaml'),
  schema: z.object({
    ...orden,
    oculto: z.boolean().optional(), // true = no se muestra en el sitio
    numero: z.string(),
    icono: z.string(),
    titulo: z.string(),
    nombreCorto: z.string(),
    resumen: z.string(),
    foto: z.string(),
    home: z.object({ alt: z.string(), lista: z.array(z.string()), enlace: z.string(), tarjeta: tarjetaUi }),
    servicios: z.object({
      alt: z.string(),
      asistente: z.string(),
      asistenteCorto: z.string().optional(), // frase de la barra de Sol en mobile
      lead: z.string(),
      features: z.array(z.object({ titulo: z.string(), texto: z.string() })),
      tarjeta: tarjetaUi,
      pasos: z
        .object({
          eyebrow: z.string(),
          titulo: z.string(),
          items: z.array(z.object({ titulo: z.string(), texto: z.string() })),
        })
        .optional(),
    }),
  }),
});

const agentes = defineCollection({
  loader: lista('src/content/agentes.yaml'),
  schema: z.object({
    ...orden,
    nombre: z.string(),
    rol: z.string(),                       // etiqueta corta (tarjetas y pestañas)
    plataforma: z.string(),                // dónde trabaja (línea superior de la ficha)
    persona: z.string(),
    queHace: z.string(),
    // textoMobile: versión para pantallas chicas, donde el asistente se comporta distinto
    donde: z.object({ titulo: z.string(), texto: z.string(), textoMobile: z.string().optional() }),
    limites: z.string(),
    frases: z.array(z.string()).min(1),
    rasgos: z.array(z.string()),
    publico: z.string(),
    forma: z.string(),
    origenNombre: z.string(),
    despliegue: z.array(z.string()).default([]),
    lider: z.boolean().default(false),
  }),
});

const articulos = defineCollection({
  loader: lista('src/content/articulos.yaml'),
  schema: z.object({
    ...orden,
    destacado: z.boolean().default(false),
    categoria: z.string(),
    lectura: z.string(),
    titulo: z.string(),
    resumen: z.string(),
    foto: z.string(),
    /** URL original del artículo en medismart.live */
    fuente: z.string().url().optional(),
  }),
});

const areas = defineCollection({
  loader: lista('src/content/equipo/areas.yaml'),
  schema: z.object({ ...orden, nombre: z.string() }),
});

const personas = defineCollection({
  loader: lista('src/content/equipo/personas.yaml'),
  schema: z.object({
    ...orden,
    nombre: z.string().min(1),
    cargo: z.string().default(''),
    correo: z.string().default(''),
    area: z.string().default('equipo'),
    frase: z.string().max(160, 'La frase debe tener como máximo 160 caracteres').default(''),
    orden: z.number().default(999),
    visible: z.boolean().default(true),
    consentimiento: z.boolean().default(false),
    fecha_consentimiento: z.string().optional(),
  }),
});

export const collections = { sitio, listas, paginas, pilares, agentes, articulos, areas, personas };
