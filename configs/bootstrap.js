// configs/bootstrap.js
import path from 'path';
import morgan from 'morgan';
import express from 'express';
import session from 'express-session';
import { fileURLToPath } from 'url';
import engine from 'ejs-mate';
import dotenv from 'dotenv';
import flash from 'connect-flash';
import FileStore from 'session-file-store';
import PgSessionStore from './pg_session_store.js';
import sequelize from './database.js';
import fs from 'fs';
import crypto from 'crypto';

import websiteRoutes from '../website/routes.js';
import adminRoutes from '../admin/configs/routes.js';
import { notFoundHandler, viewFlash, viewEnv, viewSession, viewHelpers } from './middlewares.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FileStoreSession = FileStore(session);

dotenv.config();

// Detectar si estamos en Vercel
const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === 'true';

export default function bootstrap(app) {
  // Logs - solo en desarrollo o si está activado
  if (process.env.NODE_ENV !== 'production' || process.env.LOGGING === 'true') {
    app.use(morgan('dev'));
  }

  // Body parsers
  // 5 MB: las fotos de productos y logos viajan como data URL (máx. 3 MB de imagen)
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // CORS middleware - Configurar para Vercel
  app.use((req, res, next) => {
    const allowedOrigins = process.env.CORS_ORIGIN 
      ? process.env.CORS_ORIGIN.split(',') 
      : ['https://*.vercel.app', 'http://localhost:4000', 'http://localhost:3000'];
    
    const origin = req.headers.origin;
    if (allowedOrigins.includes('*') || (origin && allowedOrigins.some(allowed => origin.includes(allowed.replace('*', ''))))) {
      res.header('Access-Control-Allow-Origin', origin || '*');
    }
    
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // Configuración de sesiones - Adaptada para Vercel
  const sessionPath = isVercel 
    ? '/tmp/sessions' 
    : path.join(__dirname, '../../sessions');

  // Crear directorio de sesiones (solo en local)
  if (!isVercel && !fs.existsSync(sessionPath)) {
    fs.mkdirSync(sessionPath, { recursive: true });
  }

  // Configuración de la sesión
  const sessionConfig = {
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24,
      httpOnly: true,
      sameSite: 'lax'
    }
  };

  // En Vercel las sesiones van a PostgreSQL: /tmp no se comparte entre instancias y causaba 401
  if (isVercel) {
    sessionConfig.store = new PgSessionStore();
  } else {
    // En local, usar el path normal
    sessionConfig.store = new FileStoreSession({
      path: sessionPath,
      retries: 0,
      ttl: 60 * 60 * 24
    });
  }

  // Diagnóstico de la conexión a la base de datos (sin sesión; no muestra contraseñas)
  app.get('/healthz', async (req, res) => {
    const info = {
      host: process.env.DB_HOST || null,
      port: process.env.DB_PORT || '5432 (por defecto)',
      user_empieza_con_postgres_punto: (process.env.DB_USER || '').startsWith('postgres.'),
      ssl: process.env.DB_SSL === 'true',
      session_secret_definido: Boolean(process.env.SESSION_SECRET)
    };
    const inicio = Date.now();
    try {
      await sequelize.query('SELECT 1');
      const [[tablas]] = await sequelize.query(
        "SELECT (SELECT COUNT(*) FROM stores) AS locales, (SELECT COUNT(*) FROM users) AS usuarios, " +
        "(SELECT to_regclass('public.sessions') IS NOT NULL) AS tabla_sessions"
      );
      return res.json({ ok: true, ms: Date.now() - inicio, info, tablas });
    } catch (error) {
      return res.status(500).json({ ok: false, ms: Date.now() - inicio, info, error: error.name + ': ' + error.message });
    }
  });

  // Archivos estáticos: van ANTES de la sesión para que CSS/JS/favicon no consulten la base de datos
  const distPath = path.join(__dirname, '../public/dist');
  if (fs.existsSync(distPath)) {
    app.use('/dist', express.static(distPath));
  }
  
  const publicPath = path.join(__dirname, '../public');
  if (fs.existsSync(publicPath)) {
    app.use(express.static(publicPath));
  }

  app.use(session(sessionConfig));
  app.use(flash());

  // Middlewares
  app.use(viewFlash);
  app.use(viewEnv);
  app.use(viewSession);
  app.use(viewHelpers);

  // Vistas - Configurar rutas absolutas para Vercel
  const viewsPath = path.join(__dirname, '../views');
  app.engine('ejs', engine);
  app.set('view engine', 'ejs');
  app.set('views', [viewsPath]);

  // Variables globales
  app.locals.siteTitle = process.env.SITE_TITLE || 'Mi sitio web';
  app.locals.adminEmail = process.env.ADMIN_EMAIL || 'admin@ejemplo.com';

  // Rutas Web
  app.use('/', websiteRoutes);
  app.use('/', adminRoutes);

  // Para SPA de React - Redirigir todas las rutas no encontradas al index.html
  /*
  app.get('/*', (req, res, next) => {
    // Verificar si es una ruta de API o archivo estático
    if (req.path.startsWith('/api/') || req.path.includes('.')) {
      return next();
    }
    // Servir el index.html de React
    const indexPath = path.join(__dirname, '../public/dist/index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      next();
    }
  });*/

  // Errores al leer lo que envía el panel (foto muy pesada, datos cortados)
  app.use('/api/v1/panel', (err, req, res, next) => {
    if (res.headersSent) return next(err);
    const grande = err.type === 'entity.too.large';
    if (!grande && err.type !== 'entity.parse.failed') console.error('[panel]', err);
    return res.status(err.status || 500).json({
      success: false,
      message: grande ? 'Eso pesa demasiado. Si es una foto, usa una de menos de 3 MB.' : 'No se entendió lo enviado. Recarga la página e intenta otra vez.',
      data: null,
      error: err.type || 'ERROR'
    });
  });

  // Middleware 404
  app.use(notFoundHandler);
}