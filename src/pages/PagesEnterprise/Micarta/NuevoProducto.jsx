import { useNavigate } from 'react-router-dom';
import { Encabezado } from '../../../ui';
import { obtenerCarta, guardarCarta, cambios, nuevoId } from '../../../api/carta-local';
import FormularioProducto from './FormularioProducto';
import { useCarga, Esqueleto, ErrorCarga } from './Comun';
import './Micarta.css';

// Mismo formulario de la carta, en modo "nuevo". Al guardar vuelve a Mi carta.
export default function NuevoProducto() {
  const navigate = useNavigate();
  const { datos: carta, error, reintentar } = useCarga(obtenerCarta);
  const volver = () => navigate('/enterprises/Micarta');

  const guardar = async (datos, categoriaId) => {
    try {
      const fresca = await obtenerCarta();
      await guardarCarta(cambios.ponerProducto(categoriaId, { id: nuevoId('p'), ...datos })(fresca));
    } catch (e) {
      return e.message;
    }
    volver();
    return '';
  };

  return (
    <main className="mc-pantalla">
      <Encabezado titulo="Producto nuevo" frase="Llena los datos y guarda. Volverás a tu carta." />
      {error && <ErrorCarga mensaje={error} onReintentar={reintentar} />}
      {!error && !carta && <Esqueleto />}
      {carta && (carta.length === 0
        ? <p className="mc-vacio">Primero crea una categoría en Mi carta.</p>
        : <FormularioProducto carta={carta} textoGuardar="Guardar" inicial={{}} onGuardar={guardar} onCancelar={volver} />)}
    </main>
  );
}
