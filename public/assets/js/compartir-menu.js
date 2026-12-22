// Dibuja la pizarra del menú de hoy en un canvas, sin librerías.
(function () {
  'use strict';

  var COLOR = {
    pizarra: '#22382E', madera: '#7A5534', maderaOscura: '#5A3C22', tiza: '#F4F6F2',
    chicha: '#FFD000', fucsia: '#E4007C', tizaSuave: 'rgba(244,246,242,0.55)'
  };
  var FORMATOS = {
    historia: { w: 1080, h: 1920, nombre: 'estado' },
    post: { w: 1080, h: 1350, nombre: 'publicacion' }
  };
  var FUENTE_TITULO = 'Bungee, "Arial Black", Impact, system-ui, sans-serif';
  var FUENTE_TEXTO = '"Atkinson Hyperlegible", Verdana, system-ui, sans-serif';

  var canvas = document.getElementById('lienzo');
  var ctx = canvas.getContext('2d');
  var datos = JSON.parse(document.getElementById('datos-menu').textContent);
  var estado = document.getElementById('estado');
  var btnDescargar = document.getElementById('btn-descargar');
  var btnCompartir = document.getElementById('btn-compartir');

  // ---------------------------------------------------------------- datos
  function nombresDisponibles(lista) {
    return (lista || []).filter(function (x) {
      return !(x && typeof x === 'object' && x.agotado);
    }).map(function (x) {
      return typeof x === 'object' ? String(x.nombre || '') : String(x);
    }).filter(function (t) { return t.trim() !== ''; });
  }

  function leerMenu() {
    var m = datos.menu || {};
    var e = m.ejecutivo || {};
    var x = m.extras || {};
    return {
      ejecutivo: {
        precio: e.precio, incluye: e.incluye || '',
        entradas: nombresDisponibles(e.entradas), segundos: nombresDisponibles(e.segundos)
      },
      extras: { precio: x.precio, incluye: x.incluye || '', platos: nombresDisponibles(x.platos) }
    };
  }

  // ---------------------------------------------------------------- texto
  function fuente(peso, px, familia) { return peso + ' ' + Math.round(px) + 'px ' + familia; }

  // Salto de línea por ancho usando measureText
  function partirLineas(texto, maxAncho) {
    var palabras = String(texto).split(/\s+/);
    var lineas = [];
    var actual = '';
    palabras.forEach(function (p) {
      var prueba = actual ? actual + ' ' + p : p;
      if (ctx.measureText(prueba).width <= maxAncho || !actual) {
        actual = prueba;
      } else {
        lineas.push(actual);
        actual = p;
      }
    });
    if (actual) lineas.push(actual);
    return lineas;
  }

  // Reduce el tamaño hasta que el texto de una línea quepa en el ancho
  function tamanoAjustado(texto, peso, familia, tamano, maxAncho) {
    var t = tamano;
    ctx.font = fuente(peso, t, familia);
    while (t > 12 && ctx.measureText(texto).width > maxAncho) {
      t -= 2;
      ctx.font = fuente(peso, t, familia);
    }
    return t;
  }

  function precioTexto(p) {
    var n = Number(p);
    return 'S/' + (isFinite(n) ? (n % 1 === 0 ? String(n) : n.toFixed(2)) : String(p));
  }

  // ---------------------------------------------------------------- dibujo
  function etiqueta(texto, x, y, color, colorTexto, angulo, k, dibujar) {
    var size = 64 * k;
    ctx.font = fuente('400', size, FUENTE_TITULO);
    var tw = ctx.measureText(texto).width;
    var w = tw + 56 * k, h = size + 36 * k;
    if (dibujar) {
      ctx.save();
      ctx.translate(x, y); // x, y = centro de la etiqueta
      ctx.rotate(angulo * Math.PI / 180);
      ctx.fillStyle = color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = colorTexto;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillText(texto, 0, 3 * k);
      ctx.restore();
    }
    // ancho aproximado ocupado por la etiqueta rotada
    var rad = Math.abs(angulo * Math.PI / 180);
    return { w: w * Math.cos(rad) + h * Math.sin(rad), h: h * Math.cos(rad) + w * Math.sin(rad) };
  }

  function lista(items, x, y, ancho, size, dibujar) {
    var inter = size * 0.32, lh = size * 1.22, sangria = size * 0.9;
    ctx.font = fuente('400', size, FUENTE_TEXTO);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    items.forEach(function (it) {
      var lineas = partirLineas(it, ancho - sangria);
      if (dibujar) {
        ctx.fillStyle = COLOR.chicha;
        ctx.fillRect(x, y + lh * 0.52 - size * 0.12, size * 0.26, size * 0.26);
        ctx.fillStyle = COLOR.tiza;
      }
      lineas.forEach(function (ln, i) {
        if (dibujar) ctx.fillText(ln, x + sangria, y + lh * (i + 0.8));
      });
      y += lh * lineas.length + inter;
    });
    return y;
  }

  function lineaDiscontinua(x1, x2, y) {
    ctx.save();
    ctx.strokeStyle = COLOR.tizaSuave;
    ctx.lineWidth = 4;
    ctx.setLineDash([22, 16]);
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.restore();
  }

  function bloque(y, x0, ancho, k, menu, dibujar) {
    var gap = 56 * k;
    var tamItem = 40 * k;
    // --- Menú Ejecutivo
    var e = menu.ejecutivo;
    var tTit = 60 * k;
    var etE = etiqueta(precioTexto(e.precio), 0, 0, COLOR.chicha, '#1E1E1E', -4, k, false);
    ctx.font = fuente('400', tTit, FUENTE_TITULO);
    var tituloMax = ancho - etE.w - 24;
    tTit = tamanoAjustado('Menú Ejecutivo', '400', FUENTE_TITULO, tTit, tituloMax);
    var filaH = Math.max(tTit * 1.2, etE.h);
    if (dibujar) {
      ctx.fillStyle = COLOR.tiza;
      ctx.font = fuente('400', tTit, FUENTE_TITULO);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText('Menú Ejecutivo', x0, y + filaH / 2);
      etiqueta(precioTexto(e.precio), x0 + ancho - etE.w / 2, y + filaH / 2, COLOR.chicha, '#1E1E1E', -4, k, true);
    }
    y += filaH + 8 * k;
    if (e.incluye) {
      var sInc = 34 * k;
      ctx.font = fuente('700', sInc, FUENTE_TEXTO);
      var lineasInc = partirLineas(e.incluye, ancho);
      lineasInc.forEach(function (ln) {
        if (dibujar) { ctx.fillStyle = COLOR.chicha; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillText(ln, x0, y + sInc); }
        y += sInc * 1.25;
      });
      y += 10 * k;
    }
    var colW = (ancho - gap) / 2;
    var sCab = 34 * k;
    if (dibujar) {
      ctx.font = fuente('700', sCab, FUENTE_TEXTO);
      ctx.fillStyle = COLOR.tizaSuave;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('Entradas', x0, y + sCab);
      ctx.fillText('Segundos', x0 + colW + gap, y + sCab);
    }
    y += sCab * 1.5;
    var yA = lista(e.entradas, x0, y, colW, tamItem, dibujar);
    var yB = lista(e.segundos, x0 + colW + gap, y, colW, tamItem, dibujar);
    y = Math.max(yA, yB) + 14 * k;

    // Sin platos extras disponibles no se dibuja esa parte
    if (!menu.extras.platos.length) return y;

    // --- separador
    y += 18 * k;
    if (dibujar) lineaDiscontinua(x0, x0 + ancho, y);
    y += 36 * k;

    // --- Platos Extras
    var x = menu.extras;
    var etX = etiqueta(precioTexto(x.precio), 0, 0, COLOR.fucsia, '#FFFFFF', 3, k, false);
    var tTit2 = tamanoAjustado('Platos Extras', '400', FUENTE_TITULO, 60 * k, ancho - etX.w - 24);
    var filaH2 = Math.max(tTit2 * 1.2, etX.h);
    if (dibujar) {
      ctx.fillStyle = COLOR.tiza;
      ctx.font = fuente('400', tTit2, FUENTE_TITULO);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText('Platos Extras', x0, y + filaH2 / 2);
      etiqueta(precioTexto(x.precio), x0 + ancho - etX.w / 2, y + filaH2 / 2, COLOR.fucsia, '#FFFFFF', 3, k, true);
    }
    y += filaH2 + 8 * k;
    if (x.incluye) {
      var sInc2 = 34 * k;
      ctx.font = fuente('700', sInc2, FUENTE_TEXTO);
      partirLineas(x.incluye, ancho).forEach(function (ln) {
        if (dibujar) { ctx.fillStyle = COLOR.chicha; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillText(ln, x0, y + sInc2); }
        y += sInc2 * 1.25;
      });
      y += 10 * k;
    }
    y += 6 * k;
    if (x.platos.length > 5) {
      var mitad = Math.ceil(x.platos.length / 2);
      var a = lista(x.platos.slice(0, mitad), x0, y, colW, tamItem, dibujar);
      var b = lista(x.platos.slice(mitad), x0 + colW + gap, y, colW, tamItem, dibujar);
      y = Math.max(a, b);
    } else {
      y = lista(x.platos, x0, y, ancho, tamItem, dibujar);
    }
    return y;
  }

  function dibujarMenu(clave) {
    var f = FORMATOS[clave];
    var W = f.w, H = f.h;
    var menu = leerMenu();
    canvas.width = W;
    canvas.height = H;

    // Marco de madera y pizarra
    var marco = 44;
    ctx.fillStyle = COLOR.madera;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = COLOR.maderaOscura;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.fillStyle = COLOR.pizarra;
    ctx.fillRect(marco, marco, W - marco * 2, H - marco * 2);
    ctx.strokeStyle = COLOR.maderaOscura;
    ctx.lineWidth = 6;
    ctx.strokeRect(marco, marco, W - marco * 2, H - marco * 2);

    var pad = 64;
    var x0 = marco + pad;
    var ancho = W - (marco + pad) * 2;
    var top = marco + 56;

    // Cabecera: nombre del restaurante
    var nombre = String(datos.nombre || '');
    var sNom = tamanoAjustado(nombre, '400', FUENTE_TITULO, clave === 'historia' ? 104 : 92, ancho);
    ctx.font = fuente('400', sNom, FUENTE_TITULO);
    ctx.fillStyle = COLOR.tiza;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    var yNom = top + sNom * 0.9;
    ctx.fillText(nombre, W / 2, yNom);

    // Fecha
    var sFecha = 40;
    ctx.font = fuente('700', sFecha, FUENTE_TEXTO);
    var textoFecha = 'Menú de hoy, ' + datos.fechaTexto;
    var lineasFecha = partirLineas(textoFecha, ancho);
    var yF = yNom + 28;
    ctx.fillStyle = COLOR.chicha;
    lineasFecha.forEach(function (ln) {
      yF += sFecha * 1.2;
      ctx.fillText(ln, W / 2, yF - 8);
    });
    var inicio = yF + 40;

    // Franja inferior: WhatsApp y dirección
    var altoFranja = clave === 'historia' ? 210 : 190;
    var franjaTop = H - marco - altoFranja;
    ctx.fillStyle = COLOR.tiza;
    ctx.fillRect(marco, franjaTop, W - marco * 2, altoFranja);
    var textoWa = 'Pide por WhatsApp ' + datos.whatsapp;
    var sWa = tamanoAjustado(textoWa, '400', FUENTE_TITULO, 52, ancho);
    ctx.fillStyle = COLOR.pizarra;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = fuente('400', sWa, FUENTE_TITULO);
    var yWa = franjaTop + altoFranja * 0.42 + sWa * 0.35;
    ctx.fillText(textoWa, W / 2, yWa);
    var sDir = tamanoAjustado(String(datos.direccion || ''), '700', FUENTE_TEXTO, 34, ancho);
    ctx.font = fuente('700', sDir, FUENTE_TEXTO);
    ctx.fillStyle = '#1E1E1E';
    ctx.fillText(String(datos.direccion || ''), W / 2, yWa + sDir * 1.7);

    // Contenido: reducir tamaño progresivamente hasta que quepa
    var limite = franjaTop - 40;
    var k = clave === 'historia' ? 1.12 : 1;
    var usado;
    for (;;) {
      usado = bloque(inicio, x0, ancho, k, menu, false);
      if (usado <= limite || k <= 0.35) break;
      k -= 0.03;
    }
    // Centrar verticalmente el contenido en el espacio libre
    var libre = limite - usado;
    var desplaza = libre > 0 ? Math.min(libre / 2, 60) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(marco, inicio - 20, W - marco * 2, franjaTop - inicio + 20);
    ctx.clip();
    bloque(inicio + desplaza, x0, ancho, k, menu, true);
    ctx.restore();

    canvas.setAttribute('aria-label', resumen(menu));
  }

  function resumen(menu) {
    var e = menu.ejecutivo, x = menu.extras;
    return 'Menú de hoy, ' + datos.fechaTexto + ', en ' + datos.nombre + '. ' +
      'Menú Ejecutivo ' + precioTexto(e.precio) + '. Entradas: ' + e.entradas.join(', ') +
      '. Segundos: ' + e.segundos.join(', ') + '. ' +
      (x.platos.length ? 'Platos Extras ' + precioTexto(x.precio) + ': ' + x.platos.join(', ') + '. ' : '') +
      'Pide por WhatsApp ' + datos.whatsapp + '. ' + datos.direccion + '.';
  }

  // ---------------------------------------------------------------- fuentes
  function cargarFuentes() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var cargas = Promise.all([
      document.fonts.load('48px Bungee'),
      document.fonts.load('400 32px "Atkinson Hyperlegible"'),
      document.fonts.load('700 32px "Atkinson Hyperlegible"')
    ]).catch(function () {});
    var limite = new Promise(function (r) { setTimeout(r, 4000); });
    return Promise.race([cargas, limite]);
  }

  // ---------------------------------------------------------------- acciones
  function formatoActual() {
    var sel = document.querySelector('input[name="formato"]:checked');
    return sel && FORMATOS[sel.value] ? sel.value : 'historia';
  }
  function nombreArchivo() { return 'menu-' + datos.fechaIso + '.png'; }
  function aviso(t) { estado.textContent = t || ''; }

  function aBlob() {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('sin imagen')); }, 'image/png');
    });
  }

  var textoDescargar = btnDescargar.textContent;
  var temporizador = null;
  function confirmarDescarga() {
    clearTimeout(temporizador);
    btnDescargar.textContent = '';
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    var tr = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tr.setAttribute('d', 'M5 13l4 4L19 7'); tr.setAttribute('fill', 'none'); tr.setAttribute('stroke', 'currentColor');
    tr.setAttribute('stroke-width', '3'); tr.setAttribute('stroke-linecap', 'round'); tr.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(tr);
    btnDescargar.appendChild(svg);
    btnDescargar.appendChild(document.createTextNode('Imagen descargada'));
    btnDescargar.classList.add('hecho');
    temporizador = setTimeout(function () {
      btnDescargar.textContent = textoDescargar;
      btnDescargar.classList.remove('hecho');
    }, 2000);
  }

  btnDescargar.addEventListener('click', function () {
    aBlob().then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = nombreArchivo();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      aviso('Imagen descargada: ' + nombreArchivo());
      confirmarDescarga();
    }).catch(function () { aviso('No se pudo crear la imagen. Intenta de nuevo.'); });
  });

  function puedeCompartirArchivos() {
    try {
      if (!navigator.share || !navigator.canShare || typeof File === 'undefined') return false;
      return navigator.canShare({ files: [new File([''], 'menu.png', { type: 'image/png' })] });
    } catch (e) { return false; }
  }

  if (puedeCompartirArchivos()) {
    btnCompartir.hidden = false;
    btnCompartir.addEventListener('click', function () {
      aBlob().then(function (blob) {
        var archivo = new File([blob], nombreArchivo(), { type: 'image/png' });
        return navigator.share({ files: [archivo], title: 'Menú de hoy, ' + datos.nombre });
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        aviso('No se pudo compartir. Usa Descargar imagen.');
      });
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('input[name="formato"]'), function (r) {
    r.addEventListener('change', function () {
      aviso('');
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { dibujarMenu(formatoActual()); return; }
      canvas.classList.add('saliendo');
      setTimeout(function () {
        dibujarMenu(formatoActual());
        requestAnimationFrame(function () { canvas.classList.remove('saliendo'); });
      }, 140);
    });
  });

  // Dibuja ya con fuentes del sistema y vuelve a dibujar cuando carguen las web
  dibujarMenu(formatoActual());
  cargarFuentes().then(function () { dibujarMenu(formatoActual()); });
})();
