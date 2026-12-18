// src/api/menu.js
// Menú del día. Por ahora vive en localStorage del navegador del dueño.
// Forma de datos (igual que `menuDelDia` en configs/restaurante.js, pero cada
// plato es un objeto { nombre, agotado } en vez de un string):
//   { fecha: 'YYYY-MM-DD',
//     ejecutivo: { precio, incluye, entradas: [{nombre, agotado}], segundos: [...] },
//     extras:    { precio, incluye, platos:   [{nombre, agotado}] } }
// Conversión para la portada (strings): platos.filter(p => !p.agotado).map(p => p.nombre)
// (o mostrar el agotado tachado).

const CLAVE_HOY = 'menu-del-dia';
const CLAVE_ULTIMO = 'menu-del-dia-ultimo';

export function fechaLima(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d); // YYYY-MM-DD
}

export function menuVacio() {
  return {
    fecha: fechaLima(),
    ejecutivo: { precio: 14, incluye: 'Entrada + segundo', entradas: [], segundos: [] },
    extras: { precio: 18, incluye: 'Incluye refresco y postre', platos: [] },
  };
}

function leer(clave) {
  try {
    const crudo = window.localStorage.getItem(clave);
    return crudo ? JSON.parse(crudo) : null;
  } catch {
    return null;
  }
}

function escribir(clave, valor) {
  try {
    window.localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

// TODO backend: GET /api/v1/my-store/menu-del-dia
export async function obtenerMenuDelDia() {
  const guardado = leer(CLAVE_HOY);
  return guardado && guardado.fecha === fechaLima() ? guardado : null;
}

// TODO backend: PUT /api/v1/my-store/menu-del-dia
export async function guardarMenuDelDia(menu) {
  const final = { ...menu, fecha: fechaLima() };
  const ok = escribir(CLAVE_HOY, final) && escribir(CLAVE_ULTIMO, final);
  if (!ok) throw new Error('No se pudo guardar en este dispositivo.');
  return final;
}

// TODO backend: GET /api/v1/my-store/menu-del-dia?ultimo=1  (PUT /api/v1/my-store/menu-del-dia)
export async function obtenerUltimoMenu() {
  return leer(CLAVE_ULTIMO);
}
