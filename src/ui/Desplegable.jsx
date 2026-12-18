import { useEffect, useRef } from 'react';
import useDespliegue from './useDespliegue';

// Muestra/oculta contenido animando la altura (grid 0fr -> 1fr) con fundido.
// Cerrado queda `inert`: el teclado y los lectores de pantalla no entran.
// <Desplegable abierto={bool} variante="abajo">…</Desplegable>
export default function Desplegable({ abierto, children, className = '', variante = '', alMontar = false, ...resto }) {
  const { montado, vis, plena } = useDespliegue(!!abierto, alMontar);
  const raiz = useRef(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    if (abierto) el.removeAttribute('inert'); else el.setAttribute('inert', '');
  }, [abierto]);

  const clases = ['ui-desp', vis && 'ui-desp--vis', vis && plena && 'ui-desp--plena', variante && `ui-desp--${variante}`, className]
    .filter(Boolean).join(' ');
  return (
    <div ref={raiz} className={clases} aria-hidden={abierto ? undefined : 'true'} {...resto}>
      <div className="ui-desp-int">{montado ? children : null}</div>
    </div>
  );
}
