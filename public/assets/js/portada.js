// portada.js - movimiento de la portada. Todo responde a una acción del usuario.
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var DUR = function (n) { return reduce.matches ? 0 : n; };
  var EASE_IN = 'cubic-bezier(0.2,0,0,1)';
  var EASE_OUT = 'cubic-bezier(0.4,0,1,1)';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  // ---------- Plegables (carta, horario, menú móvil)
  function fijar(btn, abierto) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;
    btn.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    panel.setAttribute('data-abierto', abierto ? 'true' : 'false');
    var bloque = btn.closest('.horario-bloque');
    if (bloque) bloque.classList.toggle('abierto', abierto);
  }
  function conmutar(btn) { fijar(btn, btn.getAttribute('aria-expanded') !== 'true'); }
  $$('.plegador, .plegador-btn, .nav-toggle').forEach(function (b) {
    b.addEventListener('click', function () { conmutar(b); });
  });

  // Horario: en móvil arranca plegado (sin animar la primera vez)
  var hBtn = $('#horario-btn'), hPanel = $('#horario-panel');
  if (hBtn && hPanel) {
    var movil = !window.matchMedia('(min-width: 992px)').matches;
    hPanel.classList.add('sin-mov');
    fijar(hBtn, !movil);
    hPanel.classList.add('lista');
    void hPanel.offsetWidth;
    requestAnimationFrame(function () { hPanel.classList.remove('sin-mov'); });
  }
  $$('a[href$="#horario"]').forEach(function (a) {
    a.addEventListener('click', function () { if (hBtn && hBtn.getAttribute('aria-expanded') !== 'true') fijar(hBtn, true); });
  });

  // ---------- Menú móvil
  var navBtn = $('.nav-toggle');
  function cerrarNav() { if (navBtn && navBtn.getAttribute('aria-expanded') === 'true') fijar(navBtn, false); }
  $$('.nav-movil-lista a').forEach(function (a) { a.addEventListener('click', cerrarNav); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && navBtn && navBtn.getAttribute('aria-expanded') === 'true') { cerrarNav(); navBtn.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (navBtn && !e.target.closest('.barra-sup')) cerrarNav();
  });

  // ---------- Sección activa + subrayado deslizante
  var ids = ['menu', 'carta', 'ubicacion', 'horario'];
  var secciones = ids.map(function (i) { return document.getElementById(i); }).filter(Boolean);
  var lista = $('#enlaces');
  var linea = null;
  if (lista) {
    linea = document.createElement('li');
    linea.className = 'enlaces-linea';
    linea.setAttribute('aria-hidden', 'true');
    lista.appendChild(linea);
  }
  var activa = null, primera = true;
  function enlacesDe(id) { return $$('a[href$="#' + id + '"]'); }
  function marcar(id) {
    if (id === activa) return;
    activa = id;
    $$('.enlaces a, .nav-movil-lista a').forEach(function (a) { a.removeAttribute('aria-current'); });
    if (id) enlacesDe(id).forEach(function (a) { a.setAttribute('aria-current', 'true'); });
    ubicarLinea();
  }
  function ubicarLinea() {
    if (!linea) return;
    var a = activa && $('.enlaces a[href$="#' + activa + '"]');
    if (!a || !a.offsetWidth) { linea.classList.remove('ver'); return; }
    linea.style.transform = 'translateX(' + a.offsetLeft + 'px) scaleX(' + (a.offsetWidth / 100) + ')';
    linea.classList.add('ver');
    if (primera) { primera = false; void linea.offsetWidth; requestAnimationFrame(function () { linea.classList.add('lista'); }); }
  }
  window.addEventListener('resize', function () { if (linea) { linea.classList.remove('lista'); primera = true; ubicarLinea(); } });
  if ('IntersectionObserver' in window && secciones.length) {
    var visibles = {};
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) { visibles[en.target.id] = en.isIntersecting; });
      var primero = ids.filter(function (i) { return visibles[i]; })[0];
      marcar(primero || null);
    }, { rootMargin: '-90px 0px -55% 0px' });
    secciones.forEach(function (s) { io.observe(s); });
  }

  // ---------- Barra inferior y botón flotante: aparecen tras pasar el hero
  var barra = $('.barra-movil'), flot = $('.wa-flotante');
  var hero = $('.botones-portada'), info = $('.portada-info');
  var ticking = false;
  function pasoHero() {
    ticking = false;
    var ref = hero && hero.offsetParent !== null ? hero : info;
    if (!ref) return;
    var visible = ref.getBoundingClientRect().bottom < 60;
    if (barra) barra.classList.toggle('visible', visible);
    if (flot) flot.classList.toggle('visible', visible);
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(pasoHero); } }, { passive: true });
  window.addEventListener('resize', pasoHero);
  pasoHero();

  // ---------- WhatsApp de la pizarra: el ícono "envía"
  $$('.pizarra .btn-wa').forEach(function (b) {
    b.addEventListener('click', function () {
      b.classList.add('enviando');
      setTimeout(function () { b.classList.remove('enviando'); }, 320);
    });
  });

  // ---------- Galería: visor con FLIP
  var tira = $('.tira');
  var visor = null, idx = 0, ocultaThumb = null, previoFoco = null, ocupado = false, tx = null;
  function fotos() {
    return $$('.tira-abrir', tira).filter(function (b) { var im = $('img', b); return im && im.complete && im.naturalWidth > 0; });
  }
  function rectDe(img) { return img.getBoundingClientRect(); }
  function transformDesde(first, last) {
    var s = first.width / last.width;
    var dx = (first.left + first.width / 2) - (last.left + last.width / 2);
    var dy = (first.top + first.height / 2) - (last.top + last.height / 2);
    return 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')';
  }
  function ocultar(btn) {
    if (ocultaThumb) ocultaThumb.style.visibility = '';
    ocultaThumb = btn ? $('img', btn) : null;
    if (ocultaThumb) ocultaThumb.style.visibility = 'hidden';
  }
  function abrir(btn) {
    var lista = fotos(); idx = lista.indexOf(btn);
    var thumb = $('img', btn);
    if (idx < 0 || !thumb || ocupado) return;
    ocupado = true; previoFoco = btn;
    visor = document.createElement('div');
    visor.className = 'visor';
    visor.setAttribute('role', 'dialog');
    visor.setAttribute('aria-modal', 'true');
    visor.setAttribute('aria-label', 'Foto ampliada');
    visor.innerHTML = '<figure class="visor-fig"><img class="visor-img" alt=""><figcaption class="visor-pie"></figcaption></figure>' +
      '<button type="button" class="visor-btn visor-cerrar" aria-label="Cerrar">&times;</button>' +
      (lista.length > 1 ? '<button type="button" class="visor-btn visor-prev" aria-label="Foto anterior">&#8249;</button><button type="button" class="visor-btn visor-sig" aria-label="Foto siguiente">&#8250;</button>' : '');
    var img = $('.visor-img', visor);
    pintar(lista[idx]);
    document.body.appendChild(visor);
    document.documentElement.style.overflow = 'hidden';
    var listo = img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    listo.then(function () {
      var first = rectDe(thumb), last = rectDe(img);
      img.style.transition = 'none';
      img.style.transform = reduce.matches ? 'none' : transformDesde(first, last);
      if (reduce.matches) img.style.opacity = '0';
      void img.offsetWidth;
      ocultar(lista[idx]);
      var d = DUR(260);
      img.style.transition = 'transform ' + d + 'ms ' + EASE_IN + ', opacity 100ms linear';
      img.style.transform = 'none'; img.style.opacity = '1';
      visor.classList.add('activo');
      $('.visor-cerrar', visor).focus();
      setTimeout(function () { ocupado = false; }, d);
    });
    visor.addEventListener('click', function (e) {
      if (e.target.closest('.visor-cerrar')) return cerrar();
      if (e.target.closest('.visor-prev')) return ir(-1);
      if (e.target.closest('.visor-sig')) return ir(1);
      if (!e.target.closest('.visor-img')) cerrar();
    });
    visor.addEventListener('pointerdown', function (e) { tx = e.clientX; });
    visor.addEventListener('pointerup', function (e) {
      if (tx === null) return;
      var dx = e.clientX - tx; tx = null;
      if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1);
    });
    document.addEventListener('keydown', teclas);
  }
  function pintar(btn) {
    var src = $('img', btn);
    var img = $('.visor-img', visor);
    img.src = src.currentSrc || src.src;
    img.alt = src.alt;
    $('.visor-pie', visor).textContent = src.alt;
  }
  function ir(paso) {
    var lista = fotos(); if (lista.length < 2 || ocupado) return;
    ocupado = true;
    idx = (idx + paso + lista.length) % lista.length;
    var img = $('.visor-img', visor);
    img.style.transition = 'opacity ' + DUR(140) + 'ms ' + EASE_OUT;
    img.style.opacity = '0';
    setTimeout(function () {
      pintar(lista[idx]);
      ocultar(lista[idx]);
      var listo = img.decode ? img.decode().catch(function () {}) : Promise.resolve();
      listo.then(function () {
        img.style.transition = 'opacity ' + DUR(200) + 'ms ' + EASE_IN;
        img.style.opacity = '1';
        ocupado = false;
      });
    }, DUR(140));
  }
  function cerrar() {
    if (!visor || visor.classList.contains('cerrando')) return;
    var lista = fotos();
    var btn = lista[idx] || previoFoco;
    var thumb = $('img', btn);
    var img = $('.visor-img', visor);
    document.removeEventListener('keydown', teclas);
    var d = DUR(180);
    visor.classList.add('cerrando');
    if (thumb) {
      if (thumb.style.visibility === 'hidden') thumb.style.visibility = '';
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      var first = rectDe(thumb), last = rectDe(img);
      thumb.style.visibility = 'hidden';
      img.style.transition = 'transform ' + d + 'ms ' + EASE_OUT + ', opacity ' + d + 'ms ' + EASE_OUT;
      if (reduce.matches) img.style.opacity = '0'; else img.style.transform = transformDesde(first, last);
    } else { img.style.transition = 'opacity ' + d + 'ms linear'; img.style.opacity = '0'; }
    visor.classList.remove('activo');
    var v = visor;
    setTimeout(function () {
      v.remove(); visor = null; ocupado = false;
      ocultar(null);
      if (thumb) thumb.style.visibility = '';
      document.documentElement.style.overflow = '';
      if (btn) btn.focus();
    }, d + 20);
  }
  function teclas(e) {
    if (!visor) return;
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
    else if (e.key === 'ArrowRight') ir(1);
    else if (e.key === 'ArrowLeft') ir(-1);
    else if (e.key === 'Tab') {
      var f = $$('button', visor);
      var primero = f[0], ultimo = f[f.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
      else if (!visor.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
    }
  }
  if (tira) {
    tira.addEventListener('click', function (e) {
      var b = e.target.closest('.tira-abrir');
      if (b) abrir(b);
    });
  }
})();
