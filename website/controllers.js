// website/controllers.js
import { authenticate } from '../admin/services/auth_services.js';
import { leer } from '../configs/almacen_datos.js';
import {
  armarRestaurante, restauranteActual, menuDelDia, fechaLima, fechaTexto, hora12
} from '../configs/datos_restaurante.js';

const ZONA = 'America/Lima';
const HORA_DIA = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

// Convierte "HH:MM" a minutos desde medianoche (null si no es válido)
const aMinutos = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// Hora actual de Lima: índice de día (0 = lunes) y minutos desde medianoche
const ahoraLima = () => {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(new Date());
  const get = (t) => partes.find((p) => p.type === t)?.value;
  return {
    dia: HORA_DIA[get('weekday')] ?? 0,
    minutos: (Number(get('hour')) % 24) * 60 + Number(get('minute'))
  };
};

// Calcula en el servidor si está abierto ahora y el texto del estado
export function estadoAbierto(horario = []) {
  const { dia, minutos } = ahoraLima();
  const hoy = horario[dia];
  const abre = hoy && !hoy.cerrado ? aMinutos(hoy.abre) : null;
  const cierra = hoy && !hoy.cerrado ? aMinutos(hoy.cierra) : null;
  const abierto = abre !== null && cierra !== null && minutos >= abre && minutos < cierra;

  let texto;
  if (abierto) {
    texto = `Abierto ahora, hasta las ${hora12(hoy.cierra)}`;
  } else if (abre !== null && minutos < abre) {
    texto = `Cerrado. Abre hoy a las ${hora12(hoy.abre)}`;
  } else {
    texto = 'Cerrado';
    for (let i = 1; i <= 7; i += 1) {
      const d = horario[(dia + i) % 7];
      if (d && !d.cerrado && aMinutos(d.abre) !== null) {
        texto = `Cerrado. Abre ${i === 1 ? 'mañana' : `el ${d.dia.toLowerCase()}`} a las ${hora12(d.abre)}`;
        break;
      }
    }
  }
  return { abierto, texto, indiceHoy: dia, hoy: hoy || null };
}

// Portada pública: no depende de la base de datos, nunca se cae por ella
export async function home(req, res) {
  const datos = await leer();
  const restaurante = armarRestaurante(datos);
  let estado;
  try {
    estado = estadoAbierto(restaurante.horario);
  } catch (error) {
    console.error('Error al calcular el horario:', error);
    estado = { abierto: false, texto: '', indiceHoy: -1, hoy: null };
  }

  return res.render('website/home', {
    title: restaurante.seo.titulo,
    currentPage: 'home',
    r: restaurante,
    estado,
    carta: restaurante.carta,
    dia: menuDelDia(datos),
    fechaHoy: fechaTexto(),
    hora12
  });
}

export async function login(req, res) {
  res.render('website/login', {
    title: 'Login',
    r: await restauranteActual(),
    log_in_out: esta_logeado(req),
  });
}

export function logout(req, res) {
  req.session.destroy(err => {
    if (err) {
      console.error('Error al cerrar sesión:', err);
      return res.redirect('/');
    }

    // Limpia la cookie de sesión (opcional pero recomendado)
    res.clearCookie('connect.sid');

    // Redirige al login
    res.redirect('/sign-in');
  });
}

export async function ingresar(req, res) {
  const { correo, password } = req.body;

  const renderError = async (mensaje) =>
    res.render('website/login', {
      title: 'Login',
      r: await restauranteActual(),
      mensaje,
      error: mensaje,
      correoIngresado: correo,
      log_in_out: esta_logeado(req)
    });

  let resultado;
  try {
    resultado = await authenticate(correo, password, req.ip);
  } catch (error) {
    console.error('Error al iniciar sesión:', error);
    return renderError('No se pudo iniciar sesión. Intenta de nuevo.');
  }

  if (!resultado.ok) {
    if (resultado.reason === 'TOO_MANY_ATTEMPTS') {
      res.status(429);
      return renderError('Demasiados intentos. Espera 15 minutos y vuelve a probar.');
    }
    if (resultado.reason === 'ACCOUNT_PENDING') {
      return renderError('Esta cuenta aún no está activa. Pide al administrador que la active.');
    }
    if (resultado.reason === 'ACCOUNT_REJECTED') {
      return renderError('Esta cuenta no tiene acceso al panel. Pide al administrador que la revise.');
    }
    if (resultado.reason === 'ACCOUNT_BLOCKED') {
      return renderError('Esta cuenta está bloqueada. Pide al administrador que la desbloquee.');
    }
    return renderError('Correo o contraseña incorrectos. Revísalos e intenta de nuevo.');
  }

  const { user } = resultado;
  // Solo el personal del restaurante entra al panel; las cuentas de la plantilla anterior (owner, comensal) no
  if (user.role !== 'enterprises') {
    return renderError('Esta cuenta no tiene acceso al panel del restaurante.');
  }
  // Sesión nueva al entrar: una cookie anterior al login no sirve para el panel
  return req.session.regenerate((error) => {
    if (error) {
      console.error('Error al iniciar sesión:', error);
      return res.status(500).send('No se pudo iniciar sesión. Intenta de nuevo.');
    }
    req.session.correo = user.email;
    req.session.role = user.role;
    req.session.user = user;

    return req.session.save(() => {
      return res.redirect('/enterprises');
    });
  });
}
function esta_logeado(req) {
  const isAuthenticated = req.session && req.session.correo && req.session.role;
  let b = 'Cerrar sesión';
  if (!isAuthenticated) {
    req.session.role = null;
    b = 'Iniciar sesión';
  }
  return b;
}

export const RecuperarContrasena = async (req, res) => {
  res.render('website/RecuperarContrasena', { r: await restauranteActual() });
};

export function Home_Cerrar_ses(req, res) {
  const isAuthenticated = req.session && req.session.correo && req.session.role;
  if (isAuthenticated){
    req.session.destroy((err) => {
      if (err) {
        console.error('Error al cerrar sesión:', err);
        return res.status(500).send('No se pudo cerrar la sesión');
      }
      res.clearCookie('connect.sid'); // nombre por defecto de la cookie
      res.redirect('/');
    });
  }else{
    res.redirect('/login');
  }
}

// Escapa JSON para incrustarlo con seguridad dentro de <script type="application/json">
const jsonSeguro = (obj) =>
  JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

// Página para generar la imagen del menú de hoy (estado de WhatsApp / publicación)
export async function compartirMenu(req, res) {
  const datos = await leer();
  const r = armarRestaurante(datos);
  const dia = menuDelDia(datos);

  // Sin menú de hoy no se arma imagen: saldría con platos de otro día
  const datosJson = dia.menu ? jsonSeguro({
    nombre: r.nombre,
    whatsapp: r.whatsappVisible,
    direccion: r.direccion,
    fechaTexto: fechaTexto(),
    fechaIso: fechaLima(),
    menu: { ejecutivo: dia.menu.ejecutivo, extras: dia.menu.extras }
  }) : '';

  return res.render('website/compartir', {
    title: `Compartir menú de hoy | ${r.nombre}`,
    r,
    datosJson
  });
}
