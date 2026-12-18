import { useId } from 'react';

// Etiqueta visible + input o textarea + ayuda + error. `prefijo` muestra p. ej. "S/".
export default function Campo({ etiqueta, ayuda, error, prefijo, multilinea = false, id, className = '', ...resto }) {
  const auto = useId();
  const idCampo = id || `campo-${auto}`;
  const idAyuda = ayuda ? `${idCampo}-ayuda` : undefined;
  const idError = error ? `${idCampo}-error` : undefined;
  const describe = [idAyuda, idError].filter(Boolean).join(' ') || undefined;
  const Tag = multilinea ? 'textarea' : 'input';
  return (
    <div className={`ui-campo ${className}`.trim()}>
      <label htmlFor={idCampo} className="ui-campo-etiqueta">{etiqueta}</label>
      <div className="ui-campo-caja">
        {prefijo && <span className="ui-campo-prefijo" aria-hidden="true">{prefijo}</span>}
        <Tag
          id={idCampo}
          className={`ui-campo-entrada${prefijo ? ' ui-campo-entrada--prefijo' : ''}${error ? ' ui-campo-entrada--error' : ''}`}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describe}
          {...resto}
        />
      </div>
      {ayuda && <p id={idAyuda} className="ui-campo-ayuda">{ayuda}</p>}
      {error && <p id={idError} className="ui-campo-error" role="alert">{error}</p>}
    </div>
  );
}
