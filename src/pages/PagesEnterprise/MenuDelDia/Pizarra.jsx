import { useEffect, useRef } from 'react';
import { useDestello } from '../../../ui';
import { fechaLarga } from './utiles';

function Item({ p, listo }) {
  const flash = useDestello(`${p.nombre}|${p.agotado}`, listo.current);
  return <li className={`${p.agotado ? 'pz-agotado' : ''} ${flash}`.trim() || undefined}>{p.nombre}{p.agotado ? ' (agotado)' : ''}</li>;
}

function Precio({ valor, extra }) {
  const flash = useDestello(String(valor));
  return <span className={`pz-precio${extra ? ' pz-precio-extra' : ''} ${flash}`}>S/ {valor || 0}</span>;
}

// Vista previa de cómo lo ve el cliente.
export default function Pizarra({ menu }) {
  const listo = useRef(false);
  useEffect(() => { listo.current = true; }, []);
  const lista = (l) => {
    const m = l.filter((p) => p.nombre.trim());
    return m.length ? m.map((p) => <Item key={p.id} p={p} listo={listo} />) : <li className="pz-vacio">Sin platos todavía</li>;
  };
  return (
    <div className="pz">
      <p className="pz-fecha">{fechaLarga()}</p>
      <div className="pz-bloque">
        <h3>Menú ejecutivo <Precio valor={menu.ejecutivo.precio} /></h3>
        <p className="pz-incluye">{menu.ejecutivo.incluye}</p>
        <h4>Entradas</h4>
        <ul>{lista(menu.ejecutivo.entradas)}</ul>
        <h4>Segundos</h4>
        <ul>{lista(menu.ejecutivo.segundos)}</ul>
      </div>
      {/* Igual que en la página pública: sin platos extras, el bloque no aparece */}
      {menu.extras.platos.some((p) => p.nombre.trim()) && (
      <div className="pz-bloque">
        <h3>Platos extras <Precio valor={menu.extras.precio} extra /></h3>
        <p className="pz-incluye">{menu.extras.incluye}</p>
        <ul>{lista(menu.extras.platos)}</ul>
      </div>
      )}
    </div>
  );
}
