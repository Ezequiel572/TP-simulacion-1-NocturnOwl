/* ======================================================================
   5c · NIVELES Y PUERTA DE SALIDA                      (js/juego/niveles.js)
   ----------------------------------------------------------------------
   QUÉ HACE   Guarda la lista de niveles, carga el que toca y gestiona la puerta de salida y la victoria.
   FLUJO      El jugador toca la puerta → completarNivel() → cargarNivel(siguiente) … → mostrarVictoria().
   NIVELES    Es una lista en orden. Cada elemento es:
                { nombre, datos }      → nivel exportado desde el editor (JSON)
                { nombre, construir }  → nivel hecho con código (una función que arma luces, formas y botones)
              Para añadir uno, agrega una línea: el selector del Menú de Inicio lo lista solo.
   EDITADO    Si abres el editor, ese nivel queda marcado como «editado» y ya no hace avanzar de nivel.
   Los niveles están pensados para ventanas de ~1000 px de ancho o más (los exportados, 1920×960).
   ====================================================================== */

// ---------- Estado de la partida ----------
let puerta = null;            // { x, y, w, h } (solo una por nivel) o null si el nivel no tiene
let nivelActual = 0;          // posición en NIVELES
let editado = false;          // true si abriste el editor: ese nivel ya no hace avanzar de nivel
let fin = false;              // true mientras se ve la pantalla de victoria
let personalActual = null;    // nivel PERSONAL en juego { id, nombre, datos } o null (los personales no se pueden editar)
let enPuerta = false;         // evita disparar la puerta muchas veces seguidas
const totales = { count: 0, time: 0 };   // suma de los niveles ya completados (para la victoria)

// Crea una puerta centrada en (cx, cy) · rectPuerta la convierte a caja {x0,y0,x1,y1} para overlap().
const makePuerta = (cx, cy, w = 48, h = 96) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
const rectPuerta = p => ({ x0: p.x, y0: p.y, x1: p.x + p.w, y1: p.y + p.h });

// Lista de niveles en orden. `construir` = nivel hecho con código · `datos` = JSON exportado desde el editor
// Los niveles actuales (v2) vienen del editor (Exportar → .json) y están pensados para una pantalla de 1920×960.
const NIVELES = [
  { nombre: 'Luz amarilla', datos:
    { version: 3, ambient: 0.07, player: {"x":912,"y":456},
      puerta: {"x":1848,"y":432,"w":48,"h":96},
      lights: [
        {"x":504,"y":144,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":1},
        {"x":1416,"y":144,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":2},
        {"x":1488,"y":864,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":4},
        {"x":456,"y":552,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":5},
        {"x":1752,"y":480,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":6},
        {"x":936,"y":720,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":7},
      ],
      botones: [
        {"x":912,"y":72,"w":48,"h":48,"color":"amarilla","link":1},
        {"x":120,"y":72,"w":48,"h":48,"color":"amarilla","link":2},
        {"x":120,"y":360,"w":48,"h":48,"color":"amarilla","link":6},
        {"x":1752,"y":840,"w":48,"h":48,"color":"amarilla","link":5},
        {"x":120,"y":840,"w":48,"h":48,"color":"amarilla","link":4},
        {"x":1728,"y":72,"w":48,"h":48,"color":"amarilla","link":7},
      ],
      shapes: [
        {"type":"box","movable":false,"skin":null,"pts":[[336,0],[384,0],[384,48],[336,48]]},
        {"type":"box","movable":false,"skin":null,"pts":[[336,144],[384,144],[384,240],[336,240]]},
        {"type":"box","movable":false,"skin":null,"pts":[[0,192],[384,192],[384,240],[0,240]]},
        {"type":"box","movable":false,"skin":null,"pts":[[336,240],[384,240],[384,336],[336,336]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1536,192],[1944,192],[1944,240],[1536,240]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1536,144],[1584,144],[1584,336],[1536,336]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1536,0],[1584,0],[1584,48],[1536,48]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1200,336],[1248,336],[1248,672],[1200,672]]},
        {"type":"box","movable":false,"skin":null,"pts":[[624,336],[672,336],[672,672],[624,672]]},
        {"type":"box","movable":false,"skin":null,"pts":[[624,672],[816,672],[816,720],[624,720]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1056,672],[1248,672],[1248,720],[1056,720]]},
        {"type":"box","movable":false,"skin":null,"pts":[[336,288],[816,288],[816,336],[336,336]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1056,288],[1584,288],[1584,336],[1056,336]]},
        {"type":"box","movable":false,"skin":null,"pts":[[0,672],[384,672],[384,720],[0,720]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1536,720],[1584,720],[1584,816],[1536,816]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1536,672],[1920,672],[1920,720],[1536,720]]},
        {"type":"box","movable":false,"skin":null,"pts":[[336,696],[384,696],[384,816],[336,816]]},
        {"type":"box","movable":false,"skin":null,"pts":[[336,912],[384,912],[384,1080],[336,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1536,912],[1584,912],[1584,1080],[1536,1080]]},
      ] } },
  { nombre: 'Luz roja y azul', datos:
    { version: 3, ambient: 0.07, player: {"x":40,"y":868},
      puerta: {"x":1848,"y":240,"w":48,"h":96},
      lights: [
        {"x":480,"y":888,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":1},
        {"x":720,"y":720,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":2},
        {"x":792,"y":288,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":3},
        {"x":1032,"y":120,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":4},
        {"x":1200,"y":624,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":5},
        {"x":1416,"y":120,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":6},
        {"x":384,"y":264,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":7},
      ],
      botones: [
        {"x":1800,"y":696,"w":48,"h":48,"color":"roja","link":6},
      ],
      shapes: [
        {"type":"box","movable":false,"skin":null,"pts":[[0,744],[576,744],[576,792],[0,792]]},
        {"type":"box","movable":true,"skin":2,"pts":[[192,840],[288,840],[288,936],[192,936]]},
        {"type":"box","movable":false,"skin":null,"pts":[[864,744],[1152,744],[1152,792],[864,792]]},
        {"type":"box","movable":true,"skin":0,"pts":[[960,816],[1056,816],[1056,912],[960,912]]},
        {"type":"box","movable":false,"skin":null,"pts":[[312,432],[360,432],[360,744],[312,744]]},
        {"type":"box","movable":false,"skin":null,"pts":[[360,432],[576,432],[576,480],[360,480]]},
        {"type":"box","movable":false,"skin":null,"pts":[[864,216],[912,216],[912,744],[864,744]]},
        {"type":"box","movable":true,"skin":4,"pts":[[456,552],[552,552],[552,648],[456,648]]},
        {"type":"box","movable":false,"skin":null,"pts":[[576,216],[624,216],[624,480],[576,480]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1248,192],[1296,192],[1296,528],[1248,528]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1296,480],[1920,480],[1920,528],[1296,528]]},
        {"type":"box","movable":true,"skin":3,"pts":[[96,480],[192,480],[192,576],[96,576]]},
        {"type":"box","movable":true,"skin":0,"pts":[[1032,408],[1128,408],[1128,504],[1032,504]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1344,528],[1392,528],[1392,768],[1344,768]]},
        {"type":"box","movable":true,"skin":1,"pts":[[1536,672],[1632,672],[1632,768],[1536,768]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1152,744],[1200,744],[1200,1080],[1152,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[0,1032],[1920,1032],[1920,1080],[0,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[696,216],[912,216],[912,264],[696,264]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1248,0],[1296,0],[1296,120],[1248,120]]},
      ] } },
  { nombre: 'Todas las luces', datos:
    { version: 3, ambient: 0.07, player: {"x":960,"y":504},
      puerta: {"x":840,"y":0,"w":48,"h":96},
      lights: [
        {"x":816,"y":144,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":1},
        {"x":1200,"y":768,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":2},
        {"x":1584,"y":744,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":3},
        {"x":504,"y":648,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":5},
        {"x":312,"y":120,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":7},
        {"x":504,"y":72,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":8},
        {"x":408,"y":120,"color":"#3d8bff","radius":200,"intensity":1,"tipo":"azul","id":9},
        {"x":504,"y":648,"color":"#3d8bff","radius":200,"intensity":1,"tipo":"azul","id":10},
        {"x":96,"y":624,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":11},
        {"x":1800,"y":240,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":12},
        {"x":1104,"y":144,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":13},
        {"x":1320,"y":192,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":14},
        {"x":1512,"y":120,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":15},
        {"x":1320,"y":192,"color":"#3d8bff","radius":200,"intensity":1,"tipo":"azul","id":16},
        {"x":792,"y":840,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":17},
        {"x":792,"y":840,"color":"#3d8bff","radius":200,"intensity":1,"tipo":"azul","id":18},
      ],
      botones: [
        {"x":48,"y":72,"w":48,"h":48,"color":"azul","link":16},
        {"x":1272,"y":24,"w":48,"h":48,"color":"amarilla","link":11},
        {"x":96,"y":840,"w":48,"h":48,"color":"azul","link":10},
        {"x":408,"y":888,"w":48,"h":48,"color":"roja","link":2},
        {"x":1176,"y":888,"w":48,"h":48,"color":"amarilla","link":12},
        {"x":1848,"y":600,"w":48,"h":48,"color":"roja","link":3},
        {"x":1800,"y":840,"w":48,"h":48,"color":"azul","link":9},
        {"x":312,"y":0,"w":48,"h":48,"color":"azul","link":18},
        {"x":888,"y":312,"w":48,"h":48,"color":"roja","link":1},
      ],
      shapes: [
        {"type":"box","movable":false,"skin":null,"pts":[[144,0],[192,0],[192,192],[144,192]]},
        {"type":"box","movable":false,"skin":null,"pts":[[960,0],[1008,0],[1008,288],[960,288]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1632,0],[1680,0],[1680,192],[1632,192]]},
        {"type":"box","movable":false,"skin":null,"pts":[[96,720],[288,720],[288,768],[96,768]]},
        {"type":"box","movable":false,"skin":null,"pts":[[288,528],[384,528],[384,576],[288,576]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1728,720],[1920,720],[1920,768],[1728,768]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1392,720],[1440,720],[1440,960],[1392,960]]},
        {"type":"box","movable":false,"skin":null,"pts":[[960,720],[1008,720],[1008,960],[960,960]]},
        {"type":"box","movable":false,"skin":null,"pts":[[576,720],[624,720],[624,960],[576,960]]},
        {"type":"box","movable":false,"skin":null,"pts":[[384,384],[432,384],[432,576],[384,576]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1104,456],[1152,456],[1152,648],[1104,648]]},
        {"type":"box","movable":false,"skin":null,"pts":[[816,456],[864,456],[864,648],[816,648]]},
        {"type":"box","movable":true,"skin":3,"pts":[[384,720],[480,720],[480,816],[384,816]]},
        {"type":"box","movable":true,"skin":0,"pts":[[1824,96],[1920,96],[1920,192],[1824,192]]},
        {"type":"box","movable":true,"skin":0,"pts":[[864,696],[960,696],[960,792],[864,792]]},
        {"type":"box","movable":false,"skin":null,"pts":[[240,528],[288,528],[288,1080],[240,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[576,720],[624,720],[624,1080],[576,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[960,720],[1008,720],[1008,1080],[960,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1392,720],[1440,720],[1440,1080],[1392,1080]]},
      ] } },
  { nombre: 'Puertas giratorias', datos:
    { version: 3, ambient: 0.07, player: {"x":936,"y":432},
      puerta: {"x":1032,"y":24,"w":48,"h":96},
      lights: [
        {"x":1392,"y":240,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":1},
        {"x":1656,"y":240,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":2},
        {"x":1536,"y":48,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":3},
        {"x":360,"y":72,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":4},
        {"x":360,"y":72,"color":"#3d8bff","radius":170,"intensity":1,"tipo":"azul","id":5},
        {"x":312,"y":456,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":6},
        {"x":1416,"y":456,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":7},
        {"x":384,"y":648,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":8},
        {"x":144,"y":816,"color":"#ffd028","radius":170,"intensity":1,"tipo":"amarilla","id":9},
        {"x":1080,"y":936,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":10},
        {"x":1248,"y":72,"color":"#ff2b2b","radius":170,"intensity":1,"tipo":"roja","id":11},
        {"x":1056,"y":888,"color":"#3d8bff","radius":170,"intensity":1,"tipo":"azul","id":12},
      ],
      botones: [
        {"x":816,"y":24,"w":48,"h":48,"color":"roja","link":3},
        {"x":72,"y":360,"w":48,"h":48,"color":"azul","link":5},
        {"x":96,"y":600,"w":48,"h":48,"color":"amarilla","link":7},
        {"x":1752,"y":600,"w":48,"h":48,"color":"amarilla","link":9},
        {"x":408,"y":960,"w":48,"h":48,"color":"roja","link":2},
        {"x":1752,"y":984,"w":48,"h":48,"color":"roja","link":11},
        {"x":1032,"y":864,"w":48,"h":48,"color":"amarilla","link":1},
        {"x":1824,"y":408,"w":48,"h":48,"color":"azul","link":12},
        {"x":480,"y":216,"w":48,"h":48,"color":"amarilla","link":6},
      ],
      shapes: [
        {"type":"box","movable":false,"skin":null,"pts":[[0,288],[720,288],[720,336],[0,336]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1200,288],[1920,288],[1920,336],[1200,336]]},
        {"type":"rotor","movable":false,"skin":null,"cx":960,"cy":312,"w":475,"h":48,"ang":0,"pts":[[722.5,288],[1197.5,288],[1197.5,336],[722.5,336]]},
        {"type":"box","movable":false,"skin":null,"pts":[[936,0],[984,0],[984,120],[936,120]]},
        {"type":"box","movable":false,"skin":null,"pts":[[768,120],[1152,120],[1152,168],[768,168]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[1248,121.3],[1368,120],[1365.4,129.1],[1308.3,223.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[1488,121.3],[1608,120],[1605.4,129.1],[1548.3,223.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[1704,121.3],[1824,120],[1821.4,129.1],[1764.3,223.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[1272,337.3],[1392,336],[1389.4,345.1],[1332.3,439.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[1488,337.3],[1608,336],[1605.4,345.1],[1548.3,439.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[1704,337.3],[1824,336],[1821.4,345.1],[1764.3,439.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[552,337.3],[672,336],[669.4,345.1],[612.3,439.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[360,337.3],[480,336],[477.4,345.1],[420.3,439.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[144,337.3],[264,336],[261.4,345.1],[204.3,439.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[552,121.3],[672,120],[669.4,129.1],[612.3,223.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[360,121.3],[480,120],[477.4,129.1],[420.3,223.8]]},
        {"type":"poly","movable":false,"skin":null,"pts":[[168,121.3],[288,120],[285.4,129.1],[228.3,223.8]]},
        {"type":"box","movable":false,"skin":null,"pts":[[0,504],[700,504],[700,552],[0,552]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1224,504],[1924,504],[1924,552],[1224,552]]},
        {"type":"rotor","movable":false,"skin":null,"cx":957.5,"cy":528,"w":475,"h":48,"ang":0,"pts":[[720,504],[1195,504],[1195,552],[720,552]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1872,552],[1920,552],[1920,1080],[1872,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[0,552],[48,552],[48,1080],[0,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1152,120],[1248,120],[1248,168],[1152,168]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1368,120],[1488,120],[1488,168],[1368,168]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1608,120],[1704,120],[1704,168],[1608,168]]},
        {"type":"box","movable":false,"skin":null,"pts":[[672,120],[768,120],[768,168],[672,168]]},
        {"type":"box","movable":false,"skin":null,"pts":[[480,120],[552,120],[552,168],[480,168]]},
        {"type":"box","movable":false,"skin":null,"pts":[[72,144],[168,144],[168,192],[72,192]]},
        {"type":"box","movable":false,"skin":null,"pts":[[0,120],[192,120],[192,168],[0,168]]},
        {"type":"box","movable":true,"skin":0,"pts":[[672,24],[722,24],[722,74],[672,74]]},
        {"type":"box","movable":true,"skin":2,"pts":[[624,576],[720,576],[720,672],[624,672]]},
        {"type":"box","movable":false,"skin":null,"pts":[[624,792],[672,792],[672,1104],[624,1104]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1248,744],[1296,744],[1296,1080],[1248,1080]]},
        {"type":"box","movable":false,"skin":null,"pts":[[288,792],[624,792],[624,840],[288,840]]},
        {"type":"box","movable":true,"skin":1,"pts":[[120,936],[216,936],[216,1032],[120,1032]]},
        {"type":"box","movable":false,"skin":null,"pts":[[1296,744],[1728,744],[1728,792],[1296,792]]},
        {"type":"box","movable":true,"skin":0,"pts":[[1752,720],[1848,720],[1848,816],[1752,816]]},
      ] } },
];

// ---------- Nivel de FONDO del Menú de Inicio ----------
// Escena decorativa (no se juega): se ve desenfocada detrás del menú, con dos luces amarillas que van y vienen y una zona azul.
// Va con el mismo formato que los niveles; cargarFondoMenu() la carga cada vez que se abre el menú (salvo que estés editando).
const NIVEL_MENU =
  { version: 3, ambient: 0.12, player: {"x":96,"y":1000}, puerta: null,
    lights: [
      {"x":360,"y":560,"color":"#ffd028","radius":210,"intensity":1,"tipo":"amarilla","id":1,"ruta":{"x":1560,"y":560,"vel":80,"vaiven":true}},
      {"x":480,"y":900,"color":"#ffd028","radius":200,"intensity":1,"tipo":"amarilla","id":2,"ruta":{"x":1440,"y":900,"vel":60,"vaiven":true}},
      {"x":1560,"y":200,"color":"#ff2b2b","radius":200,"intensity":1,"tipo":"roja","id":3},
      {"x":300,"y":260,"color":"#ff2b2b","radius":200,"intensity":1,"tipo":"roja","id":4},
      {"x":960,"y":540,"color":"#3d8bff","radius":260,"intensity":1,"tipo":"azul","id":5},
    ],
    botones: [],
    shapes: [
      {"type":"box","movable":false,"skin":null,"pts":[[96,336],[528,336],[528,384],[96,384]]},
      {"type":"box","movable":false,"skin":null,"pts":[[1392,336],[1824,336],[1824,384],[1392,384]]},
      {"type":"box","movable":false,"skin":null,"pts":[[672,192],[1248,192],[1248,240],[672,240]]},
      {"type":"box","movable":false,"skin":null,"pts":[[576,480],[624,480],[624,840],[576,840]]},
      {"type":"box","movable":false,"skin":null,"pts":[[1296,480],[1344,480],[1344,840],[1296,840]]},
      {"type":"box","movable":false,"skin":null,"pts":[[96,720],[384,720],[384,768],[96,768]]},
      {"type":"box","movable":false,"skin":null,"pts":[[1536,720],[1824,720],[1824,768],[1536,768]]},
      {"type":"box","movable":false,"skin":null,"pts":[[912,648],[1008,648],[1008,696],[912,696]]},
      {"type":"poly","movable":false,"skin":null,"pts":[[168,385.3],[288,384],[285.4,393.1],[228.3,487.8]]},
      {"type":"poly","movable":false,"skin":null,"pts":[[1560,385.3],[1680,384],[1677.4,393.1],[1620.3,487.8]]},
      {"type":"poly","movable":false,"skin":null,"pts":[[912,241.3],[1032,240],[1029.4,249.1],[972.3,343.8]]},
      {"type":"box","movable":true,"skin":1,"pts":[[432,912],[528,912],[528,1008],[432,1008]]},
      {"type":"box","movable":true,"skin":3,"pts":[[1392,912],[1488,912],[1488,1008],[1392,1008]]},
      {"type":"box","movable":true,"skin":0,"pts":[[240,624],[336,624],[336,720],[240,720]]},
      {"type":"box","movable":true,"skin":2,"pts":[[1584,624],[1680,624],[1680,720],[1584,720]]},
      {"type":"box","movable":true,"skin":4,"pts":[[1056,984],[1152,984],[1152,1080],[1056,1080]]},
    ] };
function cargarFondoMenu() {
  cargarDatos(NIVEL_MENU);                                       // editor/editor.js
  guardarCajas();                                                // apunta el punto A de las luces con ruta
  for (const L of lights) if (L.tipo === 'azul') L.activa = true; // la azul se ve encendida (en el fondo no hay botones)
  editado = false;                                               // no es un nivel editado: «Editor de niveles» empieza vacío
}


// Carga el nivel i de NIVELES: lo construye (código o datos JSON), guarda la posición inicial de cajas y luces y limpia la marca «editado».
function cargarNivel(i) {
  nivelActual = i; personalActual = null; fin = false; enPuerta = false;
  $('victoria').hidden = true; $('meta').hidden = true;
  const n = NIVELES[i];
  if (n.construir) n.construir(); else cargarDatos(n.datos);
  guardarCajas();               // para que R devuelva las cajas a su sitio en este nivel
  editado = false;
}

/* ---------- Récords personales (PB) ----------
   Se guardan en el navegador (localStorage), uno por nivel. La clave incluye una «huella» del contenido del nivel:
   si cambias el nivel (otras paredes, luces…) su PB se reinicia solo, porque ya no es el mismo nivel. */
function hashTexto(txt) {
  let h = 5381;
  for (let k = 0; k < txt.length; k++) h = ((h << 5) + h + txt.charCodeAt(k)) | 0;
  return (h >>> 0).toString(36);
}
const huellaNivel = i => hashTexto(JSON.stringify(NIVELES[i].datos || NIVELES[i].nombre));
const clavePB = i => 'luz2d:pb:' + i + ':' + huellaNivel(i);
// Huella del nivel hecho en el editor, tal como EMPIEZA (posiciones iniciales, no las de la partida en curso; sin las skins, que se sortean al azar).
// Si cambias algo del nivel, su huella cambia y el récord empieza de cero.
function huellaEditado() {
  const r = v => Math.round(v * 10) / 10;
  return hashTexto(JSON.stringify({
    a: +$('ambient').value, p: [spawn.x, spawn.y],
    l: lights.map(L => { const h = L.home || L; return [r(h.x), r(h.y), L.radius, L.intensity, L.tipo, L.id, L.ruta ? [r(L.ruta.x), r(L.ruta.y), L.ruta.vel, L.ruta.vaiven] : 0]; }),
    b: botones.map(b => [b.x, b.y, b.w, b.h, b.color, b.link]),
    d: puerta ? [puerta.x, puerta.y, puerta.w, puerta.h] : 0,
    s: shapes.map(s => esRotor(s) ? ['r', s.cx, s.cy, s.w, s.h, r(s.angHome)] : [esPoly(s) ? 'p' : 'b', !!s.movable, (s.home || s.pts).map(q => [r(q.x), r(q.y)])])
  }));
}
// Lectura y escritura de un récord por clave. leerPB / registrarPB son los atajos para los niveles predefinidos (por número).
function leerPBClave(k) {
  try { const v = parseFloat(localStorage.getItem(k)); return v > 0 ? v : null; } catch { return null; }
}
// Guarda `t` si es mejor que el récord actual. Devuelve true si es un récord nuevo.
function registrarPBClave(k, t) {
  const pb = leerPBClave(k);
  if (pb !== null && t >= pb) return false;
  try { localStorage.setItem(k, String(t)); } catch {}
  return true;
}
const leerPB = i => leerPBClave(clavePB(i));
const registrarPB = (i, t) => registrarPBClave(clavePB(i), t);

/* ---------- Niveles PERSONALES (hechos en el editor y «publicados») ----------
   Se guardan en localStorage ('luz2d:personales') como una lista de { id, nombre, datos }.
   Salen en el selector de niveles con su PB y NO se pueden volver a editar: al jugarlos `editado` es false,
   así que ni el botón Editar ni la tecla E funcionan. Para cambiarlo hay que borrarlo y hacer otro. */
const CLAVE_PERSONALES = 'luz2d:personales';
const clavePBPersonal = id => 'luz2d:pbp:' + id;
function leerPersonales() {
  try { const a = JSON.parse(localStorage.getItem(CLAVE_PERSONALES)); return Array.isArray(a) ? a.filter(p => p && p.id && p.datos) : []; }
  catch { return []; }
}
function escribirPersonales(a) {
  try { localStorage.setItem(CLAVE_PERSONALES, JSON.stringify(a)); return true; } catch { return false; }
}
// Añade un nivel personal (copia de `datos`). Devuelve true si se pudo guardar.
function guardarNivelPersonal(nombre, datos) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const lista = leerPersonales(); lista.push({ id, nombre, datos: JSON.parse(JSON.stringify(datos)) });
  return escribirPersonales(lista);
}
function borrarNivelPersonal(id) {
  escribirPersonales(leerPersonales().filter(p => p.id !== id));
  try { localStorage.removeItem(clavePBPersonal(id)); } catch {}
}
// Carga un nivel personal para jugarlo (como cargarNivel, pero desde los datos guardados).
function cargarNivelPersonal(p) {
  fin = false; enPuerta = false;
  $('victoria').hidden = true; $('meta').hidden = true;
  cargarDatos(p.datos);          // editor/editor.js (deja editado = true y personalActual = null)…
  guardarCajas();
  editado = false;               // …y aquí se anula: así NO se puede editar
  personalActual = p;
}

// Se llama al tocar la puerta. Nivel editado: solo avisa. Si no, suma estadísticas y pasa al siguiente (o a la victoria si era el último).
function completarNivel() {
  if (personalActual) {                           // nivel personal: se congela, sale el tiempo y su PB; sin «Volver al editor»
    fin = true;
    for (const k in keys) keys[k] = false;
    const clave = clavePBPersonal(personalActual.id), nuevo = registrarPBClave(clave, stat.time);
    $('mTiempo').textContent = formatoTiempo(stat.time);
    $('mMejor').textContent = formatoTiempo(leerPBClave(clave) ?? stat.time);
    $('mNuevo').hidden = !nuevo;
    $('mEditar').hidden = true; $('mReintentar').hidden = false;
    $('meta').hidden = false;
    return;
  }
  if (editado) {                                  // nivel hecho en el editor: se congela y sale la pestaña con el tiempo
    fin = true;                                   // congela movimiento y cronómetro (igual que la victoria)
    for (const k in keys) keys[k] = false;
    const clave = 'luz2d:pbed:' + huellaEditado(), nuevo = registrarPBClave(clave, stat.time);   // récord de ESTE nivel del editor
    $('mTiempo').textContent = formatoTiempo(stat.time);
    $('mMejor').textContent = formatoTiempo(leerPBClave(clave) ?? stat.time);
    $('mNuevo').hidden = !nuevo;
    $('mEditar').hidden = false; $('mReintentar').hidden = true;
    $('meta').hidden = false;
    return;
  }
  totales.count += stat.count; totales.time += stat.time;
  const record = registrarPB(nivelActual, stat.time), tiempo = formatoTiempo(stat.time);   // PB del nivel que acabas de pasar
  if (nivelActual + 1 < NIVELES.length) {
    cargarNivel(nivelActual + 1);
    aviso('¡Completado en ' + tiempo + (record ? ' · nuevo PB!' : '') + '! Nivel ' + (nivelActual + 1) + ': ' + NIVELES[nivelActual].nombre);
  } else mostrarVictoria();
}

// Muestra la pantalla de victoria con el total de niveles, veces tocado y tiempo total (cronómetro).
function mostrarVictoria() {
  fin = true;
  for (const k in keys) keys[k] = false;
  $('vNiveles').textContent = NIVELES.length;
  $('vTocado').textContent = totales.count;
  $('vTiempo').textContent = formatoTiempo(totales.time);
  $('victoria').hidden = false;
}
// Pestaña de meta del editor: «Volver al editor» reanuda en modo editar · «Ir al menú» lo gestiona menus.js
$('mEditar').onclick = () => { $('meta').hidden = true; fin = false; setModo('editar'); setInfo(true); $('mEditar').blur(); };
$('mReintentar').onclick = () => { $('meta').hidden = true; fin = false; reiniciarJuego(); $('mReintentar').blur(); };
$('vOtra').onclick = () => { totales.count = 0; totales.time = 0; cargarNivel(0); $('vOtra').blur(); };

// Cada frame (solo jugando): ¿el jugador está tocando la puerta?
// Cada frame (solo jugando): ¿el jugador está tocando la puerta? `enPuerta` evita disparar varias veces seguidas.
function comprobarPuerta() {
  if (modo !== 'jugar' || fin || !puerta) { enPuerta = false; return; }
  const dentro = overlap(player, rectPuerta(puerta));
  if (dentro && !enPuerta) { enPuerta = true; completarNivel(); }
  else if (!dentro) enPuerta = false;
}

// Texto «Nivel: 2 / 3» del panel HUD.
function hudNivel() {
  // Cronómetro en la esquina: visible siempre que se juega (aunque la interfaz esté oculta con K)
  $('cronometro').hidden = modo !== 'jugar';
  $('cronometro').textContent = formatoTiempo(stat.time);
  // El botón «Editar» solo existe en niveles hechos en el editor (en los predefinidos no se puede entrar a editar)
  $('btnModo').style.display = (editado || modo === 'editar') ? '' : 'none';
  $('hNivel').textContent = personalActual ? personalActual.nombre : (nivelActual + 1) + ' / ' + NIVELES.length + (editado ? ' (editado)' : '');
}

// Dibuja la puerta de salida en el canvas 2D (marco, hoja, pomo y rótulo SALIDA; naranja si está seleccionada en el editor).
function dibujarPuerta() {
  if (!puerta) return;
  const { x, y, w, h } = puerta, on = sel && sel.ref === puerta;
  ctx.shadowColor = '#7dffb0'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#2a1d12'; ctx.fillRect(x, y, w, h);                    // marco
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1f9d6b'; ctx.fillRect(x + 6, y + 6, w - 12, h - 6);   // hoja de la puerta
  ctx.fillStyle = '#ffd028'; ctx.beginPath(); ctx.arc(x + w - 14, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();   // pomo
  ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = on ? '#ffb347' : '#7dffb0'; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#e6e8ee'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SALIDA', x + w / 2, y - 6); ctx.textAlign = 'left';
}
