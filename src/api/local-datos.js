// src/api/local-datos.js
// Datos del local (Mi local) y horario. Se guardan en localStorage vía almacen.js.
// Si no hay nada guardado, se siembra con los valores de configs/restaurante.js.
import config from '../../configs/restaurante';
import { leer, guardar } from './almacen';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

function copia(x) {
  return JSON.parse(JSON.stringify(x));
}

function localPorDefecto() {
  const d = config.delivery || {};
  const r = config.redes || {};
  return {
    nombre: config.nombre || '',
    eslogan: config.eslogan || '',
    logo: '',
    whatsapp: String(config.whatsapp || '').replace(/\D/g, '').replace(/^51/, ''),
    telefono: config.telefono || '',
    direccion: config.direccion || '',
    fachada: '',
    mapaLink: config.mapaLink || '',
    delivery: {
      activo: d.activo !== false,
      zonas: Array.isArray(d.zonas) ? [...d.zonas] : [],
      costo: d.costo || '',
      tiempo: d.tiempo || '',
    },
    redes: {
      facebook: r.facebook || '',
      instagram: r.instagram || '',
      tiktok: r.tiktok || '',
      resenasGoogle: r.resenasGoogle || '',
    },
  };
}

function horarioPorDefecto() {
  const base = Array.isArray(config.horario) ? config.horario : [];
  return DIAS.map((dia, i) => {
    const h = base[i] || {};
    const cerrado = h.cerrado === true;
    return {
      dia,
      abre: cerrado ? '12:00' : h.abre || '12:00',
      cierra: cerrado ? '16:00' : h.cierra || '16:00',
      cerrado,
    };
  });
}

// Devuelve siempre un objeto completo (mezcla lo guardado con los valores por defecto).
export function obtenerLocal() {
  const base = localPorDefecto();
  const g = leer('local', null);
  if (!g || typeof g !== 'object') {
    guardar('local', base);
    return copia(base);
  }
  return {
    ...base,
    ...g,
    delivery: { ...base.delivery, ...(g.delivery || {}), zonas: Array.isArray(g.delivery?.zonas) ? g.delivery.zonas : base.delivery.zonas },
    redes: { ...base.redes, ...(g.redes || {}) },
  };
}

export function guardarLocal(datos) {
  return guardar('local', datos);
}

// Devuelve 7 filas {dia, abre, cierra, cerrado} de lunes a domingo.
export function obtenerHorario() {
  const base = horarioPorDefecto();
  const g = leer('horario', null);
  if (!Array.isArray(g) || g.length !== 7) {
    guardar('horario', base);
    return copia(base);
  }
  return base.map((b, i) => ({ ...b, ...g[i], dia: b.dia }));
}

export function guardarHorario(horario) {
  return guardar('horario', horario);
}
