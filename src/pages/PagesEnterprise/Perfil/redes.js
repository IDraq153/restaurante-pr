// Convierte lo que escribe el dueño ("@usuario" o un enlace) en un enlace https.
const RED = {
  facebook: { nombre: 'Facebook', dominios: ['facebook.com', 'fb.com', 'fb.me'], url: (u) => `https://www.facebook.com/${u}` },
  instagram: { nombre: 'Instagram', dominios: ['instagram.com'], url: (u) => `https://www.instagram.com/${u}` },
  tiktok: { nombre: 'TikTok', dominios: ['tiktok.com'], url: (u) => `https://www.tiktok.com/@${u}` },
};

export function normalizarRed(red, valor) {
  const v = String(valor || '').trim();
  if (!v) return { url: '', error: '' };
  const info = RED[red];
  const malo = {
    url: '',
    error: info ? `Escribe tu @usuario o el enlace de tu ${info.nombre}` : 'Pega el enlace completo de tus reseñas',
  };
  const usuario = v.replace(/^@/, '');
  const pareceDominio = info?.dominios.some((d) => v.toLowerCase().includes(d));
  if (info && !pareceDominio && /^[\p{L}\p{N}._-]+$/u.test(usuario)) return { url: info.url(usuario), error: '' };
  if (/\s/.test(v)) return malo;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    u.protocol = 'https:';
    const host = u.hostname.toLowerCase();
    if (!host.includes('.')) return malo;
    if (info && !info.dominios.some((d) => host === d || host.endsWith(`.${d}`))) return malo;
    if (info && u.pathname === '/') return malo;
    return { url: u.href, error: '' };
  } catch {
    return malo;
  }
}

const BUSQUEDA = 'https://www.google.com/maps/search/?api=1&query=';
export const mapaAutomatico = (direccion) => (String(direccion).trim() ? BUSQUEDA + encodeURIComponent(String(direccion).trim()) : '');
export const esMapaAutomatico = (enlace) => !enlace || enlace.startsWith(BUSQUEDA);
export const digitos = (t) => String(t || '').replace(/\D/g, '');
