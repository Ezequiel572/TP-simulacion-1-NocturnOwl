/* ======================================================================
   5 · JUGADOR                                          (js/juego/jugador.js)
   ----------------------------------------------------------------------
   QUÉ HACE   Teclado, estado «tocado por la luz», panel HUD y dibujo del jugador.
   FLUJO      main.js → castRays() → aplicarEfectosLuz() (mecanicas.js) → actualizarEstadoLuz() (aquí)
   ====================================================================== */

// ---------- Teclado: solo guarda qué teclas están pulsadas en `keys`; el movimiento real está en colisiones.js ----------
const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
addEventListener('keydown', e => {
  if (!MOVE.has(e.code)) return;
  if (e.target instanceof HTMLInputElement && e.target.type === 'range') e.target.blur();
  keys[e.code] = true; e.preventDefault();
  if (modo === 'jugar' && !enMenu && !pausado && !fin) stat.iniciado = true;   // el cronómetro arranca con la primera tecla de movimiento
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// Pone a cero el contador de «veces tocado» y cronómetro del nivel, y reinicia botones y luces (resetMecanicas).
function resetEstadisticas() { stat.iniciado = false; stat.lit = false; stat.count = 0; stat.time = 0; player.mira = 0; resetMecanicas(); }

// Decide si el jugador está «tocado»: algún rayo le da (hit) Y no está en zona segura.
// La luz azul nunca hace daño; además, mientras te toca, la roja y la amarilla no cuentan (efectos.seguro).
// Solo en partida: suma 1 a `count` al empezar a ser tocado. `time` es el CRONÓMETRO del nivel: cuenta mientras
// juegas (no en pausa, ni en el editor, ni en la pantalla de victoria).
function actualizarEstadoLuz(rays, dt) {
  const hits = rays.filter(r => r.hit);
  const lit = !efectos.seguro && hits.some(r => r.L.tipo !== 'azul');
  if (modo === 'jugar') { if (lit && !stat.lit) stat.count++; if (!fin && stat.iniciado) stat.time += dt; }
  stat.lit = lit;
  updateHUD(hits);
  return lit;
}

// Segundos → «m:ss.d» (p. ej. 83.4 → «1:23.4»). Se redondea a décimas antes de partir en minutos para no sacar «0:60.0».
function formatoTiempo(s) {
  const t = Math.round(s * 10), m = Math.floor(t / 600);
  return m + ':' + ((t % 600) / 10).toFixed(1).padStart(4, '0');
}

// Actualiza el panel de arriba a la derecha (estado, luces que lo tocan, veces tocado, tiempo, efecto).
function updateHUD(hits) {
  $('hud').classList.toggle('lit', stat.lit);
  $('hState').textContent = stat.lit ? '¡Tocado por la luz!' : efectos.seguro ? 'En zona segura' : 'En sombra';
  $('hN').textContent = hits.length;
  $('hC').textContent = stat.count;
  $('hE').textContent = efectos.retro > 0 ? 'Empujado (' + efectos.retro.toFixed(1) + ' s)'
                      : efectos.seguro ? 'Zona segura' : 'Ninguno';
}

// ---------- Sprite del jugador ----------
// assets/jugador/jugador.png (con doble clic se usa la copia de render/imagenes.js). La imagen mira HACIA ARRIBA.
// Su círculo mide 356 px dentro de una imagen de 430: se escala para que el círculo coincida con la caja de colisión (player.w).
let imgJugador = null;                                    // null hasta que carga: mientras tanto (o si falta) se dibuja un cuadrado
const LADO_SPRITE = player.w * 430 / 356;
function cargarImagenJugador() {
  const ruta = 'jugador/jugador.png', img = new Image();
  img.onload = () => { imgJugador = img; };
  img.src = (location.protocol === 'file:' && typeof IMAGENES_INCRUSTADAS !== 'undefined' && IMAGENES_INCRUSTADAS[ruta]) || ASSETS + ruta;
}

// Dibuja al jugador: el sprite girado hacia donde mira (player.mira × 45°, también en diagonal), con un resplandor rojo si lo toca una luz o azul en zona segura.
// Si la imagen no cargó, usa el cuadrado de antes (verde en sombra, rojo tocado, azul en zona segura).
function dibujarJugador(lit) {
  if (lit) { ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 18; }
  else if (efectos.seguro) { ctx.shadowColor = '#3d8bff'; ctx.shadowBlur = 18; }
  if (imgJugador) {
    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
    ctx.rotate((player.mira || 0) * Math.PI / 4);
    ctx.drawImage(imgJugador, -LADO_SPRITE / 2, -LADO_SPRITE / 2, LADO_SPRITE, LADO_SPRITE);
    ctx.restore();
    ctx.shadowBlur = 0;
    return;
  }
  ctx.fillStyle = lit ? '#ff5a5a' : efectos.seguro ? '#5f9bd6' : '#2fbf9a';
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2; ctx.strokeStyle = '#0b0d12';
  ctx.strokeRect(player.x, player.y, player.w, player.h);
}
