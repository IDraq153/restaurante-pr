import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const FOCO = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Panel de confirmación: hoja inferior en celular, diálogo centrado en escritorio.
// <Confirmar abierto titulo="¿Vaciar el menú?" texto="…" textoConfirmar="Vaciar menú"
//            onConfirmar={fn} onCancelar={fn} />
// Escape y el fondo cancelan; el foco queda atrapado y vuelve al botón que lo abrió.
export default function Confirmar({
  abierto, titulo, texto, textoConfirmar = 'Confirmar', textoCancelar = 'Cancelar', peligro = true, onConfirmar, onCancelar,
}) {
  const [montado, setMontado] = useState(abierto);
  const [vis, setVis] = useState(false);
  const datos = useRef({});
  if (abierto) datos.current = { titulo, texto, textoConfirmar, textoCancelar, peligro };
  const d = datos.current;
  const caja = useRef(null);
  const origen = useRef(null);
  const cancelar = useRef(onCancelar);
  cancelar.current = onCancelar;

  useEffect(() => {
    let r1 = 0; let r2 = 0; let t = 0;
    if (abierto) {
      origen.current = document.activeElement;
      setMontado(true);
      r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => {
          setVis(true);
          const btn = caja.current && caja.current.querySelector('[data-inicial]');
          if (btn) btn.focus({ preventScroll: true });
        });
      });
    } else {
      setVis(false);
      t = setTimeout(() => setMontado(false), 180);
      const o = origen.current;
      origen.current = null;
      if (o && document.contains(o) && typeof o.focus === 'function') o.focus({ preventScroll: true });
    }
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t); };
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); cancelar.current && cancelar.current(); return; }
      if (e.key !== 'Tab' || !caja.current) return;
      const f = [...caja.current.querySelectorAll(FOCO)];
      if (!f.length) return;
      const primero = f[0]; const ultimo = f[f.length - 1];
      if (!caja.current.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
      else if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [abierto]);

  if (!montado) return null;
  return createPortal(
    <div className={`ui-conf${vis ? ' ui-conf--vis' : ''}`}>
      <div className="ui-conf-fondo" onClick={() => onCancelar && onCancelar()} />
      <div ref={caja} className="ui-conf-caja" role="dialog" aria-modal="true" aria-labelledby="ui-conf-t" aria-describedby="ui-conf-p">
        <h2 id="ui-conf-t" className="ui-conf-titulo">{d.titulo}</h2>
        {d.texto && <p id="ui-conf-p" className="ui-conf-texto">{d.texto}</p>}
        <div className="ui-conf-botones">
          <button type="button" data-inicial className="ui-btn ui-btn--secundario" onClick={() => onCancelar && onCancelar()}>{d.textoCancelar}</button>
          <button type="button" className={`ui-btn ${d.peligro ? 'ui-btn--peligro-lleno' : 'ui-btn--principal'}`} onClick={() => onConfirmar && onConfirmar()}>{d.textoConfirmar}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
