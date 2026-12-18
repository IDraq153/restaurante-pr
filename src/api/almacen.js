// src/api/almacen.js
// Guardado simple en localStorage con prefijo 'rest:'. Nunca lanza errores.
//   leer('menu-borrador', null)   -> valor guardado o el valor por defecto
//   guardar('menu-borrador', obj) -> true si se pudo guardar, false si no
// Al guardar emite window 'almacen' con detail { clave } para que otras
// pantallas se enteren (escuchar con window.addEventListener('almacen', ...)).
const PREFIJO = 'rest:';

export function leer(clave, porDefecto = null) {
  try {
    const crudo = window.localStorage.getItem(PREFIJO + clave);
    return crudo === null ? porDefecto : JSON.parse(crudo);
  } catch {
    return porDefecto;
  }
}

export function guardar(clave, valor) {
  try {
    window.localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
  } catch {
    return false;
  }
  try {
    window.dispatchEvent(new CustomEvent('almacen', { detail: { clave } }));
  } catch { /* sin eventos */ }
  return true;
}

export function borrar(clave) {
  try {
    window.localStorage.removeItem(PREFIJO + clave);
    window.dispatchEvent(new CustomEvent('almacen', { detail: { clave } }));
  } catch { /* nada */ }
}
