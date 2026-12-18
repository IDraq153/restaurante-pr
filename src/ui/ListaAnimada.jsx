import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import useDespliegue from './useDespliegue';

const MS_SALIDA = 180;
const reducido = () => typeof window !== 'undefined' && window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Hook para listas que cambian:
//   const { lista, refLista, capturar } = useAnimarLista(items, (x) => x.id);
//   lista = [{ item, key, nuevo, saliendo }]  (incluye las filas que están saliendo)
//   <ul ref={refLista}> {lista.map(e => <ItemAnimado key={e.key} clave={e.key} nuevo={e.nuevo} saliendo={e.saliendo}>…)}
//   Antes de subir/bajar una fila llama capturar(): la lista se desliza hasta su nuevo lugar (FLIP).
export function useAnimarLista(items, getKey = (x) => x.id) {
  const [fantasmas, setFantasmas] = useState([]);
  const previa = useRef(null);       // [{ key, item, idx }] de la lista real anterior
  const timers = useRef(new Map());
  const refLista = useRef(null);
  const rects = useRef(null);

  const claves = new Set(items.map(getKey));
  const prevClaves = previa.current ? new Set(previa.current.map((p) => p.key)) : null;

  // Quita fantasmas de elementos que volvieron.
  const activos = fantasmas.filter((f) => !claves.has(f.key));

  const lista = items.map((item) => {
    const key = getKey(item);
    return { item, key, nuevo: !!prevClaves && !prevClaves.has(key), saliendo: false };
  });
  [...activos].sort((a, b) => a.idx - b.idx).forEach((f) => {
    lista.splice(Math.min(f.idx, lista.length), 0, { item: f.item, key: f.key, nuevo: false, saliendo: true });
  });

  useLayoutEffect(() => {
    const prev = previa.current;
    if (prev) {
      const quitados = prev.filter((p) => !claves.has(p.key));
      if (quitados.length) {
        setFantasmas((f) => [...f.filter((x) => !quitados.some((q) => q.key === x.key)), ...quitados]);
        quitados.forEach((q) => {
          clearTimeout(timers.current.get(q.key));
          timers.current.set(q.key, setTimeout(() => {
            setFantasmas((f) => f.filter((x) => x.key !== q.key));
            timers.current.delete(q.key);
          }, MS_SALIDA));
        });
      }
    }
    previa.current = items.map((item, idx) => ({ key: getKey(item), item, idx }));

    // FLIP: si se pidió capturar y el orden cambió, desliza cada fila desde donde estaba.
    if (rects.current && refLista.current) {
      const antes = rects.current;
      rects.current = null;
      if (!reducido()) {
        const els = [...refLista.current.children].filter((e) => e.dataset.clave);
        const mover = els.map((e) => ({ e, d: (antes.get(e.dataset.clave) ?? NaN) - e.getBoundingClientRect().top }))
          .filter((x) => Number.isFinite(x.d) && Math.abs(x.d) > 1);
        mover.forEach(({ e, d }) => { e.style.transition = 'none'; e.style.transform = `translateY(${d}px)`; });
        if (mover.length) {
          refLista.current.getBoundingClientRect(); // fuerza el reflow
          mover.forEach(({ e }) => {
            e.style.willChange = 'transform';
            e.style.transition = 'transform var(--mov-normal) var(--ease-entrar)';
            e.style.transform = '';
          });
          setTimeout(() => mover.forEach(({ e }) => { e.style.transition = ''; e.style.willChange = ''; }), 260);
        }
      }
    }
  });

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  const capturar = () => {
    if (!refLista.current) return;
    rects.current = new Map([...refLista.current.children]
      .filter((e) => e.dataset.clave)
      .map((e) => [e.dataset.clave, e.getBoundingClientRect().top]));
  };

  return { lista, refLista, capturar };
}

// Fila de una lista animada. Al entrar crece (0 -> auto) con fundido; al salir se pliega.
// Para espacio entre filas usa la variable CSS --ui-item-esp (no `gap`, que dejaría un hueco).
export function ItemAnimado({ as: Tag = 'li', clave, nuevo = false, saliendo = false, className = '', children, ...resto }) {
  const { vis, plena } = useDespliegue(!saliendo, nuevo);
  const raiz = useRef(null);
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    if (saliendo) el.setAttribute('inert', ''); else el.removeAttribute('inert');
  }, [saliendo]);
  const clases = ['ui-desp', 'ui-item', vis && 'ui-desp--vis', vis && plena && 'ui-desp--plena', className].filter(Boolean).join(' ');
  return (
    <Tag ref={raiz} data-clave={clave} className={clases} {...resto}>
      <div className="ui-desp-int"><div className="ui-item-cont">{children}</div></div>
    </Tag>
  );
}
