import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import {
  obtenerMenuDelDia, guardarMenuDelDia, obtenerUltimoMenu, menuVacio, fechaLima,
} from '../../../api/menu';
import { leer, guardar } from '../../../api/almacen';
import {
  Boton, Campo, Interruptor, Aviso, Encabezado, Desplegable, Confirmar, TextoFundido, ItemAnimado, useAnimarLista, useDestello,
} from '../../../ui';
import './MenuDelDia.css';

const CLAVE_BORRADOR = 'menu-borrador';
const CLAVE_INFO = 'menu-publicado-info';

const nuevoId = () => Math.random().toString(36).slice(2);
const plato = (nombre = '') => ({ nombre, agotado: false, id: nuevoId() });
const conIds = (lista = []) =>
  (Array.isArray(lista) ? lista : []).map((p) => (typeof p === 'string' ? plato(p) : { nombre: '', agotado: false, ...p, id: p.id || nuevoId() }));
const hidratar = (m) => {
  const base = menuVacio();
  const ej = { ...base.ejecutivo, ...(m?.ejecutivo || {}) };
  const ex = { ...base.extras, ...(m?.extras || {}) };
  return {
    ...base, ...m,
    ejecutivo: { ...ej, entradas: conIds(ej.entradas), segundos: conIds(ej.segundos) },
    extras: { ...ex, platos: conIds(ex.platos) },
  };
};
const limpiarLista = (lista) =>
  lista.filter((p) => p.nombre.trim()).map(({ nombre, agotado }) => ({ nombre: nombre.trim(), agotado }));
const numero = (v) => Number(String(v).replace(',', '.'));
const armar = (m) => ({
  fecha: fechaLima(),
  ejecutivo: {
    precio: numero(m.ejecutivo.precio), incluye: String(m.ejecutivo.incluye || '').trim(),
    entradas: limpiarLista(m.ejecutivo.entradas), segundos: limpiarLista(m.ejecutivo.segundos),
  },
  extras: {
    precio: numero(m.extras.precio), incluye: String(m.extras.incluye || '').trim(),
    platos: limpiarLista(m.extras.platos),
  },
});
const estaVacio = (m) =>
  !m.ejecutivo.entradas.some((p) => p.nombre.trim()) &&
  !m.ejecutivo.segundos.some((p) => p.nombre.trim()) &&
  !m.extras.platos.some((p) => p.nombre.trim());

function fechaLarga() {
  const t = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date());
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const horaLima = () =>
  new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());

function inicial() {
  const borrador = leer(CLAVE_BORRADOR, null);
  if (borrador && borrador.fecha === fechaLima() && borrador.menu) return hidratar(borrador.menu);
  return hidratar(menuVacio());
}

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

function ListaPlatos({ titulo, etiquetaAnadir, lista, onCambio, error, idBase }) {
  const { lista: filas, refLista, capturar } = useAnimarLista(lista, (p) => p.id);
  const refs = useRef({});
  const enfocar = useRef(null);
  const [abierto, setAbierto] = useState(null);

  useLayoutEffect(() => {
    // Enfoca el plato nuevo en el mismo cuadro en que aparece, para que lo que se siga tecleando
    // caiga en la fila nueva y no en la anterior. El scroll espera a que termine de abrirse.
    if (!enfocar.current) return undefined;
    const id = enfocar.current;
    const el = refs.current[id];
    if (!el) return undefined;
    el.focus({ preventScroll: true });
    enfocar.current = null;
    const t = setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 240);
    return () => clearTimeout(t);
  }, [lista.length]);

  const anadir = () => {
    const nuevo = plato();
    enfocar.current = nuevo.id;
    onCambio([...lista, nuevo]);
  };
  const editar = (id, cambio) => onCambio(lista.map((p) => (p.id === id ? { ...p, ...cambio } : p)));
  const quitar = (id) => { setAbierto(null); onCambio(lista.filter((p) => p.id !== id)); };
  const mover = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= lista.length) return;
    const copia = [...lista];
    [copia[i], copia[j]] = [copia[j], copia[i]];
    capturar();
    onCambio(copia);
  };

  return (
    <section className="md-lista" aria-label={titulo}>
      <h3 className="md-lista-titulo">{titulo}</h3>
      {lista.length === 0 && <p className="md-vacio">Todavía no hay platos aquí.</p>}
      <ul className="md-filas" ref={refLista}>
        {filas.map(({ item: p, key, nuevo, saliendo }) => {
          const i = lista.findIndex((x) => x.id === p.id);
          const nombre = p.nombre || 'plato';
          return (
            <ItemAnimado key={key} clave={key} nuevo={nuevo} saliendo={saliendo} className="md-item">
              <div className={p.agotado ? 'md-fila md-fila--agotado' : 'md-fila'}>
              <div className="md-fila-sup">
                <label className="md-sr" htmlFor={`${idBase}-${p.id}`}>{titulo}, plato {i + 1}</label>
                <input
                  id={`${idBase}-${p.id}`}
                  ref={(el) => { refs.current[p.id] = el; }}
                  className="md-plato"
                  type="text"
                  value={p.nombre}
                  placeholder="Escribe el nombre del plato"
                  enterKeyHint="next"
                  autoComplete="off"
                  onChange={(e) => editar(p.id, { nombre: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (i === lista.length - 1) { if (p.nombre.trim()) anadir(); }
                      else refs.current[lista[i + 1].id]?.focus();
                    }
                  }}
                />
                <button
                  type="button"
                  className="md-mas"
                  aria-expanded={abierto === p.id}
                  aria-label={`Más opciones de ${nombre}`}
                  onClick={() => setAbierto(abierto === p.id ? null : p.id)}
                >
                  <span aria-hidden="true">⋯</span> Más
                </button>
              </div>
              <Interruptor
                activo={!p.agotado}
                onCambio={(disp) => editar(p.id, { agotado: !disp })}
                etiqueta={`${nombre}: disponible`}
              />
              <Desplegable abierto={abierto === p.id}>
                <div className="md-opciones">
                  <Boton variante="secundario" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir ${nombre}`}>Subir</Boton>
                  <Boton variante="secundario" onClick={() => mover(i, 1)} disabled={i === lista.length - 1} aria-label={`Bajar ${nombre}`}>Bajar</Boton>
                  <Boton variante="peligro" onClick={() => quitar(p.id)} aria-label={`Quitar ${nombre}`}>Quitar</Boton>
                </div>
              </Desplegable>
              </div>
            </ItemAnimado>
          );
        })}
      </ul>
      {error && <p className="md-error" role="alert">{error}</p>}
      <Boton variante="secundario" className="md-anadir" onClick={anadir}>{etiquetaAnadir}</Boton>
    </section>
  );
}

function Item({ p, listo }) {
  const flash = useDestello(`${p.nombre}|${p.agotado}`, listo.current);
  return <li className={`${p.agotado ? 'pz-agotado' : ''} ${flash}`.trim() || undefined}>{p.nombre}{p.agotado ? ' (agotado)' : ''}</li>;
}

function Precio({ valor, extra }) {
  const flash = useDestello(String(valor));
  return <span className={`pz-precio${extra ? ' pz-precio-extra' : ''} ${flash}`}>S/ {valor || 0}</span>;
}

function Pizarra({ menu }) {
  const listo = useRef(false);
  useEffect(() => { listo.current = true; }, []);
  const mostrar = (l) => l.filter((p) => p.nombre.trim());
  const sinPlatos = <li className="pz-vacio">Sin platos todavía</li>;
  const lista = (l) => { const m = mostrar(l); return m.length ? m.map((p) => <Item key={p.id} p={p} listo={listo} />) : sinPlatos; };
  return (
    <div className="pz">
      <div>
        <p className="pz-fecha">{fechaLarga()}</p>
        <div className="pz-bloque">
          <h3>Menú ejecutivo <Precio valor={menu.ejecutivo.precio} /></h3>
          <p className="pz-incluye">{menu.ejecutivo.incluye}</p>
          <h4>Entradas</h4>
          <ul>{lista(menu.ejecutivo.entradas)}</ul>
          <h4>Segundos</h4>
          <ul>{lista(menu.ejecutivo.segundos)}</ul>
        </div>
        <div className="pz-bloque">
          <h3>Platos extras <Precio valor={menu.extras.precio} extra /></h3>
          <p className="pz-incluye">{menu.extras.incluye}</p>
          <ul>{lista(menu.extras.platos)}</ul>
        </div>
      </div>
    </div>
  );
}

export default function MenuDelDia() {
  const [menu, setMenu] = useState(inicial);
  const [errores, setErrores] = useState({});
  const [aviso, setAviso] = useState('');
  const [deshacer, setDeshacer] = useState(null); // { menu, texto }
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  const [previa, setPrevia] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [info, setInfo] = useState(() => {
    const i = leer(CLAVE_INFO, null);
    return i && i.fecha === fechaLima() ? i : null;
  });
  const tocado = useRef(false);
  const escritorio = useEscritorio();
  const [pubOk, setPubOk] = useState(false);
  const ultimoDeshacer = useRef(null);
  if (deshacer) ultimoDeshacer.current = deshacer;
  const timersPub = useRef([]);
  useEffect(() => () => timersPub.current.forEach(clearTimeout), []);

  // Si no hay borrador de hoy, carga el menú ya publicado hoy.
  useEffect(() => {
    if (leer(CLAVE_BORRADOR, null)?.fecha === fechaLima()) return;
    obtenerMenuDelDia().then((m) => { if (m && !tocado.current) setMenu(hidratar(m)); }).catch(() => {});
  }, []);

  // Guardado automático del borrador.
  useEffect(() => {
    if (!tocado.current) return;
    guardar(CLAVE_BORRADOR, { fecha: fechaLima(), menu });
  }, [menu]);

  const cambiar = (fn) => {
    tocado.current = true;
    setMenu((m) => fn(m));
    setAviso('');
  };
  const setEj = (campo, v) => cambiar((m) => ({ ...m, ejecutivo: { ...m.ejecutivo, [campo]: v } }));
  const setEx = (campo, v) => cambiar((m) => ({ ...m, extras: { ...m.extras, [campo]: v } }));
  const precio = (v) => v.replace(/[^0-9.,]/g, '');

  const copiarAyer = async () => {
    const u = await obtenerUltimoMenu();
    if (!u) { setAviso('Todavía no hay un menú anterior para copiar.'); return; }
    setDeshacer({ menu, texto: 'Menú anterior copiado. Revísalo y publica.' });
    tocado.current = true;
    setMenu(hidratar({ ...u, fecha: fechaLima() }));
    setAviso('');
  };

  const vaciar = () => {
    setConfirmarVaciar(false);
    setDeshacer({ menu, texto: 'Menú vaciado.' });
    cambiar((m) => ({
      ...m,
      ejecutivo: { ...m.ejecutivo, entradas: [], segundos: [] },
      extras: { ...m.extras, platos: [] },
    }));
    setErrores({});
  };

  const deshacerAccion = () => {
    if (!deshacer) return;
    tocado.current = true;
    setMenu(deshacer.menu);
    setDeshacer(null);
    setAviso('Listo, volvió como estaba.');
  };

  const publicar = async () => {
    const e = {};
    const m = armar(menu);
    if (!m.ejecutivo.entradas.length) e.entradas = 'Escribe al menos una entrada.';
    if (!m.ejecutivo.segundos.length) e.segundos = 'Escribe al menos un segundo.';
    if (!(m.ejecutivo.precio > 0)) e.precioEj = 'Escribe un precio mayor que 0.';
    if (!(m.extras.precio > 0)) e.precioEx = 'Escribe un precio mayor que 0.';
    setErrores(e);
    if (Object.keys(e).length) { setAviso('Falta completar algo. Revisa los mensajes en rojo.'); return; }
    setGuardando(true);
    try {
      await guardarMenuDelDia(m);
      const nuevo = { fecha: fechaLima(), hora: horaLima(), firma: JSON.stringify(m) };
      guardar(CLAVE_INFO, nuevo);
      guardar(CLAVE_BORRADOR, { fecha: fechaLima(), menu });
      setInfo(nuevo);
      setDeshacer(null);
      // Primero el check en el botón; el mensaje llega un instante después.
      setPubOk(true);
      timersPub.current.push(setTimeout(() => setAviso('Menú publicado.'), 450));
      timersPub.current.push(setTimeout(() => setPubOk(false), 1800));
    } catch (err) {
      setAviso(err.message || 'No se pudo publicar. Intenta otra vez.');
    } finally {
      setGuardando(false);
    }
  };

  const firmaActual = JSON.stringify(armar(menu));
  const publicado = !!info && info.firma === firmaActual;
  const estado = publicado
    ? `Publicado a las ${info.hora}`
    : info ? `Cambios sin publicar. Borrador guardado` : 'Borrador guardado';

  return (
    <main className="app-content md">
      <div className="md-contenedor">
        <Encabezado titulo="Menú de hoy" frase={`${fechaLarga()}. Escribe los platos y publica.`} />

        <div className="md-herr">
          <Boton variante="secundario" onClick={copiarAyer}>Copiar el menú de ayer</Boton>
          <Boton variante="secundario" onClick={() => setConfirmarVaciar(true)} disabled={estaVacio(menu)}>Vaciar</Boton>
        </div>

        <Confirmar
          abierto={confirmarVaciar}
          titulo="¿Vaciar el menú de hoy?"
          texto="Se quitan todos los platos de las listas. Después podrás deshacerlo."
          textoConfirmar="Vaciar menú"
          onConfirmar={vaciar}
          onCancelar={() => setConfirmarVaciar(false)}
        />

        <div className="md-avisos">
          <Aviso mensaje={aviso} onCerrar={() => setAviso('')} ms={4000} tipo={aviso.startsWith('Falta') || aviso.startsWith('No se') ? 'error' : 'ok'} />
          <Desplegable abierto={!!deshacer && !confirmarVaciar} variante="abajo">
            <p className="md-deshacer">
              <span>{ultimoDeshacer.current?.texto}</span>
              <Boton variante="secundario" onClick={deshacerAccion}>Deshacer</Boton>
            </p>
          </Desplegable>
        </div>

        <div className="md-cols">
          <div className="md-form">
            <section className="md-bloque" aria-labelledby="md-ej">
              <h2 id="md-ej" className="md-h2">Menú ejecutivo</h2>
              <div className="md-campos">
                <Campo etiqueta="Precio" prefijo="S/" inputMode="decimal" value={String(menu.ejecutivo.precio)}
                  onChange={(e) => setEj('precio', precio(e.target.value))} error={errores.precioEj} />
                <Campo etiqueta="Qué incluye" value={menu.ejecutivo.incluye} onChange={(e) => setEj('incluye', e.target.value)} />
              </div>
              <ListaPlatos idBase="ent" titulo="Entradas" etiquetaAnadir="Agregar entrada" lista={menu.ejecutivo.entradas}
                error={errores.entradas} onCambio={(l) => setEj('entradas', l)} />
              <ListaPlatos idBase="seg" titulo="Segundos" etiquetaAnadir="Agregar segundo" lista={menu.ejecutivo.segundos}
                error={errores.segundos} onCambio={(l) => setEj('segundos', l)} />
            </section>

            <section className="md-bloque" aria-labelledby="md-ex">
              <h2 id="md-ex" className="md-h2">Platos extras</h2>
              <div className="md-campos">
                <Campo etiqueta="Precio" prefijo="S/" inputMode="decimal" value={String(menu.extras.precio)}
                  onChange={(e) => setEx('precio', precio(e.target.value))} error={errores.precioEx} />
                <Campo etiqueta="Qué incluye" value={menu.extras.incluye} onChange={(e) => setEx('incluye', e.target.value)} />
              </div>
              <ListaPlatos idBase="ext" titulo="Platos extras" etiquetaAnadir="Agregar plato extra" lista={menu.extras.platos}
                onCambio={(l) => setEx('platos', l)} />
            </section>
          </div>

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
        <p className={publicado ? 'md-estado md-estado--ok' : 'md-estado'} role="status"><TextoFundido>{estado}</TextoFundido></p>
        <div className="md-barra-btn">
          <Boton onClick={publicar} disabled={guardando}>
            {pubOk && (
              <svg className="ui-pop md-check" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            )}
            <TextoFundido>{pubOk ? 'Publicado' : guardando ? 'Publicando...' : 'Publicar menú de hoy'}</TextoFundido>
          </Boton>
          {publicado && (
            <a className="ui-btn md-wsp md-wsp-in" href="/menu/compartir">Compartir por WhatsApp</a>
          )}
        </div>
      </div>
    </main>
  );
}
