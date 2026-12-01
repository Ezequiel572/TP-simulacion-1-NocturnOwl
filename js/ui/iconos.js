/* ======================================================================
   ICONOS
   Dibujos SVG de todas las herramientas y opciones. Se usan así:
     · en el HTML:  <i data-icono="luz_roja"></i>  (se rellena solo al cargar)
     · en JS:       ponerIcono(elemento, 'luz_roja')  ·  iconoSVG('luz_roja') devuelve el texto <svg>
   Los de color llevan sus colores; los "mono" (lista MONO) toman el color del texto que los rodea.
   ====================================================================== */
(function () {
  const ST = 'stroke="#0b0d12" stroke-width="1.5"';
  const luz = c => `<g stroke="${c}" stroke-width="2" stroke-linecap="round"><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3"/></g><circle cx="16" cy="16" r="6" fill="${c}" ${ST}/>`;
  const boton = (c, dentro) => `<rect x="4" y="4" width="24" height="24" rx="3" fill="#1a1d26" stroke="${c}" stroke-width="2"/>${dentro}`;

  window.ICONOS = {
    // ---- de color ----
    select: `<path d="M9 4v21l5.5-5 4 8 3.5-1.8-4-7.7H23z" fill="#e6e8ee" ${ST} stroke-linejoin="round"/>`,
    delete: `<path d="M8 9h16l-1.5 18h-13z" fill="#e5484d" ${ST} stroke-linejoin="round"/><path d="M6 9h20M13 9V6h6v3" stroke="#0b0d12" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 13v10M16 13v10M19 13v10" stroke="#fff" stroke-width="1.4" opacity=".8"/>`,
    box: `<rect x="3" y="6" width="26" height="20" rx="2" fill="#7a3324" ${ST}/><path d="M3 12.7h26M3 19.3h26M12 6v6.7M22 12.7v6.6M12 19.3V26" stroke="#0b0d12" stroke-width="1.5" fill="none"/>`,
    crate: `<rect x="4" y="4" width="24" height="24" rx="2" fill="#a8672f" ${ST}/><path d="M4 4l24 24M28 4L4 28" stroke="#6e3f17" stroke-width="2"/><rect x="5.5" y="5.5" width="21" height="21" rx="1" fill="none" stroke="#6e3f17" stroke-width="2.5"/>`,
    forma: `<path d="M4 15l5-9 11 2 3 9-8 9-9-2z" fill="#5c688c" ${ST} stroke-linejoin="round"/><path d="M13 27l1.5-5.5L25 7l4 3-10.5 14.5z" fill="#ffb347" ${ST} stroke-linejoin="round"/><path d="M14.5 21.5l4 3" stroke="#0b0d12" stroke-width="1.4"/>`,
    rotor: `<g transform="rotate(-30 16 16)"><rect x="2" y="12" width="28" height="8" rx="1.5" fill="#e0a43a" ${ST}/></g><circle cx="16" cy="16" r="3.2" fill="#1a1d26" stroke="#ffd028" stroke-width="1.5"/><path d="M24 7a11 11 0 0 1 4 6M8 25a11 11 0 0 1-4-6" fill="none" stroke="#e6e8ee" stroke-width="1.6" stroke-linecap="round"/>`,
    luz_azul: luz('#3d8bff'), luz_roja: luz('#ff2b2b'), luz_amarilla: luz('#ffd028'),
    boton_azul: boton('#2f7bff', '<circle cx="16" cy="16" r="6.5" fill="#2f7bff"/>'),
    boton_roja: boton('#e5262a', '<rect x="10" y="10" width="12" height="12" rx="2" fill="#e5262a"/>'),
    boton_amarilla: boton('#ffd028', '<rect x="9" y="9" width="14" height="14" rx="2" fill="#ffd028"/><path d="M16 11.5v5" stroke="#1a1306" stroke-width="2" stroke-linecap="round"/><path d="M12.8 13.6a4.6 4.6 0 1 0 6.4 0" fill="none" stroke="#1a1306" stroke-width="2" stroke-linecap="round"/>'),
    puerta: '<rect x="7" y="3" width="18" height="26" rx="2" fill="#2a1d12" stroke="#7dffb0" stroke-width="2"/><rect x="10" y="7" width="12" height="22" fill="#1f9d6b"/><circle cx="20" cy="19" r="1.8" fill="#ffd028"/>',
    player: '<image href="data:image/png;base64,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" x="1" y="1" width="30" height="30"/>',
    // ---- mono (color del texto) ----
    ayuda: '<circle cx="16" cy="16" r="12"/><path d="M12.5 12.5a3.5 3.5 0 1 1 5 3.2c-1.2.8-1.5 1.3-1.5 2.8"/><path d="M16 23v.5"/>',
    ajustes: '<path d="M5 9h22M5 16h22M5 23h22"/><circle cx="11" cy="9" r="3" fill="#1b2030"/><circle cx="21" cy="16" r="3" fill="#1b2030"/><circle cx="13" cy="23" r="3" fill="#1b2030"/>',
    numero: '<path d="M12 5l-2 22M22 5l-2 22M5 12h22M4 20h22"/>',
    alcance: '<circle cx="16" cy="16" r="11" stroke-dasharray="3 3.5"/><circle cx="16" cy="16" r="2.2" fill="currentColor" stroke="none"/>',
    brillo: '<circle cx="16" cy="16" r="5"/><path d="M16 3v3M16 26v3M3 16h3M26 16h3M7 7l2 2M23 23l2 2M25 7l-2 2M9 23l-2 2"/>',
    velocidad: '<path d="M4 12h12M4 20h8M18 8l8 8-8 8"/>',
    ancho: '<path d="M4 16h24M9 11l-5 5 5 5M23 11l5 5-5 5"/>',
    alto: '<path d="M16 4v24M11 9l5-5 5 5M11 23l5 5 5-5"/>',
    luna: '<path d="M22 5a11 11 0 1 0 5 15A9 9 0 0 1 22 5z"/>',
    gota: '<path d="M16 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z"/>',
    llama: '<path d="M16 3c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 2 4 3 4 0-5-1-8 1-12z"/>',
    rayo: '<path d="M5 27L22 10"/><circle cx="25" cy="7" r="3.5"/><circle cx="6" cy="26" r="2" fill="currentColor" stroke="none"/>',
    aabb: '<rect x="5" y="5" width="22" height="22" stroke-dasharray="4 3"/>',
    enlace: '<circle cx="8" cy="24" r="4"/><circle cx="24" cy="8" r="4"/><path d="M11 21l10-10" stroke-dasharray="2 3"/>',
    reiniciar: '<path d="M26 16a10 10 0 1 1-3-7M26 5v6h-6"/>',
    ruta: '<circle cx="7" cy="16" r="3.5"/><path d="M12 16h8" stroke-dasharray="2 3"/><path d="M25 10l6 6-6 6-6-6z" transform="translate(-3 0)"/>',
    vaiven: '<path d="M6 12h20l-5-5M26 20H6l5 5"/>',
  };
  const MONO = new Set(['ayuda', 'ajustes', 'numero', 'alcance', 'brillo', 'velocidad', 'ancho', 'alto', 'luna', 'gota', 'llama', 'rayo', 'aabb', 'enlace', 'reiniciar', 'ruta', 'vaiven']);

  window.iconoSVG = k => {
    const d = ICONOS[k];
    if (!d) return '';
    return `<svg viewBox="0 0 32 32" aria-hidden="true"${MONO.has(k) ? ' fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"' : ''}>${d}</svg>`;
  };
  window.ponerIcono = (el, k) => { el.innerHTML = window.iconoSVG(k); };
  document.querySelectorAll('[data-icono]').forEach(el => window.ponerIcono(el, el.dataset.icono));
})();
