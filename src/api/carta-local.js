// Carta del restaurante. Se lee y se guarda en el servidor.
// Forma: [{ id, nombre, orden, productos: [{ id, nombre, descripcion, precio, agotado, foto }]}]
// Los cambios son funciones puras (carta -> carta nueva) para poder mostrarlos al instante
// y deshacerlos si el servidor falla.
import { pedir } from './cliente';

export const obtenerCarta = () => pedir('carta');
export const guardarCarta = (carta) => pedir('carta', { metodo: 'PUT', cuerpo: carta });

export function nuevoId(prefijo) {
  return `${prefijo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

const ordenar = (carta) => carta.map((c, i) => ({ ...c, orden: i }));
const enCategoria = (carta, id, cambio) => carta.map((c) => (c.id === id ? { ...c, productos: cambio(c.productos) } : c));

export function mover(lista, id, direccion) {
  const i = lista.findIndex((x) => x.id === id);
  const j = i + direccion;
  if (i < 0 || j < 0 || j >= lista.length) return lista;
  const nueva = [...lista];
  [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
  return nueva;
}

const insertar = (lista, item, posicion) => {
  if (lista.some((x) => x.id === item.id)) return lista;
  const nueva = [...lista];
  nueva.splice(Math.min(posicion, nueva.length), 0, item);
  return nueva;
};

export const cambios = {
  // También sirve para deshacer una eliminación (posicion).
  ponerProducto: (categoriaId, producto, posicion = Infinity) => (carta) =>
    enCategoria(carta, categoriaId, (ps) => insertar(ps, producto, posicion)),

  // Si `categoriaId` es distinta a la actual, el producto pasa a esa categoría.
  editarProducto: (id, datos, categoriaId) => (carta) => {
    const origen = carta.find((c) => c.productos.some((p) => p.id === id));
    if (!origen) return carta;
    const nuevo = { ...origen.productos.find((p) => p.id === id), ...datos };
    const destino = categoriaId || origen.id;
    if (destino === origen.id) return enCategoria(carta, origen.id, (ps) => ps.map((p) => (p.id === id ? nuevo : p)));
    if (!carta.some((c) => c.id === destino)) return carta;
    return enCategoria(
      enCategoria(carta, origen.id, (ps) => ps.filter((p) => p.id !== id)),
      destino, (ps) => [...ps, nuevo],
    );
  },

  quitarProducto: (id) => (carta) => carta.map((c) => ({ ...c, productos: c.productos.filter((p) => p.id !== id) })),
  moverProducto: (id, direccion) => (carta) => carta.map((c) => ({ ...c, productos: mover(c.productos, id, direccion) })),

  ponerCategoria: (categoria, posicion = Infinity) => (carta) => ordenar(insertar(carta, categoria, posicion)),
  renombrarCategoria: (id, nombre) => (carta) => carta.map((c) => (c.id === id ? { ...c, nombre } : c)),
  quitarCategoria: (id) => (carta) => ordenar(carta.filter((c) => c.id !== id)),
  moverCategoria: (id, direccion) => (carta) => ordenar(mover(carta, id, direccion)),
};
