/* =========================================================================
   MOSAICO EQUIPO MEDISMART
   Escena por scroll en <canvas>: los retratos del equipo flotan, forman el
   isotipo de Medismart y luego se ordenan en una grilla, una pieza por persona.

   Fases (p = avance del scroll, 0 a 1)
     Dispersión  0.00–0.06  los retratos flotan por la pantalla
     Ensamble    0.06–0.43  viajan al isotipo; la "m" con velo blanco y la
                            sonrisa con velo violeta → azul
     Isotipo     0.43–0.60  el isotipo nítido aparece sobre el mosaico
     Grilla      0.60–0.86  una pieza por persona viaja a la grilla (por área)
     Equipo      0.86–1.00  cada retrato gira entre sus tomas cada 2 a 7 s

   API
     cargarEquipo(nodoJson)          → datos + sprites cargados
     cargarImagen(url)               → Promise<HTMLImageElement>
     new MosaicoEquipo(canvas, equipo, isotipo, { reducido })
       .setProgreso(p) .iniciar() .detener() .onHover(persona) .onSelect(persona, rect)
     crearFicha(equipo, textos)      → { abrir(persona, rect), cerrar() }
     listaAccesible(contenedor, equipo, ficha)
     calcularGrilla(total, ancho, alto)
   ========================================================================= */

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const rango = (p, a, b) => clamp((p - a) / (b - a));

export const FASES = { ensamble: [0.06, 0.43], isotipo: [0.43, 0.6], grilla: [0.6, 0.86], equipo: 0.86 };
const COLORES = { violeta: [117, 86, 215], cielo: [82, 157, 232], navy: '#030c43' };
const ASPECTO = 1.25; // alto / ancho de cada retrato (4:5)

export function cargarImagen(url) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => ok(img);
    img.onerror = () => mal(new Error(`No se pudo cargar ${url}`));
    img.src = url;
  });
}

/** Lee los datos publicados en la página y carga los sprites de cada pose */
export async function cargarEquipo(nodo) {
  const datos = JSON.parse(nodo.textContent);
  const sprites = {};
  await Promise.all(
    Object.entries(datos.sprites).map(async ([pose, url]) => {
      // AVIF primero; si el navegador no lo soporta (o falla), el WebP de respaldo
      const avif = datos.spritesAvif?.[pose];
      sprites[pose] = avif ? await cargarImagen(avif).catch(() => cargarImagen(url)) : await cargarImagen(url);
    }),
  );
  const areasPorClave = Object.fromEntries(datos.areas.map((a) => [a.id, a.nombre]));
  return { ...datos, sprites, areasPorClave, total: datos.personas.length };
}

/** Columnas y tamaño de retrato que aprovechan mejor el espacio disponible */
export function calcularGrilla(total, ancho, alto, gap = 8) {
  let mejor = { cols: 1, rows: total, w: 0, h: 0 };
  for (let cols = 1; cols <= total; cols++) {
    const rows = Math.ceil(total / cols);
    const w = Math.min((ancho - (cols - 1) * gap) / cols, (alto - (rows - 1) * gap) / rows / ASPECTO);
    if (w > mejor.w) mejor = { cols, rows, w, h: w * ASPECTO };
  }
  return mejor;
}

/** Muestrea el isotipo en celdas 4:5 y devuelve las que caen dentro de la forma */
function muestrearIsotipo(img, objetivo) {
  const W = 432;
  const H = Math.round((W * (img.naturalHeight || 96)) / (img.naturalWidth || 108));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;

  const celdas = (cw) => {
    const ch = cw * ASPECTO;
    const out = [];
    const cols = Math.floor(W / cw);
    const rows = Math.floor(H / ch);
    const ox = (W - cols * cw) / 2;
    const oy = (H - rows * ch) / 2;
    const paso = Math.max(1, Math.floor(cw / 6));
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const x0 = ox + q * cw, y0 = oy + r * ch;
        let n = 0, dentro = 0, sat = 0, xs = 0;
        for (let y = y0; y < y0 + ch; y += paso) {
          for (let x = x0; x < x0 + cw; x += paso) {
            const i = (Math.floor(y) * W + Math.floor(x)) * 4;
            n++;
            if (px[i + 3] > 128) {
              dentro++;
              sat += Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]);
              xs += x;
            }
          }
        }
        if (dentro / n > 0.42) {
          out.push({ u: (x0 + cw / 2) / W, v: (y0 + ch / 2) / H, sonrisa: sat / dentro > 48, gx: xs / dentro / W });
        }
      }
    }
    return { out, w: cw / W };
  };

  // Búsqueda binaria del tamaño de celda que da ~objetivo piezas
  let a = 3, b = 80, mejor = celdas(12);
  for (let k = 0; k < 18; k++) {
    const m = (a + b) / 2;
    const r = celdas(m);
    if (Math.abs(r.out.length - objetivo) < Math.abs(mejor.out.length - objetivo)) mejor = r;
    if (r.out.length > objetivo) a = m; else b = m;
  }
  return { celdas: mejor.out, ancho: mejor.w, aspecto: H / W };
}

/* Filtros separables sobre un mapa de alfa (Float32Array w×h) */
function pasada(src, w, h, r, horizontal, op) {
  const out = new Float32Array(src.length);
  const [n, m] = horizontal ? [w, h] : [h, w];
  const idx = horizontal ? (i, j) => j * w + i : (i, j) => i * w + j;
  for (let j = 0; j < m; j++) {
    if (op === 'max' || op === 'min') {
      const f = op === 'max' ? Math.max : Math.min;
      for (let i = 0; i < n; i++) {
        let v = src[idx(i, j)];
        for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) v = f(v, src[idx(k, j)]);
        out[idx(i, j)] = v;
      }
    } else {
      // promedio móvil (caja) con bordes en cero
      let suma = 0;
      for (let k = 0; k <= Math.min(n - 1, r); k++) suma += src[idx(k, j)];
      for (let i = 0; i < n; i++) {
        out[idx(i, j)] = suma / (2 * r + 1);
        if (i + r + 1 < n) suma += src[idx(i + r + 1, j)];
        if (i - r >= 0) suma -= src[idx(i - r, j)];
      }
    }
  }
  return out;
}

/**
 * Máscara de bordes suaves para el mosaico: la silueta del isotipo, algo
 * erosionada y desenfocada, para que las piezas que sobresalen se desvanezcan
 * en vez de cortar en seco.
 */
function crearMascaraIsotipo(img, w, h, pieza) {
  const pad = Math.ceil(pieza * 3.5);
  const escala = Math.min(1, 240 / (w + 2 * pad));
  const sw = Math.max(1, Math.ceil((w + 2 * pad) * escala));
  const sh = Math.max(1, Math.ceil((h + 2 * pad) * escala));
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, pad * escala, pad * escala, w * escala, h * escala);
  const datos = cx.getImageData(0, 0, sw, sh);
  let a = new Float32Array(sw * sh);
  for (let i = 0; i < a.length; i++) a[i] = datos.data[i * 4 + 3] / 255;

  // Erosiona un poco la silueta para que el fundido empiece dentro de la forma
  // (el isotipo nítido cubre ese interior) y termine fuera de ella
  const ero = Math.max(1, Math.round(pieza * 0.4 * escala));
  const blur = Math.max(1, Math.round(pieza * 1.0 * escala));
  a = pasada(pasada(a, sw, sh, ero, true, 'min'), sw, sh, ero, false, 'min');
  for (let k = 0; k < 3; k++) a = pasada(pasada(a, sw, sh, blur, true), sw, sh, blur, false); // ≈ gaussiano

  for (let i = 0; i < a.length; i++) {
    datos.data[i * 4] = datos.data[i * 4 + 1] = datos.data[i * 4 + 2] = 0;
    datos.data[i * 4 + 3] = Math.round(Math.min(1, a[i]) * 255);
  }
  cx.putImageData(datos, 0, 0);
  return { img: c, pad };
}

function barajar(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class MosaicoEquipo {
  constructor(canvas, equipo, isotipo, opciones = {}) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.eq = equipo;
    this.iso = isotipo;
    this.reducido = opciones.reducido ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.p = 0;           // progreso objetivo
    this.pv = 0;          // progreso visible (suavizado)
    this.t0 = performance.now();
    this.hover = null;
    this.onHover = null;
    this.onSelect = null;
    this.activo = false;

    // Personas ordenadas por área (orden de areas.yaml) y luego por `orden`
    const ordenArea = Object.fromEntries(equipo.areas.map((a, i) => [a.id, i]));
    this.personas = equipo.personas
      .slice()
      .sort((a, b) => (ordenArea[a.area] ?? 99) - (ordenArea[b.area] ?? 99) || a.orden - b.orden || a.nombre.localeCompare(b.nombre));
    this.estado = this.personas.map((per, i) => ({
      pose: per.poses.includes('frente') ? 'frente' : per.poses[i % per.poses.length],
      prev: null,
      giro: 1,                                   // 0 → 1 durante el giro
      borde: 0,                                  // opacidad del borde de hover (0 → 1)
      proximo: 2000 + Math.random() * 5000,
    }));

    // Piezas del isotipo
    const total = this.personas.length;
    const objetivo = Math.round(clamp(total * 4.5, 110, 200));
    this.muestra = muestrearIsotipo(isotipo, objetivo);
    const n = this.muestra.celdas.length;
    let reparto = [];
    while (reparto.length < n) reparto = reparto.concat(barajar([...Array(total).keys()]));
    const celdas = barajar(this.muestra.celdas);
    // Cada persona reparte sus piezas entre sus tomas (frente, izquierda,
    // derecha) en orden aleatorio, para que el mosaico disperso las mezcle todas
    const ciclos = this.personas.map((per) => ({ poses: barajar(per.poses), n: 0 }));
    const siguientePose = (quien) => {
      const c = ciclos[quien];
      if (c.n > 0 && c.n % c.poses.length === 0) c.poses = barajar(c.poses);
      return c.poses[c.n++ % c.poses.length];
    };
    this.piezas = celdas.map((c, i) => {
      const quien = reparto[i];
      return {
        quien,
        grilla: i < total,                         // la primera pieza de cada persona va a la grilla
        celda: c,
        pose: siguientePose(quien),
        demora: Math.random() * 0.45,
        dx: Math.random(), dy: Math.random(), ds: 0.65 + Math.random() * 0.7,
        rot: (Math.random() - 0.5) * 0.5,
        fase: Math.random() * Math.PI * 2,
        vel: 0.25 + Math.random() * 0.5,
      };
    });
    // las piezas de grilla se dibujan al final (encima)
    this.piezas.sort((a, b) => a.grilla - b.grilla);

    this._raf = 0;
    this._loop = this._loop.bind(this);
    this._medir();
    this._ro = new ResizeObserver(() => { this._medir(); this._pintar(performance.now()); });
    this._ro.observe(canvas);
    this._io = new IntersectionObserver(([e]) => (e.isIntersecting ? this._arrancar() : this._parar()));
    this._eventos();
  }

  /* ---------------- geometría ---------------- */
  _medir() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = this.cv.clientWidth, H = this.cv.clientHeight;
    if (!W || !H) return;
    this.dpr = dpr;
    this.W = W; this.H = H;
    this.cv.width = Math.round(W * dpr);
    this.cv.height = Math.round(H * dpr);

    const movil = W < 640;
    const arriba = movil ? 168 : 152, abajo = 72, lado = movil ? 16 : 48;

    // Isotipo: centrado en el área útil
    const AH = H - arriba - abajo, AW = W - lado * 2;
    const ih = Math.min(AH * 0.86, AW * this.muestra.aspecto);
    const iw = ih / this.muestra.aspecto;
    this.isoRect = { x: (W - iw) / 2, y: arriba + (AH - ih) / 2, w: iw, h: ih };
    this.piezaIso = iw * this.muestra.ancho * 0.92;

    // Capas para fundir el borde del mosaico con el isotipo
    if (!this.capa) {
      this.capa = document.createElement('canvas');
      this.capaCtx = this.capa.getContext('2d');
      this.recorte = document.createElement('canvas');
      this.recorteCtx = this.recorte.getContext('2d');
    }
    this.capa.width = this.recorte.width = this.cv.width;
    this.capa.height = this.recorte.height = this.cv.height;
    this.mascara = crearMascaraIsotipo(this.iso, iw, ih, this.piezaIso);

    // Grilla
    const gap = movil ? 6 : 10;
    const g = calcularGrilla(this.personas.length, AW, AH, gap);
    const w = Math.min(g.w, 150), h = w * ASPECTO;
    const gw = g.cols * w + (g.cols - 1) * gap, gh = g.rows * h + (g.rows - 1) * gap;
    const gx = (W - gw) / 2, gy = arriba + (AH - gh) / 2;
    this.grilla = this.personas.map((_, i) => ({
      x: gx + (i % g.cols) * (w + gap), y: gy + Math.floor(i / g.cols) * (h + gap), w, h,
    }));
    this.tamDisperso = clamp(Math.min(W, H) * 0.11, 44, 120);
  }

  /* ---------------- ciclo de vida ---------------- */
  iniciar() { this._io.observe(this.cv); this._pintar(performance.now()); }
  detener() { this._parar(); this._io.disconnect(); this._ro.disconnect(); this._quitarEventos?.(); }
  _arrancar() { if (!this.activo) { this.activo = true; this._raf = requestAnimationFrame(this._loop); } }
  _parar() { this.activo = false; cancelAnimationFrame(this._raf); }

  setProgreso(p) {
    p = clamp(p);
    if (this.reducido) p = p < 0.2 ? 0 : p < FASES.grilla[0] ? 0.52 : 1; // sin interpolación
    this.p = p;
    if (this.reducido) this.pv = p;
    if (!this.activo) this._pintar(performance.now());
  }

  _loop(now) {
    if (!this.activo) return;
    const dt = Math.min(64, now - (this._prev ?? now));
    this._prev = now;
    if (!this.reducido) this.pv += (this.p - this.pv) * (1 - Math.pow(0.001, dt / 1000 * 2.2));
    if (Math.abs(this.p - this.pv) < 0.0004) this.pv = this.p;
    this._girar(now, dt);
    this._pintar(now);
    this._raf = requestAnimationFrame(this._loop);
  }

  /* Fase Equipo: giros aleatorios entre las tomas de cada persona */
  _girar(now, dt) {
    const enEquipo = this.pv >= FASES.equipo;
    this.estado.forEach((st, i) => {
      if (st.giro < 1) st.giro = this.reducido ? 1 : Math.min(1, st.giro + dt / 650);
      // fade in / fade out del borde de hover (200 ms)
      const meta = this.hover === i && enEquipo ? 1 : 0;
      if (st.borde !== meta) {
        st.borde = this.reducido ? meta : clamp(st.borde + Math.sign(meta - st.borde) * (dt / 200));
      }
      if (!enEquipo) return;
      st.proximo -= dt;
      const per = this.personas[i];
      if (st.proximo <= 0 && per.poses.length > 1 && this.hover !== i) {
        const opciones = per.poses.filter((x) => x !== st.pose);
        st.prev = st.pose;
        st.pose = opciones[Math.floor(Math.random() * opciones.length)];
        st.giro = this.reducido ? 1 : 0;
        st.proximo = 2000 + Math.random() * 5000;
      }
    });
  }

  /* ---------------- dibujo ---------------- */
  _retrato(ctx, per, pose, x, y, w, h, radio) {
    const img = this.eq.sprites[pose] || this.eq.sprites[per.poses[0]];
    const { w: cw, h: ch } = this.eq.celda;
    const sx = (per.celda % this.eq.cols) * cw;
    const sy = Math.floor(per.celda / this.eq.cols) * ch;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radio);
    ctx.clip();
    ctx.drawImage(img, sx, sy, cw, ch, x, y, w, h);
    ctx.restore();
  }

  _pintar(now) {
    const { W, H, dpr } = this;
    if (!W) return;
    const p = this.pv;
    const t = (now - this.t0) / 1000;
    const principal = this.ctx;
    principal.setTransform(dpr, 0, 0, dpr, 0, 0);
    principal.clearRect(0, 0, W, H);

    const [e0, e1] = FASES.ensamble;
    const [g0, g1] = FASES.grilla;
    const velo = rango(p, e0 + 0.12, e1) * (1 - rango(p, g0, g0 + 0.08));
    const desvanecer = rango(p, g0, g0 + 0.14);
    const iso = this.isoRect;
    const s = this.piezaIso;

    // Borde suave: entra junto con el isotipo nítido (que cubre el interior
    // erosionado) y dura hasta que las piezas se desvanecen; el mosaico se
    // pinta en una capa recortada con la máscara
    const i0 = FASES.isotipo[0];
    const borde = p < g0 + 0.14 ? rango(p, i0 - 0.02, i0 + 0.05) : 0;
    const capa = borde > 0.001 ? this.capaCtx : null;
    if (capa) {
      capa.setTransform(1, 0, 0, 1, 0, 0);
      capa.clearRect(0, 0, this.capa.width, this.capa.height);
      capa.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const encima = []; // piezas que ya viajan a la grilla: sin recorte

    for (const pz of this.piezas) {
      const per = this.personas[pz.quien];
      // posición dispersa (flota)
      const flota = this.reducido ? 0 : 1;
      const dX = -0.08 * W + pz.dx * W * 1.16 + Math.sin(t * pz.vel + pz.fase) * 18 * flota;
      const dY = -0.06 * H + pz.dy * H * 1.12 + Math.cos(t * pz.vel * 0.8 + pz.fase) * 14 * flota;
      const dS = this.tamDisperso * pz.ds;
      // posición en el isotipo
      const iX = iso.x + pz.celda.u * iso.w - s / 2;
      const iY = iso.y + pz.celda.v * iso.h - (s * ASPECTO) / 2;
      // avance individual del ensamble
      const k = easeInOut(rango(p, e0 + pz.demora * (e1 - e0) * 0.6, e0 + (pz.demora * 0.6 + 0.4) * (e1 - e0)));
      let x = lerp(dX, iX, k), y = lerp(dY, iY, k), w = lerp(dS, s, k), rot = pz.rot * (1 - k);
      let alfa = lerp(0.55 + pz.ds * 0.3, 1, k);
      let pose = pz.pose;
      let radio = lerp(8, Math.max(2, s * 0.08), k);

      let viajando = false; // pieza de grilla que ya salió del isotipo
      if (pz.grilla) {
        const i = pz.quien;
        const destino = this.grilla[i];
        const d = (i / Math.max(1, this.personas.length - 1)) * 0.35;
        const kg = easeInOut(rango(p, g0 + d * (g1 - g0), g0 + (d + 0.65) * (g1 - g0)));
        if (kg > 0) {
          viajando = true;
          x = lerp(x, destino.x, kg); y = lerp(y, destino.y, kg); w = lerp(w, destino.w, kg);
          radio = lerp(radio, destino.w * 0.08, kg);
          if (kg > 0.5) pose = this.estado[i].pose;
        }
      } else {
        alfa *= 1 - desvanecer;
        w *= 1 - desvanecer * 0.4;
        if (alfa <= 0.01) continue;
      }
      const h = w * ASPECTO;

      // giro en fase Equipo: se aplasta en X y cambia de toma a mitad de camino
      let escalaX = 1;
      if (pz.grilla && p >= FASES.equipo - 0.02) {
        const st = this.estado[pz.quien];
        if (st.giro < 1) {
          escalaX = Math.abs(Math.cos(st.giro * Math.PI));
          if (st.giro < 0.5 && st.prev) pose = st.prev;
        }
      }
      // borde de hover: siempre presente, transparente salvo en hover; sin zoom
      // para que el retrato no cambie de tamaño
      const bordeA = pz.grilla ? easeInOut(this.estado[pz.quien].borde) : 0;
      const zoom = 1;
      const cx = x + w / 2, cy = y + h / 2;
      const ww = w * escalaX * zoom, hh = h * zoom;

      const dibujar = (ctx) => {
        ctx.save();
        ctx.globalAlpha = alfa;
        if (rot) {
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.translate(-cx, -cy);
        }
        this._retrato(ctx, per, pose, cx - ww / 2, cy - hh / 2, ww, hh, radio);

        // velos de marca sobre el mosaico
        if (velo > 0 && !(pz.grilla && p > g0 + 0.05)) {
          ctx.beginPath();
          ctx.roundRect(cx - ww / 2, cy - hh / 2, ww, hh, radio);
          if (pz.celda.sonrisa) {
            const m = clamp((pz.celda.gx - 0.1) / 0.8);
            const [r, g, b] = COLORES.violeta.map((v, j) => Math.round(lerp(v, COLORES.cielo[j], m)));
            ctx.fillStyle = `rgba(${r},${g},${b},${0.62 * velo})`;
          } else {
            ctx.fillStyle = `rgba(248,248,248,${0.5 * velo})`;
          }
          ctx.fill();
        }
        if (pz.grilla && p >= FASES.equipo) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = `rgba(${COLORES.cielo.join(',')},${bordeA})`;
          ctx.beginPath();
          ctx.roundRect(cx - ww / 2, cy - hh / 2, ww, hh, radio);
          ctx.stroke();
        }
        ctx.restore();
      };

      if (!capa) dibujar(principal);
      else if (viajando) encima.push(dibujar);
      else dibujar(capa);
    }

    if (capa) {
      // máscara = (1 − borde) en todo el lienzo + borde × silueta suavizada
      const m = this.recorteCtx;
      const { width: cw, height: ch } = this.recorte;
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.globalCompositeOperation = 'source-over';
      m.globalAlpha = 1;
      m.clearRect(0, 0, cw, ch);
      if (borde < 1) {
        m.fillStyle = `rgba(0,0,0,${1 - borde})`;
        m.fillRect(0, 0, cw, ch);
      }
      m.setTransform(dpr, 0, 0, dpr, 0, 0);
      m.globalCompositeOperation = 'lighter';
      m.globalAlpha = borde;
      const { img, pad } = this.mascara;
      m.drawImage(img, iso.x - pad, iso.y - pad, iso.w + pad * 2, iso.h + pad * 2);
      m.globalCompositeOperation = 'source-over';
      m.globalAlpha = 1;

      capa.setTransform(1, 0, 0, 1, 0, 0);
      capa.globalCompositeOperation = 'destination-in';
      capa.drawImage(this.recorte, 0, 0);
      capa.globalCompositeOperation = 'source-over';
      principal.setTransform(1, 0, 0, 1, 0, 0);
      principal.drawImage(this.capa, 0, 0);
      principal.setTransform(dpr, 0, 0, dpr, 0, 0);
      encima.forEach((fn) => fn(principal));
    }

    // isotipo nítido
    const i1 = FASES.isotipo[1];
    const nitido = rango(p, i0, i0 + 0.05) * (1 - rango(p, i1 - 0.02, g0 + 0.06));
    if (nitido > 0) {
      principal.save();
      principal.globalAlpha = nitido * 0.86;
      principal.shadowColor = 'rgba(3,12,67,.55)';
      principal.shadowBlur = 40;
      principal.drawImage(this.iso, iso.x, iso.y, iso.w, iso.h);
      principal.restore();
    }
  }

  /* ---------------- interacción ---------------- */
  _indice(ev) {
    if (this.pv < FASES.equipo) return null;
    const r = this.cv.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    const i = this.grilla.findIndex((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
    return i < 0 ? null : i;
  }

  rectDe(i) {
    const r = this.cv.getBoundingClientRect();
    const c = this.grilla[i];
    return { left: r.left + c.x, top: r.top + c.y, width: c.w, height: c.h };
  }

  _eventos() {
    const mover = (ev) => {
      const i = this._indice(ev);
      if (i !== this.hover) {
        this.hover = i;
        this.cv.style.cursor = i == null ? '' : 'pointer';
        this.onHover?.(i == null ? null : this.personas[i]);
        if (!this.activo) this._pintar(performance.now());
      }
    };
    const salir = () => { if (this.hover != null) { this.hover = null; this.cv.style.cursor = ''; this.onHover?.(null); } };
    const clic = (ev) => {
      const i = this._indice(ev);
      if (i != null) this.onSelect?.(this.personas[i], this.rectDe(i));
    };
    this.cv.addEventListener('pointermove', mover);
    this.cv.addEventListener('pointerleave', salir);
    this.cv.addEventListener('click', clic);
    this._quitarEventos = () => {
      this.cv.removeEventListener('pointermove', mover);
      this.cv.removeEventListener('pointerleave', salir);
      this.cv.removeEventListener('click', clic);
    };
  }
}

/* =========================================================================
   FICHA INDIVIDUAL (diálogo que crece desde el retrato)
   Marcado esperado: #ficha > #ficha-card con #ficha-img, #ficha-area,
   #ficha-nombre, #ficha-cargo, #ficha-correo, #ficha-frase y #ficha-cerrar
   ========================================================================= */
export function crearFicha(equipo, textos = {}) {
  const $ = (id) => document.getElementById(id);
  const raiz = $('ficha'), card = $('ficha-card');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let previo = null, abierta = false;

  const enfocables = () => [...card.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')];

  function teclado(e) {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
    if (e.key === 'Tab') {
      const f = enfocables();
      if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  }

  function abrir(persona, rect) {
    previo = document.activeElement;
    if (persona.medioAvif) $('ficha-avif').srcset = persona.medioAvif;
    else $('ficha-avif').removeAttribute('srcset');
    $('ficha-img').src = persona.medio;
    $('ficha-img').alt = `Retrato de ${persona.nombre}`;
    $('ficha-area').textContent = equipo.areasPorClave[persona.area] ?? '';
    $('ficha-nombre').textContent = persona.nombre;
    $('ficha-cargo').textContent = persona.cargo || textos.sinCargo || '';
    $('ficha-cargo').hidden = !$('ficha-cargo').textContent;
    const correo = $('ficha-correo');
    correo.textContent = persona.correo || '';
    if (persona.correo) correo.href = `mailto:${persona.correo}`; else correo.removeAttribute('href');
    correo.hidden = !persona.correo;
    $('ficha-frase').textContent = persona.frase || '';
    $('ficha-frase').hidden = !persona.frase;
    raiz.hidden = false;
    abierta = true;
    document.documentElement.classList.add('ficha-abierta');
    document.addEventListener('keydown', teclado);
    $('ficha-cerrar').focus({ preventScroll: true });

    if (!reducido) {
      raiz.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
      if (rect) {
        const r = card.getBoundingClientRect();
        const sx = rect.width / r.width, sy = rect.height / r.height;
        const dx = rect.left + rect.width / 2 - (r.left + r.width / 2);
        const dy = rect.top + rect.height / 2 - (r.top + r.height / 2);
        card.animate(
          [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.4, borderRadius: '8px' },
           { transform: 'none', opacity: 1, borderRadius: '24px' }],
          { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' },
        );
        // La tarjeta se escala distinto en ancho y alto y estiraría el botón circular:
        // aparece con un fundido cuando la tarjeta ya casi tiene su tamaño final
        $('ficha-cerrar').animate(
          [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }],
          { duration: 520 },
        );
      }
    }
  }

  function cerrar() {
    if (!abierta) return;
    abierta = false;
    document.removeEventListener('keydown', teclado);
    let hecho = false;
    const fin = () => {
      if (hecho) return;
      hecho = true;
      raiz.hidden = true;
      document.documentElement.classList.remove('ficha-abierta');
      if (previo && document.contains(previo)) previo.focus({ preventScroll: true });
    };
    if (reducido) return fin();
    card.getAnimations().forEach((a) => a.cancel());
    raiz.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in' }).onfinish = fin;
    setTimeout(fin, 260); // por si la pestaña está en segundo plano y la animación no avanza
  }

  $('ficha-cerrar').addEventListener('click', cerrar);
  raiz.addEventListener('click', (e) => { if (!card.contains(e.target)) cerrar(); });
  return { abrir, cerrar };
}

/** Lista HTML del equipo para lectores de pantalla y teclado (abre la misma ficha) */
export function listaAccesible(contenedor, equipo, ficha) {
  const ul = document.createElement('ul');
  for (const per of equipo.personas) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    const area = equipo.areasPorClave[per.area];
    b.textContent = [per.nombre, per.cargo, area].filter(Boolean).join(' · ');
    b.addEventListener('click', () => ficha.abrir(per, b.getBoundingClientRect()));
    li.append(b);
    ul.append(li);
  }
  contenedor.append(ul);
}
