import { useEffect, useRef, useState } from 'react';

// Devuelve 'ui-destello' durante ~320 ms cuando `valor` cambia (no en el primer render,
// salvo alMontar). Sirve para que se note qué se actualizó.
export default function useDestello(valor, alMontar = false) {
  const [activo, setActivo] = useState(false);
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      if (!alMontar) return undefined;
    }
    setActivo(true);
    const t = setTimeout(() => setActivo(false), 340);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);
  return activo ? 'ui-destello' : '';
}
