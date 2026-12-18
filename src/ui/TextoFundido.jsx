import { useEffect, useState } from 'react';

// Cambia un texto con fundido cruzado corto (sin mover nada).
// <TextoFundido>3 platos agotados</TextoFundido>
export default function TextoFundido({ children, className = '' }) {
  const texto = String(children ?? '');
  const [est, setEst] = useState({ actual: texto, previo: null, n: 0 });
  if (est.actual !== texto) setEst({ actual: texto, previo: est.actual, n: est.n + 1 });

  useEffect(() => {
    if (est.previo === null) return undefined;
    const t = setTimeout(() => setEst((e) => ({ ...e, previo: null })), 200);
    return () => clearTimeout(t);
  }, [est.n, est.previo]);

  return (
    <span className={`ui-tf ${className}`.trim()}>
      <span key={est.n} className={est.n ? 'ui-tf-nuevo' : undefined}>{est.actual}</span>
      {est.previo !== null && <span key={`p${est.n}`} className="ui-tf-viejo" aria-hidden="true">{est.previo}</span>}
    </span>
  );
}
