import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Boton, Campo, Interruptor, Aviso, Encabezado, Desplegable, ItemAnimado, useAnimarLista,
} from '../../../ui';
import { obtenerLocal, guardarLocal } from '../../../api/local-datos';
import './Perfil.css';

// Reduce una imagen a máx. 512px y la devuelve como data URL (jpeg).
function reducirImagen(archivo, max = 512) {
  return new Promise((resolver, rechazar) => {
    if (!archivo || !archivo.type.startsWith('image/')) return rechazar(new Error('Elige un archivo de imagen (foto o logo).'));
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolver(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rechazar(new Error('No se pudo leer esa imagen. Prueba con otra.')); };
    img.src = url;
  });
}

const esHttps = (v) => {
  try { return new URL(v).protocol === 'https:'; } catch { return false; }
};

function validar(d) {
  const e = {};
  if (!d.nombre.trim()) e.nombre = 'Escribe el nombre del restaurante';
  const w = d.whatsapp.replace(/\s/g, '');
  if (!w) e.whatsapp = 'Escribe tu número de WhatsApp';
  else if (!/^\d+$/.test(w)) e.whatsapp = 'Usa solo números, sin espacios ni guiones';
  else if (w.length !== 9 || w[0] !== '9') e.whatsapp = 'Debe tener 9 números y empezar con 9. Ejemplo: 987654321';
  if (d.telefono.trim() && d.telefono.replace(/[^\d]/g, '').length < 6) e.telefono = 'El teléfono parece incompleto';
  if (!d.direccion.trim()) e.direccion = 'Escribe la dirección del local';
  if (d.mapaLink.trim() && !esHttps(d.mapaLink.trim())) e.mapaLink = 'Pega un enlace completo que empiece con https://';
  ['facebook', 'instagram', 'tiktok', 'resenasGoogle'].forEach((k) => {
    const v = d.redes[k].trim();
    if (v && !esHttps(v)) e['redes_' + k] = 'Pega un enlace completo que empiece con https://';
  });
  return e;
}

// La foto aparece con fundido; si cambia, la nueva entra (key por contenido).
function Imagen({ src, vacio, alt }) {
  return src
    ? <img key={src.length + src.slice(-24)} className="per-img per-img--entra" src={src} alt={alt} />
    : <div className="per-img per-img--vacia">{vacio}</div>;
}

export default function Perfil() {
  const [guardado, setGuardado] = useState(() => obtenerLocal());
  const [d, setD] = useState(() => obtenerLocal());
  const [zona, setZona] = useState('');
  const [intento, setIntento] = useState(false);
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });
  const { lista: chips, refLista: refChips } = useAnimarLista(d.delivery.zonas, (z) => z);
  const [errImg, setErrImg] = useState({ logo: '', fachada: '' });
  const inLogo = useRef(null);
  const inFachada = useRef(null);

  const cambios = useMemo(() => JSON.stringify(d) !== JSON.stringify(guardado), [d, guardado]);
  const errores = useMemo(() => validar(d), [d]);
  const ver = (k) => (intento ? errores[k] : undefined);

  useEffect(() => {
    if (!cambios) return undefined;
    const f = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [cambios]);

  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const setRed = (k, v) => setD((x) => ({ ...x, redes: { ...x.redes, [k]: v } }));
  const setDel = (k, v) => setD((x) => ({ ...x, delivery: { ...x.delivery, [k]: v } }));

  const subir = async (e, campo) => {
    const archivo = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!archivo) return;
    try {
      const url = await reducirImagen(archivo);
      set(campo, url);
      setErrImg((x) => ({ ...x, [campo]: '' }));
    } catch (er) {
      setErrImg((x) => ({ ...x, [campo]: er.message }));
    }
  };

  const agregarZona = () => {
    const z = zona.trim();
    if (!z) return;
    if (!d.delivery.zonas.some((x) => x.toLowerCase() === z.toLowerCase())) setDel('zonas', [...d.delivery.zonas, z]);
    setZona('');
  };

  const guardar = () => {
    setIntento(true);
    if (Object.keys(errores).length) {
      setAviso({ texto: 'Hay datos por corregir. Revisa los mensajes en rojo.', tipo: 'error' });
      return;
    }
    const limpio = { ...d, whatsapp: d.whatsapp.replace(/\s/g, ''), nombre: d.nombre.trim(), direccion: d.direccion.trim() };
    if (guardarLocal(limpio)) {
      setD(limpio);
      setGuardado(limpio);
      setIntento(false);
      setAviso({ texto: 'Cambios guardados', tipo: 'ok' });
    } else {
      setAviso({ texto: 'No se pudo guardar. Quizá la foto es muy pesada; prueba con otra.', tipo: 'error' });
    }
  };

  const wa = d.whatsapp.replace(/\D/g, '');
  const mapaUrl = d.mapaLink.trim() || (d.direccion.trim() ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.direccion.trim())}` : '');

  return (
    <div className="per">
      <Encabezado titulo="Mi local" frase="Estos datos salen en tu página para los clientes." />

      <section className="per-sec" aria-labelledby="s-basicos">
        <h2 id="s-basicos">Datos básicos</h2>
        <Campo etiqueta="Nombre del restaurante" value={d.nombre} onChange={(e) => set('nombre', e.target.value)} error={ver('nombre')} autoComplete="off" />
        <Campo etiqueta="Frase corta (opcional)" ayuda="Va debajo del nombre. Ejemplo: Menú casero todos los días" value={d.eslogan} onChange={(e) => set('eslogan', e.target.value)} />
        <div className="per-foto">
          <p className="per-foto-t">Logo</p>
          <Imagen src={d.logo} vacio="Sin logo" alt="Logo del restaurante" />
          <div className="per-foto-bt">
            <Boton variante="secundario" onClick={() => inLogo.current.click()}>{d.logo ? 'Cambiar logo' : 'Subir logo'}</Boton>
            {d.logo && <Boton variante="peligro" onClick={() => set('logo', '')}>Quitar</Boton>}
          </div>
          <input ref={inLogo} type="file" accept="image/*" hidden onChange={(e) => subir(e, 'logo')} />
          {errImg.logo && <p className="per-error" role="alert">{errImg.logo}</p>}
        </div>
      </section>

      <section className="per-sec" aria-labelledby="s-contacto">
        <h2 id="s-contacto">Contacto</h2>
        <Campo etiqueta="WhatsApp para pedidos" prefijo="+51" inputMode="numeric" autoComplete="tel-national" maxLength={11}
          ayuda="9 números, empieza con 9" value={d.whatsapp} onChange={(e) => set('whatsapp', e.target.value.replace(/[^\d\s]/g, ''))} error={ver('whatsapp')} />
        <Boton variante="secundario" disabled={wa.length !== 9 || wa[0] !== '9'} onClick={() => window.open(`https://wa.me/51${wa}`, '_blank', 'noopener')}>Probar WhatsApp</Boton>
        <div className="per-sep" />
        <Campo etiqueta="Teléfono para llamadas (opcional)" type="tel" inputMode="tel" value={d.telefono} onChange={(e) => set('telefono', e.target.value)} error={ver('telefono')} />
      </section>

      <section className="per-sec" aria-labelledby="s-ubi">
        <h2 id="s-ubi">Ubicación</h2>
        <Campo etiqueta="Dirección" value={d.direccion} onChange={(e) => set('direccion', e.target.value)} error={ver('direccion')} autoComplete="street-address" />
        <Campo etiqueta="Enlace de Google Maps (opcional)" ayuda="En Google Maps toca Compartir y copia el enlace" type="url" inputMode="url" value={d.mapaLink} onChange={(e) => set('mapaLink', e.target.value)} error={ver('mapaLink')} />
        <Boton variante="secundario" disabled={!mapaUrl || !!errores.mapaLink} onClick={() => window.open(mapaUrl, '_blank', 'noopener')}>Ver en el mapa</Boton>
        <div className="per-foto">
          <p className="per-foto-t">Foto de la fachada (opcional)</p>
          <Imagen src={d.fachada} vacio="Sin foto" alt="Fachada del local" />
          <div className="per-foto-bt">
            <Boton variante="secundario" onClick={() => inFachada.current.click()}>{d.fachada ? 'Cambiar foto' : 'Subir foto'}</Boton>
            {d.fachada && <Boton variante="peligro" onClick={() => set('fachada', '')}>Quitar</Boton>}
          </div>
          <input ref={inFachada} type="file" accept="image/*" hidden onChange={(e) => subir(e, 'fachada')} />
          {errImg.fachada && <p className="per-error" role="alert">{errImg.fachada}</p>}
        </div>
      </section>

      <section className="per-sec" aria-labelledby="s-del">
        <h2 id="s-del">Delivery</h2>
        <Interruptor activo={d.delivery.activo} onCambio={(v) => setDel('activo', v)} textoActivo="Hago delivery" textoInactivo="No hago delivery" etiqueta="Delivery" />
        <Desplegable abierto={d.delivery.activo}>
          <div className="per-del">
            <p className="per-foto-t">Zonas donde llegas</p>
            <Desplegable abierto={d.delivery.zonas.length === 0}>
              <p className="per-ayuda">Aún no agregaste zonas.</p>
            </Desplegable>
            <ul className="per-chips" ref={refChips}>
              {chips.map(({ item: z, key, nuevo, saliendo }) => (
                <ItemAnimado key={key} clave={key} nuevo={nuevo} saliendo={saliendo} as="li" className="per-chip-caja">
                  <span className="per-chip">
                    <span>{z}</span>
                    <button type="button" aria-label={`Quitar ${z}`} onClick={() => setDel('zonas', d.delivery.zonas.filter((x) => x !== z))}>Quitar</button>
                  </span>
                </ItemAnimado>
              ))}
            </ul>
            <div className="per-zona">
              <Campo etiqueta="Nueva zona" value={zona} onChange={(e) => setZona(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarZona(); } }} placeholder="Ejemplo: Lince" />
              <Boton variante="secundario" onClick={agregarZona} disabled={!zona.trim()}>Agregar zona</Boton>
            </div>
            <Campo etiqueta="Costo del delivery" ayuda="Ejemplo: Desde S/ 3" value={d.delivery.costo} onChange={(e) => setDel('costo', e.target.value)} />
            <Campo etiqueta="Tiempo de entrega" ayuda="Ejemplo: 30 a 45 min" value={d.delivery.tiempo} onChange={(e) => setDel('tiempo', e.target.value)} />
          </div>
        </Desplegable>
      </section>

      <section className="per-sec" aria-labelledby="s-redes">
        <h2 id="s-redes">Redes</h2>
        <p className="per-ayuda">Pega el enlace completo. Si lo dejas vacío, no se muestra.</p>
        {[['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['resenasGoogle', 'Enlace para reseñas de Google']].map(([k, n]) => (
          <Campo key={k} etiqueta={n} type="url" inputMode="url" placeholder="https://" value={d.redes[k]} onChange={(e) => setRed(k, e.target.value)} error={ver('redes_' + k)} />
        ))}
      </section>

      <div className="per-barra">
        <Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={() => setAviso({ texto: '', tipo: 'ok' })} />
        <Desplegable abierto={cambios} variante="abajo">
          <div className="per-barra-in">
            <Boton onClick={guardar} className="per-guardar">Guardar cambios</Boton>
          </div>
        </Desplegable>
      </div>
    </div>
  );
}
