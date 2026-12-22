import { fechaLima, menuVacio } from '../../../api/menu';

export const LISTAS = [['ejecutivo', 'entradas'], ['ejecutivo', 'segundos'], ['extras', 'platos']];
const FILAS_VACIAS = { entradas: 2, segundos: 3, platos: 1 };

export const desplazar = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

const nuevoId = () => Math.random().toString(36).slice(2);
export const plato = (nombre = '', agotado = false) => ({ nombre, agotado, id: nuevoId() });

// Para comparar sin tildes ni mayúsculas.
export const normalizar = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Igual que el servidor: un solo espacio, y "Lomo" y "lomo" son el mismo plato.
const unaLinea = (t) => String(t || '').replace(/\s+/g, ' ').trim();
export const claveNombre = (t) => unaLinea(t).toLocaleLowerCase('es');

// Menú del servidor o borrador -> formulario (con ids y filas vacías donde no hay platos).
export function hidratar(m) {
  const base = menuVacio();
  const ejecutivo = { ...base.ejecutivo, ...(m?.ejecutivo || {}) };
  const extras = { ...base.extras, ...(m?.extras || {}) };
  const res = { ejecutivo, extras };
  LISTAS.forEach(([g, l]) => {
    const filas = (res[g][l] || []).map((p) => ({ nombre: p.nombre || '', agotado: !!p.agotado, id: p.id || nuevoId() }));
    res[g][l] = filas.length ? filas : Array.from({ length: FILAS_VACIAS[l] }, () => plato());
  });
  return res;
}

const numero = (v) => Math.round(Number(String(v).replace(',', '.')) * 100) / 100;
// Sin filas vacías ni repetidas (el servidor no admite dos platos iguales en una lista).
const limpiar = (lista) => {
  const vistos = new Set();
  return (lista || []).flatMap((p) => {
    const nombre = unaLinea(p.nombre);
    const clave = claveNombre(nombre);
    if (!nombre || vistos.has(clave)) return [];
    vistos.add(clave);
    return [{ nombre, agotado: !!p.agotado }];
  });
};

// Formulario -> cuerpo para el servidor (las filas vacías se ignoran).
export const armar = (m) => ({
  ejecutivo: {
    precio: numero(m.ejecutivo.precio), incluye: unaLinea(m.ejecutivo.incluye),
    entradas: limpiar(m.ejecutivo.entradas), segundos: limpiar(m.ejecutivo.segundos),
  },
  extras: {
    precio: numero(m.extras.precio), incluye: unaLinea(m.extras.incluye),
    platos: limpiar(m.extras.platos),
  },
});

// Contenido comparable. El agotado no cuenta: se guarda al momento y manda el servidor.
export function firma(m) {
  const a = armar(m);
  return JSON.stringify([a.ejecutivo, a.extras], (k, v) => (k === 'agotado' ? undefined : v));
}

export const estaVacio = (m) => !LISTAS.some(([g, l]) => m[g][l].some((p) => p.nombre.trim()));

// Lo que se muestra si no hay borrador: lo publicado hoy, o listas vacías con los precios de la última vez.
export function referencia({ hoy, anterior }) {
  if (hoy) return hoy;
  const base = menuVacio();
  if (anterior) {
    ['ejecutivo', 'extras'].forEach((g) => {
      if (anterior[g].precio > 0) base[g].precio = anterior[g].precio;
      base[g].incluye = anterior[g].incluye;
    });
  }
  return base;
}

// El agotado del servidor manda sobre el del formulario.
export function conAgotadosDe(menu, hoy) {
  if (!hoy) return menu;
  const res = { ejecutivo: { ...menu.ejecutivo }, extras: { ...menu.extras } };
  LISTAS.forEach(([g, l]) => {
    res[g][l] = menu[g][l].map((p) => {
      const s = (hoy[g]?.[l] || []).find((x) => claveNombre(x.nombre) === claveNombre(p.nombre));
      return s && !!s.agotado !== p.agotado ? { ...p, agotado: !!s.agotado } : p;
    });
  });
  return res;
}

export function hora(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(d).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export const fechaLarga = () => mayuscula(new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long',
}).format(new Date()));

// 'YYYY-MM-DD' -> "viernes 18"
export function diaCorto(fecha) {
  if (!fecha || fecha >= fechaLima()) return 'día anterior';
  const d = new Date(`${fecha}T12:00:00Z`);
  const dia = new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC', weekday: 'long' }).format(d);
  return `${dia} ${d.getUTCDate()}`;
}

// Texto pegado de WhatsApp o notas -> un nombre de plato por línea.
export function lineasPegadas(texto) {
  const adorno = /^(\[[^\]]*\]\s*[^:]{1,40}:|\d\uFE0F?\u20E3|\d{1,2}\s*[.)\-:ºª](?!\d)|[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\uFE0F\u200D\u20E3*_~•·●○◦▪▫■□‣⁃✓✔☑➤>\-–—+.)]|\s)+/u;
  return texto.split(/\r\n|\r|\n/)
    .map((l) => l.trim().replace(adorno, '').replace(/[\s*_~\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]+$/u, '').trim())
    .filter((l) => l && !l.endsWith(':'));
}
