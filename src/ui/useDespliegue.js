import { useEffect, useState } from 'react';

// Estados de un despliegue animado:
//   montado: el contenido existe en el DOM (se mantiene mientras sale)
//   vis:     la altura/opacidad están en su estado "abierto"
//   plena:   terminó de abrir; ya no hace falta recortar (así no se corta el foco)
// alMontar: si nace abierto, que anime la entrada (para filas recién agregadas).
export default function useDespliegue(abierto, alMontar = false) {
  const inicial = abierto && !alMontar;
  const [montado, setMontado] = useState(abierto);
  const [vis, setVis] = useState(inicial);
  const [plena, setPlena] = useState(inicial);

  useEffect(() => {
    let r1 = 0; let r2 = 0; let t = 0;
    if (abierto) {
      setMontado(true);
      r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => {
          setVis(true);
          t = setTimeout(() => setPlena(true), 250);
        });
      });
    } else {
      setVis(false);
      setPlena(false);
      t = setTimeout(() => setMontado(false), 200);
    }
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t); };
  }, [abierto]);

  return { montado, vis, plena };
}
