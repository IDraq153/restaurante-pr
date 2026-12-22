-- migrate:up

-- Intentos de inicio de sesión por IP (ver admin/repositories/login_attempts_repository.js)
CREATE TABLE login_attempts (
  ip         VARCHAR(45) PRIMARY KEY,
  attempts   INTEGER     NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

-- Borra las contraseñas en texto plano (incluidas las de prueba '123'): esas cuentas ya no
-- pueden entrar. No se borran los usuarios porque sus locales y pedidos dependen de ellos.
-- Para dar acceso: npm run crear-admin -- correo@ejemplo.com
UPDATE users SET password = '!' WHERE password NOT LIKE 'scrypt$%';

-- Cierra las sesiones abiertas con esas contraseñas
DELETE FROM sessions;

-- migrate:down

DROP TABLE login_attempts;
