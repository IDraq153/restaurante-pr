import { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import {
  Boton, Campo, Aviso, Encabezado, Desplegable, Confirmar, TextoFundido, ItemAnimado, useAnimarLista,
} from '../../../ui';
import {
  obtenerCarta, agregarProducto, actualizarProducto, eliminarProducto,
  agregarCategoria, renombrarCategoria, eliminarCategoria,
} from '../../../api/carta-local';
import FormularioProducto from './FormularioProducto';
import './Micarta.css';

const soles = (n) => `S/ ${Number(n).toFixed(2)}`;

// Lista de productos de una categoría: las filas entran, salen y se filtran con animación.
function ListaProductos({ cat, q, editando, resaltado, carta, setEditando, guardarProducto, borrarProducto }) {
  const { lista, refLista } = useAnimarLista(cat.productos, (p) => p.id);
  return (
    <ul className="mc-lista" ref={refLista}>
      {cat.productos.length === 0 && !q && lista.length === 0 && <li className="mc-vacio">Aún no hay productos aquí.</li>}
      {lista.map(({ item: p, key, nuevo, saliendo }) => (
        <ItemAnimado key={key} clave={key} nuevo={nuevo} saliendo={saliendo}
          className={`mc-item${resaltado === p.id ? ' mc-item--nuevo' : ''}`}>
          <button type="button" data-fila={p.id} className={`mc-fila${editando === p.id ? ' mc-fila--editando' : ''}`} aria-expanded={editando === p.id}
            onClick={() => setEditando(editando === p.id ? null : p.id)}>
            {p.foto && <img className="mc-mini" src={p.foto} alt="" />}
            <span className="mc-fila-nombre">{p.nombre}</span>
            <span className="mc-fila-precio">{soles(p.precio)}</span>
            <span className={`mc-estado${p.agotado ? ' mc-estado--no' : ''}`}><TextoFundido>{p.agotado ? 'Agotado' : 'Disponible'}</TextoFundido></span>
          </button>
          <Desplegable abierto={editando === p.id}>
            <FormularioProducto carta={carta} textoGuardar="Guardar cambios"
              inicial={{ ...p, categoriaId: cat.id }}
              onGuardar={(d) => guardarProducto(p.id, d)} onEliminar={() => borrarProducto(p.id)} onCancelar={() => setEditando(null)} />
          </Desplegable>
        </ItemAnimado>
      ))}
    </ul>
  );
}

export default function Micarta() {
  const [carta, setCarta] = useState(() => obtenerCarta());
  const [editando, setEditando] = useState(null);      // id de producto o 'nuevo:<categoriaId>'
  const [busqueda, setBusqueda] = useState('');
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });
  const [nuevaCat, setNuevaCat] = useState(null);       // null | string
  const [errorCat, setErrorCat] = useState('');
  const [renombrando, setRenombrando] = useState(null); // {id, nombre}
  const [borrandoCat, setBorrandoCat] = useState(null);
  const [resaltado, setResaltado] = useState(null);
  const ultimaCat = useRef(null);
  const raiz = useRef(null);
  const ultimaFila = useRef(null);
  const catBorrar = carta.find((c) => c.id === borrandoCat);
  if (catBorrar) ultimaCat.current = catBorrar;

  // Al cerrar un formulario el foco vuelve a su fila (el formulario queda inert al plegarse).
  useEffect(() => {
    if (editando !== null) { ultimaFila.current = editando.startsWith('nuevo:') ? null : editando; return; }
    const id = ultimaFila.current;
    ultimaFila.current = null;
    const b = id && raiz.current && raiz.current.querySelector(`[data-fila="${id}"]`);
    if (b) b.focus({ preventScroll: true });
  }, [editando]);
  useEffect(() => {
    if (!resaltado) return undefined;
    const t = setTimeout(() => setResaltado(null), 1800);
    return () => clearTimeout(t);
  }, [resaltado]);
  const cerrarAviso = useCallback(() => setAviso({ texto: '', tipo: 'ok' }), []);

  const total = carta.reduce((n, c) => n + c.productos.length, 0);
  const q = busqueda.trim().toLowerCase();
  const visibles = useMemo(
    () => (q ? carta.map((c) => ({ ...c, productos: c.productos.filter((p) => p.nombre.toLowerCase().includes(q)) })).filter((c) => c.productos.length) : carta),
    [carta, q],
  );

  const resultado = (r, exito) => {
    setCarta(r.carta);
    if (r.ok) { setAviso({ texto: exito, tipo: 'ok' }); return ''; }
    setAviso({ texto: r.error, tipo: 'error' });
    return r.error;
  };

  const guardarProducto = async (id, datos) => {
    const esNuevo = id.startsWith('nuevo:');
    const antes = new Set(carta.flatMap((c) => c.productos.map((p) => p.id)));
    const r = esNuevo ? agregarProducto(datos.categoriaId, datos) : actualizarProducto(id, datos);
    const msg = resultado(r, 'Guardado');
    if (!msg) {
      setEditando(null);
      const nuevo = esNuevo ? r.carta.flatMap((c) => c.productos).find((p) => !antes.has(p.id)) : null;
      setResaltado(nuevo ? nuevo.id : id);
    }
    return msg;
  };
  const borrarProducto = (id) => { resultado(eliminarProducto(id), 'Producto eliminado'); setEditando(null); };
  const quitarCat = () => { const id = borrandoCat; setBorrandoCat(null); resultado(eliminarCategoria(id), 'Categoría eliminada'); };

  const crearCategoria = (e) => {
    e.preventDefault();
    if (!nuevaCat.trim()) { setErrorCat('Escribe el nombre de la categoría'); return; }
    if (!resultado(agregarCategoria(nuevaCat), 'Guardado')) { setNuevaCat(null); setErrorCat(''); }
  };
  const guardarNombreCat = (e) => {
    e.preventDefault();
    if (!renombrando.nombre.trim()) { setErrorCat('Escribe el nombre de la categoría'); return; }
    if (!resultado(renombrarCategoria(renombrando.id, renombrando.nombre), 'Guardado')) { setRenombrando(null); setErrorCat(''); }
  };

  return (
    <main className="mc-pantalla" ref={raiz}>
      <Encabezado titulo="Mi carta" frase="Toca un producto para cambiarlo. Los cambios se guardan en este dispositivo." />
      <Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={cerrarAviso} />

      {total > 8 && (
        <Campo etiqueta="Buscar producto" type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Por ejemplo: limonada" />
      )}
      {q && visibles.length === 0 && <p className="mc-vacio">No hay productos con ese nombre.</p>}

      {visibles.map((cat) => (
        <section key={cat.id} className="mc-cat" aria-labelledby={`cat-${cat.id}`}>
          {renombrando && renombrando.id === cat.id ? (
            <form onSubmit={guardarNombreCat} className="mc-cat-form">
              <Campo etiqueta="Nombre de la categoría" value={renombrando.nombre} error={errorCat}
                onChange={(e) => setRenombrando({ ...renombrando, nombre: e.target.value })} />
              <div className="mc-fila-botones">
                <Boton type="submit">Guardar nombre</Boton>
                <Boton variante="secundario" onClick={() => { setRenombrando(null); setErrorCat(''); }}>Cancelar</Boton>
              </div>
            </form>
          ) : (
            <div className="mc-cat-cab">
              <h2 id={`cat-${cat.id}`} className="mc-cat-titulo">{cat.nombre}</h2>
              {!q && (
                <div className="mc-fila-botones">
                  <Boton variante="secundario" onClick={() => { setRenombrando({ id: cat.id, nombre: cat.nombre }); setErrorCat(''); }}>Renombrar</Boton>
                  <Boton variante="secundario" onClick={() => (cat.productos.length ? setBorrandoCat(cat.id) : resultado(eliminarCategoria(cat.id), 'Categoría eliminada'))}>Eliminar</Boton>
                </div>
              )}
            </div>
          )}
          <ListaProductos cat={cat} q={q} editando={editando} resaltado={resaltado} carta={carta} setEditando={setEditando}
            guardarProducto={guardarProducto} borrarProducto={borrarProducto} />

          {!q && (
            <>
              <Desplegable abierto={editando !== `nuevo:${cat.id}`}>
                <Boton className="mc-agregar" onClick={() => setEditando(`nuevo:${cat.id}`)}>Agregar producto a {cat.nombre}</Boton>
              </Desplegable>
              <Desplegable abierto={editando === `nuevo:${cat.id}`}>
                <div className="mc-nuevo">
                  <h3 className="mc-nuevo-titulo">Producto nuevo</h3>
                  <FormularioProducto carta={carta} textoGuardar="Guardar producto" inicial={{ categoriaId: cat.id }}
                    onGuardar={(d) => guardarProducto(`nuevo:${cat.id}`, d)} onCancelar={() => setEditando(null)} />
                </div>
              </Desplegable>
            </>
          )}
        </section>
      ))}

      {!q && (
        <>
          <Desplegable abierto={nuevaCat === null}>
            <Boton variante="secundario" className="mc-agregar" onClick={() => setNuevaCat('')}>Agregar categoría</Boton>
          </Desplegable>
          <Desplegable abierto={nuevaCat !== null}>
            <form onSubmit={crearCategoria} className="mc-cat-form">
              <Campo etiqueta="Nombre de la categoría nueva" value={nuevaCat ?? ''} error={errorCat} onChange={(e) => setNuevaCat(e.target.value)} />
              <div className="mc-fila-botones">
                <Boton type="submit">Guardar categoría</Boton>
                <Boton variante="secundario" onClick={() => { setNuevaCat(null); setErrorCat(''); }}>Cancelar</Boton>
              </div>
            </form>
          </Desplegable>
        </>
      )}

      <Confirmar
        abierto={!!catBorrar}
        titulo="¿Eliminar esta categoría?"
        texto={`"${ultimaCat.current?.nombre ?? ''}" tiene ${ultimaCat.current?.productos.length ?? 0} producto(s). Si la eliminas, también se borran.`}
        textoConfirmar="Eliminar categoría"
        onConfirmar={quitarCat}
        onCancelar={() => setBorrandoCat(null)}
      />
    </main>
  );
}
