import sequelize from '../../configs/database.js';

/**
 * Suma un intento y devuelve cuántos van en los últimos 15 minutos.
 * Vive en la base porque en Vercel cada petición puede caer en otra instancia.
 */
const add = async (ip) => {
  const [fila] = await sequelize.query(
    `INSERT INTO login_attempts AS l (ip, attempts, expires_at)
     VALUES (:ip, 1, NOW() + INTERVAL '15 minutes')
     ON CONFLICT (ip) DO UPDATE SET
       attempts   = CASE WHEN l.expires_at < NOW() THEN 1 ELSE l.attempts + 1 END,
       expires_at = CASE WHEN l.expires_at < NOW() THEN EXCLUDED.expires_at ELSE l.expires_at END
     RETURNING attempts`,
    { replacements: { ip }, type: 'SELECT' }
  );
  return fila.attempts;
};

/** Al entrar bien se olvidan los intentos de esa IP y los ya vencidos. */
const clear = async (ip) => {
  await sequelize.query('DELETE FROM login_attempts WHERE ip = :ip OR expires_at < NOW()', { replacements: { ip } });
};

export default { add, clear };
