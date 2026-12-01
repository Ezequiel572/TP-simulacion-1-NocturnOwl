/* ======================================================================
   2b · ROTOR (rectángulo giratorio, colisión OBB)       (js/nucleo/rotor.js)
   ----------------------------------------------------------------------
   QUÉ ES     Un rectángulo clavado por su CENTRO (el eje). No se desplaza: al empujarlo con el jugador GIRA
              sobre su eje hacia el lado donde ejerces el empuje, como una hélice o una puerta giratoria.
   OBB        Oriented Bounding Box = caja orientada: un rectángulo que puede estar girado. Ya no es una caja
              alineada a los ejes (AABB), así que para chocar usa SAT (el mismo de las formas libres) con sus 4 esquinas.
   DATOS      { type:'rotor', movable:false, skin:null, cx, cy, w, h, ang, angHome, pts }
                cx, cy  = el eje (centro, fijo)      w, h = largo y ancho (sin girar)
                ang     = ángulo actual en radianes   angHome = ángulo inicial (al que vuelve con R)
                pts     = las 4 esquinas YA giradas (se recalculan con ptsRotor). Sombras y luces las leen tal cual.
   GIRO       Si el jugador empuja en el punto de contacto C con un avance d, el giro es el que acompaña a ese punto:
                  dθ = (r × d) / |r|²        con r = C − eje        (r × d = rx·dy − ry·dx)
              · empujar lejos del eje (en la punta) gira rápido · empujar de frente al eje no gira nada.
   BLOQUEO    El giro se aplica solo si el rectángulo, en su nueva posición, NO choca con ninguna pared ni caja,
              no se sale de la pantalla y no deja al jugador aplastado. Si choca, prueba con medio giro, un cuarto…
              y si ni así cabe, se queda quieto (los bloques de por medio detienen el empuje).
   LUCES      No frena a las luces: pasa por encima. Si cubre el centro de una luz la TAPA (igual que una caja móvil),
              y mientras tanto proyecta sombra como una pared (juego/mecanicas.js lo usa con puntoEnForma).
   FUNCIONES  esRotor · esSAT · puntosRotor · ptsRotor · makeRotor · rotorDesdeBounds · resolverRotor
   ====================================================================== */

// ---------- Valores que puedes cambiar para ajustar la sensación ----------
const ROTOR_LARGO_DEF = 192;    // largo por defecto al colocarlo (px) · 192 = 8 casillas
const ROTOR_ANCHO_DEF = 48;     // ancho por defecto (px) · 48 = 2 casillas, como las paredes
const ROTOR_RADIO_MIN = 60;     // «palanca mínima» (px): evita que gire locamente si empujas muy cerca del eje (menos = más nervioso)
const ROTOR_FUERZA    = 1;      // 1 = el punto empujado acompaña al jugador · 0.5 = gira a la mitad (más «pesado»)
const ROTOR_TOLERANCIA = 0.05;  // solape (px) que se perdona al probar si cabe: evita que se quede pegado por redondeos
const ROTOR_MAX_EXPULSION = 40; // máx. px que el rotor puede apartar al jugador de golpe. Más allá, el rotor NO gira y actúa como pared (evita el «teletransporte»)

// ¿Es un rotor? · esSAT = ¿necesita colisión SAT (forma libre o rotor) en vez de la caja rápida AABB?
const esRotor = s => s.type === 'rotor';
const esSAT = s => esPoly(s) || esRotor(s);

// Las 4 esquinas de un rectángulo w×h centrado en (cx, cy) y girado `ang` radianes.
function puntosRotor(cx, cy, w, h, ang) {
  const c = Math.cos(ang), n = Math.sin(ang), hw = w / 2, hh = h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => ({ x: cx + x * c - y * n, y: cy + x * n + y * c }));
}
// Recalcula `pts` de un rotor con su ángulo actual.
function ptsRotor(s) { s.pts = puntosRotor(s.cx, s.cy, s.w, s.h, s.ang); }

// Fábrica: rotor centrado en (cx, cy). angGrados = ángulo inicial (0 = tumbado, 90 = de pie).
function makeRotor(cx, cy, w = ROTOR_LARGO_DEF, h = ROTOR_ANCHO_DEF, angGrados = 0) {
  const ang = angGrados * Math.PI / 180;
  const s = { type: 'rotor', movable: false, skin: null, cx, cy, w, h, ang, angHome: ang };
  ptsRotor(s);
  return s;
}

// Editor: ajusta el rotor para que su caja envolvente sea x0..x1, y0..y1 (tiradores y campos Ancho/Alto).
// Si está de pie (cerca de 90°) el largo va en vertical; si está tumbado, en horizontal.
function rotorDesdeBounds(s, x0, y0, x1, y1) {
  const bw = x1 - x0, bh = y1 - y0, deP = Math.sin(s.angHome) ** 2 > 0.5;
  s.cx = (x0 + x1) / 2; s.cy = (y0 + y1) / 2;
  s.w = deP ? bh : bw; s.h = deP ? bw : bh;
  s.ang = s.angHome; ptsRotor(s);
}

/* ---------- Punto de contacto: el centro de la zona donde jugador y rotor se pisan ---------- */
// Recorta el polígono `poly` dejando solo la parte con nx·x + ny·y ≤ d (Sutherland-Hodgman, un lado).
function recortarSemiplano(poly, nx, ny, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = nx * a.x + ny * a.y - d, db = nx * b.x + ny * b.y - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  return out;
}
// Centro de la zona solapada entre el jugador (rectángulo) y el rotor. Si no se pisan, el centro del jugador.
function contactoRotor(s) {
  let p = s.pts;
  p = recortarSemiplano(p, -1, 0, -player.x);                 // x ≥ player.x
  p = recortarSemiplano(p, 1, 0, player.x + player.w);        // x ≤ player.x + w
  p = recortarSemiplano(p, 0, -1, -player.y);                 // y ≥ player.y
  p = recortarSemiplano(p, 0, 1, player.y + player.h);        // y ≤ player.y + h
  if (!p.length) return { x: player.x + player.w / 2, y: player.y + player.h / 2 };
  return { x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length };
}

/* ---------- ¿Cabe el rotor con este ángulo? ---------- */
// Un rectángulo (lista de {x,y}) choca con alguna forma (que no sea `salvo`)? Se perdona un solape mínimo.
function chocaConFormas(pts, salvo) {
  for (const o of shapes) {
    if (o === salvo) continue;
    const m = mtvFormas({ pts }, o);
    if (m && m.depth > ROTOR_TOLERANCIA) return true;
  }
  return false;
}
// ¿Todos los puntos están dentro de la pantalla?
const dentroPantalla = pts => pts.every(p => p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H);
// ¿Puede el rotor `s` tener el ángulo `ang`? No debe chocar con paredes ni cajas, ni salirse de la pantalla,
// ni dejar al jugador sin salida (se simula cómo lo expulsaría el rotor y se mira que ahí no haya nada).
function puedeGirar(s, ang) {
  const nuevo = puntosRotor(s.cx, s.cy, s.w, s.h, ang);
  if (!dentroPantalla(nuevo) || chocaConFormas(nuevo, s)) return false;
  let x = player.x, y = player.y;                              // jugador hipotético, expulsado por el rotor ya girado
  for (let it = 0; it < 4; it++) {
    const m = satMTV([{ x, y }, { x: x + player.w, y }, { x: x + player.w, y: y + player.h }, { x, y: y + player.h }], nuevo);
    if (!m) break;
    x += m.nx * m.depth; y += m.ny * m.depth;
  }
  if (Math.hypot(x - player.x, y - player.y) > ROTOR_MAX_EXPULSION) return false;   // lo mandaría demasiado lejos (p. ej. al otro lado de una pared): no gira
  const sitio = [{ x, y }, { x: x + player.w, y }, { x: x + player.w, y: y + player.h }, { x, y: y + player.h }];
  return dentroPantalla(sitio) && !chocaConFormas(sitio, s);
}
// Gira el rotor `dth` radianes si cabe; si no, prueba con la mitad, un cuarto… (se arrima hasta tocar). Devuelve si giró algo.
function girarRotor(s, dth) {
  for (let k = 0; k < 6; k++) {
    if (puedeGirar(s, s.ang + dth)) { s.ang += dth; ptsRotor(s); return true; }
    dth /= 2;
  }
  return false;
}

/* ---------- Jugador contra rotor (lo llama moverJugador en colisiones.js) ---------- */
// Saca al jugador del rotor `s` (SAT) pero con seguridad: si la salida lo manda más lejos de ROTOR_MAX_EXPULSION,
// lo deja fuera de pantalla o dentro de otra forma (p. ej. al otro lado de una pared), deshace el movimiento y lo
// devuelve a (ox, oy), la última posición válida. Así el rotor atascado se comporta como una pared en vez de «teletransportar».
function expulsarDeRotor(s, ox, oy) {
  const x0 = player.x, y0 = player.y;
  expulsarDePoly(s);
  const lejos = Math.hypot(player.x - x0, player.y - y0) > ROTOR_MAX_EXPULSION;
  if (lejos || !dentroPantalla(playerPts()) || chocaConFormas(playerPts(), s)) { player.x = ox; player.y = oy; }
}
// El jugador acaba de avanzar (mx, my) y solapa con el rotor s:
//   1) calcula el giro que provoca su empuje y lo intenta aplicar (si algo estorba, el rotor no se mueve);
//   2) saca al jugador del rotor por el camino más corto (SAT), así se desliza por los lados inclinados.
function resolverRotor(s, mx, my) {
  if (!mtvFormas({ pts: playerPts() }, s)) return;
  const C = contactoRotor(s), rx = C.x - s.cx, ry = C.y - s.cy;
  const dth = ROTOR_FUERZA * (rx * my - ry * mx) / Math.max(rx * rx + ry * ry, ROTOR_RADIO_MIN * ROTOR_RADIO_MIN);
  if (Math.abs(dth) > 1e-6) girarRotor(s, dth);
  expulsarDeRotor(s, player.x - mx, player.y - my);            // si la salida es dudosa, vuelve a donde estaba antes de este paso
}
