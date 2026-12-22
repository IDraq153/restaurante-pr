// admin/apis/panel_apis.js
// API del panel (/api/v1/panel/...): lo que se guarda aquí es lo que ve el público.
import { ok, fail } from './responses.js';
import { serviceError } from '../services/errors.js';
import { saveImage, haySupabase } from '../services/images_services.js';
import { leer, actualizar, sinDisco } from '../../configs/almacen_datos.js';
import { cartaDe, horarioDe, localDe, fechaLima, menuPublico } from '../../configs/datos_restaurante.js';
import {
  validarMenu, validarCarta, validarHorario, validarLocal,
  validarAgotadoMenu, validarAgotadoCarta
} from '../../configs/validaciones.js';

const responder = (mensaje, errorMensaje, accion) => async (req, res) => {
  try {
    return ok(res, mensaje, await accion(req));
  } catch (error) {
    if (!error.status) console.error('[panel]', error);
    return fail(res, error, errorMensaje);
  }
};

const MAX_FRECUENTES = 20;

// Nombres del historial, los más usados primero
function frecuentes(menus, sacar) {
  const cuenta = new Map();
  [...menus].reverse().forEach((m) => sacar(m).forEach(({ nombre }) => {
    const clave = nombre.toLocaleLowerCase('es');
    const previo = cuenta.get(clave) || { nombre, veces: 0 };
    previo.veces += 1;
    cuenta.set(clave, previo);
  }));
  return [...cuenta.values()].sort((a, b) => b.veces - a.veces).slice(0, MAX_FRECUENTES).map((x) => x.nombre);
}

export const obtenerMenu = responder('Menú obtenido', 'No se pudo leer el menú', async () => {
  const { menus } = await leer();
  const fecha = fechaLima();
  const hoy = menus.find((m) => m.fecha === fecha);
  const anterior = menus.filter((m) => m.fecha < fecha).pop();
  return {
    hoy: hoy ? menuPublico(hoy) : null,
    anterior: anterior ? menuPublico(anterior) : null,
    frecuentes: {
      entradas: frecuentes(menus, (m) => m.ejecutivo.entradas),
      segundos: frecuentes(menus, (m) => m.ejecutivo.segundos),
      platos: frecuentes(menus, (m) => m.extras.platos)
    }
  };
});

export const guardarMenu = responder('Menú publicado', 'No se pudo publicar el menú', (req) => {
  const menu = validarMenu(req.body);
  return actualizar((datos) => {
    const fecha = fechaLima();
    const ahora = new Date().toISOString();
    const nuevo = { fecha, publicadoA: ahora, actualizadoA: ahora, ...menu };
    datos.menus = [...datos.menus.filter((m) => m.fecha !== fecha), nuevo];
    return menuPublico(nuevo);
  });
});

export const agotadoMenu = responder('Plato actualizado', 'No se pudo cambiar el plato', (req) => {
  const { lista, nombre, agotado } = validarAgotadoMenu(req.body);
  return actualizar((datos) => {
    const fecha = fechaLima();
    const menu = datos.menus.find((m) => m.fecha === fecha);
    if (!menu) throw serviceError(404, 'SIN_MENU_HOY', 'Todavía no publicaste el menú de hoy');
    const platos = lista === 'platos' ? menu.extras.platos : menu.ejecutivo[lista];
    const plato = platos.find((p) => p.nombre.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'));
    if (!plato) throw serviceError(404, 'PLATO_NO_EXISTE', `No encontramos "${nombre}" en el menú de hoy`);
    plato.agotado = agotado;
    menu.actualizadoA = new Date().toISOString();
    return menuPublico(menu);
  });
});

export const obtenerCarta = responder('Carta obtenida', 'No se pudo leer la carta', async () => cartaDe(await leer()));

export const guardarCarta = responder('Carta guardada', 'No se pudo guardar la carta', (req) => {
  const carta = validarCarta(req.body);
  return actualizar((datos) => { datos.carta = carta; return carta; });
});

export const agotadoCarta = responder('Producto actualizado', 'No se pudo cambiar el producto', (req) => {
  const { id, agotado } = validarAgotadoCarta(req.body);
  return actualizar((datos) => {
    const carta = cartaDe(datos);
    const producto = carta.flatMap((c) => c.productos).find((p) => p.id === id);
    if (!producto) throw serviceError(404, 'PRODUCTO_NO_EXISTE', 'Ese producto ya no está en la carta. Recarga la página');
    producto.agotado = agotado;
    datos.carta = carta;
    return carta;
  });
});

export const obtenerHorario = responder('Horario obtenido', 'No se pudo leer el horario', async () => horarioDe(await leer()));

export const guardarHorario = responder('Horario guardado', 'No se pudo guardar el horario', (req) => {
  const horario = validarHorario(req.body);
  return actualizar((datos) => { datos.horario = horario; return horario; });
});

export const obtenerLocal = responder('Datos obtenidos', 'No se pudieron leer los datos del local', async () => localDe(await leer()));

export const guardarLocal = responder('Datos guardados', 'No se pudieron guardar los datos del local', (req) => {
  const local = validarLocal(req.body);
  return actualizar((datos) => { datos.local = local; return local; });
});

export const subirFoto = responder('Foto subida', 'No se pudo subir la foto', async (req) => {
  if (sinDisco() && !haySupabase()) throw serviceError(503, 'SIN_ALMACEN_DE_FOTOS', 'Falta configurar Supabase para guardar fotos en internet.');
  const { imagen, carpeta } = req.body || {};
  if (!['products', 'stores'].includes(carpeta)) throw serviceError(400, 'DATOS_INVALIDOS', 'No sabemos dónde guardar la foto');
  return { url: await saveImage(imagen, carpeta) };
});
