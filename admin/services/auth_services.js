import userRepository from '../repositories/users_repository.js';
import loginAttempts from '../repositories/login_attempts_repository.js';
import { verifyPassword } from './password.js';

// shortcut: el límite es por IP; detrás de un proxy sin "trust proxy" todos comparten IP, configurarlo si se publica fuera de Vercel
const MAX_ATTEMPTS = 10;

/**
 * Valida correo y contraseña contra la base de datos.
 * Devuelve { ok: true, user } o { ok: false, reason }.
 * reason: 'TOO_MANY_ATTEMPTS' | 'INVALID_CREDENTIALS' | 'ACCOUNT_BLOCKED' | 'ACCOUNT_PENDING' | 'ACCOUNT_REJECTED'
 */
export const authenticate = async (email, password, ip) => {
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return { ok: false, reason: 'INVALID_CREDENTIALS' };
  }

  // Se cuenta antes de comparar para que muchas peticiones a la vez no se salten el límite
  if (await loginAttempts.add(ip) > MAX_ATTEMPTS) {
    return { ok: false, reason: 'TOO_MANY_ATTEMPTS' };
  }

  const user = await userRepository.findByEmailWithPassword(email.trim().toLowerCase());

  if (!await verifyPassword(password, user?.password)) {
    return { ok: false, reason: 'INVALID_CREDENTIALS' };
  }

  await loginAttempts.clear(ip);

  if (user.status === 'pendiente') {
    return { ok: false, reason: 'ACCOUNT_PENDING' };
  }

  if (user.status === 'rechazado') {
    return { ok: false, reason: 'ACCOUNT_REJECTED' };
  }

  if (user.status !== 'activo') {
    return { ok: false, reason: 'ACCOUNT_BLOCKED' };
  }

  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      role: user.role.name
    }
  };
};
