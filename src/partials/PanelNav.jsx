import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { leer, guardar } from '../api/almacen';
import { pedir } from '../api/cliente';
import { obtenerMenu } from '../api/menu';
import './PanelNav.css';

const Svg = ({ children }) => (
  <svg className="pn-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
);

const SECCIONES = [
  { label: 'Menú', largo: ' de hoy', path: '/enterprises/menu',
    icono: <Svg><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></Svg> },
  { label: 'Carta', path: '/enterprises/Micarta',
    icono: <Svg><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5M9 8h6" /></Svg> },
  { label: 'Agotados', path: '/enterprises/agotados',
    icono: <Svg><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></Svg> },
  { label: 'Horario', path: '/enterprises/horario',
    icono: <Svg><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg> },
  { label: 'Mi local', path: '/enterprises/perfil',
    icono: <Svg><path d="M3 10l2-6h14l2 6" /><path d="M4 10v10h16V10" /><path d="M10 20v-5h4v5" /></Svg> },
];

// Barra superior: nombre del restaurante + enlace a la página pública
export function PanelCabecera() {
  const [nombre, setNombre] = useState(() => leer('nombre-local', ''));
  useEffect(() => {
    const usar = (local) => {
      const n = local?.nombre?.trim();
      if (!n) return;
      setNombre(n);
      guardar('nombre-local', n);
    };
    const alGuardar = (e) => usar(e.detail);
    window.addEventListener('local-guardado', alGuardar);
    pedir('local').then(usar).catch(() => {});
    return () => window.removeEventListener('local-guardado', alGuardar);
  }, []);
  // TODO: volver a poner "Cerrar sesión" (POST /enterprises/logout) cuando haya login.
  return (
    <div className="pn-cab">
      <span className="pn-cab-titulo">{nombre || 'Mi restaurante'}</span>
      <a className="pn-ver" href="/" target="_blank" rel="noopener noreferrer">Ver mi página</a>
    </div>
  );
}

// Índice de la sección activa según la ruta (NuevoProducto cuenta como Carta).
function indiceActivo(pathname) {
  const p = pathname.toLowerCase();
  const rutas = SECCIONES.map((x) => x.path.toLowerCase());
  const i = rutas.findIndex((r) => p === r || p.startsWith(`${r}/`));
  if (i >= 0) return i;
  return p.startsWith('/enterprises/nuevoproducto') ? 1 : -1;
}

// true solo cuando el servidor confirma que hoy todavía no hay menú publicado.
function useSinPublicar() {
  const [sin, setSin] = useState(false);
  useEffect(() => {
    const oir = (e) => setSin(!e.detail?.hoy);
    const consultar = () => { if (document.visibilityState === 'visible') obtenerMenu().catch(() => {}); };
    window.addEventListener('menu-actualizado', oir);
    document.addEventListener('visibilitychange', consultar);
    consultar();
    return () => {
      window.removeEventListener('menu-actualizado', oir);
      document.removeEventListener('visibilitychange', consultar);
    };
  }, []);
  return sin;
}

// Menú lateral en escritorio; barra inferior fija en celular.
// El indicador amarillo se DESLIZA hasta la pestaña activa (solo transform).
export default function PanelNav() {
  const { pathname } = useLocation();
  const activo = indiceActivo(pathname);
  const sinPublicar = useSinPublicar();
  const nav = useRef(null);
  const [ind, setInd] = useState(null); // { x, y, w, h }
  const [listo, setListo] = useState(false);

  useLayoutEffect(() => {
    const medir = () => {
      const el = nav.current && nav.current.querySelectorAll('.pn-item')[activo];
      if (!el) { setInd(null); return; }
      setInd((a) => {
        const n = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
        return a && a.x === n.x && a.y === n.y && a.w === n.w && a.h === n.h ? a : n;
      });
    };
    medir();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    if (ro && nav.current) ro.observe(nav.current);
    window.addEventListener('resize', medir);
    return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', medir); };
  }, [activo]);

  // Recién después de la primera medida se activa la transición (así no "vuela" al cargar).
  useEffect(() => {
    if (!ind || listo) return undefined;
    const r = requestAnimationFrame(() => setListo(true));
    return () => cancelAnimationFrame(r);
  }, [ind, listo]);

  return (
    <nav className="pn-nav" aria-label="Secciones del panel" ref={nav}>
      <span
        className={`pn-ind${listo ? ' pn-ind--listo' : ''}`}
        aria-hidden="true"
        style={ind ? { width: ind.w, height: ind.h, transform: `translate(${ind.x}px, ${ind.y}px)`, opacity: 1 } : { opacity: 0 }}
      />
      {SECCIONES.map((s, i) => (
        <NavLink
          key={s.path}
          to={s.path}
          className={() => (i === activo ? 'pn-item pn-item--activo' : 'pn-item')}
        >
          {s.icono}
          <span className="pn-txt">{s.label}{s.largo && <span className="pn-largo">{s.largo}</span>}</span>
          {i === 0 && sinPublicar && (
            <>
              <span className="pn-punto" aria-hidden="true" />
              <span className="pn-sr">, hoy aún no está publicado</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
