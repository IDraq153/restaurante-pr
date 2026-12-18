// website/controllers.js
import { authenticate } from '../admin/services/auth_services.js';
import restaurante from '../configs/restaurante.js';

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
    texto = `Abierto ahora, hasta las ${hoy.cierra}`;
  } else if (abre !== null && minutos < abre) {
    texto = `Cerrado. Abre hoy a las ${hoy.abre}`;
  } else {
    texto = 'Cerrado';
    for (let i = 1; i <= 7; i += 1) {
      const d = horario[(dia + i) % 7];
      if (d && !d.cerrado && aMinutos(d.abre) !== null) {
        texto = `Cerrado. Abre ${i === 1 ? 'mañana' : `el ${d.dia.toLowerCase()}`} a las ${d.abre}`;
        break;
      }
    }
  }
  return { abierto, texto, indiceHoy: dia, hoy: hoy || null };
}

// Portada pública: no depende de la base de datos, nunca se cae por ella
export function home(req, res) {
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
    estado
  });
}

export function login(req, res) { 
  res.render('website/login', {
    title: 'Login',
    r: restaurante,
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

  const renderError = (mensaje) =>
    res.render('website/login', {
      title: 'Login',
      r: restaurante,
      mensaje,
      error: mensaje,
      correoIngresado: correo,
      log_in_out: esta_logeado(req)
    });

  let resultado;
  try {
    resultado = await authenticate(correo, password);
  } catch (error) {
    console.error('Error al iniciar sesión:', error);
    return renderError('No se pudo iniciar sesión. Intenta de nuevo.');
  }

  if (!resultado.ok) {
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
  req.session.correo = user.email;
  req.session.role = user.role;
  req.session.user = user;

  return req.session.save(() => {
    return res.redirect('/enterprises');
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

export const RecuperarContrasena = (req, res) => {
  res.render('website/RecuperarContrasena', { r: restaurante });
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

// Fecha de hoy en Lima: texto "viernes 18 de diciembre" e ISO "2026-12-18"
const fechaHoyLima = () => {
  const ahora = new Date();
  const p = new Intl.DateTimeFormat('es-PE', {
    timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long'
  }).formatToParts(ahora);
  const g = (t) => p.find((x) => x.type === t)?.value || '';
  const texto = `${g('weekday')} ${g('day')} de ${g('month')}`.toLowerCase();
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(ahora);
  return { texto, iso };
};

// Página para generar la imagen del menú de hoy (estado de WhatsApp / publicación)
export function compartirMenu(req, res) {
  // TODO: cuando el menú venga de la base de datos, reemplazar la lectura de
  // configs/restaurante.js (restaurante.menuDelDia) por la consulta del menú de hoy.
  const menu = restaurante.menuDelDia;
  const digitos = String(restaurante.whatsapp || '').replace(/\D/g, '').slice(-9);
  const whatsappTexto = digitos.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
  const fecha = fechaHoyLima();

  const datos = {
    nombre: restaurante.nombre,
    whatsapp: whatsappTexto,
    direccion: restaurante.direccion,
    fechaTexto: fecha.texto,
    fechaIso: fecha.iso,
    menu
  };

  return res.render('website/compartir', {
    title: `Compartir menú de hoy | ${restaurante.nombre}`,
    r: restaurante,
    datosJson: jsonSeguro(datos)
  });
}
