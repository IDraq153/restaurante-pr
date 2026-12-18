import TextoFundido from './TextoFundido';

// Interruptor con texto visible. Por defecto "Disponible" (activo) / "Agotado" (inactivo).
// La bola se desliza, el fondo cambia de color y el texto hace un fundido corto.
export default function Interruptor({
  activo, onCambio, textoActivo = 'Disponible', textoInactivo = 'Agotado', etiqueta, className = '', ...resto
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      className={`ui-sw ${activo ? 'ui-sw--on' : 'ui-sw--off'} ${className}`.trim()}
      onClick={() => onCambio(!activo)}
      {...resto}
    >
      <span className="ui-sw-pista" aria-hidden="true"><span className="ui-sw-bola" /></span>
      <span className="ui-sw-texto"><TextoFundido>{activo ? textoActivo : textoInactivo}</TextoFundido></span>
    </button>
  );
}
