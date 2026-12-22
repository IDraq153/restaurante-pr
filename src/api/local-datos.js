// Datos del local (Mi local) y horario. Se leen y se guardan en el servidor.
import { pedir } from './cliente';

const texto = (v) => (typeof v === 'string' ? v : '');

// El servidor devuelve datos completos; esto solo evita que la pantalla se rompa si falta algo.
function completar(d) {
  const x = d || {};
  const del = x.delivery || {};
  const redes = x.redes || {};
  return {
    ...x,
    nombre: texto(x.nombre), eslogan: texto(x.eslogan), logo: texto(x.logo), portada: texto(x.portada),
    fachada: texto(x.fachada), whatsapp: texto(x.whatsapp).replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, ''),
    telefono: texto(x.telefono), direccion: texto(x.direccion), mapaLink: texto(x.mapaLink),
    delivery: {
      activo: del.activo !== false,
      zonas: Array.isArray(del.zonas) ? del.zonas : [],
      costo: texto(del.costo),
      tiempo: texto(del.tiempo),
    },
    redes: {
      facebook: texto(redes.facebook), instagram: texto(redes.instagram),
      tiktok: texto(redes.tiktok), resenasGoogle: texto(redes.resenasGoogle),
    },
    galeria: Array.isArray(x.galeria) ? x.galeria.filter((f) => f && f.src).map((f) => ({ src: f.src, alt: texto(f.alt) })) : [],
  };
}

export const obtenerLocal = async () => completar(await pedir('local'));
export const guardarLocal = async (datos) => completar(await pedir('local', { metodo: 'PUT', cuerpo: datos }));

// 7 filas {dia, abre, cierra, cerrado} de lunes a domingo, horas HH:MM.
export const obtenerHorario = () => pedir('horario');
export const guardarHorario = (horario) => pedir('horario', { metodo: 'PUT', cuerpo: horario });
