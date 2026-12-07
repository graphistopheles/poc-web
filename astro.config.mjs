// @ts-check
import { defineConfig } from 'astro/config';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: 'https://empresas.medismart.live',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  // URLs antiguas (.html) y alias
  redirects: {
    '/quienes-somos': '/sobre-nosotros',
    '/equipo': '/nuestro-equipo',
  },
  devToolbar: { enabled: false },
  // Sin GFM: evita que el texto legal convierta "WWW.MEDISMART.LIVE" en enlaces
  // automáticos (se tragaban las comillas). Los enlaces se escriben explícitos.
  markdown: { gfm: false },
});
