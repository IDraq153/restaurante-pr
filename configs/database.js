import { Sequelize } from 'sequelize';
import pg from 'pg'; // <-- Forzar la inclusión del paquete en el build de Vercel
import dotenv from 'dotenv';
import { sslBase } from './seguridad.js';

dotenv.config();

const sequelize = new Sequelize(
  process.env.DB_NAME || 'postgres',
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432,
    dialect: 'postgres',
    dialectModule: pg, // <-- Asignar directamente el conector
    logging: process.env.NODE_ENV !== 'production' ? console.log : false,
    pool: {
      max: 1, // Una conexión por instancia serverless para no agotar el pooler de Supabase
      min: 0,
      acquire: 30000,
      idle: 3000
    },
    dialectOptions: sslBase()
  }
);

export default sequelize;