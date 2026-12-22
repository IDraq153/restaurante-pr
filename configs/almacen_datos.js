// configs/almacen_datos.js
// Dónde se guarda lo que el administrador publica: datos/restaurante.json
// (o la carpeta de la variable DATOS_DIR). En Vercel, donde el disco no se conserva,
// va a la tabla restaurant_data de la base de datos. El resto del código solo usa
//   await leer()                  -> { menus, carta?, horario?, local? }
//   await actualizar(fn)          -> fn(datos) cambia los datos y se guardan
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sequelize from './database.js';
import { serviceError } from '../admin/services/errors.js';
import { validarMenu, validarCarta, validarHorario, validarLocal } from './validaciones.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const MAX_MENUS = 60;

const archivo = () => path.join(path.resolve(RAIZ, process.env.DATOS_DIR || 'datos'), 'restaurante.json');

// Guarda una copia de un archivo dañado, sin pisar copias anteriores distintas
async function copiaDanado(ruta, contenido) {
  const base = `${ruta}.danado`;
  try {
    const previa = await fs.readFile(base, 'utf8');
    if (previa === contenido) return;
    const otra = `${base}-${Date.now()}`;
    await fs.writeFile(otra, contenido, { flag: 'wx' });
    console.error(`[datos] Archivo dañado. Copia en ${otra}`);
  } catch (error) {
    if (error.code === 'EEXIST') return;
    if (error.code !== 'ENOENT') throw error;
    await fs.writeFile(base, contenido);
    console.error(`[datos] Archivo dañado. Copia en ${base}`);
  }
}

const fechaValida = (f) => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);
const momento = (m) => (typeof m === 'string' && !Number.isNaN(Date.parse(m)) ? m : null);

// Se queda solo con las partes que están bien escritas; avisa si algo sobraba
function revisar(crudo) {
  const datos = { menus: [] };
  let danado = false;
  const intentar = (fn) => { try { return fn(); } catch { danado = true; return undefined; } };

  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return { datos, danado: true };

  if (crudo.menus !== undefined) {
    if (!Array.isArray(crudo.menus)) danado = true;
    else {
      crudo.menus.forEach((m) => {
        const limpio = intentar(() => {
          if (!fechaValida(m?.fecha)) throw new Error('fecha');
          return {
            fecha: m.fecha,
            publicadoA: momento(m.publicadoA),
            actualizadoA: momento(m.actualizadoA) || momento(m.publicadoA),
            ...validarMenu(m)
          };
        });
        if (limpio) datos.menus.push(limpio);
      });
      datos.menus.sort((a, b) => a.fecha.localeCompare(b.fecha));
    }
  }
  const secciones = { carta: validarCarta, horario: validarHorario, local: validarLocal };
  for (const [nombre, validar] of Object.entries(secciones)) {
    if (crudo[nombre] === undefined) continue;
    const limpio = intentar(() => validar(crudo[nombre]));
    if (limpio) datos[nombre] = limpio;
  }
  return { datos, danado };
}

async function cargarDeBase(transaction) {
  const [fila] = await sequelize.query(
    `SELECT data FROM restaurant_data WHERE id = 'actual' ${transaction ? 'FOR UPDATE' : ''}`,
    { type: 'SELECT', transaction }
  );
  const { datos, danado } = revisar(fila?.data);
  if (danado) console.error('[datos] Hay datos dañados en restaurant_data');
  // Al guardar se perdería lo dañado: antes queda una copia
  if (danado && fila && transaction) {
    await sequelize.query(
      "INSERT INTO restaurant_data (id, data) SELECT :copia, data FROM restaurant_data WHERE id = 'actual'",
      { replacements: { copia: `danado-${Date.now()}` }, transaction }
    );
  }
  return datos;
}

async function cargar() {
  const ruta = archivo();
  let contenido;
  try {
    contenido = await fs.readFile(ruta, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { menus: [] };
    throw error;
  }
  let crudo = null;
  try { crudo = JSON.parse(contenido.replace(/^\uFEFF/, '')); } catch { /* queda como dañado */ }
  const { datos, danado } = revisar(crudo);
  if (danado) await copiaDanado(ruta, contenido);
  return datos;
}

// Lectura para mostrar: si algo falla la web sigue con los valores por defecto
export async function leer() {
  try {
    if (!sinDisco()) return await cargar();
    // Si la base no responde, la página pública no se queda esperando
    return await Promise.race([
      cargarDeBase(),
      new Promise((_, fallar) => { setTimeout(fallar, 5000, new Error('la base de datos no responde')).unref(); })
    ]);
  } catch (error) {
    console.error('[datos] No se pudo leer:', error.message);
    return { menus: [] };
  }
}

// Windows puede negar el reemplazo un instante (antivirus, otro programa leyendo)
async function renombrar(origen, destino) {
  for (let intento = 1; ; intento += 1) {
    try {
      return await fs.rename(origen, destino);
    } catch (error) {
      if (intento >= 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error;
      await new Promise((listo) => setTimeout(listo, intento * 40));
    }
  }
}

async function escribir(datos) {
  const ruta = archivo();
  await fs.mkdir(path.dirname(ruta), { recursive: true });
  const temporal = `${ruta}.${randomUUID()}.tmp`;
  try {
    const f = await fs.open(temporal, 'w');
    try {
      await f.writeFile(JSON.stringify(datos, null, 2));
      await f.sync();
    } finally {
      await f.close();
    }
    await renombrar(temporal, ruta);
  } finally {
    await fs.rm(temporal, { force: true }).catch(() => {});
  }
}

export const sinDisco = () => Boolean(process.env.VERCEL);
export const errorSinDisco = () => serviceError(503, 'SIN_BASE_DE_DATOS', 'Falta conectar la base de datos para guardar en internet.');

const ordenar = (datos) => {
  datos.menus = datos.menus.sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-MAX_MENUS);
};

// FOR UPDATE hace la fila entre instancias: dos guardados a la vez no se pisan
const actualizarEnBase = (cambio) => sequelize.transaction(async (transaction) => {
  const datos = await cargarDeBase(transaction);
  const resultado = await cambio(datos);
  ordenar(datos);
  await sequelize.query(
    `INSERT INTO restaurant_data (id, data) VALUES ('actual', CAST(:datos AS jsonb))
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
    { replacements: { datos: JSON.stringify(datos) }, transaction }
  );
  return resultado;
});

// Los guardados van en fila para que dos a la vez no se pisen
let fila = Promise.resolve();

export function actualizar(cambio) {
  const turno = fila.then(async () => {
    if (sinDisco()) {
      if (!process.env.DB_HOST) throw errorSinDisco();
      return actualizarEnBase(cambio);
    }
    const datos = await cargar();
    const resultado = await cambio(datos);
    ordenar(datos);
    await escribir(datos);
    return resultado;
  });
  fila = turno.catch(() => {});
  return turno;
}
