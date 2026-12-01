/* ======================================================================
   2 · COLISIONES (AABB)                                (js/nucleo/colisiones.js)
   ----------------------------------------------------------------------
   QUÉ HACE   Todo es una caja alineada a los ejes (AABB = axis-aligned bounding box).
              Aquí está el movimiento del jugador y el empuje de las cajas móviles.
   CLAVE      El movimiento se resuelve por separado en X y luego en Y: así el jugador
              se desliza por las paredes en vez de quedarse pegado.
   FORMAS     Las paredes y cajas normales son rectángulos (type 'box') y usan el camino rápido AABB.
              Las «formas libres» (type 'poly', las que dibujas en el editor) pueden ser CÓNCAVAS (corazón, L, estrella…):
              su contorno `pts` se usa para dibujar, sombras y clics, y para chocar se trocean en piezas convexas
              `parts` (listas de índices de `pts`) y SAT se aplica pieza por pieza.
   SAT        Separating Axis Theorem: dos polígonos convexos NO chocan si existe un eje (la normal de alguno de sus lados)
              sobre el que sus sombras proyectadas no se tocan. Si chocan, el eje con MENOS solape es la salida más corta (MTV).
   ROTOR      El rotor (js/nucleo/rotor.js) es un rectángulo GIRADO (OBB): también usa SAT y resolverRotor() decide cuánto gira al empujarlo.
   FUNCIONES  inPoly · aabbOf · overlap · clampPlayer · esPoly · satMTV · mtvFormas · descomponerConvexo · puntoEnForma · moverCaja · moverJugador · movePlayer
   ====================================================================== */

// ¿El punto p cae dentro del polígono pts? (algoritmo del rayo par/impar). Lo usa el editor para saber en qué forma haces clic.
function inPoly(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

// Caja delimitadora de una forma: { x0, y0 } = esquina superior izquierda, { x1, y1 } = inferior derecha.
function aabbOf(s) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of s.pts) {
    if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1 };
}
// ¿Se solapan el jugador p ({x,y,w,h}) y la caja b ({x0,y0,x1,y1})? Se usa para paredes, botones y puerta.
const overlap = (p, b) => p.x < b.x1 && p.x + p.w > b.x0 && p.y < b.y1 && p.y + p.h > b.y0;
// Mantiene al jugador dentro de la pantalla.
const clampPlayer = () => {
  player.x = Math.max(0, Math.min(W - player.w, player.x));
  player.y = Math.max(0, Math.min(H - player.h, player.y));
};

/* ---------- SAT (Separating Axis Theorem) para las formas libres ---------- */
// ¿Es una forma libre (polígono convexo dibujado por el jugador)? Las demás son rectángulos.
const esPoly = s => s.type === 'poly';
// Las 4 esquinas del jugador como polígono.
const playerPts = () => [{ x: player.x, y: player.y }, { x: player.x + player.w, y: player.y },
                         { x: player.x + player.w, y: player.y + player.h }, { x: player.x, y: player.y + player.h }];
// Proyecta un polígono sobre un eje (ax, ay unitario): devuelve [mínimo, máximo] de su «sombra».
function proyectar(pts, ax, ay) {
  let lo = Infinity, hi = -Infinity;
  for (const p of pts) { const d = p.x * ax + p.y * ay; if (d < lo) lo = d; if (d > hi) hi = d; }
  return [lo, hi];
}
// SAT entre dos polígonos convexos A y B (listas de {x,y}).
// Devuelve null si NO chocan; si chocan, { nx, ny, depth } = la dirección (unitaria) y la distancia mínima
// para SACAR a A de B: basta mover A (nx·depth, ny·depth).
function satMTV(A, B) {
  let mejor = Infinity, bx = 0, by = 0;
  for (const poly of [A, B]) {                       // los ejes a probar son las normales de los lados de ambos polígonos
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      let ax = q.y - p.y, ay = p.x - q.x;            // normal del lado p→q
      const len = Math.hypot(ax, ay);
      if (len < 1e-9) continue;
      ax /= len; ay /= len;
      const [a0, a1] = proyectar(A, ax, ay), [b0, b1] = proyectar(B, ax, ay);
      const solape = Math.min(a1, b1) - Math.max(a0, b0);
      if (solape <= 1e-6) return null;               // hay un eje que los separa → no chocan
      if (solape < mejor) {
        mejor = solape;
        const sentido = (a0 + a1) / 2 < (b0 + b1) / 2 ? -1 : 1;   // que el eje apunte de B hacia A
        bx = ax * sentido; by = ay * sentido;
      }
    }
  }
  return { nx: bx, ny: by, depth: mejor };
}

/* ---------- Trocear una forma cóncava en piezas convexas ---------- */
// Área con signo de un polígono (positiva si va en sentido antihorario en ejes matemáticos).
function areaFirmada(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; }
  return a / 2;
}
// Casco convexo (monotone chain) de una lista de puntos {x,y,i}. Se usa solo como plan B si el troceado falla.
function cascoConvexo(puntos) {
  const p = [...puntos].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cruz = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const abajo = [], arriba = [];
  for (const q of p) { while (abajo.length >= 2 && cruz(abajo[abajo.length - 2], abajo[abajo.length - 1], q) <= 0) abajo.pop(); abajo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (arriba.length >= 2 && cruz(arriba[arriba.length - 2], arriba[arriba.length - 1], q) <= 0) arriba.pop(); arriba.push(q); }
  abajo.pop(); arriba.pop();
  return abajo.concat(arriba);
}
// 1) Triangulación por «recorte de orejas» de un polígono SIMPLE (sin cruces). Devuelve [[i,j,k], …] (índices de pts) o null.
function triangular(pts) {
  const idx = pts.map((_, i) => i);
  if (areaFirmada(pts) < 0) idx.reverse();                // siempre antihorario
  const tris = [];
  const cruz = (A, B, C) => (B.x - A.x) * (C.y - B.y) - (B.y - A.y) * (C.x - B.x);
  const dentro = (P, A, B, C) => cruz(A, B, P) >= -1e-9 && cruz(B, C, P) >= -1e-9 && cruz(C, A, P) >= -1e-9;
  let guarda = 0;
  while (idx.length > 3 && guarda++ < 2000) {
    const n = idx.length;
    let hecho = false;
    for (let a = 0; a < n && !hecho; a++) {
      const ia = idx[(a + n - 1) % n], ib = idx[a], ic = idx[(a + 1) % n];
      const A = pts[ia], B = pts[ib], C = pts[ic];
      if (cruz(A, B, C) <= 1e-9) continue;                // vértice entrante (o recto): no es una oreja
      if (idx.some(j => j !== ia && j !== ib && j !== ic && dentro(pts[j], A, B, C))) continue;   // hay otro vértice dentro: no vale
      tris.push([ia, ib, ic]); idx.splice(a, 1); hecho = true;
    }
    if (!hecho) {                                          // sin orejas: quita un vértice alineado si lo hay; si no, falla
      const k = idx.findIndex((ib, a) => Math.abs(cruz(pts[idx[(a + idx.length - 1) % idx.length]], pts[ib], pts[idx[(a + 1) % idx.length]])) <= 1e-9);
      if (k < 0) return null;
      idx.splice(k, 1);
    }
  }
  if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
  return tris;
}
// 2) Hertel-Mehlhorn: va pegando triángulos vecinos mientras la pieza resultante siga siendo convexa (menos piezas = menos fantasmas).
function unirPiezas(P, Q) {                               // si P y Q comparten un lado, devuelve la pieza unida; si no, null
  for (let a = 0; a < P.length; a++) {
    const u = P[a], v = P[(a + 1) % P.length], b = Q.indexOf(v);
    if (b < 0 || Q[(b + 1) % Q.length] !== u) continue;
    const m = [];
    for (let k = 1; k <= P.length; k++) m.push(P[(a + k) % P.length]);     // de v hasta u
    for (let k = 2; k < Q.length; k++) m.push(Q[(b + k) % Q.length]);      // el resto de Q
    return m;
  }
  return null;
}
const esConvexa = (idx, pts) => idx.every((_, i) => {
  const A = pts[idx[i]], B = pts[idx[(i + 1) % idx.length]], C = pts[idx[(i + 2) % idx.length]];
  return (B.x - A.x) * (C.y - B.y) - (B.y - A.y) * (C.x - B.x) >= -1e-7;
});
// Devuelve las piezas convexas de un contorno como listas de índices de `pts`. Si algo falla, usa su casco convexo (una sola pieza).
function descomponerConvexo(pts) {
  const tris = pts.length >= 3 ? triangular(pts) : null;
  if (!tris || !tris.length) return [cascoConvexo(pts.map((p, i) => ({ x: p.x, y: p.y, i }))).map(p => p.i)];
  let piezas = tris, cambio = true;
  while (cambio) {
    cambio = false;
    for (let i = 0; i < piezas.length && !cambio; i++) for (let j = i + 1; j < piezas.length && !cambio; j++) {
      const m = unirPiezas(piezas[i], piezas[j]);
      if (m && esConvexa(m, pts)) { piezas = piezas.filter((_, k) => k !== i && k !== j).concat([m]); cambio = true; }
    }
  }
  return piezas;
}
// Las piezas convexas de una forma como listas de puntos: rectángulo → él mismo · forma libre → sus `parts`.
const partes = s => esPoly(s) && s.parts ? s.parts.map(ix => ix.map(i => s.pts[i])) : [s.pts];
// SAT entre dos formas cualesquiera (a, b = { pts, parts? }): el MTV más profundo entre todas sus parejas de piezas, o null.
function mtvFormas(a, b) {
  let mejor = null;
  for (const A of partes(a)) for (const B of partes(b)) {
    const m = satMTV(A, B);
    if (m && (!mejor || m.depth > mejor.depth)) mejor = m;
  }
  return mejor;
}
// ¿El punto (x, y) está dentro de la forma s? (rectángulo: borde incluido · forma libre: polígono)
const puntoEnForma = (x, y, s) => {
  if (esPoly(s) || esRotor(s)) return inPoly({ x, y }, s.pts);   // forma libre o rotor (rectángulo girado): polígono
  const c = aabbOf(s);
  return x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1;
};
// Traslada todos los puntos de una forma.
const trasladar = (s, dx, dy) => { for (const p of s.pts) { p.x += dx; p.y += dy; } };

// Mueve una caja móvil (dx, dy) píxeles. La frenan los bordes de la pantalla y cualquier otra forma:
// si choca, se queda pegada a ella. Se llama cuando el jugador empuja.
// Rectángulo contra rectángulo: se pega al lado por el que llegó. Si interviene una forma libre: SAT la saca por el camino más corto.
function moverCaja(c, dx, dy) {
  const b = aabbOf(c), w = b.x1 - b.x0, h = b.y1 - b.y0;
  const limitar = () => {
    x = Math.max(0, Math.min(W - w, x)); y = Math.max(0, Math.min(H - h, y));
  };
  let x = b.x0 + dx, y = b.y0 + dy;
  limitar();
  for (const s of shapes) {
    if (s === c) continue;
    const o = aabbOf(s);
    if (!(x < o.x1 && x + w > o.x0 && y < o.y1 && y + h > o.y0)) continue;       // ni las cajas envolventes se tocan
    if (!esSAT(c) && !esSAT(s)) {
      if (dx > 0) x = o.x0 - w; else if (dx < 0) x = o.x1;
      if (dy > 0) y = o.y0 - h; else if (dy < 0) y = o.y1;
    } else {
      const fantasma = { type: c.type, parts: c.parts, pts: c.pts.map(p => ({ x: p.x + x - b.x0, y: p.y + y - b.y0 })) };   // c ya movida a (x, y)
      const m = mtvFormas(fantasma, s);
      if (m) { x += m.nx * m.depth; y += m.ny * m.depth; }
    }
  }
  limitar();
  trasladar(c, x - b.x0, y - b.y0);
}

// Saca al jugador de una forma libre pieza a pieza (SAT). Repite unas pocas veces por si toca varias piezas a la vez.
function expulsarDePoly(s) {
  for (let it = 0; it < 4; it++) {
    const m = mtvFormas({ pts: playerPts() }, s);
    if (!m) return;
    player.x += m.nx * m.depth; player.y += m.ny * m.depth;
  }
}
// Jugador contra una forma libre. Si es empujable, la mueve en sentido contrario a la salida del jugador;
// lo que no ceda lo absorbe el jugador, que sale por el camino más corto y por eso se DESLIZA por los lados inclinados.
function resolverPoly(s) {
  const m = mtvFormas({ pts: playerPts() }, s);
  if (!m) return;
  if (s.movable) moverCaja(s, -m.nx * m.depth, -m.ny * m.depth);
  expulsarDePoly(s);
}

// Mueve al jugador (mx, my) en UN solo eje (uno de los dos debe ser 0).
// Pared fija: lo frena. Caja móvil: la empuja tanta distancia como se hundió; si la caja no cede, lo frena a él.
function moverJugador(mx, my) {
  if (!mx && !my) return;
  player.x += mx; player.y += my;
  for (const s of shapes) {
    let b = aabbOf(s);
    if (!overlap(player, b)) continue;
    if (esPoly(s)) { resolverPoly(s); continue; }      // forma libre → SAT
    if (esRotor(s)) { resolverRotor(s, mx, my); continue; }   // rotor (OBB) → SAT + giro (nucleo/rotor.js)
    if (s.movable) {
      const pen = mx > 0 ? player.x + player.w - b.x0 : mx < 0 ? b.x1 - player.x
                : my > 0 ? player.y + player.h - b.y0 : b.y1 - player.y;   // cuánto se hundió en la caja
      moverCaja(s, mx > 0 ? pen : mx < 0 ? -pen : 0, my > 0 ? pen : my < 0 ? -pen : 0);
      b = aabbOf(s);
      if (!overlap(player, b)) continue;          // la caja cedió
    }
    if (mx > 0) player.x = b.x0 - player.w; else if (mx < 0) player.x = b.x1;   // la caja no cede: el jugador se frena
    if (my > 0) player.y = b.y0 - player.h; else if (my < 0) player.y = b.y1;
  }
}

// Movimiento del jugador cada frame: lee el teclado (WASD / flechas), normaliza la diagonal y avanza velocidad × dt.
// Si una luz roja/amarilla lo está empujando (efectos.retro > 0), ignora el teclado y se mueve solo,
// alejándose de la luz y frenando poco a poco. Al final expulsa al jugador de cualquier forma que le haya caído encima.
function movePlayer(dt) {
  const ant = { x: player.x, y: player.y };   // posición al empezar el frame: el rotor la usa si no puede sacar al jugador con seguridad
  let dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let dy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }

  // Hacia dónde mira: gira de golpe hacia donde avanza, en pasos de 45° (8 direcciones):
  // 0 arriba · 1 arriba-der. · 2 derecha · 3 abajo-der. · 4 abajo · 5 abajo-izq. · 6 izquierda · 7 arriba-izq.
  // Si lo empuja una luz (efectos.retro) no cambia: esto se calcula antes, solo con el teclado.
  if (dx || dy) player.mira = (Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) + 8) % 8;

  // Velocidad normal; solo cambia si una luz roja/amarilla te está empujando (juego/mecanicas.js)
  let vel = player.speed;
  if (efectos.retro > 0) {                                           // luz roja/amarilla: pierde el control
    dx = efectos.dx; dy = efectos.dy;                                // se mueve solo, alejándose de la luz
    vel = VEL_RETRO * (efectos.retro / TIEMPO_RETRO);                // y va frenando poco a poco
  }

  moverJugador(dx * vel * dt, 0);      // eje X y eje Y por separado
  moverJugador(0, dy * vel * dt);
  clampPlayer();

  // Si un objeto cae sobre el jugador, lo expulsa por el lado más corto
  for (const s of shapes) {
    const b = aabbOf(s);
    if (!overlap(player, b)) continue;
    if (esRotor(s)) { expulsarDeRotor(s, ant.x, ant.y); continue; }   // rotor: expulsión acotada (nucleo/rotor.js)
    if (esSAT(s)) { expulsarDePoly(s); continue; }       // forma libre
    const l = player.x + player.w - b.x0, r = b.x1 - player.x;
    const t = player.y + player.h - b.y0, u = b.y1 - player.y;
    const m = Math.min(l, r, t, u);
    if (m === l) player.x -= l; else if (m === r) player.x += r;
    else if (m === t) player.y -= t; else player.y += u;
  }
  clampPlayer();
}
