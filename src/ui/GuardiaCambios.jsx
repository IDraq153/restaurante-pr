import { useBlocker } from 'react-router-dom';
import Confirmar from './Confirmar';
import { hayCambiosPendientes, descartarPendientes } from './useCambiosSinGuardar';

// Uno solo en toda la app (dentro del data router): frena enlaces, pestañas y "atrás".
export default function GuardiaCambios() {
  const bloqueo = useBlocker(({ currentLocation, nextLocation }) =>
    hayCambiosPendientes() && currentLocation.pathname !== nextLocation.pathname);
  return (
    <Confirmar
      abierto={bloqueo.state === 'blocked'}
      titulo="Tienes cambios sin guardar"
      texto="Si sales ahora, se pierde lo que cambiaste en esta pantalla."
      textoConfirmar="Salir sin guardar"
      textoCancelar="Seguir editando"
      onConfirmar={() => { if (bloqueo.state === 'blocked') { descartarPendientes(); bloqueo.proceed(); } }}
      onCancelar={() => { if (bloqueo.state === 'blocked') bloqueo.reset(); }}
    />
  );
}
