// configs/seguridad.js
// Protecciones generales del servidor: cabeceras, otras webs permitidas y conexión a la base.

// La página no se puede mostrar dentro de otra web ni enviar sus formularios a otro sitio
export function cabeceras(req, res, next) {
  res.set({
    'Content-Security-Policy': "frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'",
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  if (process.env.NODE_ENV === 'production') res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
}

// Solo las webs escritas completas en CORS_ORIGIN (separadas por comas) pueden usar la API. Vacío = ninguna.
export function otrasWebs(req, res, next) {
  const permitidas = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
  const { origin } = req.headers;
  if (permitidas.length) res.vary('Origin');
  if (!origin || !permitidas.includes(origin)) return next();
  res.set({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Credentials': 'true'
  });
  return req.method === 'OPTIONS' ? res.sendStatus(204) : next();
}

// Con el certificado en DB_SSL_CA se comprueba que la base sea la verdadera.
// Sin él la conexión va cifrada pero sin comprobar, para no dejar sin base a quien ya la usa así.
export function sslBase() {
  if (process.env.DB_SSL !== 'true') return {};
  const ca = process.env.DB_SSL_CA?.replace(/\\n/g, '\n').trim();
  if (!ca) console.warn('[base] Falta DB_SSL_CA: no se comprueba la identidad de la base de datos.');
  return { ssl: ca ? { require: true, rejectUnauthorized: true, ca } : { require: true, rejectUnauthorized: false } };
}
