import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Encabezado } from '../../../ui';
import { obtenerCarta, agregarProducto } from '../../../api/carta-local';
import FormularioProducto from './FormularioProducto';
import './Micarta.css';

// Mismo formulario de la carta, en modo "nuevo". Al guardar vuelve a Mi carta.
export default function NuevoProducto() {
  const navigate = useNavigate();
  const [carta] = useState(() => obtenerCarta());
  const volver = () => navigate('/enterprises/Micarta');

  const guardar = async (datos) => {
    const r = agregarProducto(datos.categoriaId, datos);
    if (!r.ok) return r.error;
    volver();
    return '';
  };

  return (
    <main className="mc-pantalla">
      <Encabezado titulo="Producto nuevo" frase="Llena los datos y guarda. Volverás a tu carta." />
      {carta.length === 0
        ? <p className="mc-vacio">Primero crea una categoría en Mi carta.</p>
        : <FormularioProducto carta={carta} textoGuardar="Guardar producto" inicial={{}} onGuardar={guardar} onCancelar={volver} />}
    </main>
  );
}
