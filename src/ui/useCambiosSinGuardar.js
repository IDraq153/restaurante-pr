import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

// Registro de pantallas/formularios con cambios sin guardar. GuardiaCambios (montado en la
// entrada del panel) lo consulta antes de navegar; aquí se cubre cerrar o recargar la pestaña.
//   const liberar = useCambiosSinGuardar(hayCambios);
// Si guardas y navegas en el mismo paso, llama liberar() antes de navigate().
const pendientes = new Set();

export const hayCambiosPendientes = () => pendientes.size > 0;
export const descartarPendientes = () => pendientes.clear();

export default function useCambiosSinGuardar(hayCambios) {
  const id = useRef({});

  useLayoutEffect(() => {
    const clave = id.current;
    if (hayCambios) pendientes.add(clave); else pendientes.delete(clave);
    return () => { pendientes.delete(clave); };
  }, [hayCambios]);

  useEffect(() => {
    if (!hayCambios) return undefined;
    const avisar = (e) => {
      if (!pendientes.has(id.current)) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [hayCambios]);

  return useCallback(() => { pendientes.delete(id.current); }, []);
}
