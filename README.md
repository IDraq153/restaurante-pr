# Web del restaurante

Página pública (menú del día, carta, horario, ubicación) y panel para que el administrador la actualice.
Node y Express con vistas EJS; el panel está hecho con React y Vite.

## Instalar y correr

    npm install
    npm run build        # arma el panel
    node server.js       # abre http://localhost:3000

Para programar, `npm run dev` recompila el panel y reinicia el servidor al guardar.

## Entrar al panel

Dirección: `http://localhost:3000/enterprises/menu`

Por ahora, fuera de producción, el panel se abre sin contraseña desde la misma computadora
y desde los celulares conectados al mismo wifi (`http://IP-de-la-computadora:3000/enterprises/menu`).
Cualquiera en ese wifi puede editar, así que no lo uses en un wifi que compartas con clientes:
pon `PANEL_SIN_LOGIN=false` en el archivo `.env` para pedir siempre el login.
El login necesita la base de datos configurada en `.env`.

Para crear el administrador, o cambiarle la contraseña si la olvidó:

```
npm run db:up
npm run crear-admin -- correo@ejemplo.com
```

La contraseña se muestra una sola vez. Tras 10 intentos fallidos el login se bloquea 15 minutos.

## Dónde se guardan los datos

- Menú, carta, horario y datos del local: `datos/restaurante.json` (otra carpeta con `DATOS_DIR`).
- Fotos subidas: `public/assets/img/uploads/`.

Ninguna de las dos va a git. Para respaldar, copia esas dos carpetas a otro lugar; para restaurar,
devuélvelas a su sitio. Si el archivo de datos se daña, la web muestra los valores de ejemplo y deja
una copia `restaurante.json.danado` en la misma carpeta.

Mientras no se guarde nada desde el panel, se muestra lo escrito en `configs/restaurante.js`.

## Qué falta para publicarlo en internet

- Guardar los datos en una base de datos. En Vercel el disco no se conserva: hoy el panel responde
  "Falta conectar la base de datos para guardar en internet". El cambio va en `configs/almacen_datos.js`.
- Definir `NODE_ENV=production`, `SESSION_SECRET` y los datos de la base (`DB_*`), y crear la cuenta del administrador.
- Para las fotos en Vercel, `SUPABASE_URL` y `SUPABASE_SECRET_KEY`.
- La recuperación de contraseña todavía es de muestra: no envía correos.
- Confirmar los datos marcados como PENDIENTE en `configs/restaurante.js` y subir fotos reales.
