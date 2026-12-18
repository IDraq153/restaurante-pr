// src/api/carta-local.js
// Carta del restaurante guardada en localStorage (vía almacen.js, clave 'carta').
// Forma: [{ id, nombre, orden, productos: [{ id, nombre, descripcion, precio, agotado, foto }]}]
// `foto` es opcional: data URL (JPEG) ya reducida a máx. 800 px.
import { leer, guardar } from './almacen';
import restaurante from '../../configs/restaurante.js';

const CLAVE = 'carta';

export const MENSAJE_SIN_ESPACIO =
  'No hay espacio para guardar. Quita alguna foto o usa fotos más pequeñas.';

function nuevoId(prefijo) {
  return `${prefijo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function sembrar() {
  const ejemplo = [
    { nombre: 'Lomo saltado', descripcion: 'Con arroz y papas fritas', precio: 22 },
    { nombre: 'Ají de gallina', descripcion: 'Con arroz y papa sancochada', precio: 18 },
    { nombre: 'Tallarines saltados', descripcion: '', precio: 20 },
  ];
  const aProducto = (p) => ({
    id: nuevoId('p'), nombre: p.nombre, descripcion: p.descripcion || '',
    precio: Number(p.precio) || 0, agotado: false, foto: '',
  });
  const categorias = [{ nombre: 'Platos a la carta', items: ejemplo }]
    .concat((restaurante.carta || []).map((c) => ({ nombre: c.categoria, items: c.items || [] })));
  return categorias.map((c, i) => ({
    id: nuevoId('c'), nombre: c.nombre, orden: i, productos: c.items.map(aProducto),
  }));
}

// TODO backend: GET /api/v1/my-store/carta
export function obtenerCarta() {
  const guardada = leer(CLAVE, null);
  if (Array.isArray(guardada)) return guardada;
  const inicial = sembrar();
  guardar(CLAVE, inicial);
  return inicial;
}

// TODO backend: PUT /api/v1/my-store/carta
// Devuelve true si se guardó; false si no hubo espacio.
export function guardarCarta(carta) {
  return guardar(CLAVE, carta);
}

function aplicar(cambio) {
  const carta = obtenerCarta();
  const nueva = cambio(carta);
  return guardarCarta(nueva) ? { ok: true, carta: nueva } : { ok: false, carta, error: MENSAJE_SIN_ESPACIO };
}

// TODO backend: POST /api/v1/my-store/carta/productos
export function agregarProducto(categoriaId, datos) {
  return aplicar((carta) => carta.map((c) => c.id !== categoriaId ? c : {
    ...c,
    productos: [...c.productos, {
      id: nuevoId('p'), nombre: datos.nombre.trim(), descripcion: (datos.descripcion || '').trim(),
      precio: Number(datos.precio), agotado: false, foto: datos.foto || '',
    }],
  }));
}

// TODO backend: PATCH /api/v1/my-store/carta/productos/:id
// Si cambia `categoriaId` el producto pasa a esa categoría.
export function actualizarProducto(id, datos) {
  return aplicar((carta) => {
    let actual = null;
    let origen = null;
    carta.forEach((c) => c.productos.forEach((p) => { if (p.id === id) { actual = p; origen = c.id; } }));
    if (!actual) return carta;
    const nuevo = {
      ...actual, ...datos,
      nombre: (datos.nombre ?? actual.nombre).trim(),
      descripcion: (datos.descripcion ?? actual.descripcion ?? '').trim(),
      precio: Number(datos.precio ?? actual.precio),
    };
    delete nuevo.categoriaId;
    const destino = datos.categoriaId || origen;
    return carta.map((c) => {
      if (c.id === origen && c.id === destino) return { ...c, productos: c.productos.map((p) => (p.id === id ? nuevo : p)) };
      if (c.id === origen) return { ...c, productos: c.productos.filter((p) => p.id !== id) };
      if (c.id === destino) return { ...c, productos: [...c.productos, nuevo] };
      return c;
    });
  });
}

// TODO backend: DELETE /api/v1/my-store/carta/productos/:id
export function eliminarProducto(id) {
  return aplicar((carta) => carta.map((c) => ({ ...c, productos: c.productos.filter((p) => p.id !== id) })));
}

// TODO backend: PATCH /api/v1/my-store/carta/productos/:id/orden
// direccion: -1 sube, 1 baja dentro de su categoría.
export function moverProducto(id, direccion) {
  return aplicar((carta) => carta.map((c) => {
    const i = c.productos.findIndex((p) => p.id === id);
    const j = i + direccion;
    if (i < 0 || j < 0 || j >= c.productos.length) return c;
    const lista = [...c.productos];
    [lista[i], lista[j]] = [lista[j], lista[i]];
    return { ...c, productos: lista };
  }));
}

// TODO backend: PATCH /api/v1/my-store/carta/productos/:id/agotado
export function alternarAgotado(id) {
  return aplicar((carta) => carta.map((c) => ({
    ...c, productos: c.productos.map((p) => (p.id === id ? { ...p, agotado: !p.agotado } : p)),
  })));
}

// TODO backend: POST /api/v1/my-store/carta/categorias
export function agregarCategoria(nombre) {
  return aplicar((carta) => [...carta, { id: nuevoId('c'), nombre: nombre.trim(), orden: carta.length, productos: [] }]);
}

// TODO backend: PATCH /api/v1/my-store/carta/categorias/:id
export function renombrarCategoria(id, nombre) {
  return aplicar((carta) => carta.map((c) => (c.id === id ? { ...c, nombre: nombre.trim() } : c)));
}

// TODO backend: DELETE /api/v1/my-store/carta/categorias/:id
export function eliminarCategoria(id) {
  return aplicar((carta) => carta.filter((c) => c.id !== id).map((c, i) => ({ ...c, orden: i })));
}

// TODO backend: POST /api/v1/my-store/carta/reponer
export function reponerCarta() {
  return aplicar((carta) => carta.map((c) => ({ ...c, productos: c.productos.map((p) => ({ ...p, agotado: false })) })));
}

// Reduce una foto a máx. 800 px y la devuelve como data URL JPEG.
// TODO backend: subir el archivo a almacenamiento y guardar solo la URL.
export function reducirFoto(archivo, max = 800) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new Error('No se pudo leer la foto.'));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Esa foto no se puede usar. Prueba con otra.'));
      img.onload = () => {
        const escala = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}
