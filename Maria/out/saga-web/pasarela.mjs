/*
 * Timestamp: 2026-12-19
 * Version: 0.7.2
 * Isolated Phase 1 -> Phase 2 navigation link builder for fox.t42.pro
 * Author and Credits: https://www.alawise.es/1-s
 */

// Labyrinth reads the URL hash on entry. Only the deterministic reading key
// (or garden seal) crosses over; private notes, profiles, and API keys stay local.
export function destino({ clave, sello, mod_eqp = false } = {}) {
  const url = new URL('https://labyrinth.t42.pro/');
  const datos = new URLSearchParams({ from: 'fox' });
  if (typeof clave === 'string' && /^(?:F7-[0-9A-F]{8}-[1-4]{1,8}|G[1-4]{1,8}|[1-4]{4,160})$/.test(clave)) {
    datos.set('clave', clave);
  } else if (['mano', 'golpes', 'freno'].includes(sello)) {
    datos.set('sello', sello);
    datos.set('receta', 'AUX-R2');
  } else {
    return null;
  }
  // Surface Labyrinth's Team Setup gate only when cooperative team mode applies.
  if (mod_eqp) datos.set('tm_mod', 'team');
  url.hash = datos.toString();
  return url.href;
}

// Explicit navigation only: noopener + noreferrer guarantees zero cross-tab back-channel.
export function paso(pase) {
  const url = destino(pase);
  if (!url) return null;
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.target = '_blank';
  enlace.rel = 'noopener noreferrer';
  enlace.className = 'pasarela';
  enlace.textContent = pase.sello ? 'Llevar el billete al Laberinto' : 'Continuar en el Laberinto con mi clave';
  enlace.title = 'Abrir labyrinth.t42.pro en otra pestaña';
  return enlace;
}
