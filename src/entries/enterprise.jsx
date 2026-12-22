import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import GuardiaCambios from '../ui/GuardiaCambios';

// 1. Estructura (panel reducido: cabecera + menú lateral / barra inferior en celular)
import PanelNav, { PanelCabecera } from '../partials/PanelNav';
import ErrorBoundary from '../partials/ErrorBoundary';
import '../ui/ui.css';

// 2. Vistas (Pages)
import MenuDelDia from '../pages/PagesEnterprise/MenuDelDia/MenuDelDia';
import Micarta from '../pages/PagesEnterprise/Micarta/Micarta';
import NuevoProducto from '../pages/PagesEnterprise/Micarta/NuevoProducto';
import Agotados from '../pages/PagesEnterprise/Agotados/Agotados';
import Horario from '../pages/PagesEnterprise/Horario/Horario';
import Perfil from '../pages/PagesEnterprise/Perfil/Perfil';

// NOTA: estas páginas del marketplace anterior YA NO están en el router, pero sus
// archivos se conservan para cuando se agreguen los pedidos en línea:
//   Bandeja, ResumenDia, Entrega, OpcionesAgregados, Resenas, Perfil/PerfilVistaPrevia
// (en src/pages/PagesEnterprise/). Para reactivarlas: importarlas aquí, añadir su
// <Route> y su enlace en src/partials/PanelNav.jsx y su ruta en admin/configs/routes.js.

// 3. CSS base
import './enterprise.css';
import './enterprise-ui.css';

// Cada ruta entra con un fundido corto; la barra de navegación no se anima.
function Pantallas() {
  const { pathname } = useLocation();
  return (
    <div className="app-ruta">
      <ErrorBoundary key={pathname}>
        <div className="app-pantalla" key={pathname}>
          <Routes>
            <Route path="/enterprises" element={<Navigate to="/enterprises/menu" replace />} />
            <Route path="/enterprises/menu" element={<MenuDelDia />} />
            <Route path="/enterprises/Micarta" element={<Micarta />} />
            <Route path="/enterprises/NuevoProducto" element={<NuevoProducto />} />
            <Route path="/enterprises/agotados" element={<Agotados />} />
            <Route path="/enterprises/horario" element={<Horario />} />
            <Route path="/enterprises/perfil" element={<Perfil />} />
            <Route path="*" element={<Navigate to="/enterprises/menu" replace />} />
          </Routes>
        </div>
      </ErrorBoundary>
    </div>
  );
}

function Panel() {
  return (
    <div className="app">
      <header className="app-header">
        <PanelCabecera />
      </header>

      <div className="app-body">
        <PanelNav />

        <Pantallas />
      </div>
      <GuardiaCambios />
    </div>
  );
}

// Data router (una sola ruta comodín) para poder frenar la navegación con cambios sin guardar;
// las URLs siguen siendo las mismas.
const router = createBrowserRouter([{ path: '*', element: <Panel /> }]);

function EnterpriseApp() {
  return <RouterProvider router={router} />;
}

const container = document.getElementById('root');
if (container) {
  ReactDOM.createRoot(container).render(
    <React.StrictMode>
      <EnterpriseApp />
    </React.StrictMode>
  );
}
