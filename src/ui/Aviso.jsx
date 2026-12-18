import { useEffect, useRef } from 'react';
import Desplegable from './Desplegable';

// Mensaje temporal que entra deslizándose desde abajo y sale igual. Va en el flujo de la
// página (no flota), así nunca tapa la barra inferior. Si `mensaje` es '' no muestra nada pero
// deja la región activa para que los lectores de pantalla anuncien el siguiente.
export default function Aviso({ mensaje, onCerrar, ms = 3000, tipo = 'ok', className = '' }) {
  const ultimo = useRef({ mensaje: '', tipo });
  if (mensaje) ultimo.current = { mensaje, tipo };

  useEffect(() => {
    if (!mensaje || !onCerrar) return undefined;
    const t = setTimeout(onCerrar, ms);
    return () => clearTimeout(t);
  }, [mensaje, onCerrar, ms]);

  const u = ultimo.current;
  return (
    <div aria-live="polite" className="ui-aviso-region">
      <Desplegable abierto={!!mensaje} variante="abajo">
        {u.mensaje ? <p className={`ui-aviso ui-aviso--${u.tipo} ${className}`.trim()}>{u.mensaje}</p> : null}
      </Desplegable>
    </div>
  );
}
