// Fotos: se reducen en el navegador, se suben al servidor y en los datos solo se guarda la URL.
//   const url = await subirFoto(archivo, 'products');
//   const url = await subirFoto(archivo, 'stores', { logo: true }); // conserva la transparencia
import { pedir } from './cliente';

const MAX_LADO = 1200;
const MAX_BYTES = 3 * 1024 * 1024;

const NO_ES_FOTO = 'Ese archivo no es una foto. Elige una imagen (JPG o PNG).';
const NO_SE_ABRE = 'No se pudo abrir esa foto. Prueba con otra en formato JPG o PNG.';

function abrir(archivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image(); // <img> ya respeta la orientación con la que se tomó la foto
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(NO_SE_ABRE)); };
    img.src = url;
  });
}

function dibujar(img, lado, fondo) {
  const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(img.naturalWidth * escala));
  lienzo.height = Math.max(1, Math.round(img.naturalHeight * escala));
  const ctx = lienzo.getContext('2d');
  if (fondo) { ctx.fillStyle = fondo; ctx.fillRect(0, 0, lienzo.width, lienzo.height); }
  ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo;
}

function tieneTransparencia(lienzo) {
  const { data } = lienzo.getContext('2d').getImageData(0, 0, lienzo.width, lienzo.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

const bytes = (dataUrl) => Math.ceil((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);

async function preparar(archivo, logo) {
  if (!archivo || (archivo.type && !archivo.type.startsWith('image/'))) throw new Error(NO_ES_FOTO);
  const img = await abrir(archivo);
  if (!img.naturalWidth || !img.naturalHeight) throw new Error(NO_SE_ABRE);
  const conPng = logo && archivo.type !== 'image/jpeg' && tieneTransparencia(dibujar(img, MAX_LADO));
  for (let lado = MAX_LADO; lado >= 300; lado = Math.round(lado * 0.7)) {
    const salida = conPng
      ? dibujar(img, lado).toDataURL('image/png')
      : dibujar(img, lado, '#fff').toDataURL('image/jpeg', 0.82);
    if (bytes(salida) <= MAX_BYTES) return salida;
  }
  throw new Error('Esa foto es demasiado pesada. Prueba con otra.');
}

export async function subirFoto(archivo, carpeta, { logo = false } = {}) {
  const imagen = await preparar(archivo, logo);
  const datos = await pedir('fotos', { metodo: 'POST', cuerpo: { imagen, carpeta } });
  if (!datos?.url) throw new Error('No se pudo subir la foto. Intenta otra vez.');
  return datos.url;
}
