// src/api/cliente.js
// Única puerta del panel hacia el servidor. Todo lo que el administrador guarda pasa por aquí
// y queda en el servidor, por eso la página pública lo muestra en cualquier celular.
//   const { hoy } = await pedir('menu');
//   await pedir('horario', { metodo: 'PUT', cuerpo: horario });
// Si algo falla lanza un Error con un mensaje listo para mostrar.
const BASE = '/api/v1/panel/';

export async function pedir(ruta, { metodo = 'GET', cuerpo } = {}) {
  let respuesta;
  // Con mala señal no se queda esperando para siempre (las fotos tardan más).
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ruta === 'fotos' ? 60000 : 15000);
  try {
    respuesta = await fetch(BASE + ruta, {
      method: metodo,
      credentials: 'same-origin',
      signal: corte.signal,
      headers: cuerpo === undefined ? {} : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new Error('No hay conexión. Revisa tu internet e intenta otra vez.');
  } finally {
    clearTimeout(reloj);
  }
  const json = await respuesta.json().catch(() => null);
  if (respuesta.status === 401) throw new Error('Tu sesión terminó. Vuelve a entrar para guardar.');
  if (!respuesta.ok || !json || json.success !== true) {
    throw new Error((json && json.message) || 'No se pudo guardar. Intenta otra vez.');
  }
  return json.data;
}
