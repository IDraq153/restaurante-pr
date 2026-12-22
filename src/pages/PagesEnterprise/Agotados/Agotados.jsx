import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boton, Interruptor, Aviso, Encabezado, Desplegable, Confirmar, TextoFundido } from '../../../ui';
import { obtenerMenu, marcarAgotadoMenu } from '../../../api/menu';
import { pedir } from '../../../api/cliente';
import './Agotados.css';

const LISTAS = [['ejecutivo', 'entradas', 'Entradas'], ['ejecutivo', 'segundos', 'Segundos'], ['extras', 'platos', 'Platos extras']];
const normalizar = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

// Menú y carta -> filas [{ clave, grupo, sub, nombre, agotado, ... }]
function filasDe(menu, carta) {
  const delMenu = !menu ? [] : LISTAS.flatMap(([g, l, sub]) => (menu[g]?.[l] || []).map((p, i) => ({
    clave: `m-${l}-${i}-${p.nombre}`, grupo: 'menu', g, lista: l, sub, nombre: p.nombre, agotado: !!p.agotado,
  })));
  const deCarta = carta.flatMap((c) => c.productos.map((p) => ({
    clave: `c-${p.id}`, grupo: 'carta', id: p.id, sub: c.nombre, nombre: p.nombre, agotado: !!p.agotado,
  })));
  return [...delMenu, ...deCarta];
}

export default function Agotados() {
  const [datos, setDatos] = useState(null); // { menu, carta }
  const [errorCarga, setErrorCarga] = useState('');
  const [buscar, setBuscar] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });
  const cerrar = useCallback(() => setAviso({ texto: '', tipo: 'ok' }), []);
  const pendientes = useRef(0);
  const turno = useRef(0);       // cambia con cada toque: descarta lecturas viejas
  const cola = useRef(Promise.resolve());
  const ultimos = useRef({});    // último toque de cada plato

  const cargar = useCallback(async () => {
    setErrorCarga('');
    const antes = turno.current;
    try {
      const [menu, carta] = await Promise.all([obtenerMenu(), pedir('carta')]);
      if (antes === turno.current && !pendientes.current) setDatos({ menu: menu.hoy, carta });
    } catch (e) {
      setErrorCarga(e.message);
    }
  }, []);

  useEffect(() => {
    cargar();
    const volver = () => { if (document.visibilityState === 'visible') cargar(); };
    document.addEventListener('visibilitychange', volver);
    return () => document.removeEventListener('visibilitychange', volver);
  }, [cargar]);

  const pintar = (f, agotado) => setDatos((d) => (f.grupo === 'menu'
    ? { ...d, menu: { ...d.menu, [f.g]: { ...d.menu[f.g], [f.lista]: d.menu[f.g][f.lista].map((p) => (p.nombre === f.nombre ? { ...p, agotado } : p)) } } }
    : { ...d, carta: d.carta.map((c) => ({ ...c, productos: c.productos.map((p) => (p.id === f.id ? { ...p, agotado } : p)) })) }));

  // Cambia en pantalla al instante y guarda; si falla, vuelve como estaba.
  const marcar = async (f, agotado) => {
    turno.current += 1;
    pendientes.current += 1;
    const mio = turno.current;
    ultimos.current[f.clave] = mio;
    pintar(f, agotado);
    const enviar = () => (f.grupo === 'menu'
      ? marcarAgotadoMenu(f.lista, f.nombre, agotado)
      : pedir('carta/agotado', { metodo: 'PATCH', cuerpo: { id: f.id, agotado } }));
    const tarea = cola.current.then(enviar);
    cola.current = tarea.catch(() => {});
    try {
      await tarea;
      return true;
    } catch (e) {
      if (ultimos.current[f.clave] === mio) pintar(f, !agotado);
      setAviso({ texto: `No se guardó ${f.nombre}. ${e.message}`, tipo: 'error' });
      return false;
    } finally {
      pendientes.current -= 1;
    }
  };

  const tocar = async (f, agotado) => {
    if (await marcar(f, agotado)) setAviso({ texto: agotado ? `${f.nombre}: agotado` : `${f.nombre}: disponible`, tipo: 'ok' });
  };

  const filas = datos ? filasDe(datos.menu, datos.carta) : [];
  const agotadas = filas.filter((f) => f.agotado);

  const reponerTodo = async () => {
    setConfirmar(false);
    const res = await Promise.all(agotadas.map((f) => marcar(f, false)));
    if (res.every(Boolean)) setAviso({ texto: 'Todo está disponible otra vez', tipo: 'ok' });
  };

  const q = normalizar(buscar);
  const visibles = q ? filas.filter((f) => normalizar(f.nombre).includes(q)) : filas;
  const textoResumen = agotadas.length === 0 ? 'Todo disponible' : agotadas.length === 1 ? '1 plato agotado' : `${agotadas.length} platos agotados`;

  const grupo = (tipo) => {
    const propias = visibles.filter((f) => f.grupo === tipo);
    const subs = [...new Set(propias.map((f) => f.sub))];
    return subs.map((sub) => (
      <section key={sub}>
        <h3 className="ag-sub">{sub}</h3>
        <ul className="ag-lista">
          {propias.filter((f) => f.sub === sub).map((f) => (
            <li key={f.clave} className={`ag-fila${f.agotado ? ' ag-fila--no' : ''}`}>
              <span className="ag-nombre">{f.nombre}</span>
              <Interruptor activo={!f.agotado} onCambio={(disp) => tocar(f, !disp)} etiqueta={`${f.nombre}: disponible`} />
            </li>
          ))}
        </ul>
      </section>
    ));
  };

  const hayMenu = filas.some((f) => f.grupo === 'menu');

  return (
    <main className="ag-pantalla">
      <Encabezado titulo="Agotados" frase="Toca lo que se acabó. Tus clientes lo verán como agotado en la página." />

      {!datos ? (
        errorCarga ? (
          <div className="ag-vacio-caja" role="alert">
            <p>No pudimos abrir tus platos. {errorCarga}</p>
            <Boton onClick={cargar}>Intentar otra vez</Boton>
          </div>
        ) : (
          <div className="ag-esqueleto" role="status">
            <span className="ag-sr">Cargando tus platos</span>
            {[1, 2, 3, 4, 5, 6].map((n) => <span key={n} aria-hidden="true" />)}
          </div>
        )
      ) : (
        <>
          <div className="ag-resumen">
            <strong className="ag-resumen-texto" role="status"><TextoFundido>{textoResumen}</TextoFundido></strong>
            <Desplegable abierto={agotadas.length > 0}><Boton variante="secundario" onClick={() => setConfirmar(true)}>Reponer todo</Boton></Desplegable>
          </div>
          {filas.length > 10 && (
            <input
              type="search" className="ag-buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)}
              placeholder="Buscar un plato" aria-label="Buscar un plato"
            />
          )}

          <h2 className="ag-grupo">Menú de hoy</h2>
          {!hayMenu ? (
            <div className="ag-vacio-caja">
              <p>Aún no publicas el menú de hoy.</p>
              <Link to="/enterprises/menu" className="ui-btn ui-btn--principal">Publicar el menú de hoy</Link>
            </div>
          ) : grupo('menu')}
          {hayMenu && q && !visibles.some((f) => f.grupo === 'menu') && <p className="ag-vacio">Ningún plato del menú coincide.</p>}

          <h2 className="ag-grupo">Carta</h2>
          {!datos.carta.some((c) => c.productos.length) ? <p className="ag-vacio">Tu carta está vacía.</p> : grupo('carta')}
          {q && !visibles.some((f) => f.grupo === 'carta') && <p className="ag-vacio">Ningún plato de la carta coincide.</p>}
        </>
      )}

      <Confirmar
        abierto={confirmar}
        titulo="¿Reponer todo?"
        texto="Todos los platos del menú y de la carta pasarán a Disponible."
        textoConfirmar="Reponer todo"
        peligro={false}
        onConfirmar={reponerTodo}
        onCancelar={() => setConfirmar(false)}
      />
      <div className="ag-aviso"><Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={cerrar} /></div>
    </main>
  );
}
