export default function Boton({ variante = 'principal', type = 'button', className = '', children, ...resto }) {
  return (
    <button type={type} className={`ui-btn ui-btn--${variante} ${className}`.trim()} {...resto}>
      {children}
    </button>
  );
}
