import { useState, useCallback, useEffect, useRef } from 'react';
import {
  Boton, Campo, Aviso, Encabezado, Desplegable, Confirmar, ItemAnimado, useAnimarLista,
} from '../../../ui';
import { obtenerCarta, guardarCarta, cambios, nuevoId } from '../../../api/carta-local';
import FormularioProducto from './FormularioProducto';
import { useCarga, Esqueleto, ErrorCarga, Deshacer, enfocar } from './Comun';
import './Micarta.css';

const soles = (n) => `S/ ${Number(n).toFixed(2)}`;
const tipoDe = (nombre) => (/plato/i.test(nombre) ? 'plato' : 'producto');

// Cambios optimistas: se ven al instante, se guardan en orden y, si el servidor falla,
// ese cambio se retira. Cada guardado parte de la carta fresca del servidor para no pisar
// lo que se haya cambiado desde otra pantalla (p. ej. Agotados).
function useCartaGuardada(inicial) {
  const [estado, setEstado] = useState({ base: inicial, pendientes: [] });
  const cola = useRef(Promise.resolve());
  const carta = estado.pendientes.reduce((c, p) => (p.optimista ? p.op(c) : c), estado.base);

  const aplicar = useCallback((op, optimista = true) => {
    const cambio = { op, optimista };
    const sin = (lista) => lista.filter((p) => p !== cambio);
    setEstado((e) => ({ ...e, pendientes: [...e.pendientes, cambio] }));
    const resultado = cola.current.then(async () => {
      try {
        const nueva = await guardarCarta(op(await obtenerCarta()));
        setEstado((e) => ({ base: nueva, pendientes: sin(e.pendientes) }));
        return '';
      } catch (er) {
        setEstado((e) => ({ ...e, pendientes: sin(e.pendientes) }));
        return er.message;
      }
    });
    cola.current = resultado;
    return resultado;
  }, []);

  return { carta, aplicar, guardando: estado.pendientes.length > 0 };
}

// Precio rápido, sin abrir todo el formulario.
function PrecioRapido({ producto, onGuardar, onCerrar }) {
  const [valor, setValor] = useState(String(producto.precio));
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const id = `precio-${producto.id}`;
  useEffect(() => { enfocar(id); }, [id]);

  const enviar = async (e) => {
    e.preventDefault();
    const n = Number(valor.trim().replace(',', '.'));
    if (!(n > 0)) { setError('Escribe un precio mayor que 0'); enfocar(id); return; }
    setError('');
    setGuardando(true);
    const msg = await onGuardar(Math.round(n * 100) / 100);
    setGuardando(false);
    if (msg) setError(`No se guardó. ${msg}`);
    else onCerrar();
  };

  return (
    <form className="mc-precio-form" onSubmit={enviar} noValidate>
      <Campo id={id} etiqueta={`Precio de ${producto.nombre}`} prefijo="S/" inputMode="decimal" value={valor} error={error} onChange={(e) => setValor(e.target.value)} />
      <div className="mc-fila-botones">
        <Boton type="submit" disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar precio'}</Boton>
        <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
      </div>
    </form>
  );
}

// Lista de productos de una categoría: las filas entran, salen y se deslizan al reordenar.
function ListaProductos({ cat, carta, q, editando, setEditando, precioDe, setPrecioDe, resaltado, acciones }) {
  const { lista, refLista, capturar } = useAnimarLista(cat.productos, (p) => p.id);
  const mover = (id, dir) => { capturar(); acciones.moverProducto(id, dir); };
  return (
    <ul className="mc-lista" ref={refLista}>
      {cat.productos.length === 0 && !q && lista.length === 0 && <li className="mc-vacio">Aún no hay productos aquí.</li>}
      {lista.map(({ item: p, key, nuevo, saliendo }, i) => (
        <ItemAnimado key={key} clave={key} nuevo={nuevo} saliendo={saliendo}
          className={`mc-item${resaltado === p.id ? ' mc-item--nuevo' : ''}`}>
          <div className={`mc-renglon${editando === p.id ? ' mc-renglon--abierto' : ''}`}>
            <button type="button" data-fila={p.id} className="mc-fila" aria-expanded={editando === p.id}
              onClick={() => { setPrecioDe(null); setEditando(editando === p.id ? null : p.id); }}>
              {p.foto && <img className="mc-mini" src={p.foto} alt="" />}
              <span className="mc-fila-nombre">
                {p.nombre}
                {p.agotado && <span className="mc-estado">Agotado</span>}
              </span>
            </button>
            <button type="button" className="mc-precio" aria-label={`Cambiar precio de ${p.nombre}: ${soles(p.precio)}`}
              aria-expanded={precioDe === p.id}
              onClick={() => { setEditando(null); setPrecioDe(precioDe === p.id ? null : p.id); }}>
              {soles(p.precio)}
            </button>
          </div>
          <Desplegable abierto={precioDe === p.id}>
            <PrecioRapido producto={p} onGuardar={(precio) => acciones.cambiarPrecio(p.id, precio)} onCerrar={() => setPrecioDe(null)} />
          </Desplegable>
          <Desplegable abierto={editando === p.id}>
            {!q && cat.productos.length > 1 && (
              <div className="mc-orden">
                <span>Orden en la carta</span>
                <Boton variante="secundario" disabled={i === 0} aria-label={`Subir ${p.nombre}`} onClick={() => mover(p.id, -1)}>Subir</Boton>
                <Boton variante="secundario" disabled={i === lista.length - 1} aria-label={`Bajar ${p.nombre}`} onClick={() => mover(p.id, 1)}>Bajar</Boton>
              </div>
            )}
            <FormularioProducto carta={carta} textoGuardar="Guardar cambios"
              inicial={{ ...p, categoriaId: cat.id }}
              onGuardar={(d, catId) => acciones.editarProducto(p.id, d, catId, cat.id)}
              onEliminar={() => acciones.borrarProducto(cat.id, p)} onCancelar={() => setEditando(null)} />
          </Desplegable>
        </ItemAnimado>
      ))}
    </ul>
  );
}

function Categorias({ inicial }) {
  const { carta, aplicar, guardando } = useCartaGuardada(inicial);
  const [editando, setEditando] = useState(null);      // id de producto o 'nuevo:<categoriaId>'
  const [precioDe, setPrecioDe] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });
  const [deshacer, setDeshacer] = useState(null);
  const [opciones, setOpciones] = useState(null);      // id de categoría con sus opciones abiertas
  const [nuevaCat, setNuevaCat] = useState(null);      // null | string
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
  const cerrarDeshacer = useCallback(() => setDeshacer(null), []);

  const total = carta.reduce((n, c) => n + c.productos.length, 0);
  const q = busqueda.trim().toLocaleLowerCase('es');
  const visibles = q
    ? carta.map((c) => ({ ...c, productos: c.productos.filter((p) => p.id === editando || p.nombre.toLocaleLowerCase('es').includes(q)) }))
      .filter((c) => c.productos.length)
    : carta;
  const { lista: cats, refLista: refCats, capturar } = useAnimarLista(visibles, (c) => c.id);

  // Guarda y muestra el resultado. Devuelve el mensaje de error o ''.
  const guardar = async (op, { exito = 'Guardado', optimista = true } = {}) => {
    const msg = await aplicar(op, optimista);
    setAviso(msg ? { texto: `No se guardó. ${msg}`, tipo: 'error' } : { texto: exito, tipo: 'ok' });
    return msg;
  };

  // Elimina y ofrece deshacer; el botón aparece cuando el servidor ya confirmó.
  const eliminar = async (op, inverso, texto) => {
    const msg = await aplicar(op);
    if (msg) setAviso({ texto: `No se eliminó. ${msg}`, tipo: 'error' });
    else setDeshacer({ texto, deshacer: () => guardar(inverso, { exito: 'Recuperado' }) });
  };

  const acciones = {
    moverProducto: (id, dir) => guardar(cambios.moverProducto(id, dir), { exito: 'Orden guardado' }),
    cambiarPrecio: async (id, precio) => {
      const msg = await aplicar(cambios.editarProducto(id, { precio }));
      if (!msg) { setAviso({ texto: 'Precio guardado', tipo: 'ok' }); setResaltado(id); }
      return msg;
    },
    editarProducto: async (id, datos, catId, catActual) => {
      // Si cambia de categoría la fila se muda: se espera al servidor para no perder lo escrito.
      const msg = await guardar(cambios.editarProducto(id, datos, catId), { optimista: catId === catActual });
      if (!msg) { setEditando(null); setResaltado(id); }
      return msg;
    },
    borrarProducto: (catId, p) => {
      const posicion = carta.find((c) => c.id === catId)?.productos.findIndex((x) => x.id === p.id) ?? Infinity;
      setEditando(null);
      eliminar(cambios.quitarProducto(p.id), cambios.ponerProducto(catId, p, posicion), `Eliminaste "${p.nombre}".`);
    },
  };

  const agregarProducto = async (datos, catId, otro) => {
    const producto = { id: nuevoId('p'), ...datos };
    const msg = await guardar(cambios.ponerProducto(catId, producto));
    if (!msg) {
      setResaltado(producto.id);
      if (!otro) setEditando(null);
    }
    return msg;
  };

  const borrarCategoria = (cat) => {
    setBorrandoCat(null);
    setOpciones(null);
    eliminar(cambios.quitarCategoria(cat.id), cambios.ponerCategoria(cat, carta.findIndex((c) => c.id === cat.id)), `Eliminaste "${cat.nombre}".`);
  };
  const moverCategoria = (id, dir) => { capturar(); guardar(cambios.moverCategoria(id, dir), { exito: 'Orden guardado' }); };

  const crearCategoria = async (e) => {
    e.preventDefault();
    if (!nuevaCat.trim()) { setErrorCat('Escribe el nombre de la categoría'); enfocar('mc-cat-nueva'); return; }
    setErrorCat('');
    const msg = await guardar(cambios.ponerCategoria({ id: nuevoId('c'), nombre: nuevaCat.trim(), productos: [] }), { optimista: false });
    if (msg) setErrorCat(`No se guardó. ${msg}`);
    else setNuevaCat(null);
  };
  const guardarNombreCat = async (e) => {
    e.preventDefault();
    const { id, nombre } = renombrando;
    if (!nombre.trim()) { setErrorCat('Escribe el nombre de la categoría'); enfocar('mc-cat-nombre'); return; }
    setErrorCat('');
    const msg = await guardar(cambios.renombrarCategoria(id, nombre.trim()));
    if (msg) setErrorCat(`No se guardó. ${msg}`);
    else setRenombrando(null);
  };

  return (
    <div ref={raiz}>
      {total > 8 && (
        <Campo etiqueta="Buscar en la carta" type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Por ejemplo: limonada" />
      )}
      {q && visibles.length === 0 && <p className="mc-vacio">No hay productos con ese nombre.</p>}

      <div ref={refCats}>
        {cats.map(({ item: cat, key, nuevo, saliendo }, i) => (
          <ItemAnimado key={key} clave={key} nuevo={nuevo} saliendo={saliendo} as="section" className="mc-cat" aria-labelledby={`cat-${cat.id}`}>
            <div className="mc-cat-cab">
              <h2 id={`cat-${cat.id}`} className="mc-cat-titulo">{cat.nombre}</h2>
              {!q && (
                <button type="button" className="mc-opciones" aria-expanded={opciones === cat.id} aria-label={`Opciones de ${cat.nombre}`}
                  onClick={() => { setOpciones(opciones === cat.id ? null : cat.id); setRenombrando(null); setErrorCat(''); }}>
                  Opciones
                </button>
              )}
            </div>
            <Desplegable abierto={!q && opciones === cat.id}>
              <div className="mc-cat-form">
                {renombrando && renombrando.id === cat.id ? (
                  <form onSubmit={guardarNombreCat} noValidate>
                    <Campo id="mc-cat-nombre" maxLength={60} etiqueta="Nombre de la categoría" value={renombrando.nombre} error={errorCat}
                      onChange={(e) => setRenombrando({ ...renombrando, nombre: e.target.value })} />
                    <div className="mc-fila-botones">
                      <Boton type="submit">Guardar nombre</Boton>
                      <Boton variante="secundario" onClick={() => { setRenombrando(null); setErrorCat(''); }}>Cancelar</Boton>
                    </div>
                  </form>
                ) : (
                  <div className="mc-cuatro">
                    <Boton variante="secundario" onClick={() => { setRenombrando({ id: cat.id, nombre: cat.nombre }); setErrorCat(''); enfocar('mc-cat-nombre'); }}>Renombrar</Boton>
                    <Boton variante="secundario" disabled={i === 0} onClick={() => moverCategoria(cat.id, -1)}>Subir</Boton>
                    <Boton variante="secundario" disabled={i === cats.length - 1} onClick={() => moverCategoria(cat.id, 1)}>Bajar</Boton>
                    <Boton variante="peligro" onClick={() => (cat.productos.length ? setBorrandoCat(cat.id) : borrarCategoria(cat))}>Eliminar</Boton>
                  </div>
                )}
              </div>
            </Desplegable>

            <ListaProductos cat={cat} carta={carta} q={q} editando={editando} setEditando={setEditando}
              precioDe={precioDe} setPrecioDe={setPrecioDe} resaltado={resaltado} acciones={acciones} />

            {!q && (
              <>
                <Desplegable abierto={editando !== `nuevo:${cat.id}`}>
                  <Boton variante="secundario" className="mc-agregar" aria-label={`Agregar ${tipoDe(cat.nombre)} a ${cat.nombre}`}
                    onClick={() => { setPrecioDe(null); setEditando(`nuevo:${cat.id}`); }}>
                    Agregar {tipoDe(cat.nombre)}
                  </Boton>
                </Desplegable>
                <Desplegable abierto={editando === `nuevo:${cat.id}`}>
                  <div className="mc-nuevo">
                    <h3 className="mc-nuevo-titulo">Nuevo en {cat.nombre}</h3>
                    <FormularioProducto carta={carta} textoGuardar="Guardar" permiteOtro inicial={{ categoriaId: cat.id }}
                      onGuardar={agregarProducto} onCancelar={() => setEditando(null)} />
                  </div>
                </Desplegable>
              </>
            )}
          </ItemAnimado>
        ))}
      </div>

      {!q && (
        <>
          <Desplegable abierto={nuevaCat === null}>
            <Boton variante="secundario" className="mc-agregar" onClick={() => { setNuevaCat(''); setErrorCat(''); setRenombrando(null); enfocar('mc-cat-nueva'); }}>Agregar categoría</Boton>
          </Desplegable>
          <Desplegable abierto={nuevaCat !== null}>
            <form onSubmit={crearCategoria} className="mc-cat-form" noValidate>
              <Campo id="mc-cat-nueva" maxLength={60} etiqueta="Nombre de la categoría nueva" value={nuevaCat ?? ''} error={errorCat} onChange={(e) => setNuevaCat(e.target.value)} />
              <div className="mc-fila-botones">
                <Boton type="submit">Guardar categoría</Boton>
                <Boton variante="secundario" onClick={() => { setNuevaCat(null); setErrorCat(''); }}>Cancelar</Boton>
              </div>
            </form>
          </Desplegable>
        </>
      )}

      <div className="mc-barra">
        <Deshacer dato={deshacer} onCerrar={cerrarDeshacer} />
        {guardando && <p className="mc-guardando" role="status">Guardando...</p>}
        <Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={cerrarAviso} ms={aviso.tipo === 'error' ? 8000 : 2500} />
      </div>

      <Confirmar
        abierto={!!catBorrar}
        titulo="¿Eliminar esta categoría?"
        texto={`"${ultimaCat.current?.nombre ?? ''}" y lo que tiene dentro (${ultimaCat.current?.productos.length ?? 0}) se quitarán de tu carta.`}
        textoConfirmar="Eliminar categoría"
        onConfirmar={() => borrarCategoria(catBorrar)}
        onCancelar={() => setBorrandoCat(null)}
      />
    </div>
  );
}

export default function Micarta() {
  const { datos, error, reintentar } = useCarga(obtenerCarta);
  return (
    <main className="mc-pantalla">
      <Encabezado titulo="Mi carta" frase="Toca un nombre para cambiarlo, o su precio para cambiar solo el precio." />
      {error ? <ErrorCarga mensaje={error} onReintentar={reintentar} />
        : datos ? <Categorias inicial={datos} />
          : <Esqueleto />}
    </main>
  );
}
