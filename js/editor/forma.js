/* ======================================================================
   7b · FORMAS LIBRES                                   (js/editor/forma.js)
   ----------------------------------------------------------------------
   QUÉ HACE   La herramienta «Dibujar» (tecla F) del editor: abre una pestañita con un lienzo, dibujas
              una forma con el ratón, pulsas «Aceptar» y la colocas en el mapa con un clic.
   FLUJO      abrirDibujo() → dibujas (trazo) → se limpia el trazo (contorno) → Aceptar crea `formaPendiente`
              → cada clic en el mapa llama a colocarForma(), que añade a `shapes` una forma { type:'poly', pts }.
   PRECISIÓN  La forma conserva TU contorno (corazón, L, estrella…): el trazo se cierra, se le quitan los cruces
              y se simplifica (Douglas-Peucker) hasta MAX_LADOS lados. Para las colisiones, colisiones.js lo trocea
              solo en piezas convexas (descomponerConvexo) y aplica SAT pieza por pieza: tú no ves nada de eso.
   LÍMITES    MAX_LADOS lados como máximo (cada lado extra cuesta rayos de sombra) · TAM_FORMA = lado mayor al colocarla.
   ====================================================================== */

const TAM_FORMA = 120;       // lado mayor (px) de la forma al colocarla (luego se cambia en la pestaña Caja o con los tiradores)
const MAX_LADOS = 28;        // lados máximos del contorno (más = más fiel, pero más sombras que calcular)
const EPS_TRAZO = 3.5;       // tolerancia (px del lienzo) al simplificar el trazo: menos = más fiel, más lados
const AREA_MIN  = 1500;      // área mínima del dibujo (px² del lienzo) para aceptarlo
const LADO_MIN  = 16;        // lado menor mínimo (px del mapa) tras escalar: evita formas tipo «aguja»

let formaPendiente = null;   // forma lista para colocar: { pts: [[x, y], …] relativos a su esquina, parts, w, h, movable } o null
let trazo = [];              // puntos del dibujo en curso (coordenadas del lienzo)
let contorno = null;         // contorno limpio del trazo { pts: [{x,y}…], parts } = lo que se va a crear, o null
let dibujando = false;

const dcv = $('dibujoCv'), dctx = dcv.getContext('2d');
const LADO_LIENZO = 280, kPix = window.devicePixelRatio || 1;
dcv.width = dcv.height = LADO_LIENZO * kPix;      // nítido en pantallas de alta densidad

/* ---------- Geometría ---------- */
// Área (siempre positiva) de un polígono.
const areaPoligono = p => Math.abs(areaFirmada(p));     // areaFirmada está en colisiones.js
// Douglas-Peucker: quita puntos que se desvían menos de `eps` de la recta que une los extremos (polilínea abierta).
function simplificarTrazo(p, eps) {
  if (p.length < 3) return p.slice();
  const A = p[0], B = p[p.length - 1], dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy);
  let k = -1, mayor = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = L < 1e-9 ? Math.hypot(p[i].x - A.x, p[i].y - A.y) : Math.abs(dx * (A.y - p[i].y) - (A.x - p[i].x) * dy) / L;
    if (d > mayor) { mayor = d; k = i; }
  }
  if (mayor <= eps) return [A, B];
  return simplificarTrazo(p.slice(0, k + 1), eps).slice(0, -1).concat(simplificarTrazo(p.slice(k), eps));
}
// Punto donde se cruzan los segmentos ab y cd (solo cruces «de verdad», no por los extremos), o null.
function cruceSegmentos(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }, q = { x: d.x - c.x, y: d.y - c.y }, den = r.x * q.y - r.y * q.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * q.y - (c.y - a.y) * q.x) / den, u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? { x: a.x + t * r.x, y: a.y + t * r.y } : null;
}
// Si el trazo se cruza a sí mismo (un rabito al cerrar, un rizo…), parte el contorno en dos lazos por el cruce
// y se queda con el de mayor área. Se repite hasta que no quede ningún cruce: así el polígono es SIMPLE y se puede trocear.
function quitarCruces(poly) {
  let p = poly.slice();
  for (let vuelta = 0; vuelta < 30; vuelta++) {
    const n = p.length;
    let nuevo = null;
    for (let i = 0; i < n && !nuevo; i++) for (let j = i + 2; j < n && !nuevo; j++) {
      if (i === 0 && j === n - 1) continue;                        // lados contiguos por el cierre
      const X = cruceSegmentos(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n]);
      if (!X) continue;
      const lazo1 = [X, ...p.slice(i + 1, j + 1)], lazo2 = [X, ...p.slice(j + 1), ...p.slice(0, i + 1)];
      nuevo = areaPoligono(lazo1) >= areaPoligono(lazo2) ? lazo1 : lazo2;
    }
    if (!nuevo) break;
    p = nuevo;
  }
  return p;
}
// Del trazo crudo al contorno final: simplifica → quita cruces → quita puntos repetidos. Devuelve lista de {x,y} (o [] si no hay forma).
function limpiarTrazo(crudo) {
  if (crudo.length < 3) return [];
  let eps = EPS_TRAZO, p;
  do { p = quitarCruces(simplificarTrazo(crudo, eps)); eps *= 1.3; } while (p.length > MAX_LADOS && eps < 80);
  const out = [];
  for (const q of p) if (!out.length || Math.hypot(q.x - out[out.length - 1].x, q.y - out[out.length - 1].y) > 1.5) out.push(q);
  while (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= 1.5) out.pop();
  return out.length >= 3 ? out : [];
}
// Caja que envuelve una lista de puntos.
function cajaDe(p) {
  const xs = p.map(q => q.x), ys = p.map(q => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { x0, y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
}
// Reescala los puntos `pts` (que ocupaban la caja b = {x0,y0,x1,y1}) para que ocupen la caja nb. Mantiene la convexidad.
// La usan los tiradores de redimensión y los campos Ancho/Alto de la pestaña Caja.
function escalarPts(pts, b, nb) {
  const sx = (nb.x1 - nb.x0) / ((b.x1 - b.x0) || 1), sy = (nb.y1 - nb.y0) / ((b.y1 - b.y0) || 1);
  return pts.map(p => ({ x: nb.x0 + (p.x - b.x0) * sx, y: nb.y0 + (p.y - b.y0) * sy }));
}

/* ---------- Diálogo «Dibuja tu forma» ---------- */
const dibujoAbierto = () => !$('dibujo').hidden;

function abrirDibujo() {
  if (modo !== 'editar') return;
  trazo = []; contorno = null; dibujando = false;
  $('dibujo').hidden = false;
  refrescarDibujo();
}
function cerrarDibujo() {
  dibujando = false;
  $('dibujo').hidden = true;
}
// Vuelve a calcular el contorno con el trazo actual y repinta el lienzo, el texto de ayuda y el botón Aceptar.
function refrescarDibujo() {
  contorno = null;
  let info = 'Mantén el clic y dibuja el contorno de tu forma.', ok = false;
  if (trazo.length >= 3) {
    const pts = limpiarTrazo(trazo), cj = pts.length >= 3 ? cajaDe(pts) : null;
    if (cj && areaPoligono(pts) >= AREA_MIN) {
      if (Math.min(cj.w, cj.h) * TAM_FORMA / Math.max(cj.w, cj.h) < LADO_MIN) info = 'Esa forma es demasiado fina: dibújala más gruesa.';
      else {
        const parts = descomponerConvexo(pts);                // colisiones.js
        contorno = { pts, parts }; ok = true;
        info = pts.length + ' lados · ' + parts.length + (parts.length === 1 ? ' pieza' : ' piezas') + ' de colisión.';
      }
    } else if (!dibujando) info = 'Esa forma es muy pequeña: dibuja algo más grande.';
  }
  $('dibujoInfo').textContent = info;
  $('dibujoOk').disabled = !ok;
  pintarDibujo();
}
// Pinta el lienzo: cuadrícula tenue, tu forma (relleno gris azulado), las piezas de colisión muy tenues, tus trazos y los vértices.
function pintarDibujo() {
  const g = dctx, S = LADO_LIENZO;
  g.setTransform(kPix, 0, 0, kPix, 0, 0);
  g.clearRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let x = 28; x < S; x += 28) for (let y = 28; y < S; y += 28) g.fillRect(x - 1, y - 1, 2, 2);
  if (contorno) {
    const { pts, parts } = contorno;
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath();
    g.fillStyle = 'rgba(92,104,140,.62)'; g.fill();
    g.lineWidth = 1; g.strokeStyle = 'rgba(255,179,71,.2)';
    for (const ix of parts) { g.beginPath(); ix.forEach((i, k) => k ? g.lineTo(pts[i].x, pts[i].y) : g.moveTo(pts[i].x, pts[i].y)); g.closePath(); g.stroke(); }
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath();
    g.lineWidth = 2; g.strokeStyle = '#ffb347'; g.setLineDash([7, 5]); g.stroke(); g.setLineDash([]);
  }
  if (trazo.length > 1) {
    g.beginPath(); trazo.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
    g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = 'rgba(230,232,238,.85)'; g.stroke();
  }
  if (contorno) {
    g.fillStyle = '#ffb347';
    for (const p of contorno.pts) { g.beginPath(); g.arc(p.x, p.y, 3, 0, Math.PI * 2); g.fill(); }
  }
}
const puntoDibujo = e => { const r = dcv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

dcv.addEventListener('pointerdown', e => {
  dcv.setPointerCapture(e.pointerId);
  dibujando = true; trazo = [puntoDibujo(e)];       // un trazo nuevo empieza de cero
  refrescarDibujo();
});
dcv.addEventListener('pointermove', e => {
  if (!dibujando) return;
  const p = puntoDibujo(e), u = trazo[trazo.length - 1];
  if (Math.hypot(p.x - u.x, p.y - u.y) < 3) return;   // ignora movimientos mínimos
  trazo.push(p);
  refrescarDibujo();
});
const finTrazo = () => { if (!dibujando) return; dibujando = false; refrescarDibujo(); };
dcv.addEventListener('pointerup', finTrazo);
dcv.addEventListener('pointercancel', finTrazo);

// Aceptar: escala el contorno a TAM_FORMA y lo deja listo para colocar con clics en el mapa.
function aceptarDibujo() {
  if (!contorno || !dibujoAbierto()) return;
  const cj = cajaDe(contorno.pts), k = TAM_FORMA / Math.max(cj.w, cj.h), r1 = v => Math.round(v * 10) / 10;
  const pts = contorno.pts.map(p => [r1((p.x - cj.x0) * k), r1((p.y - cj.y0) * k)]);
  formaPendiente = { pts, parts: contorno.parts.map(ix => ix.slice()), w: Math.max(...pts.map(p => p[0])), h: Math.max(...pts.map(p => p[1])), movable: $('dibujoMov').checked };
  cerrarDibujo();
  setHerramienta('forma');
  aviso('Haz clic en el mapa para colocar la forma (puedes poner varias)');
}
function cancelarDibujo() {
  cerrarDibujo();
  setHerramienta(formaPendiente ? 'forma' : 'select');
}
$('dibujoOk').onclick = e => { aceptarDibujo(); e.currentTarget.blur(); };
$('dibujoCancelar').onclick = e => { cancelarDibujo(); e.currentTarget.blur(); };
$('bForma').addEventListener('click', () => abrirDibujo());   // el clic en el botón de la barra abre la pestañita

addEventListener('keydown', e => {
  if (!dibujoAbierto()) return;
  if (e.code === 'Escape') { e.preventDefault(); cancelarDibujo(); }
  else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); aceptarDibujo(); }
});

/* ---------- Colocar la forma en el mapa ---------- */
// p = posición del ratón. El CENTRO de la forma queda en el ratón (y su esquina se ajusta a la cuadrícula si está activada).
function colocarForma(p) {
  if (!formaPendiente) return abrirDibujo();
  const F = formaPendiente, o = snap({ x: p.x - F.w / 2, y: p.y - F.h / 2 });
  const s = { type: 'poly', movable: F.movable, skin: null, pts: F.pts.map(([x, y]) => ({ x: o.x + x, y: o.y + y })), parts: F.parts.map(ix => ix.slice()) };
  shapes.push(s);
  select('shape', s);
}
// Silueta fantasma de la forma pendiente siguiendo al ratón (la llama dibujarEditor).
cv.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
function dibujarFormaFantasma() {
  if (herramienta !== 'forma' || !formaPendiente || dibujoAbierto()) return;
  const F = formaPendiente, o = snap({ x: mouse.x - F.w / 2, y: mouse.y - F.h / 2 });
  ctx.beginPath();
  F.pts.forEach(([x, y], i) => i ? ctx.lineTo(o.x + x, o.y + y) : ctx.moveTo(o.x + x, o.y + y));
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,179,71,.18)'; ctx.fill();
  ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.strokeStyle = '#ffb347'; ctx.stroke(); ctx.setLineDash([]);
}
