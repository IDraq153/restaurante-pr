// configs/restaurante.js
// ============================================================================
// DATOS EDITABLES DEL RESTAURANTE (toda la portada sale de este archivo).
// Para cambiar el menú del día: edita la sección `menuDelDia`, guarda y
// reinicia el servidor. Más adelante esto se editará desde el panel; por ahora
// se edita aquí en 1 minuto.
// Los campos marcados "PENDIENTE" son datos de ejemplo que el dueño debe confirmar.
// ============================================================================

export default {
  // ---------------------------------------------------------------- Identidad
  // PENDIENTE confirmar el nombre real del restaurante
  nombre: 'Casa Madero',
  // Frase corta bajo el nombre en la portada
  eslogan: 'Menú ejecutivo casero, todos los días',
  // Imágenes: ponlas en public/assets/img/restaurante/. Si el archivo no existe
  // la página muestra un recuadro elegante en su lugar (no una imagen rota).
  logo: '/assets/img/restaurante/logo.png',
  fotoPortada: '/assets/img/restaurante/portada.jpg',
  fotoFachada: '/assets/img/restaurante/fachada.jpg',

  // ---------------------------------------------------------------- Contacto
  // Número de WhatsApp en formato internacional SIN el signo + (para wa.me)
  whatsapp: '51924982983',
  // Teléfono para el botón "Llamar" (con +)
  telefono: '+51924982983',
  // Mensajes ya escritos que se envían al abrir WhatsApp
  mensajes: {
    general: 'Hola, quiero hacer un pedido',
    menuEjecutivo: 'Hola, quiero el menú ejecutivo',
    platoExtra: 'Hola, quiero un plato extra'
  },

  // ---------------------------------------------------------------- Ubicación
  direccion: 'Av. del Aire 722, La Victoria, Lima',
  // URL para incrustar el mapa (iframe)
  mapaEmbedUrl: 'https://www.google.com/maps?q=Av.+del+Aire+722,+La+Victoria,+Lima&output=embed',
  // Enlace del botón "Cómo llegar"
  mapaLink: 'https://www.google.com/maps/search/?api=1&query=Av.+del+Aire+722,+La+Victoria,+Lima',

  // ---------------------------------------------------------------- Horario
  // PENDIENTE: horario de ejemplo. Orden fijo: lunes a domingo.
  // abre/cierra en formato 24 h "HH:MM". cerrado:true = ese día no atienden.
  horario: [
    { dia: 'Lunes',     abre: '12:00', cierra: '16:00', cerrado: false },
    { dia: 'Martes',    abre: '12:00', cierra: '16:00', cerrado: false },
    { dia: 'Miércoles', abre: '12:00', cierra: '16:00', cerrado: false },
    { dia: 'Jueves',    abre: '12:00', cierra: '16:00', cerrado: false },
    { dia: 'Viernes',   abre: '12:00', cierra: '16:00', cerrado: false },
    { dia: 'Sábado',    abre: '12:00', cierra: '16:00', cerrado: false },
    { dia: 'Domingo',   abre: '',      cierra: '',      cerrado: true }
  ],

  // ---------------------------------------------------------------- Redes
  // Pega la URL completa. Si lo dejas vacío (''), el botón no se muestra.
  redes: {
    facebook: '',
    instagram: '',
    tiktok: '',
    resenasGoogle: '' // enlace para dejar reseña en Google
  },

  // ---------------------------------------------------------------- Delivery
  // PENDIENTE: confirmar zonas, costo y tiempo. activo:false oculta la sección.
  delivery: {
    activo: true,
    zonas: ['La Victoria', 'Lince', 'Santa Catalina'],
    costo: 'Desde S/ 3',
    tiempo: '30 a 45 min'
  },

  // ---------------------------------------------------------------- Menú del día
  // EJEMPLO: los platos cambian cada día. Edita solo textos y precios.
  menuDelDia: {
    fecha: '', // opcional, por ejemplo 'Jueves 18 de diciembre'
    ejecutivo: {
      precio: 14,
      incluye: 'Entrada + segundo',
      entradas: ['Sopa a la criolla', 'Ensalada rusa', 'Papa a la huancaína', 'Causa limeña'],
      segundos: ['Lomo saltado', 'Arroz con pollo', 'Tallarín saltado', 'Estofado de pollo', 'Ají de gallina']
    },
    extras: {
      precio: 18,
      incluye: 'Incluye refresco y postre',
      platos: ['Lomo saltado especial', 'Pollo a la plancha con ensalada', 'Chaufa de pollo', 'Tallarín verde con bistec']
    }
  },

  // ---------------------------------------------------------------- Carta fija
  // EJEMPLO de bebidas y postres con precio en soles.
  carta: [
    {
      categoria: 'Bebidas',
      items: [
        { nombre: 'Chicha morada (vaso)', precio: 3 },
        { nombre: 'Limonada', precio: 4 },
        { nombre: 'Maracuyá (jarra)', precio: 10 },
        { nombre: 'Gaseosa personal', precio: 3.5 }
      ]
    },
    {
      categoria: 'Postres',
      items: [
        { nombre: 'Mazamorra morada', precio: 4 },
        { nombre: 'Arroz con leche', precio: 4 },
        { nombre: 'Gelatina', precio: 2.5 }
      ]
    }
  ],

  // ---------------------------------------------------------------- Galería
  // Fotos de platos (las del volante sirven). Ejemplo: { src: '/assets/img/restaurante/plato1.jpg', alt: 'Lomo saltado' }
  // Si la lista está vacía o la imagen no existe, se muestran recuadros de reemplazo.
  galeria: [
    { src: '/assets/img/restaurante/plato1.jpg', alt: 'Lomo saltado' },
    { src: '/assets/img/restaurante/plato2.jpg', alt: 'Arroz con pollo' },
    { src: '/assets/img/restaurante/plato3.jpg', alt: 'Ají de gallina' },
    { src: '/assets/img/restaurante/plato4.jpg', alt: 'Sopa a la criolla' }
  ],

  // ---------------------------------------------------------------- Opiniones
  // EJEMPLO: reemplazar por opiniones reales de clientes (con su permiso).
  opiniones: [
    { nombre: 'Cliente de ejemplo 1', estrellas: 5, texto: 'Comida casera, buena sazón y buena porción.' },
    { nombre: 'Cliente de ejemplo 2', estrellas: 5, texto: 'El menú de S/ 14 rinde y llega rápido.' },
    { nombre: 'Cliente de ejemplo 3', estrellas: 4, texto: 'Buen precio y atención amable.' }
  ],

  // ---------------------------------------------------------------- SEO (Google)
  seo: {
    titulo: 'Menú ejecutivo en La Victoria | Casa Madero',
    descripcion:
      'Menú ejecutivo a S/ 14 y platos extras a S/ 18 en La Victoria, Lima. Comida criolla casera. Pide por WhatsApp al 924 982 983.',
    ciudad: 'Lima'
  }
};
