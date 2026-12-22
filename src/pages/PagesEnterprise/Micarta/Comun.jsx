// Piezas compartidas por Mi carta, Horario y Mi local: carga con esqueleto y error, y "Deshacer".
import { useCallback, useEffect, useRef, useState } from 'react';
import { Boton, Desplegable } from '../../../ui';
import './Comun.css';

export function useCarga(cargar) {
  const [estado, setEstado] = useState({ datos: null, error: '' });
  const [vuelta, setVuelta] = useState(0);
  const funcion = useRef(cargar);
  useEffect(() => {
    let vivo = true;
    setEstado({ datos: null, error: '' });
    funcion.current()
      .then((datos) => vivo && setEstado({ datos, error: '' }))
      .catch((e) => vivo && setEstado({ datos: null, error: e.message }));
    return () => { vivo = false; };
  }, [vuelta]);
  const reintentar = useCallback(() => setVuelta((n) => n + 1), []);
  return { ...estado, reintentar };
}

// Aparece solo si la carga demora, para que no parpadee.
export function Esqueleto({ filas = 5 }) {
  return (
    <div className="com-esq" role="status">
      <span className="com-oculto">Cargando...</span>
      {Array.from({ length: filas }, (_, i) => <div key={i} className="com-esq-fila" aria-hidden="true" />)}
    </div>
  );
}

export function ErrorCarga({ mensaje, onReintentar }) {
  return (
    <div className="com-error" role="alert">
      <p>{mensaje}</p>
      <Boton onClick={onReintentar}>Intentar otra vez</Boton>
    </div>
  );
}

// `dato` = { texto, deshacer } o null. Se queda 10 segundos.
export function Deshacer({ dato, onCerrar }) {
  const ultimo = useRef(dato);
  if (dato) ultimo.current = dato;
  useEffect(() => {
    if (!dato) return undefined;
    const t = setTimeout(onCerrar, 10000);
    return () => clearTimeout(t);
  }, [dato, onCerrar]);
  return (
    <div aria-live="polite">
      <Desplegable abierto={!!dato} variante="abajo">
        <div className="com-deshacer">
          <span>{ultimo.current?.texto}</span>
          <Boton variante="secundario" onClick={() => { onCerrar(); ultimo.current?.deshacer(); }}>Deshacer</Boton>
        </div>
      </Desplegable>
    </div>
  );
}

// Lleva la pantalla y el foco a un campo (espera a que su sección termine de abrirse).
export function enfocar(id) {
  setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center', behavior: suave ? 'smooth' : 'auto' });
  }, 280);
}
