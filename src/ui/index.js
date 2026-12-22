// Componentes compartidos del panel. Importar así:
//   import { Boton, Campo, Interruptor, Aviso, Encabezado } from '../../../ui';
// (los estilos se cargan solos, no hace falta importar ui.css)
//
// <Boton variante="principal|secundario|peligro" onClick type="button">Texto</Boton>
//     Alto mínimo 48px. Acepta disabled y cualquier prop de <button>.
// <Campo etiqueta="Nombre" ayuda="texto de ayuda" error="mensaje" prefijo="S/" multilinea
//        value onChange inputMode ... />
//     Etiqueta visible; input/textarea a 16px; el resto de props pasa al input.
// <Interruptor activo={bool} onCambio={(nuevo)=>...} textoActivo="Disponible"
//              textoInactivo="Agotado" etiqueta="Ceviche (lectores de pantalla)" />
//     role="switch", con texto visible además del color.
// <Aviso mensaje="Guardado" onCerrar={() => setMsg('')} ms={3000} tipo="ok|error" />
//     Región aria-live="polite"; desaparece sola.
// <Encabezado titulo="Horario" frase="Dile a tus clientes cuándo abres.">acciones</Encabezado>
import './ui.css';

export { default as Boton } from './Boton';
export { default as Campo } from './Campo';
export { default as Interruptor } from './Interruptor';
export { default as Aviso } from './Aviso';
export { default as Encabezado } from './Encabezado';
export { default as Desplegable } from './Desplegable';
export { default as Confirmar } from './Confirmar';
export { default as TextoFundido } from './TextoFundido';
export { default as useDestello } from './useDestello';
export { default as useDespliegue } from './useDespliegue';
export { useAnimarLista, ItemAnimado } from './ListaAnimada';
export { default as useCambiosSinGuardar } from './useCambiosSinGuardar';
