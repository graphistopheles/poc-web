# Medismart Empresas · Sitio con Catalina

Sitio multipágina construido sobre el **Diagrama de Contenidos** (`Diagrama Contenidos Sitio Web.png`). Toma de referencia el lenguaje visual de ohmd.com (espaciados, formas, tratamiento fotográfico, escala tipográfica) y el agente flotante de impilohealth.com, adaptado a **Catalina**.

## Ejecutar

```bash
npm install
npm run dev      # valida contenidos y genera los sprites del equipo antes de arrancar
npm run build    # genera /dist estático (7 páginas)
npm run equipo -- --force   # regenera a mano los sprites del equipo
```

Sitio construido con **Astro 7** (salida estática, URLs limpias: `/servicios`, `/nuestro-equipo`…). `/quienes-somos` redirige a `/sobre-nosotros`.

## Dónde se editan los contenidos

Todo el texto del sitio vive en `src/content/` (YAML). Para cambiar un título, una cifra o una persona del equipo no hace falta tocar HTML. `npm run dev` y `npm run build` validan los archivos y avisan con el archivo y la línea si algo está mal.

| Archivo | Qué contiene |
|---|---|
| `sitio.yaml` | Contacto (correo, WhatsApp, horario), menú, footer, banda "Agenda una demo", panel de Catalina |
| `paginas/<página>.yaml` | SEO, hero y textos de cada sección de esa página |
| `pilares.yaml` | Los 4 pilares (Home y /servicios) |
| `agentes.yaml` | Familia de agentes IA (Home y /agentes-ia) |
| `listas.yaml` | Cifras, logos de clientes, casos de éxito, noticias y FAQ |
| `articulos.yaml` | Artículos de WikiDoc |
| `equipo/personas.yaml` | Una ficha por persona del mosaico (nombre, cargo, área, frase, consentimiento) |
| `equipo/areas.yaml` | Áreas del equipo y su orden en la grilla |

Reglas de YAML: si un texto lleva `:` o va dentro de `{ … }` y lleva coma, ponlo entre comillas. Los títulos aceptan `<span class="grad-text">…</span>` para el degradado de marca. El orden de las listas es el orden en el sitio.

## Nuestro equipo (mosaico)

`/nuestro-equipo` implementa el artefacto *Mosaico Equipo Medismart*: escena de scroll (320 vh) en la que los retratos flotan, forman el isotipo, aparece el isotipo nítido y luego se ordenan en una grilla por área. Cada retrato gira entre sus tomas y al hacer clic abre una ficha (se cierra con Cerrar, Esc o clic fuera). Incluye una lista accesible para teclado y lector de pantalla, respeta `prefers-reduced-motion` y se pausa fuera de pantalla.

- Fotos: `public/assets/team/front|side-a|side-b/<id>.webp` (`side-a` mira a la izquierda, `side-b` a la derecha). El `<id>` debe coincidir con `personas.yaml`.
- `scripts/equipo.mjs` recorta el busto en 4:5 y genera `public/equipo/sprite-<pose>.webp` y `public/equipo/medio/<id>.webp` (ignorados por git, se regeneran solos).
- Si falta la foto de frente se usan los perfiles. Con `exigirConsentimiento: true` en `paginas/nuestro-equipo.yaml` solo se publican (y solo entran a los sprites) las personas con `consentimiento: true`. El consentimiento nunca se publica.
- La sección "Nuestro equipo" de `/sobre-nosotros` se mantiene y enlaza al mosaico.

## Arquitectura de información

| Página | Archivo | Secciones (según diagrama) |
|---|---|---|
| Home | `src/pages/index.astro` | 1 Bienvenida + Catalina · 2 Organizaciones que confían · 3 Cifras · 4 Ecosistema (4 pilares) · 5 Innovación y tecnología (agentes IA + SmartCheck) · 6 Las personas detrás · 7 CTA "Agenda una demo" |
| Sobre nosotros | `src/pages/sobre-nosotros.astro` | ¿Quiénes somos? · Nuestro equipo · Nuestro impacto (cifras + calculadora de ausentismo) · Casos de éxito · Ciberseguridad · Actualidad |
| Servicios › Soluciones de salud | `src/pages/servicios.astro` | Telemedicina y prevención · Soluciones especializadas · Salud y bienestar animal · Farmacias y complementarios · FAQ |
| Servicios › Agentes IA | `src/pages/agentes-ia.astro` | Catalina y la familia (selector de agentes) · Conoce sus funciones · SmartCheck · IA responsable |
| WikiDoc | `src/pages/wikidoc.astro` | Artículo destacado · filtros y búsqueda · newsletter |
| Contacto | `src/pages/contacto.astro` | Canales (correo, WhatsApp, línea corporativa) · formulario de demo · próximos pasos |
| Nuestro equipo | `src/pages/nuestro-equipo.astro` | Mosaico del equipo por scroll · ficha individual · resumen por área |

Header (con selector de país), footer, banda de demo y Catalina son componentes en `src/components/`, montados por `src/layouts/Base.astro`. Los íconos de Lucide se renderizan en el servidor (`Icono.astro`).

## Sistema de diseño

- **Grilla de 8 px.** Todos los espaciados, gaps, radios, alturas de control y line-heights son múltiplos de 8 (`src/styles/tokens.css`). Solo los hairlines de 1 px y los círculos (50%) escapan a la regla.
- **Tipografía:** Plus Jakarta Sans (Brandbook '27): Bold 700 para títulos, Medium 500 para cuerpos. Escala en rem (1rem = 16px) con line-heights en múltiplos de 8, y tres breakpoints (desktop, ≤1024, ≤640).
- **Paleta:** exclusivamente la de `assets-externos/Color Palette.png`; los tintes intermedios se derivan con `color-mix` de esos mismos colores.
- **Fotografía:** radios de 24/32 px, velo de marca (multiply violeta/azul), revelado con máscara y parallax interno.

## Catalina (agente flotante)

`src/js/catalina.js` + `src/components/Catalina.astro`

- Vive en **perchas** (`data-cata-perch`): en la home aparece sentada sobre el escenario del hero y, al hacer scroll, despega desde ahí. Al llegar a "Innovación y tecnología" vuelve a su lugar en la familia de agentes, y en `/agentes-ia` aparece al centro de la fila de la familia.
- **Deriva libre (como Pilo de Impilo):** fuera de una percha viaja en línea recta a ~80 px/s (48 en móvil) y rebota en los bordes del viewport sin invadir el header, con bamboleo de ±4°/1,6 s, inclinación según su rumbo y un leve aplastamiento al chocar. Se frena al pasar el mouse, mientras habla y con el panel abierto. La burbuja se abre hacia el lado con más espacio. Con `prefers-reduced-motion` se queda quieta abajo a la derecha.
- Cada sección le deja una frase (`data-cata-say`) que ella comenta en una burbuja cuando entra en escena; `data-cata-ask` precarga una pregunta.
- Gestos: parpadeo, "habla" al comentar, sus cubos se separan al pasar el mouse y se "abrazan" al volver.
- **Click → panel lateral derecho** (bottom sheet en móvil) para preguntarle sobre Medismart. Las respuestas salen de una base de conocimiento local (`src/js/catalina-kb.js`) por palabras clave, sin backend.
- Vectores extraídos de `agentes/v2/index.html` a `public/assets/agentes/*.svg`.

## Animación (GSAP 3.15)

Intro por página (titular por palabras, escenario que sube, conversación del hero), SplitText con máscara por línea, frase que se ilumina palabra por palabra con el scroll, contadores, marquee de logos, tarjetas de pilares apiladas (sticky + escala), revelado fotográfico, botón magnético y transiciones del panel. Con `prefers-reduced-motion` todo queda estático y visible.

## Pendientes / a validar

- **Fotografías:** se cargan desde Unsplash (hotlink) para el POC. Hay que reemplazarlas por fotografía propia o licenciada antes de publicar.
- **Contenido a validar con marketing:** cifras (7M+, 8 países, 25+ especialidades, 99,9% uptime), los casos de éxito (industrias, métricas y citas son **ilustrativos**), noticias de "Actualidad", artículos de WikiDoc y la descripción de SmartCheck.
- La calculadora usa un supuesto referencial (22 días hábiles, −25% de ausentismo de corta duración), indicado en la misma UI.
- Catalina no está conectada a un LLM; `catalina-kb.js` está pensado para reemplazarse por un endpoint con RAG.
- Los formularios validan en el cliente y no envían datos. Los links legales y los artículos son placeholders.
- Los assets del POC anterior (`public/assets/pilar*`, `ia/`, `ui/`, `brand/medismart-logo.svg`) ya no se usan; se pueden eliminar.
