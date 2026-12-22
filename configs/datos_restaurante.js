// configs/datos_restaurante.js
// Une lo guardado desde el panel con los valores de ejemplo de configs/restaurante.js
// y prepara lo que muestran las páginas.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import restaurante from './restaurante.js';
import { leer } from './almacen_datos.js';
import { DIAS } from './validaciones.js';

const ZONA = 'America/Lima';
const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));

// ¿Se puede mostrar esta imagen? Los archivos propios (/assets/...) deben existir.
export function hayImagen(src) {
  if (!src) return false;
  if (!src.startsWith('/assets/')) return true;
  // Donde el servidor no trae la carpeta public (Vercel) no se puede comprobar:
  // se intenta mostrar y la página quita el recuadro si la imagen no carga.
  if (!fs.existsSync(`${PUBLIC}/assets/css/restaurante.css`)) return true;
  try { return fs.statSync(PUBLIC + src).isFile(); } catch { return false; }
}

const soloSiHay = (src) => (hayImagen(src) ? src : '');

// ------------------------------------------------------------------ fechas y horas
export const fechaLima = (cuando = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit'
}).format(cuando);

// "viernes 18 de diciembre"
export function fechaTexto(cuando = new Date()) {
  const p = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' }).formatToParts(cuando);
  const g = (t) => p.find((x) => x.type === t)?.value || '';
  return `${g('weekday')} ${g('day')} de ${g('month')}`.toLowerCase();
}

// "16:00" -> "4 pm"
export function hora12(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return '';
  const h = Number(m[1]);
  return `${h % 12 || 12}${m[2] === '00' ? '' : `:${m[2]}`} ${h >= 12 ? 'pm' : 'am'}`;
}

export const horaLima = (iso) => hora12(new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
}).format(new Date(iso)));

export const rangoHoras = (d) => (d.cerrado ? 'Cerrado' : `${hora12(d.abre)} a ${hora12(d.cierra)}`);

// "lunes a sábado de 12 pm a 4 pm" (junta los días seguidos con el mismo horario)
export function resumenHorario(horario) {
  const grupos = [];
  horario.forEach((d, i) => {
    if (d.cerrado) return;
    const horas = rangoHoras(d);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.fin === i - 1 && ultimo.horas === horas) ultimo.fin = i;
    else grupos.push({ ini: i, fin: i, horas });
  });
  const nombre = (i) => horario[i].dia.toLowerCase();
  return grupos.map((g) => `${g.ini === g.fin ? nombre(g.ini) : `${nombre(g.ini)} ${g.fin === g.ini + 1 ? 'y' : 'a'} ${nombre(g.fin)}`} de ${g.horas}`).join('; ');
}

// ------------------------------------------------------------------ valores completos
const sinAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function cartaDe(datos) {
  if (datos.carta) return datos.carta;
  return (restaurante.carta || []).map((c, i) => ({
    id: `cat-${sinAcentos(c.categoria)}`,
    nombre: c.categoria,
    orden: i,
    productos: (c.items || []).map((p, j) => ({
      id: `prod-${i}-${j}-${sinAcentos(p.nombre)}`.slice(0, 60),
      nombre: p.nombre,
      descripcion: p.descripcion || '',
      precio: p.precio,
      agotado: false,
      foto: soloSiHay(p.foto || '')
    }))
  }));
}

export function horarioDe(datos) {
  if (datos.horario) return datos.horario;
  return DIAS.map((dia, i) => {
    const d = restaurante.horario[i] || { cerrado: true };
    return { dia, abre: d.abre || '', cierra: d.cierra || '', cerrado: Boolean(d.cerrado) };
  });
}

export function localDe(datos) {
  if (datos.local) return datos.local;
  const d = restaurante.delivery || {};
  const redes = restaurante.redes || {};
  return {
    nombre: restaurante.nombre,
    eslogan: restaurante.eslogan || '',
    logo: soloSiHay(restaurante.logo),
    portada: soloSiHay(restaurante.fotoPortada),
    fachada: soloSiHay(restaurante.fotoFachada),
    whatsapp: String(restaurante.whatsapp || '').replace(/\D/g, '').slice(-9),
    telefono: restaurante.telefono || '',
    direccion: restaurante.direccion,
    mapaLink: restaurante.mapaLink || '',
    delivery: { activo: Boolean(d.activo), zonas: [...(d.zonas || [])], costo: d.costo || '', tiempo: d.tiempo || '' },
    redes: {
      facebook: redes.facebook || '', instagram: redes.instagram || '',
      tiktok: redes.tiktok || '', resenasGoogle: redes.resenasGoogle || ''
    },
    galeria: (restaurante.galeria || []).filter((f) => hayImagen(f.src)).map((f) => ({ src: f.src, alt: f.alt || '' }))
  };
}

// ------------------------------------------------------------------ menú del día
export const menuPublico = ({ fecha, publicadoA, ejecutivo, extras }) => ({ fecha, publicadoA, ejecutivo, extras });

// estado: 'hoy' (publicado hoy), 'pendiente' (hoy todavía no) o 'ejemplo' (nunca se publicó)
export function menuDelDia(datos) {
  const hoy = fechaLima();
  const deHoy = datos.menus.find((m) => m.fecha === hoy);
  if (deHoy) {
    const cuando = deHoy.actualizadoA || deHoy.publicadoA;
    return { estado: 'hoy', menu: deHoy, actualizado: cuando ? horaLima(cuando) : '' };
  }
  if (datos.menus.length) return { estado: 'pendiente', menu: null, actualizado: '' };
  const ej = restaurante.menuDelDia;
  const platos = (l) => (l || []).map((nombre) => ({ nombre, agotado: false }));
  return {
    estado: 'ejemplo',
    actualizado: '',
    menu: {
      ejecutivo: { ...ej.ejecutivo, entradas: platos(ej.ejecutivo.entradas), segundos: platos(ej.ejecutivo.segundos) },
      extras: { ...ej.extras, platos: platos(ej.extras.platos) }
    }
  };
}

// ------------------------------------------------------------------ páginas
export const precioTexto = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(2));

const telefonoVisible = (t) => {
  const d = t.replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, '');
  return d.length === 9 ? d.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3') : t;
};

const busquedaMapa = (dir) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir)}`;

function seoDe(r, datos) {
  const partes = r.direccion.split(',').map((p) => p.trim()).filter(Boolean);
  const distrito = partes[1] || restaurante.seo.ciudad;
  // El precio sale del último menú publicado; si nunca hubo, del ejemplo
  const menu = datos.menus[datos.menus.length - 1] || restaurante.menuDelDia;
  const extras = menu.extras.platos.length ? ` y platos extras a S/ ${precioTexto(menu.extras.precio)}` : '';
  const donde = distrito === restaurante.seo.ciudad ? distrito : `${distrito}, ${restaurante.seo.ciudad}`;
  const horario = resumenHorario(r.horario);
  return {
    titulo: `Menú ejecutivo en ${distrito} | ${r.nombre}`,
    descripcion: `Menú ejecutivo a S/ ${precioTexto(menu.ejecutivo.precio)}${extras} en ${donde}. ` +
      `${horario ? `Atendemos ${horario}. ` : ''}Pide por WhatsApp al ${telefonoVisible(r.whatsappLocal)}.`,
    ciudad: restaurante.seo.ciudad,
    distrito
  };
}

// Objeto `r` que usan las vistas, con lo último guardado
export function armarRestaurante(datos) {
  const l = localDe(datos);
  const carta = [...cartaDe(datos)]
    .sort((a, b) => a.orden - b.orden)
    .filter((c) => c.productos.length)
    .map((c) => ({ ...c, productos: c.productos.map((p) => ({ ...p, foto: soloSiHay(p.foto) })) }));
  // Si cambió la dirección, el enlace de ejemplo ya no sirve: se arma uno con la nueva
  const enlaceViejo = !l.mapaLink || (l.mapaLink === restaurante.mapaLink && l.direccion !== restaurante.direccion);
  const r = {
    nombre: l.nombre,
    eslogan: l.eslogan,
    logo: soloSiHay(l.logo),
    fotoPortada: soloSiHay(l.portada),
    fotoFachada: soloSiHay(l.fachada),
    whatsapp: `51${l.whatsapp}`,
    whatsappLocal: l.whatsapp,
    whatsappVisible: telefonoVisible(l.whatsapp),
    telefono: l.telefono.replace(/[^\d+]/g, ''),
    telefonoVisible: telefonoVisible(l.telefono),
    mensajes: restaurante.mensajes,
    direccion: l.direccion,
    mapaEmbedUrl: `https://www.google.com/maps?q=${encodeURIComponent(l.direccion)}&output=embed`,
    mapaLink: enlaceViejo ? busquedaMapa(l.direccion) : l.mapaLink,
    horario: horarioDe(datos),
    redes: l.redes,
    delivery: l.delivery,
    carta,
    galeria: l.galeria.filter((f) => hayImagen(f.src)),
    opiniones: restaurante.opiniones || []
  };
  r.resumenHorario = resumenHorario(r.horario);
  r.seo = seoDe(r, datos);
  return r;
}

export async function restauranteActual() {
  return armarRestaurante(await leer());
}
