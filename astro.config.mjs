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
});
