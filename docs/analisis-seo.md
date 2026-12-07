# Análisis SEO · Medismart Empresas

**Fecha:** 7 de diciembre de 2026 · **Dominio configurado:** `https://empresas.medismart.live` · **Rama:** `docs/analisis-seo`

## Cómo se hizo

- Compilé el sitio (`npm run build`) y lo serví en modo producción (`astro preview`), que es el HTML que recibe Google.
- Con Playwright recorrí las 7 páginas y revisé metadatos, encabezados, imágenes, enlaces, datos estructurados y archivos de rastreo.
- Medí rendimiento en mobile (390×844, red 4G simulada y CPU 4× más lenta).
- Revisé `Base.astro`, `astro.config.mjs`, `netlify.toml` y los YAML de contenido.

**No cubre:** volumen real de búsquedas, datos de Search Console, backlinks ni el sitio publicado en el dominio real. Las palabras clave sugeridas son hipótesis que hay que validar con una herramienta de keywords.

## Resumen

La base técnica es buena: HTML estático, un solo `<h1>` por página, `lang="es"`, canonical en todas las páginas, todas las imágenes con `alt`, casi todas con dimensiones, y carga rápida (LCP de 0,6 s a 1,6 s y CLS casi en cero). **Lo que falta es lo que ayuda a Google a descubrir, entender y mostrar el sitio:** no hay `robots.txt` ni sitemap, no hay datos estructurados, las vistas previas al compartir no tienen imagen y el blog (WikiDoc) no tiene páginas propias, así que hoy no puede posicionar ningún artículo.

## Lo que está bien

| Punto | Resultado |
|---|---|
| Títulos | Únicos en las 7 páginas, entre 19 y 54 caracteres |
| Meta descripción | Presente y única en todas las páginas |
| Encabezados | Un `<h1>` por página; jerarquía correcta en 6 de 7 páginas |
| Imágenes | 125 imágenes: todas con `alt`; 124 con `width` y `height` (falta una en `/nuestro-equipo`, que además no tiene `src` en el HTML) |
| Canonical | Presente en todas, apuntando a `empresas.medismart.live` |
| Idioma | `lang="es"` y `og:locale="es_CL"` |
| Enlaces internos | Las 7 páginas responden 200; sin enlaces internos rotos |
| Redirecciones | Las URL antiguas `.html` redirigen con 301 (Netlify) |
| Rendimiento | Primera carga de la home: 284 KB, 13 solicitudes, LCP 1,6 s, CLS 0,007 |

### Rendimiento medido (mobile, 4G simulada)

| Página | FCP | LCP | CLS | Elemento LCP |
|---|---|---|---|---|
| `/` | 0,75 s | 1,58 s | 0,007 | Título del hero |
| `/servicios` | 0,48 s | 0,78 s | 0 | Título |
| `/agentes-ia` | 0,54 s | 0,72 s | 0,026 | Bajada |
| `/sobre-nosotros` | 0,48 s | 0,64 s | 0 | Título |
| `/nuestro-equipo` | 0,51 s | 0,60 s | 0,001 | Título |
| `/wikidoc` | 0,46 s | 1,64 s | 0,018 | Foto destacada (Unsplash) |

Todas cumplen los umbrales "bueno" de Google (LCP < 2,5 s, CLS < 0,1). Las páginas después de la home se beneficiaron de la caché del navegador.

## Mejoras priorizadas

**Prioridad:** 🔴 alta (bloquea indexación o visibilidad) · 🟠 media (mejora claramente el posicionamiento o el CTR) · 🟢 baja (pulido).
**Esfuerzo:** S = menos de 1 hora · M = medio día · L = más de un día o requiere contenido nuevo.

| # | Prioridad | Mejora | Esfuerzo |
|---|---|---|---|
| 1 | 🔴 | Agregar `robots.txt` y sitemap XML | S |
| 2 | 🔴 | Crear páginas propias para los artículos de WikiDoc | L |
| 3 | 🔴 | Agregar imagen y metadatos completos para redes (Open Graph y Twitter) | S |
| 4 | 🔴 | Agregar datos estructurados (JSON-LD) | M |
| 5 | 🟠 | Reescribir títulos y descripciones con las búsquedas objetivo | S |
| 6 | 🟠 | Unificar las URL con o sin barra final | S |
| 7 | 🟠 | Convertir `/equipo` y `/quienes-somos` en redirecciones 301 reales | S |
| 8 | 🟠 | Reemplazar enlaces `#` (legales y artículos) y redes genéricas | S–M |
| 9 | 🟠 | Alojar y optimizar las fotos en vez de usar Unsplash | M |
| 10 | 🟠 | Ampliar el contenido de las páginas con poco texto | M–L |
| 11 | 🟢 | Crear una página 404 propia | S |
| 12 | 🟢 | Corregir el salto de `<h1>` a `<h3>` en WikiDoc | S |
| 13 | 🟢 | Carga diferida en imágenes bajo el pliegue | S |
| 14 | 🟢 | Favicon completo y manifest | S |
| 15 | 🟢 | Sacar las fotos originales del equipo de `public/` | S |
| 16 | 🟢 | Revisar el cargador inicial | S |

### 1. 🔴 Agregar `robots.txt` y sitemap XML

**Hallazgo:** `/robots.txt`, `/sitemap.xml` y `/sitemap-index.xml` responden 404.
**Por qué importa:** sin sitemap, Google descubre las páginas solo siguiendo enlaces; y es lo primero que se envía a Search Console.
**Cómo:** instalar `@astrojs/sitemap` (ya está definido `site` en `astro.config.mjs`) y crear `public/robots.txt`:

```
User-agent: *
Allow: /
Sitemap: https://empresas.medismart.live/sitemap-index.xml
```

Excluir del sitemap las páginas de redirección (`/equipo`, `/quienes-somos`). Luego registrar el dominio en Google Search Console y enviar el sitemap.

### 2. 🔴 Crear páginas propias para los artículos de WikiDoc

**Hallazgo:** los artículos de `src/content/articulos.yaml` tienen `href: "#"` y solo existen como tarjetas en `/wikidoc`. WikiDoc tiene 225 palabras en total.
**Por qué importa:** es la mayor oportunidad de tráfico orgánico. Temas como "ausentismo laboral", "salud mental en el trabajo" o "hipertensión" tienen búsquedas informativas que la home comercial nunca va a captar, y cada artículo puede llevar al lector hacia una demo.
**Cómo:** crear la ruta `src/pages/wikidoc/[id].astro` con el cuerpo de cada artículo (colección de contenido en Markdown), y en cada uno: título y descripción propios, autor o revisor médico (señal de confianza para temas de salud), fecha de publicación y actualización, schema `Article` y enlaces a los servicios relacionados.

### 3. 🔴 Imagen y metadatos completos para redes

**Hallazgo:** solo hay `og:title`, `og:description` y `og:locale`. Faltan `og:image`, `og:type`, `og:url`, `og:site_name` y `twitter:card` en las 7 páginas.
**Por qué importa:** al compartir un enlace en LinkedIn, WhatsApp o Slack (canales clave en venta B2B) la vista previa sale sin imagen, lo que baja mucho los clics.
**Cómo:** en `Base.astro`, agregar una imagen de 1200×630 por defecto y un campo opcional por página:

```astro
<meta property="og:type" content="website" />
<meta property="og:url" content={canonical} />
<meta property="og:site_name" content="Medismart Empresas" />
<meta property="og:image" content={new URL(seo.imagen ?? '/og/medismart-empresas.png', Astro.site)} />
<meta name="twitter:card" content="summary_large_image" />
```

### 4. 🔴 Datos estructurados (JSON-LD)

**Hallazgo:** ninguna página tiene datos estructurados.
**Por qué importa:** ayudan a Google a entender quién es la empresa y habilitan resultados enriquecidos (preguntas frecuentes, migas de pan, artículos).
**Cómo:**

| Página | Schema |
|---|---|
| Todas (en `Base.astro`) | `Organization` (nombre, logo, `sameAs` con redes reales, contacto) y `WebSite` |
| `/servicios` | `Service` por pilar y `FAQPage` con las preguntas de `listas.yaml → faq` |
| Páginas con migas (`Migas.astro`) | `BreadcrumbList` |
| Artículos de WikiDoc | `Article` o `MedicalWebPage` con autor y revisor |
| `/contacto` | `ContactPage` con teléfono y correo |

Validar con la [prueba de resultados enriquecidos](https://search.google.com/test/rich-results).

### 5. 🟠 Títulos y descripciones con las búsquedas objetivo

**Hallazgo:** los títulos describen la marca pero no lo que busca un gerente de RR.HH. La descripción de la home mide 163 caracteres (Google corta cerca de 155). El título de WikiDoc ("WikiDoc · Medismart", 19 caracteres) no sigue el formato del resto.

| Página | Título actual | Propuesta (validar con datos de búsqueda) |
|---|---|---|
| `/` | Medismart Empresas · Salud digital 360° para tu equipo | Telemedicina y beneficios de salud para empresas · Medismart |
| `/servicios` | Soluciones de salud · Medismart Empresas | Telemedicina, salud mental y farmacia para empresas · Medismart |
| `/agentes-ia` | Agentes IA · Medismart Empresas | Asistentes de salud con IA para colaboradores · Medismart |
| `/sobre-nosotros` | Sobre nosotros · Medismart Empresas | Quiénes somos · Salud digital para empresas en Chile · Medismart |
| `/contacto` | Contacto · Medismart Empresas | Agenda una demo de salud digital para tu empresa · Medismart |
| `/wikidoc` | WikiDoc · Medismart | WikiDoc: salud y bienestar laboral · Medismart Empresas |

Llevar las mismas palabras clave a los `<h1>` y a la primera línea de texto cuando calcen con el mensaje (por ejemplo, el `<h1>` de la home no menciona "salud", "telemedicina" ni "empresas"). Se editan en `seo.titulo` y `seo.descripcion` de cada YAML de `src/content/paginas/`.

### 6. 🟠 Unificar URL con o sin barra final

**Hallazgo:** el canonical termina en barra (`/servicios/`) pero el menú y los enlaces internos apuntan sin barra (`/servicios`). `trailingSlash` está en `'ignore'`.
**Por qué importa:** son dos URL para la misma página; Google recibe una redirección extra en cada enlace interno y señales mezcladas.
**Cómo:** elegir una forma (con `build.format: 'directory'` y Netlify, la natural es con barra), fijar `trailingSlash: 'always'` en `astro.config.mjs` y actualizar los `href` internos para que coincidan con el canonical.

### 7. 🟠 Redirecciones 301 reales para `/equipo` y `/quienes-somos`

**Hallazgo:** `astro.config.mjs` define esos alias en `redirects`, pero en un sitio estático Astro genera páginas HTML con meta refresh, no 301.
**Por qué importa:** un meta refresh traspasa la autoridad peor que un 301 y se indexa como página propia.
**Cómo:** agregarlas en `netlify.toml` como las demás (`from = "/equipo"`, `to = "/nuestro-equipo/"`, `status = 301`).

### 8. 🟠 Enlaces `#` y redes genéricas

**Hallazgo:**
- "Política de privacidad", "Términos y condiciones" y "Tratamiento de datos" del footer apuntan a `#` en las 7 páginas.
- Todos los artículos de WikiDoc apuntan a `#`.
- LinkedIn, Instagram y YouTube apuntan a la portada de cada red (`https://www.linkedin.com`), no al perfil de Medismart.

**Por qué importa:** las páginas legales son señal de confianza (muy relevante en salud, criterio YMYL de Google) y los perfiles reales alimentan el `sameAs` del schema `Organization`.
**Cómo:** publicar las páginas legales (o enlazar a las de `medismart.live`) y reemplazar los enlaces de redes en `src/content/sitio.yaml`.

### 9. 🟠 Alojar y optimizar las fotos

**Hallazgo:** las fotos de la home, servicios, sobre nosotros y WikiDoc se cargan desde `images.unsplash.com`. La del hero se sirve a 2000 px de ancho, también en mobile. La foto destacada de WikiDoc es el elemento LCP de esa página (1,64 s).
**Por qué importa:** son fotos de stock que también usan otros sitios (Google Imágenes no las asocia a Medismart), dependen de un servidor externo y no se adaptan al tamaño de pantalla.
**Cómo:** reemplazarlas por fotos propias, guardarlas en `src/assets/` y usar `<Image>`/`<Picture>` de `astro:assets` para generar AVIF/WebP con `srcset`. A la imagen LCP de cada página: `loading="eager"` y `fetchpriority="high"`.

### 10. 🟠 Más contenido en páginas delgadas

**Hallazgo:** `/contacto` tiene 172 palabras, WikiDoc 225 y `/nuestro-equipo` 266, frente a 500–720 del resto.
**Cómo:**
- **Contacto:** agregar qué pasa en la demo, tiempos de respuesta y preguntas frecuentes de contratación.
- **Nuestro equipo:** agregar texto sobre especialidades y certificaciones del equipo médico (refuerza la confianza en temas de salud).
- **Servicios:** evaluar una página por pilar (`/servicios/telemedicina`, etc.) para posicionar cada servicio por separado.

### 11. 🟢 Página 404 propia

**Hallazgo:** no existe `src/pages/404.astro`; una URL inexistente muestra la página genérica del servidor.
**Cómo:** crear `404.astro` con el layout del sitio, un buscador o enlaces a las secciones principales y `<meta name="robots" content="noindex">`.

### 12. 🟢 Salto de `<h1>` a `<h3>` en WikiDoc

**Hallazgo:** en `/wikidoc` el `<h1>` va seguido directamente del `<h3>` del artículo destacado.
**Cómo:** agregar un `<h2>` (por ejemplo "Artículos destacados") o convertir los títulos de las tarjetas en `<h2>`.

### 13. 🟢 Carga diferida en imágenes bajo el pliegue

**Hallazgo:** 86 de 125 imágenes no tienen `loading="lazy"` (en `/agentes-ia`, 34 de 35). Hoy pesan poco porque casi todas son SVG, pero crecerá al reemplazar las fotos.
**Cómo:** `loading="lazy"` y `decoding="async"` en todo lo que no aparece en la primera pantalla.

### 14. 🟢 Favicon completo y manifest

**Hallazgo:** solo existe el favicon SVG. `/favicon.ico`, `/apple-touch-icon.png` y el manifest responden 404.
**Cómo:** agregar `favicon.ico` (32×32), `apple-touch-icon.png` (180×180) y `site.webmanifest`. Google muestra el favicon junto al resultado en mobile.

### 15. 🟢 Sacar las fotos originales del equipo de `public/`

**Hallazgo:** `public/assets/team/` pesa 24 MB. Son los originales que `scripts/equipo.mjs` convierte en los sprites de `public/equipo/` (1,3 MB), pero todo lo de `public/` se publica.
**Cómo:** mover los originales fuera de `public/` (por ejemplo `assets-fuente/team/`) y ajustar la ruta en el script. Achica el deploy y evita que se indexen imágenes sin optimizar.

### 16. 🟢 Revisar el cargador inicial

**Hallazgo:** la clase `cargando` oculta el contenido hasta que termina la animación de entrada (con una red de seguridad de 6 s).
**Por qué importa:** Google ejecuta JavaScript y hoy el LCP es bueno, pero si el JS falla o tarda, el contenido queda oculto hasta 6 s.
**Cómo:** mostrar el cargador solo en la primera visita de la sesión y bajar la red de seguridad a unos 3 s.

## Próximos pasos sugeridos

1. **Esta semana (rápido, alto impacto):** puntos 1, 3, 5, 6, 7, 11 y 12.
2. **Siguiente iteración:** puntos 4, 8 y 9.
3. **Estrategia de contenido:** punto 2 (WikiDoc) y punto 10, con un calendario de artículos basado en búsquedas reales de RR.HH. en Chile.
4. **Medición:** Search Console y analítica antes de publicar, para tener una línea base.
