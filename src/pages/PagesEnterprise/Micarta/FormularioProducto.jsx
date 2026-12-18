import { useRef, useState } from 'react';
import { Boton, Campo, Confirmar } from '../../../ui';
import { reducirFoto } from '../../../api/carta-local';

// Formulario único para crear o editar un producto.
// props: carta, inicial {nombre, precio, descripcion, foto, categoriaId}, textoGuardar,
//        onGuardar(datos) -> mensaje de error o '', onEliminar (opcional), onCancelar
export default function FormularioProducto({ carta, inicial, textoGuardar, onGuardar, onEliminar, onCancelar }) {
  const [nombre, setNombre] = useState(inicial.nombre || '');
  const [precio, setPrecio] = useState(inicial.precio !== undefined && inicial.precio !== '' ? String(inicial.precio) : '');
  const [descripcion, setDescripcion] = useState(inicial.descripcion || '');
  const [foto, setFoto] = useState(inicial.foto || '');
  const [categoriaId, setCategoriaId] = useState(inicial.categoriaId || carta[0]?.id || '');
  const [errores, setErrores] = useState({});
  const [errorFoto, setErrorFoto] = useState('');
  const [errorGuardar, setErrorGuardar] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const archivo = useRef(null);

  const elegirFoto = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setErrorFoto('');
    try { setFoto(await reducirFoto(f)); } catch (err) { setErrorFoto(err.message); }
  };

  const enviar = async (e) => {
    e.preventDefault();
    const nuevos = {};
    const valor = Number(String(precio).replace(',', '.'));
    if (!nombre.trim()) nuevos.nombre = 'Escribe el nombre del producto';
    if (!(valor > 0)) nuevos.precio = 'Escribe un precio mayor que 0';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;
    setErrorGuardar('');
    const msg = await onGuardar({ nombre: nombre.trim(), precio: Math.round(valor * 100) / 100, descripcion: descripcion.trim(), foto, categoriaId });
    if (msg) setErrorGuardar(msg);
  };

  return (
    <form className="mc-form" onSubmit={enviar} noValidate>
      <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} autoComplete="off" />
      <Campo etiqueta="Precio" prefijo="S/" inputMode="decimal" placeholder="0.00" value={precio}
        onChange={(e) => setPrecio(e.target.value)} error={errores.precio} />
      <div className="ui-campo">
        <label htmlFor="mc-categoria" className="ui-campo-etiqueta">Categoría</label>
        <select id="mc-categoria" className="ui-campo-entrada" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
          {carta.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>
      <Campo etiqueta="Descripción (opcional)" multilinea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      <div className="mc-foto">
        <span className="ui-campo-etiqueta">Foto (opcional)</span>
        {foto && <img className="mc-foto-vista" src={foto} alt="Vista previa de la foto del producto" />}
        <input ref={archivo} type="file" accept="image/*" onChange={elegirFoto} hidden />
        <div className="mc-fila-botones">
          <Boton variante="secundario" onClick={() => archivo.current.click()}>{foto ? 'Cambiar foto' : 'Elegir foto'}</Boton>
          {foto && <Boton variante="secundario" onClick={() => setFoto('')}>Quitar foto</Boton>}
        </div>
        {errorFoto && <p className="ui-campo-error" role="alert">{errorFoto}</p>}
      </div>
      {errorGuardar && <p className="ui-campo-error" role="alert">{errorGuardar}</p>}
      <div className="mc-fila-botones mc-acciones">
        <Boton type="submit">{textoGuardar}</Boton>
        <Boton variante="secundario" onClick={onCancelar}>Cancelar</Boton>
        {onEliminar && <Boton variante="peligro" onClick={() => setConfirmar(true)}>Eliminar</Boton>}
      </div>
      {onEliminar && (
        <Confirmar
          abierto={confirmar}
          titulo="¿Eliminar este producto?"
          texto={`"${nombre.trim() || 'Este producto'}" se quitará de tu carta. No se puede deshacer.`}
          textoConfirmar="Eliminar producto"
          onConfirmar={() => { setConfirmar(false); onEliminar(); }}
          onCancelar={() => setConfirmar(false)}
        />
      )}
    </form>
  );
}
