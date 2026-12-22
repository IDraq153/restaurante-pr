// configs/acceso_panel.js
// Quién puede entrar al panel y a su API.
// TEMPORAL: mientras no haya base de datos del restaurante, fuera de producción el
// panel se abre sin login, pero solo desde esta computadora o desde la red del local.
// Desde cualquier otro sitio pide login. Para pedirlo siempre: PANEL_SIN_LOGIN=false en el .env.
import { BlockList, isIP } from 'node:net';
import { requireRole } from './middlewares.js';

const redes = new BlockList();
redes.addSubnet('127.0.0.0', 8, 'ipv4');
redes.addSubnet('10.0.0.0', 8, 'ipv4');
redes.addSubnet('172.16.0.0', 12, 'ipv4');
redes.addSubnet('192.168.0.0', 16, 'ipv4');
redes.addAddress('::1', 'ipv6');
redes.addSubnet('fc00::', 7, 'ipv6');

const esLocal = (ip) => {
  const limpia = String(ip || '').replace(/^::ffff:/i, '');
  const tipo = isIP(limpia);
  return tipo !== 0 && redes.check(limpia, tipo === 4 ? 'ipv4' : 'ipv6');
};

// El nombre con el que se abrió la página también debe ser de casa: así una web ajena
// que apunte su dominio a tu computadora no puede usar el panel.
const nombreLocal = (host) => {
  let nombre;
  try { nombre = new URL(`http://${host}`).hostname.replace(/^\[|\]$/g, ''); } catch { return false; }
  return isIP(nombre) ? esLocal(nombre) : !nombre.includes('.') || /\.(local|localhost)$/.test(nombre);
};

export function entraSinLogin(req) {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL || process.env.PANEL_SIN_LOGIN === 'false') return false;
  // Con x-forwarded-for hay un intermediario: la visita puede venir de internet
  if (req.headers['x-forwarded-for'] !== undefined || req.headers.forwarded !== undefined) return false;
  return esLocal(req.socket.remoteAddress) && nombreLocal(req.headers.host);
}

const conLogin = requireRole('enterprises');
export const accesoPanel = (req, res, next) => (entraSinLogin(req) ? next() : conLogin(req, res, next));

const negar = (res, status, message, error) => res.status(status).json({ success: false, message, data: null, error });

export function accesoApiPanel(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (entraSinLogin(req)) return next();
  if (!req.session?.correo || !req.session?.role) return negar(res, 401, 'Tu sesión terminó. Vuelve a entrar para guardar.', 'SIN_SESION');
  if (req.session.role !== 'enterprises') return negar(res, 403, 'Esta cuenta no tiene acceso al panel del restaurante.', 'SIN_PERMISO');
  return next();
}

// Los cambios solo se aceptan como JSON y desde la misma página (evita que otra web los envíe)
export function soloJson(req, res, next) {
  if (['GET', 'HEAD'].includes(req.method)) return next();
  const origen = req.headers.origin;
  if (origen !== undefined) {
    let host = null;
    try { host = new URL(origen).host; } catch { /* origen no válido */ }
    if (host !== req.headers.host) return negar(res, 403, 'Los cambios solo se pueden hacer desde el panel.', 'ORIGEN_NO_PERMITIDO');
  }
  if (!req.is('application/json')) return negar(res, 415, 'No se entendió lo enviado. Recarga la página e intenta otra vez.', 'SOLO_JSON');
  return next();
}
