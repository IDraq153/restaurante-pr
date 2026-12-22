import { useCallback, useEffect, useRef, useState } from 'react';
import { obtenerMenu, publicarMenu, marcarAgotadoMenu, fechaLima } from '../../../api/menu';
import { leer, guardar, borrar } from '../../../api/almacen';
import {
  Boton, Campo, Encabezado, Desplegable, Confirmar, TextoFundido, useCambiosSinGuardar,
} from '../../../ui';
import ListaPlatos from './ListaPlatos';
import Pizarra from './Pizarra';
import {
  LISTAS, plato, hidratar, armar, firma, estaVacio, referencia, conAgotadosDe, hora, fechaLarga, diaCorto, desplazar, claveNombre,
} from './utiles';
import './MenuDelDia.css';

const CLAVE_BORRADOR = 'menu-borrador';

function useEscritorio() {
  const q = '(min-width: 900px)';
  const [v, setV] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setV(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return v;
}

// Precio y "Qué incluye" casi nunca cambian: una línea resumida que se despliega.
function Condiciones({ id, datos, error, abierto, onAbrir, onCambio }) {
  return (
    <div className="md-cond">
      <div className="md-resumen">
        <span>S/ {datos.precio || 0}, {datos.incluye || 'sin detalle'}</span>
        <button type="button" className="md-enlace" aria-expanded={abierto} onClick={() => onAbrir(!abierto)}>
          {abierto ? 'Listo' : 'Cambiar'}
        </button>
      </div>
      <Desplegable abierto={abierto}>
        <div className="md-campos">
          <Campo id={`${id}-precio`} etiqueta="Precio" prefijo="S/" inputMode="decimal" value={String(datos.precio)}
            onChange={(e) => onCambio('precio', e.target.value.replace(/[^0-9.,]/g, ''))} error={error} />
          <Campo etiqueta="Qué incluye" maxLength={120} value={datos.incluye} onChange={(e) => onCambio('incluye', e.target.value)} />
        </div>
      </Desplegable>
    </div>
  );
}

export default function MenuDelDia() {
  const [datos, setDatos] = useState(null); // { hoy, anterior, frecuentes }
  const [menu, setMenu] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [conflicto, setConflicto] = useState(null); // borrador local distinto de lo publicado
  const [errores, setErrores] = useState({});
  const [aviso, setAviso] = useState(null); // { texto, error }
  const [deshacer, setDeshacer] = useState(null); // { menu, texto }
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  const [previa, setPrevia] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorPub, setErrorPub] = useState('');
  const [abre, setAbre] = useState({ ejecutivo: false, extras: false });
  const [sinCopia, setSinCopia] = useState(false); // no se pudo guardar el borrador
  const escritorio = useEscritorio();

  // Valores actuales para usar dentro de llamadas asíncronas.
  const actual = useRef({});
  const base = useRef(null); // firma de lo publicado sobre lo que se está editando
  const dia = useRef(fechaLima());
  actual.current = { datos, menu, conflicto };

  // Junta lo que dice el servidor con lo que hay en este celular.
  const integrar = useCallback((d) => {
    const { datos: antes, menu: m, conflicto: pendiente } = actual.current;
    const nuevaBase = d.hoy ? firma(d.hoy) : '';
    const mismoDia = dia.current === fechaLima();
    setDatos(d);
    setErrorCarga('');
    if (m && mismoDia && nuevaBase === base.current) {
      setMenu((x) => conAgotadosDe(x, d.hoy));
      return;
    }
    const ref = referencia(d);
    let borrador = leer(CLAVE_BORRADOR, null);
    if (pendiente && mismoDia) borrador = { fecha: fechaLima(), menu: pendiente };
    else if (m && mismoDia && antes && firma(m) !== firma(referencia(antes))) {
      borrador = { fecha: fechaLima(), menu: m, base: base.current };
    }
    dia.current = fechaLima();
    base.current = nuevaBase;
    let mostrar = hidratar(ref);
    let choque = null;
    if (borrador?.fecha === fechaLima() && borrador.menu) {
      const local = conAgotadosDe(hidratar(borrador.menu), d.hoy);
      if (firma(local) !== firma(ref)) {
        if (!d.hoy || borrador.base === nuevaBase) mostrar = local;
        else choque = local;
      }
    }
    setMenu(mostrar);
    setConflicto(choque);
    setDeshacer(null);
  }, []);

  const cargar = useCallback(() => {
    setErrorCarga('');
    return obtenerMenu().then(integrar).catch((e) => { if (!actual.current.menu) setErrorCarga(e.message); });
  }, [integrar]);

  useEffect(() => {
    cargar();
    const volver = () => { if (document.visibilityState === 'visible') cargar(); };
    document.addEventListener('visibilitychange', volver);
    return () => document.removeEventListener('visibilitychange', volver);
  }, [cargar]);

  // Si aparece la pregunta del borrador, se lleva a la vista.
  const hayConflicto = !!conflicto;
  useEffect(() => {
    if (hayConflicto) document.querySelector('.md-conflicto')?.scrollIntoView({ block: 'nearest' });
  }, [hayConflicto]);

  const hoy = datos?.hoy || null;
  const cambios = !!menu && !!datos && firma(menu) !== firma(referencia(datos));

  // Borrador automático en este celular (mientras no haya que elegir).
  useEffect(() => {
    if (!menu || conflicto) return;
    if (cambios) setSinCopia(!guardar(CLAVE_BORRADOR, { fecha: fechaLima(), menu, base: base.current }));
    else { borrar(CLAVE_BORRADOR); setSinCopia(false); }
  }, [menu, cambios, conflicto]);

  // Solo se frena la salida si el borrador no se pudo guardar; si se guardó, no se pierde nada.
  useCambiosSinGuardar(cambios && sinCopia);

  const cerrarAviso = useCallback(() => setAviso(null), []);
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(cerrarAviso, 5000);
    return () => clearTimeout(t);
  }, [aviso, cerrarAviso]);
  useEffect(() => {
    if (!deshacer) return undefined;
    const t = setTimeout(() => setDeshacer(null), 12000);
    return () => clearTimeout(t);
  }, [deshacer]);
  const ultimoFlotante = useRef(null);
  if (deshacer || aviso) ultimoFlotante.current = { deshacer, aviso };

  const cambiar = (fn) => {
    setMenu((m) => fn(m));
    setErrorPub('');
    setAviso(null);
  };
  const poner = (grupo, campo, v) => {
    cambiar((m) => ({ ...m, [grupo]: { ...m[grupo], [campo]: v } }));
    setErrores({});
  };

  const agotado = async (grupo, lista, p, valor) => {
    const fila = (v) => setMenu((m) => ({ ...m, [grupo]: { ...m[grupo], [lista]: m[grupo][lista].map((x) => (x.id === p.id ? { ...x, agotado: v } : x)) } }));
    const nombre = p.nombre.trim();
    fila(valor);
    // Si el plato aún no está publicado, viaja con la próxima publicación.
    if (!hoy?.[grupo]?.[lista]?.some((x) => claveNombre(x.nombre) === claveNombre(nombre))) return;
    try {
      const nuevo = await marcarAgotadoMenu(lista, nombre, valor);
      setDatos((d) => ({ ...d, hoy: nuevo }));
      setAviso({ texto: valor ? 'Guardado. Tus clientes lo verán como agotado en la página.' : 'Guardado. Vuelve a estar disponible.' });
    } catch (e) {
      fila(!valor);
      setAviso({ texto: `No se guardó. ${e.message}`, error: true });
    }
  };

  const copiar = () => {
    const a = datos.anterior;
    const limpio = hidratar(a);
    LISTAS.forEach(([g, l]) => { limpio[g][l] = limpio[g][l].map((p) => ({ ...p, agotado: false })); });
    setDeshacer({ menu, texto: `Copiaste el menú del ${diaCorto(a.fecha)}.` });
    cambiar(() => conAgotadosDe(limpio, hoy));
    setErrores({});
  };

  const vaciar = () => {
    setConfirmarVaciar(false);
    setDeshacer({ menu, texto: 'Menú vaciado.' });
    cambiar((m) => hidratar({
      ejecutivo: { ...m.ejecutivo, entradas: [], segundos: [] },
      extras: { ...m.extras, platos: [] },
    }));
    setErrores({});
  };

  const deshacerAccion = () => {
    if (!deshacer) return;
    cambiar(() => conAgotadosDe(deshacer.menu, hoy));
    setDeshacer(null);
  };

  const irAlError = (e) => {
    const primero = ['precioEj', 'entradas', 'segundos', 'precioEx'].find((k) => e[k]);
    let destino;
    if (primero === 'precioEj' || primero === 'precioEx') {
      const g = primero === 'precioEj' ? 'ejecutivo' : 'extras';
      setAbre((a) => ({ ...a, [g]: true }));
      destino = () => document.getElementById(`${g}-precio`);
    } else {
      const lista = menu.ejecutivo[primero].length ? menu.ejecutivo[primero] : null;
      const id = lista ? lista[0].id : plato().id;
      if (!lista) cambiar((m) => ({ ...m, ejecutivo: { ...m.ejecutivo, [primero]: [{ nombre: '', agotado: false, id }] } }));
      destino = () => document.getElementById(`${primero === 'entradas' ? 'ent' : 'seg'}-${id}`);
    }
    setTimeout(() => {
      const el = destino();
      if (!el) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center', behavior: desplazar() });
    }, 300);
  };

  const publicar = async () => {
    const m = armar(menu);
    const e = {};
    if (!(m.ejecutivo.precio > 0)) e.precioEj = 'Escribe un precio mayor que 0.';
    if (!m.ejecutivo.entradas.length) e.entradas = 'Escribe al menos una entrada.';
    if (!m.ejecutivo.segundos.length) e.segundos = 'Escribe al menos un segundo.';
    if (m.extras.platos.length && !(m.extras.precio > 0)) e.precioEx = 'Escribe un precio mayor que 0.';
    setErrores(e);
    setErrorPub('');
    if (Object.keys(e).length) { irAlError(e); return; }
    setGuardando(true);
    try {
      // Antes de publicar: traer los agotados (y ver si otro celular publicó mientras tanto).
      const fresco = await obtenerMenu();
      if ((fresco.hoy ? firma(fresco.hoy) : '') !== base.current) { integrar(fresco); return; }
      const nuevo = await publicarMenu(armar(conAgotadosDe(menu, fresco.hoy)));
      base.current = firma(nuevo);
      borrar(CLAVE_BORRADOR);
      setDatos({ ...fresco, hoy: nuevo });
      // Lo que se haya escrito mientras se publicaba se conserva.
      setMenu((x) => conAgotadosDe(x, nuevo));
      setDeshacer(null);
      setAviso(null);
    } catch (err) {
      setErrorPub(err.message || 'No se pudo publicar.');
    } finally {
      setGuardando(false);
    }
  };

  const usarPublicado = () => { borrar(CLAVE_BORRADOR); setConflicto(null); };
  const seguirBorrador = () => { setMenu(conflicto); setConflicto(null); };

  if (!menu) {
    return (
      <main className="app-content md">
        <div className="md-contenedor">
          <Encabezado titulo="Menú de hoy" frase={fechaLarga()} />
          {errorCarga ? (
            <div className="md-fallo" role="alert">
              <p>No pudimos abrir tu menú. {errorCarga}</p>
              <Boton onClick={cargar}>Intentar otra vez</Boton>
            </div>
          ) : (
            <div className="md-esqueleto" role="status">
              <span className="md-sr">Cargando tu menú</span>
              {[1, 2, 3, 4, 5, 6].map((n) => <span key={n} aria-hidden="true" />)}
            </div>
          )}
        </div>
      </main>
    );
  }

  const vacio = estaVacio(menu);
  const anterior = datos.anterior;
  const puedePublicar = !conflicto && !guardando && cambios && !(vacio && !hoy);

  let estado;
  if (errorPub) estado = `No se pudo publicar. ${errorPub} Tu menú sigue aquí.`;
  else if (conflicto) estado = 'Elige primero qué hacer con el borrador.';
  else if (hoy) estado = cambios ? 'Cambios sin publicar' : `Publicado a las ${hora(hoy.publicadoA)}. No hay cambios.`;
  else estado = vacio ? 'Sin publicar todavía. Escribe los platos.' : 'Sin publicar todavía';

  const lista = (grupo, nombre, props) => (
    <ListaPlatos
      {...props}
      lista={menu[grupo][nombre]}
      frecuentes={datos.frecuentes?.[nombre]}
      error={errores[nombre]}
      onCambio={(l) => poner(grupo, nombre, l)}
      onAgotado={(p, v) => agotado(grupo, nombre, p, v)}
      onPegado={(n) => setDeshacer({ menu, texto: n === 1 ? 'Pegaste 1 plato.' : `Pegaste ${n} platos.` })}
    />
  );
  const irALista = (idBase, l) => {
    const el = l[0] && document.getElementById(`${idBase}-${l[0].id}`);
    if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: desplazar() }); }
  };
  const flotante = ultimoFlotante.current;

  return (
    <main className="app-content md">
      <div className="md-contenedor">
        <Encabezado titulo="Menú de hoy" frase={fechaLarga()} />

        {conflicto && (
          <div className="md-conflicto" role="alert">
            <p><strong>Hay un borrador sin publicar en este celular</strong></p>
            <p>Abajo ves lo publicado a las {hora(hoy?.publicadoA)}.</p>
            <div className="md-conflicto-btn">
              <Boton onClick={seguirBorrador}>Seguir con el borrador</Boton>
              <Boton variante="secundario" onClick={usarPublicado}>Usar lo publicado</Boton>
            </div>
          </div>
        )}

        <Confirmar
          abierto={confirmarVaciar}
          titulo="¿Vaciar el menú de hoy?"
          texto="Se quitan todos los platos de las listas. Después podrás deshacerlo."
          textoConfirmar="Vaciar menú"
          onConfirmar={vaciar}
          onCancelar={() => setConfirmarVaciar(false)}
        />

        <div className="md-cols">
          <fieldset className="md-form" disabled={!!conflicto}>
            <div className="md-herr">
              {anterior && (
                <Boton variante={vacio ? 'principal' : 'secundario'} className="md-copiar" onClick={copiar}>
                  Copiar el menú del {diaCorto(anterior.fecha)}
                </Boton>
              )}
              {!vacio && <button type="button" className="md-enlace" onClick={() => setConfirmarVaciar(true)}>Vaciar</button>}
            </div>

            <section className="md-bloque" aria-labelledby="md-ej">
              <h2 id="md-ej" className="md-h2">Menú ejecutivo</h2>
              <Condiciones id="ejecutivo" datos={menu.ejecutivo} error={errores.precioEj}
                abierto={abre.ejecutivo} onAbrir={(v) => setAbre((a) => ({ ...a, ejecutivo: v }))}
                onCambio={(c, v) => poner('ejecutivo', c, v)} />
              {lista('ejecutivo', 'entradas', { idBase: 'ent', titulo: 'Entradas', etiquetaAnadir: 'Agregar entrada', onFin: () => irALista('seg', menu.ejecutivo.segundos) })}
              {lista('ejecutivo', 'segundos', { idBase: 'seg', titulo: 'Segundos', etiquetaAnadir: 'Agregar segundo', onFin: () => irALista('ext', menu.extras.platos) })}
            </section>

            <section className="md-bloque" aria-labelledby="md-ex">
              <h2 id="md-ex" className="md-h2">Platos extras</h2>
              <Condiciones id="extras" datos={menu.extras} error={errores.precioEx}
                abierto={abre.extras} onAbrir={(v) => setAbre((a) => ({ ...a, extras: v }))}
                onCambio={(c, v) => poner('extras', c, v)} />
              {lista('extras', 'platos', { idBase: 'ext', titulo: 'Platos (opcional)', etiquetaAnadir: 'Agregar plato extra' })}
            </section>
          </fieldset>

          <aside className="md-previa">
            <Boton
              variante="secundario" className="md-previa-btn" aria-expanded={previa} aria-controls="md-previa-cuerpo"
              onClick={() => setPrevia(!previa)}
            >
              <TextoFundido>{previa ? 'Ocultar cómo se verá' : 'Ver cómo se verá'}</TextoFundido>
            </Boton>
            <Desplegable abierto={previa || escritorio}>
              <div id="md-previa-cuerpo" className="md-previa-cuerpo">
                <h2 className="md-h2">Así se verá</h2>
                <Pizarra menu={menu} />
              </div>
            </Desplegable>
          </aside>
        </div>
      </div>

      <div className="md-barra">
        <div className="md-flotante" aria-live="polite">
          <Desplegable abierto={!!deshacer || !!aviso} variante="abajo">
            {flotante?.aviso ? (
              <p className={`md-nota${flotante.aviso.error ? ' md-nota--error' : ''}`}>{flotante.aviso.texto}</p>
            ) : flotante?.deshacer ? (
              <div className="md-nota md-nota--deshacer">
                <span>{flotante.deshacer.texto}</span>
                <Boton variante="secundario" onClick={deshacerAccion}>Deshacer</Boton>
              </div>
            ) : null}
          </Desplegable>
        </div>
        <div className="md-barra-fila">
          <p className={`md-estado${errorPub ? ' md-estado--error' : hoy && !cambios ? ' md-estado--ok' : ''}`} role="status">
            <TextoFundido>{estado}</TextoFundido>
          </p>
          <Boton className="md-publicar" onClick={publicar} disabled={!puedePublicar}>
            <TextoFundido>{guardando ? 'Publicando...' : errorPub ? 'Intentar otra vez' : hoy ? 'Publicar cambios' : 'Publicar menú de hoy'}</TextoFundido>
          </Boton>
        </div>
        {hoy && !cambios && !conflicto && (
          <div className="md-despues md-wsp-in">
            <a className="ui-btn ui-btn--secundario" href="/" target="_blank" rel="noopener noreferrer">Ver mi página</a>
            <a className="ui-btn md-wsp" href="/menu/compartir">Compartir por WhatsApp</a>
          </div>
        )}
      </div>
    </main>
  );
}
