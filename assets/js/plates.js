/* ==========================================================================
   Plates — generative cartographic artwork on canvas.
   Six plate kinds (coast, contour, ridge, strata, blocks) plus process
   diagrams. Deterministic: same seed, same plate, every time.
   ========================================================================== */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  var TONES = {
    signal: { bg: '#080A0D', line: '255,107,44', ink: '239,233,219', accent: '255,107,44' },
    bone:   { bg: '#0A0D11', line: '214,226,231', ink: '239,233,219', accent: '150,214,209' },
    ember:  { bg: '#0A0806', line: '255,138,64', ink: '239,233,219', accent: '255,186,120' }
  };

  /* ---------------------------------------------------------------- random */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(x, y, seed) {
    var h = x * 374761393 + y * 668265263 + seed * 1442695040;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function smooth(t) { return t * t * (3 - 2 * t); }

  function noise2(x, y, seed) {
    var xi = Math.floor(x), yi = Math.floor(y);
    var xf = x - xi, yf = y - yi;
    var a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
    var c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    var u = smooth(xf), v = smooth(yf);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }

  function fbm(x, y, seed, octaves) {
    var v = 0, amp = 0.5, f = 1;
    for (var i = 0; i < (octaves || 4); i++) {
      v += amp * noise2(x * f, y * f, seed + i * 37);
      f *= 2.04; amp *= 0.5;
    }
    return v;
  }

  /* ---------------------------------------------------------------- canvas */
  function prepare(canvas, cssW, cssH) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(cssW), h = Math.round(cssH);
    if (!w || !h) return null;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  function bg(ctx, w, h, tone, seed) {
    ctx.fillStyle = tone.bg;
    ctx.fillRect(0, 0, w, h);
    var g = ctx.createRadialGradient(w * (0.3 + 0.4 * hash2(1, 1, seed)), h * 0.28, 0, w * 0.5, h * 0.6, Math.max(w, h) * 0.85);
    g.addColorStop(0, 'rgba(' + tone.line + ',0.10)');
    g.addColorStop(0.55, 'rgba(' + tone.line + ',0.03)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // corner registration ticks
    ctx.strokeStyle = 'rgba(' + tone.ink + ',0.22)';
    ctx.lineWidth = 1;
    var m = Math.max(8, w * 0.018), t = Math.max(5, w * 0.012);
    [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]].forEach(function (c) {
      ctx.beginPath();
      ctx.moveTo(c[0] + c[2] * t, c[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0], c[1] + c[3] * t);
      ctx.stroke();
    });
  }

  function label(ctx, text, x, y, color, size, align) {
    ctx.save();
    ctx.font = '500 ' + size + 'px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function vignette(ctx, w, h) {
    var g = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  /* --------------------------------------------------------------- geometry */
  function landDots() {
    if (window.__landCache) return window.__landCache;
    var raw = window.GEOPULSE_LAND || '';
    var bin = atob(raw);
    var n = Math.floor(bin.length / 4);
    var arr = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) {
      var o = i * 4;
      var lon = (bin.charCodeAt(o) | (bin.charCodeAt(o + 1) << 8));
      var lat = (bin.charCodeAt(o + 2) | (bin.charCodeAt(o + 3) << 8));
      if (lon > 32767) lon -= 65536;
      if (lat > 32767) lat -= 65536;
      arr[i * 2] = lon / 100;
      arr[i * 2 + 1] = lat / 100;
    }
    window.__landCache = arr;
    return arr;
  }

  /* ------------------------------------------------------------- kind: map */
  function drawMap(g, opt) {
    var ctx = g.ctx, w = g.w, h = g.h, tone = TONES[opt.tone || 'signal'];
    var seed = opt.seed || 1;
    var lat0 = opt.lat || 0, lon0 = opt.lon || 0;
    var span = (opt.zoom || 10);
    var lonSpan = span / Math.max(0.25, Math.cos(lat0 * Math.PI / 180));
    var latSpan = lonSpan * (h / w);
    var x0 = lon0 - lonSpan / 2, x1 = lon0 + lonSpan / 2;
    var y0 = lat0 - latSpan / 2, y1 = lat0 + latSpan / 2;

    bg(ctx, w, h, tone, seed);

    var px = function (lon) { return (lon - x0) / (x1 - x0) * w; };
    var py = function (lat) { return (y1 - lat) / (y1 - y0) * h; };

    // graticule + edge ticks
    var step = span > 40 ? 10 : span > 24 ? 5 : span > 12 ? 2 : span > 6 ? 1 : 0.5;
    var fs = Math.max(7, Math.min(10, w * 0.021));
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(' + tone.ink + ',0.09)';
    ctx.beginPath();
    for (var lo = Math.ceil(x0 / step) * step; lo <= x1; lo += step) {
      ctx.moveTo(Math.round(px(lo)) + 0.5, 0); ctx.lineTo(Math.round(px(lo)) + 0.5, h);
    }
    for (var la = Math.ceil(y0 / step) * step; la <= y1; la += step) {
      ctx.moveTo(0, Math.round(py(la)) + 0.5); ctx.lineTo(w, Math.round(py(la)) + 0.5);
    }
    ctx.stroke();

    // land geometry as one path
    var coast = window.GEOPULSE_COAST || [];
    var path = new Path2D();
    for (var c = 0; c < coast.length; c++) {
      var ring = coast[c];
      path.moveTo(px(ring[0][0]), py(ring[0][1]));
      for (var k = 1; k < ring.length; k++) path.lineTo(px(ring[k][0]), py(ring[k][1]));
      path.closePath();
    }

    // land plate: base wash
    ctx.fillStyle = 'rgba(' + tone.line + ',0.07)';
    ctx.fill(path);

    // dot matrix clipped to land — the engraved look
    ctx.save();
    ctx.clip(path);
    var pitch = Math.max(3.4, w / 190);
    ctx.fillStyle = 'rgba(' + tone.line + ',0.55)';
    for (var yy = pitch / 2; yy < h; yy += pitch) {
      for (var xx = pitch / 2; xx < w; xx += pitch) ctx.fillRect(xx, yy, 1.15, 1.15);
    }
    ctx.restore();

    // coastline: soft halo then crisp line
    ctx.strokeStyle = 'rgba(' + tone.line + ',0.16)';
    ctx.lineWidth = 5;
    ctx.stroke(path);
    ctx.strokeStyle = 'rgba(' + tone.line + ',0.92)';
    ctx.lineWidth = 1.15;
    ctx.lineJoin = 'round';
    ctx.stroke(path);

    // edge labels
    var mx = 0;
    for (var l = Math.ceil(x0 / step) * step; l <= x1; l += step) {
      if (px(l) < w * 0.06 || px(l) > w * 0.94) continue;
      label(ctx, Math.abs(l) + '°' + (l === 0 ? '' : l > 0 ? 'E' : 'W'), px(l), h - h * 0.035, 'rgba(' + tone.ink + ',0.34)', fs, 'center');
    }
    for (var m = Math.ceil(y0 / step) * step; m <= y1; m += step) {
      if (py(m) < h * 0.06 || py(m) > h * 0.9) continue;
      label(ctx, Math.abs(m) + '°' + (m === 0 ? '' : m > 0 ? 'N' : 'S'), w * 0.028, py(m), 'rgba(' + tone.ink + ',0.34)', fs);
    }

    // centre reticle
    var cx = px(lon0), cy = py(lat0), r = Math.max(9, w * 0.038);
    ctx.strokeStyle = 'rgba(' + tone.accent + ',0.95)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.14, 0, TAU);
    ctx.fillStyle = 'rgba(' + tone.accent + ',0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(' + tone.accent + ',0.4)';
    ctx.beginPath();
    ctx.moveTo(cx - r * 2.1, cy); ctx.lineTo(cx - r * 1.15, cy);
    ctx.moveTo(cx + r * 1.15, cy); ctx.lineTo(cx + r * 2.1, cy);
    ctx.moveTo(cx, cy - r * 2.1); ctx.lineTo(cx, cy - r * 1.15);
    ctx.moveTo(cx, cy + r * 1.15); ctx.lineTo(cx, cy + r * 2.1);
    ctx.stroke();

    // scale bar
    var kmPerPx = (latSpan * 111) / h;
    var barKm = span > 30 ? 500 : span > 12 ? 200 : span > 6 ? 100 : 25;
    var barPx = barKm / kmPerPx;
    if (barPx > w * 0.42) { barKm /= 4; barPx = barKm / kmPerPx; }
    var bx = w * 0.04, by = h * 0.9;
    ctx.strokeStyle = 'rgba(' + tone.ink + ',0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, by); ctx.lineTo(bx + barPx, by);
    ctx.moveTo(bx, by - 4); ctx.lineTo(bx, by + 4);
    ctx.moveTo(bx + barPx, by - 4); ctx.lineTo(bx + barPx, by + 4);
    ctx.moveTo(bx + barPx / 2, by - 2.5); ctx.lineTo(bx + barPx / 2, by + 2.5);
    ctx.stroke();
    label(ctx, barKm + ' KM', bx + barPx + 7, by, 'rgba(' + tone.ink + ',0.55)', fs);

    // north arrow
    var nx = w * 0.955, ny = h * 0.1;
    ctx.strokeStyle = 'rgba(' + tone.ink + ',0.45)';
    ctx.beginPath(); ctx.moveTo(nx, ny + 12); ctx.lineTo(nx, ny - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(nx - 4, ny); ctx.lineTo(nx, ny - 8); ctx.lineTo(nx + 4, ny); ctx.stroke();
    label(ctx, 'N', nx, ny + 22, 'rgba(' + tone.ink + ',0.45)', fs, 'center');

    var metresPerPx = kmPerPx * 1000;
    var rep = Math.round(metresPerPx / 0.000264 / 1000) * 1000;
    label(ctx, 'SCALE 1:' + rep.toLocaleString('en-US'), w * 0.955, h * 0.9, 'rgba(' + tone.ink + ',0.32)', fs, 'right');
    vignette(ctx, w, h);
  }

  /* ------------------------------------------------------- marching squares */
  function fieldAt(u, v, seed, kx, ky) {
    var d = Math.exp(-((u - 0.5) * (u - 0.5) + (v - 0.5) * (v - 0.5)) * 3.4);
    return fbm(u * kx, v * ky, seed, 4) + 0.16 * d;
  }

  function buildField(seed, cols, rows, kx, ky) {
    var f = new Float32Array(cols * rows), min = 1e9, max = -1e9;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var v = fieldAt(x / (cols - 1), y / (rows - 1), seed, kx, ky);
        f[y * cols + x] = v;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    return { f: f, cols: cols, rows: rows, min: min, max: max };
  }

  function strokeContours(ctx, F, w, h, levels, rgb, majorEvery) {
    var spacing = (F.max - F.min) / (levels + 1);
    for (var L = 1; L <= levels; L++) {
      var iso = F.min + spacing * L;
      var major = majorEvery && L % majorEvery === 0;
      ctx.beginPath();
      for (var y = 0; y < F.rows - 1; y++) {
        for (var x = 0; x < F.cols - 1; x++) {
          var a = F.f[y * F.cols + x], b = F.f[y * F.cols + x + 1];
          var c = F.f[(y + 1) * F.cols + x + 1], d = F.f[(y + 1) * F.cols + x];
          var x1 = (x / (F.cols - 1)) * w, x2 = ((x + 1) / (F.cols - 1)) * w;
          var y1 = (y / (F.rows - 1)) * h, y2 = ((y + 1) / (F.rows - 1)) * h;
          var idx = (a > iso ? 1 : 0) | (b > iso ? 2 : 0) | (c > iso ? 4 : 0) | (d > iso ? 8 : 0);
          if (idx === 0 || idx === 15) continue;
          var segs = [];
          var top = function () { var t = (iso - a) / (b - a); return [x1 + (x2 - x1) * t, y1]; };
          var right = function () { var t = (iso - b) / (c - b); return [x2, y1 + (y2 - y1) * t]; };
          var bottom = function () { var t = (iso - d) / (c - d); return [x1 + (x2 - x1) * t, y2]; };
          var left = function () { var t = (iso - a) / (d - a); return [x1, y1 + (y2 - y1) * t]; };
          switch (idx) {
            case 1: case 14: segs.push([left(), top()]); break;
            case 2: case 13: segs.push([top(), right()]); break;
            case 3: case 12: segs.push([left(), right()]); break;
            case 4: case 11: segs.push([right(), bottom()]); break;
            case 6: case 9: segs.push([top(), bottom()]); break;
            case 7: case 8: segs.push([left(), bottom()]); break;
            case 5: segs.push([left(), top()], [right(), bottom()]); break;
            case 10: segs.push([top(), right()], [bottom(), left()]); break;
          }
          for (var s = 0; s < segs.length; s++) {
            ctx.moveTo(segs[s][0][0], segs[s][0][1]);
            ctx.lineTo(segs[s][1][0], segs[s][1][1]);
          }
        }
      }
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (major ? 0.94 : 0.33) + ')';
      ctx.lineWidth = major ? 1.35 : 0.7;
      ctx.stroke();
    }
  }

  function drawContour(g, opt) {
    var tone = TONES[opt.tone || 'signal'];
    var seed = opt.seed || 3;
    bg(g.ctx, g.w, g.h, tone, seed);
    var kx = 2.6 + (seed % 5) * 0.5;
    var F = buildField(seed, 96, 72, kx, kx * 1.35);
    strokeContours(g.ctx, F, g.w, g.h, 20, tone.line, 5);
    var fs = Math.max(7, Math.min(10, g.w * 0.024));
    label(g.ctx, 'ELEV INDEX · 5×', g.w * 0.06, g.h * 0.08, 'rgba(' + tone.ink + ',0.5)', fs);
    label(g.ctx, (opt.idx || '01') + ' / RELIEF', g.w - g.w * 0.06, g.h * 0.08, 'rgba(' + tone.accent + ',0.75)', fs, 'right');
    vignette(g.ctx, g.w, g.h);
  }

  /* ------------------------------------------------------------ kind: ridge */
  function drawRidge(g, opt) {
    var ctx = g.ctx, w = g.w, h = g.h, tone = TONES[opt.tone || 'signal'];
    var seed = opt.seed || 5;
    bg(ctx, w, h, tone, seed);
    var horizon = h * 0.46;
    var vpx = w * (0.42 + 0.16 * hash2(3, 9, seed));

    // sun
    var sx = w * (0.24 + 0.5 * hash2(7, 2, seed)), sy = horizon - h * 0.14, sr = Math.min(w, h) * 0.1;
    var gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 3.6);
    gr.addColorStop(0, 'rgba(' + tone.accent + ',0.34)');
    gr.addColorStop(0.35, 'rgba(' + tone.accent + ',0.10)');
    gr.addColorStop(1, 'rgba(' + tone.accent + ',0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU);
    ctx.strokeStyle = 'rgba(' + tone.accent + ',0.55)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(' + tone.accent + ',0.10)'; ctx.fill();

    // perspective grid
    ctx.strokeStyle = 'rgba(' + tone.ink + ',0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    var depth = 16;
    for (var j = 0; j <= depth; j++) {
      var t = j / depth;
      var y = horizon + (h - horizon) * Math.pow(t, 2.35);
      ctx.moveTo(0, y); ctx.lineTo(w, y);
    }
    for (var k = -14; k <= 14; k++) {
      var xt = vpx + k * (w / 15);
      var xb = vpx + k * (w / 5.5);
      ctx.moveTo(xt, horizon); ctx.lineTo(xb, h);
    }
    ctx.stroke();

    // layered ridges: far haze, near silhouette with a rim light
    for (var layer = 3; layer >= 0; layer--) {
      var amp = (0.20 - layer * 0.032) * h;
      var baseY = horizon + (3 - layer) * h * 0.02;
      ctx.beginPath();
      ctx.moveTo(-2, h + 2);
      for (var x = -2; x <= w + 2; x += 3) {
        var u = x / w;
        var n = fbm(u * (2.1 + layer * 0.8) + seed * 0.13, layer * 4.7, seed + layer, 4);
        ctx.lineTo(x, baseY - n * amp);
      }
      ctx.lineTo(w + 2, h + 2);
      ctx.closePath();
      if (layer > 0) {
        ctx.fillStyle = 'rgba(' + tone.line + ',' + (0.05 + (3 - layer) * 0.035).toFixed(3) + ')';
      } else {
        ctx.fillStyle = 'rgba(5,7,10,0.94)';
      }
      ctx.fill();
      ctx.strokeStyle = layer === 0 ? 'rgba(' + tone.accent + ',0.8)' : 'rgba(' + tone.ink + ',' + (0.14 + (3 - layer) * 0.08).toFixed(2) + ')';
      ctx.lineWidth = layer === 0 ? 1.4 : 1;
      ctx.stroke();
    }

    var fs = Math.max(7, Math.min(10, w * 0.024));
    label(ctx, 'SECTION · ' + (opt.azimuth || 'A—A′'), w * 0.06, h * 0.08, 'rgba(' + tone.ink + ',0.5)', fs);
    label(ctx, 'VERT ×2.5', w - w * 0.06, h * 0.08, 'rgba(' + tone.accent + ',0.7)', fs, 'right');
    vignette(ctx, w, h);
  }

  /* ----------------------------------------------------------- kind: strata */
  function drawStrata(g, opt) {
    var ctx = g.ctx, w = g.w, h = g.h, tone = TONES[opt.tone || 'bone'];
    var seed = opt.seed || 11;
    bg(ctx, w, h, tone, seed);
    var bands = 34;
    var prev = new Float32Array(bands + 1);
    for (var i = 0; i <= bands; i++) prev[i] = h * 0.08;
    for (var b = 1; b <= 12; b++) {
      var yBase = h * 0.08 + (h * 0.84) * Math.pow(b / 12, 0.92);
      var thick = h * 0.84 / 12 * (0.6 + 0.8 * hash2(b, 4, seed));
      var curve = new Float32Array(bands + 1);
      for (var s = 0; s <= bands; s++) {
        var u = s / bands;
        var wob = (fbm(u * 3.4 + b * 0.7, b * 1.9, seed, 3) - 0.5) * thick * 1.5;
        curve[s] = yBase + wob * 0.5;
      }
      ctx.beginPath();
      ctx.moveTo(0, prev[0]);
      for (var s2 = 0; s2 <= bands; s2++) ctx.lineTo(s2 / bands * w, prev[s2]);
      for (var s3 = bands; s3 >= 0; s3--) ctx.lineTo(s3 / bands * w, curve[s3]);
      ctx.closePath();
      var tint = 0.10 + 0.30 * hash2(b, 7, seed);
      ctx.fillStyle = 'rgba(' + tone.line + ',' + tint.toFixed(3) + ')';
      ctx.fill();
      ctx.beginPath();
      for (var s4 = 0; s4 <= bands; s4++) {
        var x4 = s4 / bands * w, y4 = curve[s4];
        if (s4 === 0) ctx.moveTo(x4, y4); else ctx.lineTo(x4, y4);
      }
      ctx.strokeStyle = 'rgba(' + tone.ink + ',' + (0.34 + 0.34 * hash2(b, 9, seed)).toFixed(2) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
      prev = curve;
    }

    // depth ruler
    var rx = w - w * 0.085;
    ctx.strokeStyle = 'rgba(' + tone.ink + ',0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rx, h * 0.06); ctx.lineTo(rx, h * 0.94); ctx.stroke();
    var fs = Math.max(6.5, Math.min(9, w * 0.021));
    for (var d = 0; d <= 8; d++) {
      var y5 = h * 0.06 + (h * 0.88) * d / 8;
      ctx.beginPath(); ctx.moveTo(rx - 4, y5); ctx.lineTo(rx, y5); ctx.stroke();
      label(ctx, (d * 250) + ' m', rx - 8, y5, 'rgba(' + tone.ink + ',0.4)', fs, 'right');
    }
    label(ctx, 'CORE', w * 0.06, h * 0.06, 'rgba(' + tone.accent + ',0.8)', fs);
    label(ctx, 'STRATIGRAPHY', w * 0.06, h * 0.94, 'rgba(' + tone.ink + ',0.45)', fs);
    vignette(ctx, w, h);
  }

  /* ----------------------------------------------------------- kind: blocks */
  function drawBlocks(g, opt) {
    var ctx = g.ctx, w = g.w, h = g.h, tone = TONES[opt.tone || 'signal'];
    var seed = opt.seed || 17;
    bg(ctx, w, h, tone, seed);
    var n = 17;
    var unit = Math.min(w / (n * 1.62), h / (n * 0.95));
    var cx = w * 0.5, cy = h * 0.66;
    var maxLift = Math.min(w, h) * 0.34;

    function iso(x, y, z) {
      return [cx + (x - y) * unit, cy + (x + y) * unit * 0.5 - z * maxLift];
    }

    var cells = [];
    for (var gx = 0; gx < n; gx++) {
      for (var gy = 0; gy < n; gy++) {
        var dx = (gx - n / 2 + 0.5) / n, dy = (gy - n / 2 + 0.5) / n;
        var fall = Math.exp(-(dx * dx + dy * dy) * 2.6);
        var nz = fbm(gx * 0.38 + seed, gy * 0.38, seed + 5, 3);
        var tall = Math.pow(nz, 1.5) * 1.9 * (0.25 + fall);
        cells.push([gx, gy, Math.max(0.06, tall)]);
      }
    }
    cells.sort(function (p, q) { return (p[0] - p[1]) - (q[0] - q[1]) || p[0] - q[0]; });

    cells.forEach(function (cell) {
      var gx2 = cell[0], gy2 = cell[1], hh = cell[2];
      var x = gx2 - n / 2, y = gy2 - n / 2;
      var p1 = iso(x, y, 0), p2 = iso(x + 1, y, 0), p3 = iso(x + 1, y + 1, 0), p4 = iso(x, y + 1, 0);
      var t1 = iso(x, y, hh), t2 = iso(x + 1, y, hh), t3 = iso(x + 1, y + 1, hh), t4 = iso(x, y + 1, hh);
      var lit = 0.3 + 0.7 * Math.min(1, hh / 1.6);

      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p4[0], p4[1]); ctx.lineTo(t4[0], t4[1]); ctx.lineTo(t1[0], t1[1]); ctx.closePath();
      ctx.fillStyle = 'rgba(' + tone.line + ',' + (0.24 + 0.34 * lit).toFixed(2) + ')';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(p4[0], p4[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(t3[0], t3[1]); ctx.lineTo(t4[0], t4[1]); ctx.closePath();
      ctx.fillStyle = 'rgba(12,15,19,' + (0.82).toFixed(2) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(' + tone.accent + ',0.22)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t3[0], t3[1]); ctx.lineTo(t4[0], t4[1]); ctx.closePath();
      ctx.fillStyle = 'rgba(' + tone.accent + ',' + (0.42 + 0.5 * lit).toFixed(2) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,13,0.6)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    });

    var fs = Math.max(7, Math.min(10, w * 0.024));
    label(ctx, 'FOOTPRINT · ' + (opt.count || '11,000') + ' STRUCTURES', w * 0.06, h * 0.08, 'rgba(' + tone.ink + ',0.5)', fs);
    label(ctx, 'HEIGHT ×' + (2 + (seed % 4)), w - w * 0.06, h * 0.08, 'rgba(' + tone.accent + ',0.75)', fs, 'right');
    vignette(ctx, w, h);
  }

  /* ---------------------------------------------------------------- public */
  var KINDS = { coast: drawMap, contour: drawContour, ridge: drawRidge, strata: drawStrata, blocks: drawBlocks };

  function render(canvas, opt) {
    var rect = canvas.getBoundingClientRect();
    var cssW = rect.width || canvas.clientWidth || 600;
    var cssH = rect.height || canvas.clientHeight || cssW * 0.75;
    if (canvas.dataset.aspect === '16:10') cssH = cssW * 0.625;
    var g = prepare(canvas, cssW, cssH);
    if (!g) return;
    (KINDS[opt.kind] || drawContour)(g, opt);
  }

  /* ------------------------------------------------------- process diagrams */
  function drawSurvey(g) {
    var ctx = g.ctx, w = g.w, h = g.h;
    ctx.fillStyle = '#F6F2E8';
    ctx.fillRect(0, 0, w, h);
    var pad = Math.min(w, h) * 0.09;
    var mw = w - pad * 2, mh = h - pad * 2;
    var pts = landDots();
    var sz = Math.max(1.1, w / 780);
    ctx.fillStyle = 'rgba(10,12,15,0.52)';
    for (var i = 0; i < pts.length; i += 2) {
      var x = pad + (pts[i] + 180) / 360 * mw;
      var y = pad + (90 - pts[i + 1]) / 180 * mh;
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.strokeStyle = 'rgba(10,12,15,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 0; gx <= 12; gx++) {
      var gxp = pad + (mw / 12) * gx;
      ctx.moveTo(gxp, pad); ctx.lineTo(gxp, pad + mh);
    }
    for (var gy = 0; gy <= 6; gy++) {
      var gyp = pad + (mh / 6) * gy;
      ctx.moveTo(pad, gyp); ctx.lineTo(pad + mw, gyp);
    }
    ctx.stroke();
    var marks = [[56.25, 26.57], [31.24, 31.04], [114.17, 22.32], [-51.1, 69.17], [18.47, -34.36]];
    ctx.strokeStyle = 'rgba(196,70,15,0.9)';
    ctx.lineWidth = 1;
    marks.forEach(function (m) {
      var mx = pad + (m[0] + 180) / 360 * mw;
      var my = pad + (90 - m[1]) / 180 * mh;
      ctx.beginPath(); ctx.arc(mx, my, 5, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mx - 10, my); ctx.lineTo(mx + 10, my);
      ctx.moveTo(mx, my - 10); ctx.lineTo(mx, my + 10);
      ctx.stroke();
    });
    label(ctx, 'SURVEY 1:110M · 9,183 NODES', w * 0.035, h * 0.14, 'rgba(10,12,15,0.66)', 8);
    label(ctx, 'WGS 84', w * 0.965, h * 0.14, 'rgba(10,12,15,0.5)', 8, 'right');
  }

  function drawRelief(g) {
    var ctx = g.ctx, w = g.w, h = g.h;
    ctx.fillStyle = '#F6F2E8';
    ctx.fillRect(0, 0, w, h);
    var seed = 33, kx = 2.3, ky = 1.7;

    // hillshade, sampled at half resolution then smoothed
    var hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    var off = document.createElement('canvas');
    off.width = hw; off.height = hh;
    var octx = off.getContext('2d');
    var img = octx.createImageData(hw, hh);
    var data = img.data;
    for (var y = 0; y < hh; y++) {
      for (var x = 0; x < hw; x++) {
        var u = x / hw, v = y / hh;
        var z = fieldAt(u, v, seed, kx, ky);
        var zr = fieldAt(u + 1.6 / hw, v, seed, kx, ky);
        var zd = fieldAt(u, v + 1.6 / hh, seed, kx, ky);
        var b = Math.max(0, Math.min(1, 0.42 + (z - zr) * 11 + (z - zd) * 8));
        var o = (y * hw + x) * 4;
        data[o] = 10; data[o + 1] = 12; data[o + 2] = 15;
        data[o + 3] = Math.round(255 * (0.04 + 0.72 * b));
      }
    }
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, w, h);

    var F = buildField(seed, 76, 34, kx, ky);
    strokeContours(ctx, F, w, h, 11, '196,70,15', 0);

    // single light source marker
    ctx.strokeStyle = 'rgba(10,12,15,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(w * 0.15, h * 0.1); ctx.lineTo(w * 0.28, h * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(w * 0.15, h * 0.1, 3, 0, TAU);
    ctx.fillStyle = 'rgba(196,70,15,0.9)'; ctx.fill();
    label(ctx, 'ONE LIGHT · 42°', w * 0.035, h * 0.86, 'rgba(10,12,15,0.66)', 8);
    label(ctx, 'RELIEF', w * 0.965, h * 0.86, 'rgba(10,12,15,0.45)', 8, 'right');
  }

  function drawPulse(g, t) {
    var ctx = g.ctx, w = g.w, h = g.h;
    ctx.fillStyle = '#F6F2E8'; ctx.fillRect(0, 0, w, h);
    var cx = w * 0.5, cy = h * 0.52;
    var maxR = Math.min(w, h) * 0.44;
    ctx.strokeStyle = 'rgba(10,12,15,0.10)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var i = 1; i <= 4; i++) { ctx.arc(cx, cy, maxR * i / 4, 0, TAU); }
    ctx.stroke();
    for (var k = 0; k < 3; k++) {
      var phase = ((t || 0) / 3200 + k / 3) % 1;
      var r = maxR * (0.12 + phase * 0.95);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
      ctx.strokeStyle = 'rgba(196,70,15,' + (0.85 * (1 - phase)).toFixed(3) + ')';
      ctx.lineWidth = 1.6 - phase;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, TAU);
    ctx.fillStyle = 'rgba(196,70,15,1)'; ctx.fill();
    // rising water line
    ctx.strokeStyle = 'rgba(10,12,15,0.45)';
    ctx.beginPath();
    for (var x = 0; x <= w; x += 2) {
      var y = h * 0.86 - Math.sin(x * 0.05 + (t || 0) / 900) * 2.2;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    label(ctx, 'Δ 1 YEAR / LOOP', w * 0.03, h * 0.1, 'rgba(10,12,15,0.6)', 8);
  }

  var processCanvases = [];
  var paused = false;

  function renderProcess(canvas, kind) {
    var rect = canvas.getBoundingClientRect();
    var cssW = rect.width || 560;
    var cssH = cssW * (7 / 16);
    var g = prepare(canvas, cssW, cssH);
    if (!g) return;
    if (kind === 'survey') drawSurvey(g, 'ink');
    else if (kind === 'relief') drawRelief(g);
    else {
      drawPulse(g, 0);
      canvas.__pulse = true;
      processCanvases.push(canvas);
    }
  }

  function pulseLoop(now) {
    if (paused) { requestAnimationFrame(pulseLoop); return; }
    processCanvases.forEach(function (c) {
      if (!c.__visible) return;
      var g = prepare(c, c.getBoundingClientRect().width, c.getBoundingClientRect().height);
      if (g) drawPulse(g, now);
    });
    requestAnimationFrame(pulseLoop);
  }

  /* ------------------------------------------------------------- mini map */
  function renderMap(canvas) {
    var w = 720, h = 360;
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    var pts = landDots();
    ctx.fillStyle = 'rgba(239,233,219,0.42)';
    for (var i = 0; i < pts.length; i += 2) {
      var x = (pts[i] + 180) / 360 * w, y = (90 - pts[i + 1]) / 180 * h;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.strokeStyle = 'rgba(239,233,219,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 0; gx <= w; gx += w / 12) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h); }
    for (var gy = 0; gy <= h; gy += h / 6) { ctx.moveTo(0, gy); ctx.lineTo(w, gy); }
    ctx.stroke();
    (window.GEOPULSE ? window.GEOPULSE.plates : []).forEach(function (p) {
      var x = (p.lon + 180) / 360 * w, y = (90 - p.lat) / 180 * h;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU);
      ctx.strokeStyle = 'rgba(255,107,44,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU);
      ctx.fillStyle = '#FF6B2C'; ctx.fill();
    });
  }

  window.Plates = {
    render: render,
    renderProcess: renderProcess,
    renderMap: renderMap,
    pulseLoop: pulseLoop,
    setPaused: function (v) { paused = !!v; },
    landDots: landDots,
    TONES: TONES
  };
})();
