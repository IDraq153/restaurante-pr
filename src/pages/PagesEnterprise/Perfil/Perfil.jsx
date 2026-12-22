import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Boton, Campo, Interruptor, Aviso, Encabezado, Desplegable, ItemAnimado, useAnimarLista, useCambiosSinGuardar,
} from '../../../ui';
import { obtenerLocal, guardarLocal } from '../../../api/local-datos';
import { useCarga, Esqueleto, ErrorCarga, Deshacer, enfocar } from '../Micarta/Comun';
import Fotos, { FotoUnica, useFotosRotas } from './Fotos';
import { normalizarRed, mapaAutomatico, esMapaAutomatico, digitos } from './redes';
import './Perfil.css';

const REDES = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['resenasGoogle', 'Enlace para reseñas de Google']];

const waValido = (w) => /^9\d{8}$/.test(w);
const conEspacios = (w) => w.replace(/(\d{3})(?=\d)/g, '$1 ');
const sinPrefijo = (t) => digitos(t).replace(/^51(?=9\d{8}$)/, '');

// Del servidor al formulario.
function aFormulario(local) {
  const telefono = sinPrefijo(local.telefono);
  return {
    ...local,
    mismoNumero: !telefono || telefono === local.whatsapp,
    mapaLink: esMapaAutomatico(local.mapaLink) ? '' : local.mapaLink,
  };
}

// Del formulario al servidor.
function aServidor({ mismoNumero, ...d }) {
  const whatsapp = digitos(d.whatsapp);
  const redes = {};
  REDES.forEach(([k]) => { redes[k] = normalizarRed(k, d.redes[k]).url; });
  return {
    ...d,
    nombre: d.nombre.trim(),
    eslogan: d.eslogan.trim(),
    direccion: d.direccion.trim(),
    whatsapp,
    telefono: mismoNumero ? `+51${whatsapp}` : d.telefono.trim(),
    mapaLink: d.mapaLink.trim() || mapaAutomatico(d.direccion),
    redes,
    galeria: d.galeria.map((f) => ({ src: f.src, alt: f.alt.trim() })),
  };
}

// Errores en el orden en que aparecen en la pantalla.
function validar(d) {
  const e = {};
  const w = digitos(d.whatsapp);
  if (!d.nombre.trim()) e.nombre = 'Escribe el nombre del restaurante';
  if (!w) e.whatsapp = 'Escribe tu número de WhatsApp';
  else if (!waValido(w)) e.whatsapp = 'Debe tener 9 números y empezar con 9. Ejemplo: 987 654 321';
  if (!d.mismoNumero && d.telefono.trim() && digitos(d.telefono).length < 6) e.telefono = 'El teléfono parece incompleto';
  if (!d.direccion.trim()) e.direccion = 'Escribe la dirección del local';
  if (d.mapaLink.trim() && !/^https:\/\/\S+\.\S+/.test(d.mapaLink.trim())) e.mapaLink = 'Pega un enlace que empiece con https://';
  REDES.forEach(([k]) => {
    const { error } = normalizarRed(k, d.redes[k]);
    if (error) e[k] = error;
  });
  return e;
}

const SECCION_DE = {
  nombre: 'basicos', logo: 'basicos', portada: 'fotos', fachada: 'fotos', galeria: 'fotos',
  whatsapp: 'contacto', telefono: 'contacto', direccion: 'ubicacion', mapaLink: 'ubicacion', zonas: 'delivery',
  facebook: 'redes', instagram: 'redes', tiktok: 'redes', resenasGoogle: 'redes',
};

const juntar = (lista) => (lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}`);

function Seccion({ id, titulo, resumen, falta, abierta, alternar, children }) {
  return (
    <section className="per-sec">
      <h2>
        <button type="button" id={`per-s-${id}`} className="per-cab" aria-expanded={abierta} aria-controls={`per-c-${id}`} onClick={() => alternar(id)}>
          <span className="per-cab-t">{titulo}</span>
          <span className={`per-cab-r${falta ? ' per-cab-r--falta' : ''}`}>{falta || resumen}</span>
          <span className="per-cab-i" aria-hidden="true" />
        </button>
      </h2>
      <Desplegable abierto={abierta} id={`per-c-${id}`}>
        <div className="per-cont">{children}</div>
      </Desplegable>
    </section>
  );
}

function Editor({ inicial }) {
  const [guardado, setGuardado] = useState(() => aFormulario(inicial));
  const [d, setD] = useState(guardado);
  const [abiertas, setAbiertas] = useState(['basicos']);
  const [avanzado, setAvanzado] = useState(() => !!guardado.mapaLink);
  const [zona, setZona] = useState('');
  const [intento, setIntento] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [subidas, setSubidas] = useState(0);
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });
  const [deshacer, setDeshacer] = useState(null);
  const { lista: chips, refLista: refChips } = useAnimarLista(d.delivery.zonas, (z) => z);
  const rotas = useFotosRotas([d.logo, d.portada, d.fachada, ...d.galeria.map((f) => f.src)]);
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const cerrarAviso = useCallback(() => setAviso({ texto: '', tipo: 'ok' }), []);
  const cerrarDeshacer = useCallback(() => setDeshacer(null), []);
  const subiendo = useCallback((n) => setSubidas((x) => x + n), []);

  const hayCambios = JSON.stringify(d) !== JSON.stringify(guardado);
  useCambiosSinGuardar(hayCambios || subidas > 0);

  const errores = validar(d);
  // Los formatos se avisan al momento; lo vacío, recién al intentar guardar.
  const ver = (k) => (intento || (REDES.some(([r]) => r === k) && d.redes[k]) ? errores[k] : undefined);

  const set = (k, v) => setD((x) => ({ ...x, [k]: typeof v === 'function' ? v(x[k]) : v }));
  const setRed = (k, v) => setD((x) => ({ ...x, redes: { ...x.redes, [k]: v } }));
  const setDel = (k, v) => setD((x) => ({ ...x, delivery: { ...x.delivery, [k]: v } }));

  const abrir = (s) => setAbiertas((a) => (a.includes(s) ? a : [...a, s]));
  const alternar = (s) => setAbiertas((a) => (a.includes(s) ? a.filter((x) => x !== s) : [...a, s]));
  const irA = (campo) => {
    abrir(SECCION_DE[campo]);
    if (campo === 'mapaLink') setAvanzado(true);
    enfocar(`per-${campo}`);
  };

  // Fotos que existen de verdad (la configuración inicial puede apuntar a archivos que no están).
  const hay = (src) => !!src && !rotas.has(src);
  const platos = d.galeria.filter((f) => hay(f.src));
  const faltan = [
    !d.nombre.trim() && ['nombre', 'Falta el nombre del restaurante'],
    !hay(d.logo) && ['logo', 'Falta el logo'],
    !hay(d.portada) && ['portada', 'Falta la foto de portada'],
    !hay(d.fachada) && ['fachada', 'Falta la foto de la fachada'],
    !platos.length && ['galeria', 'Faltan fotos de tus platos'],
    !waValido(digitos(d.whatsapp)) && ['whatsapp', 'Falta el WhatsApp'],
    !d.direccion.trim() && ['direccion', 'Falta la dirección'],
    d.delivery.activo && !d.delivery.zonas.length && ['zonas', 'Faltan las zonas de delivery'],
  ].filter(Boolean);
  const faltaEn = (s) => faltan.find(([campo]) => SECCION_DE[campo] === s)?.[1];
  const redesPuestas = REDES.filter(([k]) => k !== 'resenasGoogle' && d.redes[k].trim()).map(([, n]) => n);
  if (d.redes.resenasGoogle.trim()) redesPuestas.push('reseñas de Google');

  const agregarZona = () => {
    const z = zona.trim();
    if (!z) return;
    if (!d.delivery.zonas.some((x) => x.toLowerCase() === z.toLowerCase())) setDel('zonas', [...d.delivery.zonas, z]);
    setZona('');
  };

  const guardar = async () => {
    setIntento(true);
    const primero = Object.keys(errores)[0];
    if (primero) {
      setAviso({ texto: errores[primero], tipo: 'error' });
      irA(primero);
      return;
    }
    const enviado = d;
    // Las fotos de ejemplo que no existen no se vuelven a guardar en la galería.
    const limpio = aServidor({ ...d, galeria: d.galeria.filter((f) => !(rotas.has(f.src) && f.src.startsWith('/assets/img/restaurante/'))) });
    setGuardando(true);
    try {
      const local = await guardarLocal(limpio);
      window.dispatchEvent(new CustomEvent('local-guardado', { detail: local }));
      if (!vivo.current) return;
      const nuevo = aFormulario(local);
      nuevo.mismoNumero = enviado.mismoNumero;
      setGuardado(nuevo);
      setD((x) => (x === enviado ? nuevo : x));
      setIntento(false);
      setAviso({
        tipo: 'ok',
        texto: <span className="per-listo">Cambios guardados <a href="/" target="_blank" rel="noopener noreferrer">Ver mi página</a></span>,
      });
    } catch (e) {
      setAviso({ texto: `No se guardó. ${e.message}`, tipo: 'error' });
    }
    setGuardando(false);
  };

  const foto = (campo, extra) => (
    <FotoUnica id={`per-${campo}`} url={d[campo]} rota={rotas.has(d[campo])} onCambio={(url) => set(campo, url)}
      onSubiendo={subiendo} onDeshacer={setDeshacer} {...extra} />
  );

  const wa = digitos(d.whatsapp);
  const mapaUrl = (!errores.mapaLink && d.mapaLink.trim()) || mapaAutomatico(d.direccion);

  return (
    <>
      <Desplegable abierto={faltan.length > 0}>
        <div className="per-faltan">
          <h2>Para terminar tu página</h2>
          <ul>
            {faltan.map(([campo, texto]) => (
              <li key={campo}><button type="button" onClick={() => irA(campo)}>{texto}</button></li>
            ))}
          </ul>
        </div>
      </Desplegable>

      <Seccion id="basicos" titulo="Datos básicos" abierta={abiertas.includes('basicos')} alternar={alternar}
        falta={faltaEn('basicos')} resumen={d.nombre}>
        <Campo id="per-nombre" maxLength={60} etiqueta="Nombre del restaurante" value={d.nombre} onChange={(e) => set('nombre', e.target.value)} error={ver('nombre')} autoComplete="off" />
        <Campo maxLength={120} etiqueta="Frase corta (opcional)" ayuda="Va debajo del nombre. Ejemplo: Menú casero todos los días" value={d.eslogan} onChange={(e) => set('eslogan', e.target.value)} />
        {foto('logo', { titulo: 'Logo', nombre: 'logo', logo: true })}
      </Seccion>

      <Seccion id="fotos" titulo="Fotos" abierta={abiertas.includes('fotos')} alternar={alternar}
        falta={faltaEn('fotos')} resumen={`Portada, fachada y ${platos.length} de platos`}>
        {foto('portada', { titulo: 'Foto de portada', nombre: 'foto de portada', ayuda: 'Es la primera foto que ve el cliente.' })}
        {foto('fachada', { titulo: 'Foto de la fachada', nombre: 'foto de la fachada', ayuda: 'Ayuda a reconocer tu local al llegar.' })}
        <Fotos galeria={d.galeria} rotas={rotas} onCambio={(f) => set('galeria', f)} onSubiendo={subiendo} onDeshacer={setDeshacer} />
      </Seccion>

      <Seccion id="contacto" titulo="Contacto" abierta={abiertas.includes('contacto')} alternar={alternar}
        falta={faltaEn('contacto')} resumen={`WhatsApp ${conEspacios(wa)}`}>
        <Campo id="per-whatsapp" etiqueta="WhatsApp para pedidos" prefijo="+51" inputMode="numeric" autoComplete="tel-national" maxLength={15}
          ayuda="9 números, empieza con 9" value={d.whatsapp}
          onChange={(e) => set('whatsapp', sinPrefijo(e.target.value) + (/\s$/.test(e.target.value) ? ' ' : ''))} error={ver('whatsapp')} />
        <Boton variante="secundario" disabled={!waValido(wa)} onClick={() => window.open(`https://wa.me/51${wa}`, '_blank', 'noopener')}>Probar WhatsApp</Boton>
        <label className="per-check">
          <input type="checkbox" checked={d.mismoNumero} onChange={(e) => set('mismoNumero', e.target.checked)} />
          <span>Usar el mismo número de WhatsApp para llamadas</span>
        </label>
        <Desplegable abierto={!d.mismoNumero}>
          <Campo id="per-telefono" maxLength={20} etiqueta="Teléfono para llamadas (opcional)" type="tel" inputMode="tel" value={d.telefono} onChange={(e) => set('telefono', e.target.value)} error={ver('telefono')} />
        </Desplegable>
      </Seccion>

      <Seccion id="ubicacion" titulo="Ubicación" abierta={abiertas.includes('ubicacion')} alternar={alternar}
        falta={faltaEn('ubicacion')} resumen={d.direccion}>
        <Campo id="per-direccion" maxLength={160} etiqueta="Dirección" ayuda="Calle, número y distrito" value={d.direccion} onChange={(e) => set('direccion', e.target.value)} error={ver('direccion')} autoComplete="street-address" />
        <Boton variante="secundario" disabled={!mapaUrl} onClick={() => window.open(mapaUrl, '_blank', 'noopener')}>Ver en el mapa</Boton>
        <button type="button" className="per-enlace" aria-expanded={avanzado} onClick={() => setAvanzado((v) => !v)}>Opciones avanzadas del mapa</button>
        <Desplegable abierto={avanzado}>
          <Campo id="per-mapaLink" etiqueta="Enlace de Google Maps (opcional)" ayuda="Solo si el mapa no marca bien tu local. En Google Maps toca Compartir y copia el enlace." type="url" inputMode="url" value={d.mapaLink} onChange={(e) => set('mapaLink', e.target.value)} error={ver('mapaLink')} />
        </Desplegable>
      </Seccion>

      <Seccion id="delivery" titulo="Delivery" abierta={abiertas.includes('delivery')} alternar={alternar}
        falta={faltaEn('delivery')}
        resumen={d.delivery.activo ? `Sí, a ${d.delivery.zonas.length === 1 ? '1 zona' : `${d.delivery.zonas.length} zonas`}` : 'No haces delivery'}>
        <Interruptor activo={d.delivery.activo} onCambio={(v) => setDel('activo', v)} textoActivo="Hago delivery" textoInactivo="No hago delivery" etiqueta="Hago delivery" />
        <Desplegable abierto={d.delivery.activo}>
          <div className="per-del">
            <p className="per-foto-t">Zonas donde llegas</p>
            {d.delivery.zonas.length === 0 && <p className="per-ayuda">Aún no agregaste zonas.</p>}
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
              <Campo id="per-zonas" maxLength={60} etiqueta="Nueva zona" value={zona} onChange={(e) => setZona(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarZona(); } }} placeholder="Ejemplo: Lince" />
              <Boton variante="secundario" onClick={agregarZona} disabled={!zona.trim()}>Agregar zona</Boton>
            </div>
            <Campo maxLength={60} etiqueta="Costo del delivery" ayuda="Ejemplo: Desde S/ 3" value={d.delivery.costo} onChange={(e) => setDel('costo', e.target.value)} />
            <Campo maxLength={60} etiqueta="Tiempo de entrega" ayuda="Ejemplo: 30 a 45 min" value={d.delivery.tiempo} onChange={(e) => setDel('tiempo', e.target.value)} />
          </div>
        </Desplegable>
      </Seccion>

      <Seccion id="redes" titulo="Redes" abierta={abiertas.includes('redes')} alternar={alternar}
        resumen={redesPuestas.length ? juntar(redesPuestas) : 'Ninguna agregada'}>
        <p className="per-ayuda">Escribe tu @usuario o pega el enlace. Si lo dejas vacío, no se muestra.</p>
        {REDES.map(([k, n]) => {
          const { url, error } = normalizarRed(k, d.redes[k]);
          return (
            <div key={k}>
              <Campo id={`per-${k}`} etiqueta={n} inputMode={k === 'resenasGoogle' ? 'url' : 'text'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                placeholder={k === 'resenasGoogle' ? 'https://' : '@usuario'} value={d.redes[k]} onChange={(e) => setRed(k, e.target.value)} error={ver(k)} />
              {url && !error && <a className="per-vista" href={url} target="_blank" rel="noopener noreferrer">{url}</a>}
            </div>
          );
        })}
      </Seccion>

      <div className="per-barra">
        <Deshacer dato={deshacer} onCerrar={cerrarDeshacer} />
        <Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={cerrarAviso} ms={10000} />
        <Desplegable abierto={hayCambios} variante="abajo">
          <div className="per-barra-in">
            <Boton onClick={guardar} disabled={guardando || subidas > 0} className="per-guardar">
              {subidas > 0 ? 'Subiendo foto...' : guardando ? 'Guardando...' : 'Guardar cambios'}
            </Boton>
          </div>
        </Desplegable>
      </div>
    </>
  );
}

export default function Perfil() {
  const { datos, error, reintentar } = useCarga(obtenerLocal);
  return (
    <div className="per">
      <Encabezado titulo="Mi local" frase="Estos datos salen en tu página. Toca una sección para abrirla." />
      {error ? <ErrorCarga mensaje={error} onReintentar={reintentar} />
        : datos ? <Editor inicial={datos} />
          : <Esqueleto filas={6} />}
    </div>
  );
}
