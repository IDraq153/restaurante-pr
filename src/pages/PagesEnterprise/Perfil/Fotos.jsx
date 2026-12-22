// Fotos de "Mi local": una sola (logo, portada, fachada) y la galería de platos.
import { useEffect, useRef, useState } from 'react';
import { Boton, Campo, ItemAnimado, useAnimarLista } from '../../../ui';
import { subirFoto } from '../../../api/fotos';

const MAXIMO = 12;

// Qué direcciones de foto no cargan.
export function useFotosRotas(urls) {
  const [rotas, setRotas] = useState(() => new Set());
  const vistas = useRef(new Set());
  const clave = urls.join('|');
  useEffect(() => {
    urls.filter((u) => u && !vistas.current.has(u)).forEach((u) => {
      vistas.current.add(u);
      const img = new Image();
      img.onerror = () => setRotas((r) => new Set(r).add(u));
      img.src = u;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return rotas;
}

export function FotoUnica({ id, url, rota, titulo, nombre, ayuda, logo = false, onCambio, onSubiendo, onDeshacer }) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const archivo = useRef(null);
  const hay = !!url && !rota;

  const elegir = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setError('');
    setSubiendo(true);
    onSubiendo(1);
    try { onCambio(await subirFoto(f, 'stores', { logo })); } catch (er) { setError(er.message); }
    onSubiendo(-1);
    setSubiendo(false);
  };
  const quitar = () => {
    onCambio('');
    onDeshacer({ texto: `Quitaste tu ${nombre}.`, deshacer: () => onCambio(url) });
  };

  return (
    <div className="per-foto">
      <p className="per-foto-t">{titulo}</p>
      {ayuda && <p className="per-ayuda">{ayuda}</p>}
      {hay
        ? <img className={`per-img per-img--entra${logo ? '' : ' per-img--ancha'}`} src={url} alt={titulo} />
        : <p className="per-falta">Falta {logo ? 'el logo' : `la ${nombre}`}</p>}
      <div className="per-foto-bt">
        <Boton id={id} variante="secundario" disabled={subiendo} aria-label={`${hay ? 'Cambiar' : 'Subir'} ${nombre}`} onClick={() => archivo.current.click()}>
          {subiendo ? 'Subiendo foto...' : hay ? 'Cambiar' : logo ? 'Subir logo' : 'Subir foto'}
        </Boton>
        {hay && !subiendo && <Boton variante="peligro" aria-label={`Quitar ${nombre}`} onClick={quitar}>Quitar</Boton>}
      </div>
      <input ref={archivo} type="file" accept="image/*" hidden onChange={elegir} />
      {error && <p className="per-error" role="alert">{error}</p>}
    </div>
  );
}

export default function Galeria({ galeria, rotas, onCambio, onSubiendo, onDeshacer }) {
  const visibles = galeria.filter((f) => !rotas.has(f.src));
  const { lista, refLista, capturar } = useAnimarLista(visibles, (f) => f.src);
  const [progreso, setProgreso] = useState('');
  const [error, setError] = useState('');
  const archivo = useRef(null);
  const libres = MAXIMO - visibles.length;

  // Todos los cambios parten de la galería más reciente (hay subidas en curso).
  const cambiar = (op) => onCambio((actual) => op(actual));

  const elegir = async (e) => {
    const elegidas = [...(e.target.files || [])];
    e.target.value = '';
    if (!elegidas.length) return;
    const fotos = elegidas.slice(0, libres);
    const fallas = elegidas.length > libres ? [`Solo entran ${MAXIMO} fotos.`] : [];
    setError('');
    onSubiendo(1);
    for (let i = 0; i < fotos.length; i += 1) {
      setProgreso(fotos.length > 1 ? `Subiendo foto ${i + 1} de ${fotos.length}...` : 'Subiendo foto...');
      try {
        const src = await subirFoto(fotos[i], 'stores');
        cambiar((g) => (g.filter((f) => !rotas.has(f.src)).length < MAXIMO ? [...g, { src, alt: '' }] : g));
      } catch (er) {
        fallas.push(`${fotos[i].name}: ${er.message}`);
      }
    }
    setProgreso('');
    setError(fallas.join(' '));
    onSubiendo(-1);
  };

  const mover = (i, dir) => {
    const a = visibles[i].src;
    const b = visibles[i + dir].src;
    capturar();
    cambiar((g) => {
      const n = [...g];
      const x = n.findIndex((f) => f.src === a);
      const y = n.findIndex((f) => f.src === b);
      if (x >= 0 && y >= 0) [n[x], n[y]] = [n[y], n[x]];
      return n;
    });
  };
  const quitar = (foto) => {
    const i = galeria.findIndex((f) => f.src === foto.src);
    cambiar((g) => g.filter((f) => f.src !== foto.src));
    onDeshacer({
      texto: `Quitaste la foto${foto.alt ? ` de ${foto.alt}` : ''}.`,
      deshacer: () => cambiar((g) => (g.some((f) => f.src === foto.src) ? g : [...g.slice(0, i), foto, ...g.slice(i)])),
    });
  };

  return (
    <div className="per-foto">
      <p className="per-foto-t">Fotos de tus platos ({visibles.length} de {MAXIMO})</p>
      {visibles.length === 0 && <p className="per-falta">Faltan fotos de tus platos</p>}
      <ul className="per-galeria" ref={refLista}>
        {lista.map(({ item: f, key, nuevo, saliendo }) => {
          const i = visibles.findIndex((x) => x.src === f.src);
          const cual = f.alt || `foto ${i + 1}`;
          return (
            <ItemAnimado key={key} clave={key} nuevo={nuevo} saliendo={saliendo} className="per-plato">
              <div className="per-plato-fila">
                <img src={f.src} alt="" />
                <Campo etiqueta="Nombre del plato" value={f.alt} maxLength={60} placeholder="Ejemplo: Lomo saltado"
                  onChange={(e) => { const alt = e.target.value; cambiar((g) => g.map((x) => (x.src === f.src ? { ...x, alt } : x))); }} />
              </div>
              <div className="per-plato-bt">
                <Boton variante="secundario" disabled={i <= 0} aria-label={`Subir ${cual}`} onClick={() => mover(i, -1)}>Subir</Boton>
                <Boton variante="secundario" disabled={i === visibles.length - 1} aria-label={`Bajar ${cual}`} onClick={() => mover(i, 1)}>Bajar</Boton>
                <Boton variante="peligro" aria-label={`Quitar ${cual}`} onClick={() => quitar(f)}>Quitar</Boton>
              </div>
            </ItemAnimado>
          );
        })}
      </ul>
      <input ref={archivo} type="file" accept="image/*" multiple hidden onChange={elegir} />
      <Boton id="per-galeria" variante="secundario" disabled={!!progreso || libres <= 0} onClick={() => archivo.current.click()}>
        {progreso || (libres <= 0 ? 'Ya tienes 12 fotos' : 'Agregar fotos')}
      </Boton>
      {error && <p className="per-error" role="alert">{error}</p>}
    </div>
  );
}
