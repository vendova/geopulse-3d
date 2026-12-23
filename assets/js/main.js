/* ==========================================================================
   Main — boot, chrome, plates grid, series, modal, globe wiring.
   ========================================================================== */
(function () {
  'use strict';

  var G = window.GEOPULSE || { plates: [], series: [], process: [], ticker: [], specs: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var fmtLat = function (v) { return Math.abs(v).toFixed(4) + '° ' + (v >= 0 ? 'N' : 'S'); };
  var fmtLon = function (v) { return Math.abs(v).toFixed(4) + '° ' + (v >= 0 ? 'E' : 'W'); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };

  /* ---------------------------------------------------------------- loader */
  var loader = $('#loader'), bar = $('#loaderBar'), pctEl = $('#loaderPct'), statusEl = $('#loaderStatus');
  var progress = 0, loaded = false, dismissed = false;

  function tickLoader() {
    if (dismissed) return;
    progress = Math.min(loaded ? 100 : 92, progress + Math.random() * 11 + 4);
    if (bar) bar.style.transform = 'scaleX(' + (progress / 100) + ')';
    if (pctEl) pctEl.textContent = String(Math.round(progress)).padStart(3, '0');
    if (statusEl) statusEl.textContent = progress < 40 ? 'Compiling atlas' : progress < 80 ? 'Sampling land nodes' : 'Projecting orthographic';
    if (progress >= 100) { dismiss(); return; }
    setTimeout(tickLoader, 110 + Math.random() * 120);
  }
  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    progress = 100;
    if (bar) bar.style.transform = 'scaleX(1)';
    if (pctEl) pctEl.textContent = '100';
    setTimeout(function () {
      loader.classList.add('is-done');
      document.body.classList.add('is-ready');
      setTimeout(function () { loader.style.display = 'none'; }, 800);
    }, 180);
  }
  setTimeout(tickLoader, 120);
  loader.addEventListener('click', dismiss);
  setTimeout(dismiss, reduced ? 200 : 3400);

  /* ----------------------------------------------------------------- cursor */
  var cursor = $('#cursor');
  if (cursor && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced) {
    var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    var tx = cx, ty = cy, rx = cx, ry = cy;
    window.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; }, { passive: true });
    window.addEventListener('pointerdown', function () { cursor.classList.add('is-down'); });
    window.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); });
    (function follow() {
      rx += (tx - rx) * 0.18; ry += (ty - ry) * 0.18;
      cx += (tx - cx) * 0.55; cy += (ty - cy) * 0.55;
      cursor.children[0].style.transform = 'translate(' + rx + 'px,' + ry + 'px)';
      cursor.children[1].style.transform = 'translate(' + cx + 'px,' + cy + 'px)';
      cursor.children[2].style.transform = 'translate(' + rx + 'px,' + ry + 'px)';
      requestAnimationFrame(follow);
    })();
  }

  /* --------------------------------------------------------------- chrome */
  var nav = $('#nav'), progressFill = $('#progressFill');
  var lightSections = ['manifesto', 'plates', 'process'];
  var navLinks = $$('[data-navlink]');
  var railLinks = $$('[data-rail]');
  var linkMap = navLinks.map(function (a) {
    return { link: a, el: document.getElementById(a.dataset.navlink) };
  }).filter(function (o) { return o.el; });
  var railTargets = railLinks.map(function (a) {
    return { link: a, el: document.getElementById(a.dataset.rail) };
  }).filter(function (o) { return o.el; });

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY || document.documentElement.scrollTop;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (progressFill) progressFill.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
      if (nav) nav.classList.toggle('is-stuck', y > 40);

      var probe = 48, themeLight = false, activeId = null;
      ['manifesto', 'plates', 'process', 'series', 'signal'].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        var r = el.getBoundingClientRect();
        if (r.top <= probe && r.bottom > probe) {
          if (lightSections.indexOf(id) !== -1) themeLight = true;
          activeId = id;
        }
      });
      if (nav) nav.classList.toggle('nav--light', themeLight);
      document.body.classList.toggle('is-light', themeLight);

      linkMap.forEach(function (o) {
        var on = o.el.id === activeId || (o.el.id === 'hero' && y < 320);
        o.link.classList.toggle('is-active', !!on);
      });
      railTargets.forEach(function (o) {
        o.link.classList.toggle('is-active', o.el.id === activeId);
      });
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // mobile menu
  var menuBtn = $('#menuBtn'), menu = $('#menu');
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
    if (menu) menu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('is-locked', open);
  }
  if (menuBtn) menuBtn.addEventListener('click', function () {
    setMenu(!document.body.classList.contains('menu-open'));
  });
  $$('#menu a').forEach(function (a) {
    a.addEventListener('click', function () { setMenu(false); });
  });

  // magnetic buttons
  if (!reduced && window.matchMedia('(hover: hover)').matches) {
    $$('.btn').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        btn.style.transform = 'translate(' + (dx * 5).toFixed(2) + 'px,' + (dy * 4).toFixed(2) + 'px)';
      });
      btn.addEventListener('pointerleave', function () { btn.style.transform = ''; });
    });
  }

  /* ----------------------------------------------------------------- clock */
  var utcFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  function clock() {
    var utc = utcFormat.format(new Date());
    $$('[data-utc]').forEach(function (el, i) {
      el.textContent = i === 0 ? utc : utc + ' UTC';
    });
  }
  clock(); setInterval(clock, 1000);

  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getUTCFullYear());

  /* --------------------------------------------------------------- ticker */
  var ticker = $('#ticker');
  if (ticker && G.ticker.length) {
    var items = G.ticker.map(function (t) { return '<span>' + t + '</span>'; }).join('');
    ticker.innerHTML =
      '<div class="ticker__row">' + items + items + items + items + '</div>' +
      '<div class="ticker__row ticker__row--rev">' + items + items + items + items + '</div>';
  }

  /* ---------------------------------------------------------------- plates */
  var grid = $('#platesGrid');
  var classes = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
  var artRegistry = [];

  function plateArtOpts(p) {
    return {
      kind: p.kind,
      seed: p.title.length * 37 + p.id.charCodeAt(0) * 13,
      tone: p.kind === 'strata' ? 'bone' : (p.id === 'cape' ? 'ember' : 'signal'),
      lat: p.lat,
      lon: p.lon,
      zoom: p.zoom,
      idx: p.id.slice(0, 2).toUpperCase(),
      azimuth: p.lat > 0 ? 'A—A′' : 'B—B′',
      count: p.id === 'kowloon' ? '11,000' : '2,400'
    };
  }

  if (grid) {
    var html = G.plates.map(function (p, i) {
      return '<button class="plate plate--' + classes[i] + '" data-plate="' + p.id + '" data-cursor="view" data-cursor-label="Open plate">' +
        '<span class="plate__frame">' +
        '<canvas data-art="' + p.id + '" aria-hidden="true"></canvas>' +
        '<span class="plate__tag">Open plate ↗</span>' +
        '</span>' +
        '<span class="plate__meta">' +
        '<span class="plate__num">' + pad(i + 1) + '</span>' +
        '<span class="plate__title">' + p.title + '</span>' +
        '<span class="plate__where">' + p.place.split(' · ')[0] + '</span>' +
        '</span>' +
        '<span class="plate__coord"><span>' + fmtLat(p.lat) + '</span><span>' + fmtLon(p.lon) + '</span><span>' + p.format + '</span></span>' +
        '</button>';
    }).join('');
    grid.insertAdjacentHTML('afterbegin', html);

    $$('.plate', grid).forEach(function (btn) {
      var p = G.plates.filter(function (q) { return q.id === btn.dataset.plate; })[0];
      var canvas = $('canvas', btn);
      artRegistry.push({ canvas: canvas, opts: plateArtOpts(p), el: btn });
      btn.addEventListener('click', function () { openPlate(p.id); });
    });
  }

  /* --------------------------------------------------------------- process */
  var steps = $('#processSteps');
  if (steps) {
    steps.innerHTML = G.process.map(function (s, i) {
      return '<div class="step" data-reveal style="--d:' + (i * 90) + 'ms">' +
        '<div class="step__n">' + s.n + '</div>' +
        '<div><h3 class="step__title">' + s.title + '</h3>' +
        '<p class="step__body">' + s.body + '</p>' +
        '<div class="step__art"><canvas data-proc="' + s.art + '" aria-hidden="true"></canvas></div></div>' +
        '</div>';
    }).join('');
  }

  /* ----------------------------------------------------------------- specs */
  var specsList = $('#specsList');
  if (specsList && G.specs) {
    specsList.innerHTML = G.specs.map(function (row) {
      return '<div class="specs__row"><dt>' + row[0] + '</dt><dd>' + row[1] + '</dd></div>';
    }).join('');
  }

  /* ---------------------------------------------------------------- series */
  var track = $('#seriesTrack');
  var seriesArt = [];
  if (track) {
    track.innerHTML = G.series.map(function (s, i) {
      var count = G.plates.filter(function (p) { return p.series === s.title; }).length;
      return '<button class="series__card" data-series-plate="' + s.plate + '" data-cursor="view" data-cursor-label="Open plate">' +
        '<canvas data-series-art="' + i + '" data-aspect="16:10" aria-hidden="true"></canvas>' +
        '<span><span class="label" style="color:var(--signal)">Series ' + pad(i + 1) + '</span>' +
        '<h3 style="margin-top:.55rem">' + s.title + '</h3>' +
        '<p style="margin-top:.5rem">' + s.blurb + '</p></span>' +
        '<span class="row"><span>Plates in series</span><b>' + pad(count) + '</b></span>' +
        '</button>';
    }).join('');

    $$('.series__card', track).forEach(function (card) {
      var p = G.plates.filter(function (q) { return q.id === card.dataset.seriesPlate; })[0];
      var canvas = $('canvas', card);
      var opts = plateArtOpts(p);
      opts.aspect = '16:10';
      seriesArt.push({ canvas: canvas, opts: opts });
      card.addEventListener('click', function (e) {
        if (track.dataset.dragged === '1') return;
        openPlate(p.id);
      });
    });

    var prev = $('#seriesPrev'), next = $('#seriesNext');
    var scrollBy = function (dir) {
      var card = $('.series__card', track);
      var step = card ? card.getBoundingClientRect().width + 20 : 340;
      track.scrollBy({ left: dir * step, behavior: reduced ? 'auto' : 'smooth' });
    };
    if (prev) prev.addEventListener('click', function () { scrollBy(-1); });
    if (next) next.addEventListener('click', function () { scrollBy(1); });

    // drag to scroll
    var down = false, startX = 0, startLeft = 0, moved = 0;
    track.addEventListener('pointerdown', function (e) {
      down = true; moved = 0; startX = e.clientX; startLeft = track.scrollLeft;
      track.classList.add('is-dragging');
      track.dataset.dragged = '0';
    });
    track.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      moved = Math.abs(dx);
      if (moved > 6) { track.dataset.dragged = '1'; track.scrollLeft = startLeft - dx; }
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
      track.addEventListener(ev, function () {
        if (!down) return;
        down = false;
        track.classList.remove('is-dragging');
        setTimeout(function () { track.dataset.dragged = '0'; }, 60);
      });
    });
  }

  /* ------------------------------------------------------------ art render */
  function renderAll(list) {
    list.forEach(function (item) {
      if (!item.canvas.getBoundingClientRect().width) return;
      item.canvas.dataset.aspect = item.opts.aspect || '4:3';
      window.Plates.render(item.canvas, item.opts);
    });
  }

  var artObserver = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      if (el.dataset.art) {
        var item = artRegistry.filter(function (a) { return a.canvas === el; })[0];
        if (item && !item.done) { item.done = true; window.Plates.render(el, item.opts); }
      }
      if (el.dataset.seriesArt !== undefined) {
        var item2 = seriesArt[Number(el.dataset.seriesArt)];
        if (item2) window.Plates.render(el, item2.opts);
      }
      if (el.dataset.proc) {
        window.Plates.renderProcess(el, el.dataset.proc);
        el.__visible = true;
      }
      artObserver.unobserve(el);
    });
  }, { rootMargin: '260px' }) : null;

  function observeArt() {
    $$('canvas[data-art], canvas[data-series-art], canvas[data-proc]').forEach(function (c) {
      if (artObserver) artObserver.observe(c);
      else {
        if (c.dataset.art) {
          var item = artRegistry.filter(function (a) { return a.canvas === c; })[0];
          if (item) window.Plates.render(c, item.opts);
        } else if (c.dataset.proc) window.Plates.renderProcess(c, c.dataset.proc);
      }
    });
  }

  /* ---------------------------------------------------------------- reveal */
  if ('IntersectionObserver' in window) {
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); revealObs.unobserve(e.target); }
      });
    }, { rootMargin: '-8% 0px -8% 0px', threshold: 0.06 });
    $$('[data-reveal]').forEach(function (el) { revealObs.observe(el); });
  } else {
    $$('[data-reveal]').forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------------------------------------------------------------- modal */
  var modal = $('#modal');
  var modalCanvas = $('#modalCanvas');
  var lastFocus = null, currentId = null;

  var els = {
    series: $('#modalSeries'), format: $('#modalFormat'), title: $('#modalTitle'),
    place: $('#modalPlace'), lat: $('#modalLat'), lon: $('#modalLon'),
    caption: $('#modalCaption'), link: $('#modalLink'), panel: $('.modal__panel', modal)
  };

  function plateIndex(id) {
    for (var i = 0; i < G.plates.length; i++) if (G.plates[i].id === id) return i;
    return -1;
  }

  function openPlate(id) {
    var i = plateIndex(id);
    if (i < 0) return;
    var p = G.plates[i];
    currentId = id;
    lastFocus = document.activeElement;
    els.series.textContent = p.series;
    els.format.textContent = p.format;
    els.title.textContent = p.title;
    els.place.textContent = p.place;
    els.lat.textContent = fmtLat(p.lat);
    els.lon.textContent = fmtLon(p.lon);
    els.caption.textContent = p.caption;
    els.link.href = G.profile;
    var countEl = $('#modalCount');
    if (countEl) countEl.textContent = 'Plate ' + String(i + 1).padStart(2, '0') + ' / ' + String(G.plates.length).padStart(2, '0');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');

    var opts = plateArtOpts(p);
    opts.aspect = '4:3';
    requestAnimationFrame(function () {
      window.Plates.render(modalCanvas, opts);
    });

    if (globe) globe.focus(p.lat, p.lon);
    try { history.replaceState(null, '', '#plate/' + id); } catch (err) {}
    var closeBtn = $('.modal__close', modal);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closePlate() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
    currentId = null;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (err) {}
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function stepPlate(dir) {
    if (!currentId) return;
    var i = plateIndex(currentId);
    var n = G.plates.length;
    openPlate(G.plates[(i + dir + n) % n].id);
  }

  $$('[data-modal-close]', modal).forEach(function (b) { b.addEventListener('click', closePlate); });
  $('#modalPrev').addEventListener('click', function () { stepPlate(-1); });
  $('#modalNext').addEventListener('click', function () { stepPlate(1); });

  document.addEventListener('keydown', function (e) {
    if (modal.classList.contains('is-open')) {
      if (e.key === 'Escape') closePlate();
      if (e.key === 'ArrowRight') stepPlate(1);
      if (e.key === 'ArrowLeft') stepPlate(-1);
      if (e.key === 'Tab') {
        var f = $$('button, a[href]', modal).filter(function (el) { return el.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    } else if (e.key === 'Escape' && document.body.classList.contains('menu-open')) {
      setMenu(false);
    }
  });

  /* --------------------------------------------------------- motion toggle */
  var motionBtn = $('#motionToggle');
  var paused = false;
  function setPaused(next) {
    paused = next;
    document.body.classList.toggle('is-paused', paused);
    if (motionBtn) motionBtn.textContent = paused ? 'Resume motion' : 'Pause motion';
    if (globe) globe.setPaused(paused);
    window.Plates.setPaused(paused);
  }
  if (motionBtn) {
    if (reduced) { motionBtn.textContent = 'Resume motion'; document.body.classList.add('is-paused'); }
    motionBtn.addEventListener('click', function () { setPaused(!paused); });
  }

  /* ----------------------------------------------------------------- globe */
  var globe = null;
  var holder = $('#globeHolder');
  var latEl = $('[data-lat]'), lonEl = $('[data-lon]'), viewingEl = $('[data-viewing]');

  function initGlobe() {
    if (!holder || !window.GeoGlobe) return;
    try {
      globe = new window.GeoGlobe(holder, {
        onSelect: function (plate) { openPlate(plate.id); },
        onReadout: function (geo) {
          if (!latEl) return;
          if (!geo) { latEl.textContent = '—'; lonEl.textContent = '—'; return; }
          latEl.textContent = fmtLat(geo.lat).replace('° ', '° ');
          lonEl.textContent = fmtLon(geo.lon);
        }
      });
    } catch (err) {
      console.error(err);
      holder.style.display = 'none';
    }
    setInterval(function () {
      if (!globe || !viewingEl) return;
      var lon = ((globe.rotLon % 360) + 540) % 360 - 180;
      viewingEl.textContent = fmtLat(globe.rotLat).replace(/\.\d+/, '') + ' ' + fmtLon(lon).replace(/\.\d+/, '');
    }, 400);
  }

  /* ------------------------------------------------------------ footer map */
  function initFooterMap() {
    var c = $('#footerMap');
    if (c) window.Plates.renderMap(c);
  }

  /* ------------------------------------------------------------------- boot */
  function boot() {
    initGlobe();
    observeArt();
    renderAll(artRegistry.concat(seriesArt));
    initFooterMap();
    if (!reduced) requestAnimationFrame(window.Plates.pulseLoop);
    else window.Plates.setPaused(true);

    var deep = /^#plate\/(.+)$/.exec(location.hash || '');
    if (deep) setTimeout(function () { openPlate(deep[1]); }, 500);
  }

  function start() {
    boot();
    window.addEventListener('load', function () {
      loaded = true;
      setTimeout(function () { renderAll(artRegistry.concat(seriesArt)); }, 300);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        loaded = true;
        renderAll(artRegistry.concat(seriesArt));
        initFooterMap();
      });
    }
  }

  var resizeT;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      renderAll(artRegistry.concat(seriesArt));
      if (modal.classList.contains('is-open') && currentId) {
        var p = G.plates[plateIndex(currentId)];
        if (p) { var o = plateArtOpts(p); o.aspect = '4:3'; window.Plates.render(modalCanvas, o); }
      }
    }, 220);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
