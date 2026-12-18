// Título de pantalla + una frase corta que explica qué se hace ahí. `children` = acciones opcionales.
export default function Encabezado({ titulo, frase, children }) {
  return (
    <header className="ui-enc">
      <div>
        <h1 className="ui-enc-titulo">{titulo}</h1>
        {frase && <p className="ui-enc-frase">{frase}</p>}
      </div>
      {children}
    </header>
  );
}
