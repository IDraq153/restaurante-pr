import { useId, useRef, useState } from 'react';
import { Boton, Campo, Confirmar, Interruptor } from '../../../ui';
import { subirFoto } from '../../../api/fotos';
import { enfocar } from './Comun';

const igual = (a, b) => a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es');

// Formulario único para crear o editar un producto.
// props: carta, inicial {id, nombre, precio, descripcion, foto, agotado, categoriaId},
//        onGuardar(datos) -> Promise con el mensaje de error o '', permiteOtro, onEliminar, onCancelar
export default function FormularioProducto({ carta, inicial, textoGuardar, permiteOtro = false, onGuardar, onEliminar, onCancelar }) {
  const uid = useId();
  const id = { nombre: `${uid}-nombre`, precio: `${uid}-precio`, categoria: `${uid}-categoria` };
  const [nombre, setNombre] = useState(inicial.nombre || '');
  const [precio, setPrecio] = useState(inicial.precio !== undefined && inicial.precio !== '' ? String(inicial.precio) : '');
  const [descripcion, setDescripcion] = useState(inicial.descripcion || '');
  const [foto, setFoto] = useState(inicial.foto || '');
  const [agotado, setAgotado] = useState(!!inicial.agotado);
  const [categoriaId, setCategoriaId] = useState(inicial.categoriaId || carta[0]?.id || '');
  const [errores, setErrores] = useState({});
  const [errorFoto, setErrorFoto] = useState('');
  const [errorGuardar, setErrorGuardar] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [agregado, setAgregado] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const archivo = useRef(null);

  const categoria = carta.find((c) => c.id === categoriaId);
  const repetido = !guardando && nombre.trim()
    && categoria?.productos.some((p) => p.id !== inicial.id && igual(p.nombre, nombre));

  const elegirFoto = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setErrorFoto('');
    setSubiendo(true);
    try { setFoto(await subirFoto(f, 'products')); } catch (err) { setErrorFoto(err.message); }
    setSubiendo(false);
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (guardando || subiendo) return;
    const otro = e.nativeEvent.submitter?.value === 'otro';
    const nuevos = {};
    const valor = Number(String(precio).trim().replace(',', '.'));
    if (!nombre.trim()) nuevos.nombre = 'Escribe el nombre';
    if (!(valor > 0)) nuevos.precio = 'Escribe un precio mayor que 0';
    setErrores(nuevos);
    setAgregado('');
    const primero = Object.keys(nuevos)[0];
    if (primero) { enfocar(id[primero]); return; }
    setErrorGuardar('');
    setGuardando(true);
    const datos = { nombre: nombre.trim(), precio: Math.round(valor * 100) / 100, descripcion: descripcion.trim(), foto, agotado };
    const msg = await onGuardar(datos, categoriaId, otro);
    setGuardando(false);
    if (msg) { setErrorGuardar(msg); return; }
    if (otro) {
      setAgregado(`Guardaste "${datos.nombre}". Ahora escribe el siguiente.`);
      setNombre(''); setPrecio(''); setDescripcion(''); setFoto(''); setAgotado(false);
      enfocar(id.nombre);
    }
  };

  return (
    <form className="mc-form" onSubmit={enviar} noValidate>
      {agregado && <p className="mc-hecho" role="status">{agregado}</p>}
      <Campo id={id.nombre} etiqueta="Nombre" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} autoComplete="off" />
      {repetido && <p className="mc-aviso-repetido" role="status">Ya tienes "{nombre.trim()}" en {categoria.nombre}. Revisa antes de guardar.</p>}
      <Campo id={id.precio} etiqueta="Precio" prefijo="S/" inputMode="decimal" placeholder="0.00" value={precio}
        onChange={(e) => setPrecio(e.target.value)} error={errores.precio} />
      <div className="ui-campo">
        <label htmlFor={id.categoria} className="ui-campo-etiqueta">Categoría</label>
        <select id={id.categoria} className="ui-campo-entrada" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
          {carta.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>
      <Campo etiqueta="Descripción (opcional)" maxLength={200} multilinea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      <div className="mc-agotado">
        <Interruptor activo={!agotado} onCambio={(v) => setAgotado(!v)} etiqueta="Disponible para pedir" />
      </div>
      <div className="mc-foto">
        <span className="ui-campo-etiqueta">Foto (opcional)</span>
        {foto && <img className="mc-foto-vista" src={foto} alt="Vista previa de la foto" />}
        <input ref={archivo} type="file" accept="image/*" onChange={elegirFoto} hidden />
        <div className="mc-fila-botones">
          <Boton variante="secundario" disabled={subiendo} onClick={() => archivo.current.click()}>
            {subiendo ? 'Subiendo foto...' : foto ? 'Cambiar foto' : 'Elegir foto'}
          </Boton>
          {foto && !subiendo && <Boton variante="secundario" onClick={() => setFoto('')}>Quitar foto</Boton>}
        </div>
        {errorFoto && <p className="ui-campo-error" role="alert">{errorFoto}</p>}
      </div>
      {errorGuardar && <p className="ui-campo-error" role="alert">No se guardó. {errorGuardar}</p>}
      <div className="mc-fila-botones mc-acciones">
        <Boton type="submit" disabled={guardando || subiendo}>{guardando ? 'Guardando...' : textoGuardar}</Boton>
        {permiteOtro && <Boton type="submit" value="otro" variante="secundario" disabled={guardando || subiendo}>Guardar y agregar otro</Boton>}
        <Boton variante="secundario" onClick={onCancelar}>Cancelar</Boton>
        {onEliminar && <Boton variante="peligro" onClick={() => setConfirmar(true)}>Eliminar</Boton>}
      </div>
      {onEliminar && (
        <Confirmar
          abierto={confirmar}
          titulo="¿Eliminar este producto?"
          texto={`"${inicial.nombre}" se quitará de tu carta.`}
          textoConfirmar="Eliminar producto"
          onConfirmar={() => { setConfirmar(false); onEliminar(); }}
          onCancelar={() => setConfirmar(false)}
        />
      )}
    </form>
  );
}
