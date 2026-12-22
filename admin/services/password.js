import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);
const OPCIONES = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const LARGO = 32;

/** Devuelve "scrypt$sal$hash" (73 caracteres; la columna users.password admite 100). */
export const hashPassword = async (password) => {
  const sal = randomBytes(16).toString('base64url');
  const hash = await derivar(password, sal, LARGO, OPCIONES);
  return `scrypt$${sal}$${hash.toString('base64url')}`;
};

/** Lo que no esté cifrado (texto plano antiguo, usuario inexistente) nunca es válido. */
export const verifyPassword = async (password, guardada) => {
  const [tipo, sal = '', hash] = String(guardada).split('$');
  // Se calcula siempre, para que el tiempo de respuesta no revele qué correos existen
  const calculado = await derivar(password, sal, LARGO, OPCIONES);
  const esperado = Buffer.from(hash || '', 'base64url');
  return tipo === 'scrypt' && esperado.length === LARGO && timingSafeEqual(calculado, esperado);
};
