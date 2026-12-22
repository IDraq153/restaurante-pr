// configs/validaciones.js
// Revisa todo lo que se guarda desde el panel (y lo que se lee del archivo de datos).
// Cada función devuelve una copia limpia: los campos que no conoce se descartan.
// Si algo está mal lanza un error con un mensaje en español listo para mostrar.
import { serviceError } from '../admin/services/errors.js';

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const mal = (mensaje) => { throw serviceError(400, 'DATOS_INVALIDOS', mensaje); };

const objeto = (v, que) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) mal(`Faltan los datos de ${que}`);
  return v;
};

const lista = (v, que, max) => {
  if (!Array.isArray(v)) mal(`Falta la lista de ${que}`);
  if (v.length > max) mal(`La lista de ${que} admite como máximo ${max}`);
  return v;
};

// Texto de una sola línea, sin espacios sobrantes
const texto = (v, que, max, { obligatorio = false } = {}) => {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') mal(`${que}: escribe un texto`);
  const limpio = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (obligatorio && !limpio) mal(`${que}: no puede quedar vacío`);
  if (limpio.length > max) mal(`${que}: usa como máximo ${max} letras`);
  return limpio;
};

const siNo = (v, que, porDefecto) => {
  if (v === undefined && porDefecto !== undefined) return porDefecto;
  if (typeof v !== 'boolean') mal(`${que}: elige sí o no`);
  return v;
};

const precio = (v, que) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) mal(`${que}: escribe un número`);
  const n = Math.round(v * 100) / 100;
  if (n <= 0) mal(`${que} debe ser mayor que 0`);
  if (n >= 10000) mal(`${que} debe ser menor que 10000`);
  return n;
};

// Enlace externo: solo https. Vacío = no se muestra.
const enlace = (v, que) => {
  const t = texto(v, que, 500);
  if (!t) return '';
  let url;
  try { url = new URL(t); } catch { url = null; }
  if (!url || url.protocol !== 'https:' || /\s/.test(t)) mal(`${que}: pega el enlace completo, que empiece con https://`);
  return t;
};

// Imagen: enlace https o un archivo propio dentro de /assets/
const imagen = (v, que) => {
  if (typeof v === 'string' && v.startsWith('data:')) mal(`${que}: primero hay que subir la foto`);
  const t = texto(v, que, 500);
  if (!t) return '';
  if (t.startsWith('/assets/')) {
    if (!/^\/assets\/[\w\-./]+$/.test(t) || t.includes('..')) mal(`${que}: la dirección de la foto no es válida`);
    return t;
  }
  if (t.startsWith('https://')) return enlace(t, que);
  return mal(`${que}: la dirección de la foto no es válida`);
};

const identificador = (v, que) => {
  if (typeof v !== 'string' || !/^[\w-]{1,60}$/.test(v)) mal(`${que}: identificador no válido. Recarga la página e intenta otra vez`);
  return v;
};

const platos = (v, que, minimo) => {
  const vistos = new Set();
  const salida = lista(v, que, 20).map((p) => {
    objeto(p, que);
    const nombre = texto(p.nombre, `Nombre en ${que}`, 80, { obligatorio: true });
    const clave = nombre.toLocaleLowerCase('es');
    if (vistos.has(clave)) mal(`"${nombre}" está repetido en ${que}`);
    vistos.add(clave);
    return { nombre, agotado: siNo(p.agotado, `Agotado de ${nombre}`, false) };
  });
  if (salida.length < minimo) mal(`Agrega al menos un plato en ${que}`);
  return salida;
};

export function validarMenu(cuerpo) {
  objeto(cuerpo, 'menú');
  const e = objeto(cuerpo.ejecutivo, 'menú ejecutivo');
  const x = objeto(cuerpo.extras, 'platos extras');
  const extras = platos(x.platos, 'los platos extras', 0);
  return {
    ejecutivo: {
      precio: precio(e.precio, 'El precio del menú ejecutivo'),
      incluye: texto(e.incluye, 'Qué incluye el menú ejecutivo', 120),
      entradas: platos(e.entradas, 'las entradas', 1),
      segundos: platos(e.segundos, 'los segundos', 1)
    },
    extras: {
      // Sin platos extras el precio no se muestra: se acepta vacío o 0
      precio: extras.length || x.precio > 0 ? precio(x.precio, 'El precio de los platos extras') : 0,
      incluye: texto(x.incluye, 'Qué incluyen los platos extras', 120),
      platos: extras
    }
  };
}

export function validarCarta(cuerpo) {
  const ids = new Set();
  const unico = (v, que) => {
    const id = identificador(v, que);
    if (ids.has(id)) mal('Hay dos elementos repetidos en la carta. Recarga la página e intenta otra vez');
    ids.add(id);
    return id;
  };
  return lista(cuerpo, 'categorías de la carta', 30).map((c, i) => {
    objeto(c, 'una categoría');
    const nombre = texto(c.nombre, 'Nombre de la categoría', 60, { obligatorio: true });
    return {
      id: unico(c.id, nombre),
      nombre,
      orden: Number.isInteger(c.orden) && c.orden >= 0 && c.orden < 1000 ? c.orden : i,
      productos: lista(c.productos, `productos de ${nombre}`, 100).map((p) => {
        objeto(p, 'un producto');
        const n = texto(p.nombre, `Nombre de un producto de ${nombre}`, 80, { obligatorio: true });
        return {
          id: unico(p.id, n),
          nombre: n,
          descripcion: texto(p.descripcion, `Descripción de ${n}`, 200),
          precio: precio(p.precio, `El precio de ${n}`),
          agotado: siNo(p.agotado, `Agotado de ${n}`, false),
          foto: imagen(p.foto, `Foto de ${n}`)
        };
      })
    };
  });
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validarHorario(cuerpo) {
  if (!Array.isArray(cuerpo) || cuerpo.length !== 7) mal('El horario debe tener los 7 días, de lunes a domingo');
  return cuerpo.map((fila, i) => {
    const dia = DIAS[i];
    objeto(fila, dia);
    if (fila.dia !== dia) mal('El horario debe ir en orden, de lunes a domingo');
    const cerrado = siNo(fila.cerrado, `${dia}: cerrado`);
    const hora = (v, que) => {
      const t = typeof v === 'string' ? v : '';
      if (HHMM.test(t)) return t;
      if (cerrado) return '';
      return mal(`${dia}: falta la hora de ${que}`);
    };
    const abre = hora(fila.abre, 'apertura');
    const cierra = hora(fila.cierra, 'cierre');
    if (!cerrado && cierra <= abre) mal(`${dia}: la hora de cierre debe ser después de la de apertura`);
    return { dia, abre, cierra, cerrado };
  });
}

export function validarLocal(cuerpo) {
  objeto(cuerpo, 'tu local');
  const d = objeto(cuerpo.delivery, 'delivery');
  const redes = objeto(cuerpo.redes, 'redes sociales');
  const whatsapp = texto(cuerpo.whatsapp, 'WhatsApp', 20).replace(/[\s-]/g, '');
  if (!/^9\d{8}$/.test(whatsapp)) mal('El WhatsApp debe tener 9 dígitos y empezar en 9');
  const telefono = texto(cuerpo.telefono, 'Teléfono', 20);
  if (telefono && !/^\+?[\d\s()-]{6,20}$/.test(telefono)) mal('El teléfono solo puede llevar números, espacios y el signo +');
  return {
    nombre: texto(cuerpo.nombre, 'Nombre del restaurante', 60, { obligatorio: true }),
    eslogan: texto(cuerpo.eslogan, 'Eslogan', 120),
    logo: imagen(cuerpo.logo, 'Logo'),
    portada: imagen(cuerpo.portada, 'Foto de portada'),
    fachada: imagen(cuerpo.fachada, 'Foto de la fachada'),
    whatsapp,
    telefono,
    direccion: texto(cuerpo.direccion, 'Dirección', 160, { obligatorio: true }),
    mapaLink: enlace(cuerpo.mapaLink, 'Enlace del mapa'),
    delivery: {
      activo: siNo(d.activo, 'Delivery activo'),
      zonas: lista(d.zonas, 'zonas de delivery', 30).map((z) => texto(z, 'Zona de delivery', 60)).filter(Boolean),
      costo: texto(d.costo, 'Costo del delivery', 60),
      tiempo: texto(d.tiempo, 'Tiempo del delivery', 60)
    },
    redes: {
      facebook: enlace(redes.facebook, 'Facebook'),
      instagram: enlace(redes.instagram, 'Instagram'),
      tiktok: enlace(redes.tiktok, 'TikTok'),
      resenasGoogle: enlace(redes.resenasGoogle, 'Reseñas de Google')
    },
    galeria: lista(cuerpo.galeria, 'fotos de la galería', 30).map((f) => {
      objeto(f, 'una foto');
      const src = imagen(f.src, 'Foto de la galería');
      if (!src) mal('Hay una foto vacía en la galería');
      return { src, alt: texto(f.alt, 'Descripción de la foto', 120) };
    })
  };
}

export function validarAgotadoMenu(cuerpo) {
  objeto(cuerpo, 'el plato');
  if (!['entradas', 'segundos', 'platos'].includes(cuerpo.lista)) mal('No sabemos de qué lista es el plato');
  return {
    lista: cuerpo.lista,
    nombre: texto(cuerpo.nombre, 'Nombre del plato', 80, { obligatorio: true }),
    agotado: siNo(cuerpo.agotado, 'Agotado')
  };
}

export function validarAgotadoCarta(cuerpo) {
  objeto(cuerpo, 'el producto');
  return { id: identificador(cuerpo.id, 'Producto'), agotado: siNo(cuerpo.agotado, 'Agotado') };
}
