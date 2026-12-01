/* ======================================================================
   9 · MENÚS                                            (js/ui/menus.js)
   ----------------------------------------------------------------------
   QUÉ HACE   Menú de Inicio (Jugar · Editor de niveles), selector de niveles y Menú de Pausa.
   CONGELADO  Mientras `enMenu` o `pausado` son true, main.js no mueve ni dibuja el juego.
   PAUSA      Enter pausa y reanuda durante la partida (no en menús, victoria ni editor).
   ====================================================================== */

/* ---------- Menú de Inicio ---------- */
// Muestra una de las dos pantallas del menú: 'principal' o 'niveles'.
function mostrarPantallaMenu(nombre) {
  $('menuPrincipal').hidden = nombre !== 'principal';
  $('menuNiveles').hidden = nombre !== 'niveles';
  $('menuMisNiveles').hidden = nombre !== 'misNiveles';
}
// Abre el Menú de Inicio: quita pausa y victoria, suelta las teclas y muestra la pantalla principal.
function mostrarMenu() {
  enMenu = true; pausado = false; fin = false;
  setInfo(false);                       // la interfaz (panel, HUD y barra) queda oculta en el menú; K no la muestra aquí
  $('btnInfo').style.display = 'none'; $('cronometro').hidden = true;
  if (!editado) cargarFondoMenu();      // juego/niveles.js: escena de fondo (si estabas editando, se conserva tu nivel)
  $('pausa').hidden = true; $('victoria').hidden = true; $('meta').hidden = true;
  for (const k in keys) keys[k] = false;
  mostrarPantallaMenu('principal');
  $('menu').hidden = false;
}
function ocultarMenu() { enMenu = false; $('menu').hidden = true; $('btnInfo').style.display = ''; }

// Una tarjeta por cada nivel de NIVELES (juego/niveles.js): si agregas un nivel, aparece solo
// Una tarjeta por cada nivel de NIVELES (juego/niveles.js): si agregas un nivel, aparece solo.
function construirSelector() {
  const lista = $('listaNiveles'); lista.innerHTML = '';
  NIVELES.forEach((n, i) => {
    const b = document.createElement('button'); b.className = 'nivel-card';
    const num = document.createElement('span'); num.className = 'num'; num.textContent = i + 1;
    const nom = document.createElement('span'); nom.className = 'nom'; nom.textContent = n.nombre;
    const pbT = leerPB(i), pb = document.createElement('span');          // juego/niveles.js
    pb.className = 'pb' + (pbT !== null ? ' hay' : ''); pb.textContent = 'PB: ' + (pbT !== null ? formatoTiempo(pbT) : '--');
    b.append(num, nom, pb);
    b.onclick = () => { b.blur(); iniciarNivel(i); };
    lista.appendChild(b);
  });
}

// Pantalla «Mis niveles» (botón aparte del menú): los niveles publicados desde el editor, con su PB, sin edición y con ✕ para borrarlos.
function construirMisNiveles() {
  const lista = $('listaMisNiveles'); lista.innerHTML = '';
  const mias = leerPersonales();
  if (!mias.length) {
    const v = document.createElement('p'); v.className = 'menu-vacio';
    v.textContent = 'Aún no tienes niveles. Crea uno en el Editor de niveles y pulsa «Publicar».'; lista.appendChild(v);
  } else {
    mias.forEach((p, j) => {
      const wrap = document.createElement('div'); wrap.className = 'nivel-wrap';
      const b = document.createElement('button'); b.className = 'nivel-card personal';
      const num = document.createElement('span'); num.className = 'num'; num.textContent = j + 1;
      const nom = document.createElement('span'); nom.className = 'nom'; nom.textContent = p.nombre;
      const pbT = leerPBClave(clavePBPersonal(p.id)), pb = document.createElement('span');
      pb.className = 'pb' + (pbT !== null ? ' hay' : ''); pb.textContent = 'PB: ' + (pbT !== null ? formatoTiempo(pbT) : '--');
      b.append(num, nom, pb);
      b.onclick = () => { b.blur(); iniciarPersonal(p); };
      const x = document.createElement('button'); x.className = 'nivel-del'; x.textContent = '✕'; x.title = 'Borrar este nivel';
      x.onclick = e => { e.stopPropagation(); x.blur(); if (confirm('¿Borrar «' + p.nombre + '» y su PB?')) { borrarNivelPersonal(p.id); construirMisNiveles(); } };
      wrap.append(b, x); lista.appendChild(wrap);
    });
  }
}
// Empieza una partida en el nivel i (estadísticas a cero, interfaz oculta; K la muestra).
function iniciarNivel(i) {
  totales.count = 0; totales.time = 0;
  ocultarMenu();
  cargarNivel(i);
  setModo('jugar');
  setInfo(false);                 // al empezar un nivel la interfaz queda oculta (K la muestra)
}

// Empieza una partida en un nivel personal (no editable).
function iniciarPersonal(p) {
  totales.count = 0; totales.time = 0;
  ocultarMenu();
  cargarNivelPersonal(p);         // juego/niveles.js
  setModo('jugar');
  setInfo(false);
}

$('mMisNiveles').onclick = e => { e.target.blur(); construirMisNiveles(); mostrarPantallaMenu('misNiveles'); };
$('mVolver2').onclick = e => { e.target.blur(); mostrarPantallaMenu('principal'); };
$('mJugar').onclick = e => { e.target.blur(); construirSelector(); mostrarPantallaMenu('niveles'); };
$('mVolver').onclick = e => { e.target.blur(); mostrarPantallaMenu('principal'); };
$('mEditor').onclick = e => {
  e.target.blur();
  // Si ya venías editando un nivel se conserva; si no, el editor empieza con un nivel vacío
  if (!editado) cargarDatos({ lights: [], shapes: [], ambient: 0.07 });
  ocultarMenu();
  setModo('editar');
  setInfo(true);                  // el editor necesita la interfaz a la vista
};
$('btnMenu').onclick = () => mostrarMenu();
$('vMenu').onclick = () => mostrarMenu();
$('mMenu').onclick = () => mostrarMenu();

/* ---------- Menú de Pausa (Enter abre/cierra; también tiene botones) ---------- */
$('pReiniciar').onclick = e => { e.target.blur(); reiniciarJuego(); alternarPausa(); };   // R del editor: cajas y jugador a su sitio
$('pMenu').onclick = e => { e.target.blur(); mostrarMenu(); };                           // mostrarMenu() ya quita la pausa
// Pausa o reanuda. Al cambiar de estado se sueltan las teclas para que no se quede ninguna «pegada».
function alternarPausa() {
  pausado = !pausado;
  $('pausa').hidden = !pausado;
  for (const k in keys) keys[k] = false;      // al pausar/reanudar no queda ninguna tecla "pegada"
}
addEventListener('keydown', e => {
  if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
  if (enMenu || fin || modo !== 'jugar') return;   // solo durante la partida (no en menús, victoria ni editor)
  e.preventDefault();
  if (!e.repeat) alternarPausa();                  // mantener Enter apretado no parpadea
});
