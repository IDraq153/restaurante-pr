import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boton, Interruptor, Aviso, Encabezado, Desplegable, Confirmar, TextoFundido } from '../../../ui';
import { obtenerMenuDelDia, guardarMenuDelDia } from '../../../api/menu';
import { obtenerCarta, alternarAgotado, reponerCarta } from '../../../api/carta-local';
import './Agotados.css';

// Lista de platos del menú de hoy: [{ grupo, clave, indice, nombre, agotado }]
function platosDelMenu(menu) {
  if (!menu) return [];
  const sec = (titulo, ruta, lista) => (lista || []).map((p, i) => ({ titulo, ruta, indice: i, nombre: p.nombre, agotado: !!p.agotado }));
  return [
    ...sec('Entradas', ['ejecutivo', 'entradas'], menu.ejecutivo?.entradas),
    ...sec('Segundos', ['ejecutivo', 'segundos'], menu.ejecutivo?.segundos),
    ...sec('Platos extras', ['extras', 'platos'], menu.extras?.platos),
  ];
}

function Fila ({ nombre, agotado, onCambio }) {
  return (
  <li className={`ag-fila${agotado ? ' ag-fila--no' : ''}`}>
    <span className="ag-nombre">{nombre}</span>
    <Interruptor activo={!agotado} onCambio={onCambio} etiqueta={nombre} />
  </li>
);
}

export default function Agotados() {
  const [menu, setMenu] = useState(null);
  const [carta, setCarta] = useState(() => obtenerCarta());
  const [cargando, setCargando] = useState(true);
  const [confirmar, setConfirmar] = useState(false);
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });
  const cerrar = useCallback(() => setAviso({ texto: '', tipo: 'ok' }), []);

  useEffect(() => {
    obtenerMenuDelDia().then((m) => setMenu(m)).catch(() => setMenu(null)).finally(() => setCargando(false));
  }, []);

  const hayMenu = !!menu && platosDelMenu(menu).length > 0;
  const delMenu = platosDelMenu(menu);
  const productos = carta.flatMap((c) => c.productos);
  const agotados = delMenu.filter((p) => p.agotado).length + productos.filter((p) => p.agotado).length;

  const alternarMenu = async (plato) => {
    const [a, b] = plato.ruta;
    const nuevo = {
      ...menu,
      [a]: { ...menu[a], [b]: menu[a][b].map((p, i) => (i === plato.indice ? { ...p, agotado: !p.agotado } : p)) },
    };
    setMenu(nuevo);
    try { await guardarMenuDelDia(nuevo); setAviso({ texto: 'Guardado', tipo: 'ok' }); }
    catch (e) { setMenu(menu); setAviso({ texto: e.message, tipo: 'error' }); }
  };

  const alternarCarta = (id) => {
    const r = alternarAgotado(id);
    setCarta(r.carta);
    setAviso(r.ok ? { texto: 'Guardado', tipo: 'ok' } : { texto: r.error, tipo: 'error' });
  };

  const reponerTodo = async () => {
    setConfirmar(false);
    const r = reponerCarta();
    setCarta(r.carta);
    let ok = r.ok;
    if (hayMenu) {
      const limpio = { ...menu };
      ['ejecutivo', 'extras'].forEach((k) => {
        const g = { ...limpio[k] };
        ['entradas', 'segundos', 'platos'].forEach((l) => { if (g[l]) g[l] = g[l].map((p) => ({ ...p, agotado: false })); });
        limpio[k] = g;
      });
      try { await guardarMenuDelDia(limpio); setMenu(limpio); } catch { ok = false; }
    }
    setAviso(ok ? { texto: 'Todo está disponible otra vez', tipo: 'ok' } : { texto: 'No se pudo guardar. Intenta de nuevo.', tipo: 'error' });
  };

  const textoResumen = agotados === 0 ? 'Todo disponible' : agotados === 1 ? '1 plato agotado' : `${agotados} platos agotados`;

  return (
    <main className="ag-pantalla">
      <Encabezado titulo="Agotados" frase="Toca el interruptor de lo que se acabó." />
      <div className="ag-resumen">
        <strong className="ag-resumen-texto" role="status"><TextoFundido>{textoResumen}</TextoFundido></strong>
        <Desplegable abierto={agotados > 0}><Boton variante="secundario" onClick={() => setConfirmar(true)}>Reponer todo</Boton></Desplegable>
      </div>
      <Confirmar
        abierto={confirmar}
        titulo="¿Reponer todo?"
        texto="Todos los platos del menú y de la carta pasarán a Disponible."
        textoConfirmar="Reponer todo"
        peligro={false}
        onConfirmar={reponerTodo}
        onCancelar={() => setConfirmar(false)}
      />
      <Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={cerrar} />

      <h2 className="ag-grupo">Menú de hoy</h2>
      {cargando ? <p className="ag-vacio">Cargando...</p> : !hayMenu ? (
        <div className="ag-vacio-caja">
          <p>Aún no publicas el menú de hoy.</p>
          <Link to="/enterprises/menu" className="ui-btn ui-btn--principal">Publicar el menú de hoy</Link>
        </div>
      ) : ['Entradas', 'Segundos', 'Platos extras'].map((t) => {
        const lista = delMenu.filter((p) => p.titulo === t);
        return lista.length === 0 ? null : (
          <section key={t}>
            <h3 className="ag-sub">{t}</h3>
            <ul className="ag-lista">
              {lista.map((p) => <Fila key={`${t}-${p.indice}`} nombre={p.nombre} agotado={p.agotado} onCambio={() => alternarMenu(p)} />)}
            </ul>
          </section>
        );
      })}

      <h2 className="ag-grupo">Carta</h2>
      {productos.length === 0 && <p className="ag-vacio">Tu carta está vacía.</p>}
      {carta.filter((c) => c.productos.length).map((c) => (
        <section key={c.id}>
          <h3 className="ag-sub">{c.nombre}</h3>
          <ul className="ag-lista">
            {c.productos.map((p) => <Fila key={p.id} nombre={p.nombre} agotado={p.agotado} onCambio={() => alternarCarta(p.id)} />)}
          </ul>
        </section>
      ))}
    </main>
  );
}
