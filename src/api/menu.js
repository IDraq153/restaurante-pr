// Menú del día. Lo publicado vive en el servidor (ver api/cliente.js).
// El borrador sin publicar se queda en este celular (api/almacen.js, clave 'menu-borrador').
//   Menu = { fecha, publicadoA, ejecutivo: { precio, incluye, entradas: [{nombre, agotado}], segundos },
//            extras: { precio, incluye, platos } }
// Cada respuesta emite window 'menu-actualizado' con detail { hoy } (lo usa la navegación).
import { pedir } from './cliente';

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

function avisar(hoy) {
  window.dispatchEvent(new CustomEvent('menu-actualizado', { detail: { hoy } }));
}

// Todo va en fila: así un "publicar" nunca se cruza con un "agotado" que aún se está guardando.
let cola = Promise.resolve();
function enFila(tarea) {
  const r = cola.then(tarea, tarea);
  cola = r.catch(() => {});
  return r;
}

export const obtenerMenu = () => enFila(async () => {
  const datos = await pedir('menu');
  avisar(datos.hoy);
  return datos;
});

export const publicarMenu = (menu) => enFila(async () => {
  const hoy = await pedir('menu', { metodo: 'PUT', cuerpo: { ejecutivo: menu.ejecutivo, extras: menu.extras } });
  avisar(hoy);
  return hoy;
});

export const marcarAgotadoMenu = (lista, nombre, agotado) => enFila(async () => {
  const hoy = await pedir('menu/agotado', { metodo: 'PATCH', cuerpo: { lista, nombre, agotado } });
  avisar(hoy);
  return hoy;
});
