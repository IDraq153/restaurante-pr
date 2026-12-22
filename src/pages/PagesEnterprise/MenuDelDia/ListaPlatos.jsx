import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Boton, Interruptor, Desplegable, ItemAnimado, useAnimarLista } from '../../../ui';
import { plato, normalizar, lineasPegadas, desplazar, claveNombre } from './utiles';

// Una fila por plato: campo + botón de opciones. Las sugerencias flotan sobre la fila de arriba
// (no empujan nada) y no quitan el foco, así el teclado no se cierra.
export default function ListaPlatos({
  idBase, titulo, etiquetaAnadir, lista, frecuentes = [], error, onCambio, onAgotado, onPegado, onFin,
}) {
  const { lista: filas, refLista, capturar } = useAnimarLista(lista, (p) => p.id);
  const refs = useRef({});
  const enfocar = useRef(null);
  const rodar = useRef(0);
  const [abierto, setAbierto] = useState(null);
  const [foco, setFoco] = useState(null);

  useLayoutEffect(() => {
    // La fila nueva se enfoca en el mismo cuadro en que aparece: lo que se siga tecleando cae en ella.
    const id = enfocar.current;
    const el = id && refs.current[id];
    if (!el) return undefined;
    enfocar.current = null;
    el.focus({ preventScroll: true });
    clearTimeout(rodar.current);
    rodar.current = setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: desplazar() }), 240);
    return undefined;
  }, [lista]);

  // Las opciones recién abiertas no deben quedar tapadas por la barra de publicar.
  useEffect(() => {
    if (!abierto) return undefined;
    const t = setTimeout(() => {
      refs.current[abierto]?.closest('.md-fila')?.querySelector('.md-opciones')
        ?.scrollIntoView({ block: 'nearest', behavior: desplazar() });
    }, 260);
    return () => clearTimeout(t);
  }, [abierto]);

  const irA = (id) => {
    const el = refs.current[id];
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  };
  const anadir = () => {
    const nuevo = plato();
    enfocar.current = nuevo.id;
    onCambio([...lista, nuevo]);
  };
  // Pasa a la fila siguiente; si es la última, crea otra (o salta a la lista de abajo si está vacía).
  const siguiente = (i, valor) => {
    if (i < lista.length - 1) irA(lista[i + 1].id);
    else if (valor.trim()) anadir();
    else onFin?.();
  };
  const editar = (id, nombre) => onCambio(lista.map((p) => (p.id === id ? { ...p, nombre } : p)));
  const quitar = (id) => { setAbierto(null); onCambio(lista.filter((p) => p.id !== id)); };
  const mover = (i, d) => {
    const copia = [...lista];
    [copia[i], copia[i + d]] = [copia[i + d], copia[i]];
    capturar();
    onCambio(copia);
  };

  const elegir = (i, nombre) => {
    const nueva = lista.map((p, j) => (j === i ? { ...p, nombre } : p));
    if (i === lista.length - 1) {
      const otra = plato();
      enfocar.current = otra.id;
      nueva.push(otra);
      onCambio(nueva);
    } else {
      onCambio(nueva);
      irA(lista[i + 1].id);
    }
  };

  const pegar = (e, i) => {
    const texto = e.clipboardData.getData('text');
    if (!/[\r\n]/.test(texto.trim())) return;
    const nombres = lineasPegadas(texto);
    if (!nombres.length) return;
    e.preventDefault();
    const actual = lista[i];
    const nuevos = nombres.map((n) => plato(n));
    if (!actual.nombre.trim()) nuevos[0] = { ...nuevos[0], id: actual.id };
    // Las filas vacías que siguen se aprovechan para lo pegado.
    let sobran = nombres.length - (actual.nombre.trim() ? 0 : 1);
    const resto = lista.slice(i + 1).filter((p) => {
      if (sobran > 0 && !p.nombre.trim()) { sobran -= 1; return false; }
      return true;
    });
    const nueva = [...lista.slice(0, i), ...(actual.nombre.trim() ? [actual] : []), ...nuevos, ...resto];
    onPegado(nombres.length);
    onCambio(nueva);
    e.target.blur();
  };

  const sugerencias = (p) => {
    const q = normalizar(p.nombre);
    const usados = new Set(lista.map((x) => normalizar(x.nombre)));
    return frecuentes.filter((n) => !usados.has(normalizar(n)) && normalizar(n).includes(q)).slice(0, 8);
  };

  const vistos = new Set();
  const repetidos = new Set();
  lista.forEach((p) => {
    const n = claveNombre(p.nombre);
    if (!n) return;
    if (vistos.has(n)) repetidos.add(p.id);
    vistos.add(n);
  });

  return (
    <section className="md-lista" aria-label={titulo}>
      <h3 className="md-lista-titulo">{titulo}</h3>
      <ul className="md-filas" ref={refLista}>
        {filas.map(({ item: p, key, nuevo, saliendo }) => {
          const i = lista.findIndex((x) => x.id === p.id);
          const nombre = p.nombre.trim() || `plato ${i + 1}`;
          const chips = foco === p.id && !saliendo ? sugerencias(p) : [];
          const clases = ['md-fila', p.agotado && 'md-fila--agotado'].filter(Boolean).join(' ');
          return (
            <ItemAnimado key={key} clave={key} nuevo={nuevo} saliendo={saliendo} className={`md-item${foco === p.id ? ' md-item--foco' : ''}`}>
              <div
                className={clases}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFoco((f) => (f === p.id ? null : f)); }}
              >
                <div className="md-fila-sup">
                  <div className="md-caja">
                    <label className="md-sr" htmlFor={`${idBase}-${p.id}`}>{titulo}, plato {i + 1}</label>
                    <input
                      id={`${idBase}-${p.id}`}
                      ref={(el) => { if (el) refs.current[p.id] = el; }}
                      className="md-plato"
                      type="text"
                      value={p.nombre}
                      placeholder="Nombre del plato"
                      enterKeyHint="next"
                      autoComplete="off"
                      maxLength={80}
                      aria-invalid={error && i === 0 ? 'true' : undefined}
                      onFocus={() => setFoco(p.id)}
                      onChange={(e) => editar(p.id, e.target.value)}
                      onPaste={(e) => pegar(e, i)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); siguiente(i, p.nombre); }
                      }}
                    />
                    {p.agotado && <span className="md-marca">Agotado</span>}
                  </div>
                  <button
                    type="button"
                    className="md-mas"
                    aria-expanded={abierto === p.id}
                    aria-label={`Opciones de ${nombre}`}
                    onClick={() => setAbierto(abierto === p.id ? null : p.id)}
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
                      <circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
                    </svg>
                  </button>
                </div>
                {chips.length > 0 && (
                  <div className="md-chips" role="group" aria-label="Platos que sueles usar" onMouseDown={(e) => e.preventDefault()}>
                    {chips.map((c) => (
                      <button type="button" key={c} className="md-chip" onClick={() => elegir(i, c)}>{c}</button>
                    ))}
                  </div>
                )}
                {repetidos.has(p.id) && <p className="md-repetido" role="status">Plato repetido: se publicará una sola vez.</p>}
                <Desplegable abierto={abierto === p.id}>
                  <div className="md-opciones">
                    <Interruptor
                      activo={!p.agotado}
                      onCambio={(disp) => onAgotado(p, !disp)}
                      etiqueta={`${nombre}: disponible`}
                    />
                    <Boton variante="secundario" onClick={() => mover(i, -1)} disabled={i <= 0} aria-label={`Subir ${nombre}`}>Subir</Boton>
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
      <button type="button" className="md-anadir" onClick={anadir}>+ {etiquetaAnadir}</button>
    </section>
  );
}
