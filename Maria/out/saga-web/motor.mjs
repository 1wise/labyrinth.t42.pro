// Timestamp: 2026-12-16 | Version: 0.4.0 | Author & Credits: https://www.alawise.es/1-s
// Match t42d/zorro.py. The cast never gets to decide which squares are legal.
export const cols = 'abcdefgh';
export const inicio = ['b8', 'd8', 'f8', 'h8'];

export function vecinos(pos, ocupadas, baja = false) {
  const x = cols.indexOf(pos[0]);
  const y = Number(pos[1]);
  const libres = [];
  for (const fila of baja ? [y - 1] : [y + 1, y - 1]) {
    if (fila < 1 || fila > 8) continue;
    for (const col of [x - 1, x + 1]) {
      if (!cols[col]) continue;
      const casilla = cols[col] + fila;
      if (!ocupadas.includes(casilla)) libres.push(casilla);
    }
  }
  return libres;
}

export function respuesta(pos, guardia) {
  // Move a trailing guard first. Coordinates settle ties independently of ID.
  const candidatas = [];
  for (const orig of guardia) {
    for (const dest of vecinos(orig, [...guardia, pos], true)) {
      const dist = Math.abs(cols.indexOf(dest[0]) - cols.indexOf(pos[0]))
        + Math.abs(Number(dest[1]) - Number(pos[1]));
      candidatas.push({orig, dest, dist});
    }
  }
  candidatas.sort((a, b) => b.orig[1] - a.orig[1] || a.dist - b.dist
    || a.orig.localeCompare(b.orig) || a.dest.localeCompare(b.dest));
  return candidatas[0];
}

export function turno(pos, guardia, dest) {
  if (!vecinos(pos, guardia).includes(dest)) throw new Error('Casilla inaccesible');
  const paso = respuesta(dest, guardia);
  if (dest[1] === '8' || !paso) return {pos: dest, guardia, fase: 'salida'};
  const sig = guardia.map(c => c === paso.orig ? paso.dest : c);
  const fase = vecinos(dest, sig).length ? 'juego' : 'cerco';
  return {pos: dest, guardia: sig, fase, paso};
}

export function muestra() {
  return {vistas: [], cuentas: [0, 0, 0, 0], lineas: [0, 0, 0, 0]};
}

export function contar(datos, pos, i, orden) {
  if (!datos || datos.vistas.length >= 6 || datos.vistas.includes(pos)) return;
  datos.vistas.push(pos);
  datos.cuentas[i]++;
  datos.lineas[i] |= 1 << orden;
}

export function proponer({cuentas, lineas}) {
  if (cuentas.reduce((a, b) => a + b, 0) !== 6) return [];
  const pareja = cuentas.filter(n => n === 3).length === 2;
  const candidatos = cuentas.flatMap((n, i) => n >= 5 || (pareja && n === 3) ? [i] : []);
  // At least two different button positions must support each suggestion.
  return candidatos.every(i => lineas[i] & (lineas[i] - 1)) ? candidatos : [];
}

