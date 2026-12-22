// Crea el administrador del panel o le cambia la contraseña.
// Uso: npm run crear-admin -- correo@ejemplo.com
import { randomBytes } from 'node:crypto';
import sequelize from '../configs/database.js';
import { hashPassword } from '../admin/services/password.js';

sequelize.options.logging = false; // que la contraseña cifrada no salga en la consola

const correo = (process.argv[2] || '').trim().toLowerCase();

try {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length > 60) {
    throw new Error('Escribe un correo válido: npm run crear-admin -- correo@ejemplo.com');
  }
  const password = randomBytes(12).toString('base64url');
  const filas = await sequelize.query(
    `INSERT INTO users (email, password, status, role_id)
     SELECT :correo, :hash, 'activo', id FROM roles WHERE name = 'enterprises'
     ON CONFLICT (email) DO UPDATE
       SET password = EXCLUDED.password, status = 'activo', role_id = EXCLUDED.role_id
     RETURNING id`,
    { replacements: { correo, hash: await hashPassword(password) }, type: 'SELECT' }
  );
  if (!filas.length) throw new Error('Falta el rol "enterprises". Ejecuta primero: npm run db:up');
  console.log(`Correo:     ${correo}\nContraseña: ${password}\nGuárdala ahora: no se vuelve a mostrar.`);
} catch (error) {
  console.error('No se pudo crear el administrador:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
