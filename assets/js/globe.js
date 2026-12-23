/* ==========================================================================
   Globe — orthographic dot-sphere rendered on a 2d canvas.
   Drag to spin, click a pin to open its plate, cursor readout in degrees.
   ========================================================================== */
(function () {
  'use strict';

  var TAU = Math.PI * 2, DEG = Math.PI / 180;

  function Globe(holder, opts) {
    this.holder = holder;
    this.opts = opts || {};
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('tabindex', '0');
    this.canvas.setAttribute('aria-label', 'Interactive globe of nine GeoPulse plates. Drag to rotate the planet.');
    holder.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    this.rotLon = -18;
    this.rotLat = 18;
    this.tilt = 12 * DEG;
    this.velLon = 0;
    this.velLat = 0;
    this.dragging = false;
    this.spin = this.opts.autoSpin !== false;
    this.paused = false;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pinScreen = [];
    this.hovered = null;
    this.t = 0;
    this.visible = true;
    this.scale = 1;

    this._buildData();
    this._bind();
    this.resize();
    this.last = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  Globe.prototype._buildData = function () {
    var raw = window.GEOPULSE_LAND || '';
    var bin = atob(raw);
    var n = Math.floor(bin.length / 4);
    var sinLat = new Float32Array(n), cosLat = new Float32Array(n), lon = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var o = i * 4;
      var lo = (bin.charCodeAt(o) | (bin.charCodeAt(o + 1) << 8));
      var la = (bin.charCodeAt(o + 2) | (bin.charCodeAt(o + 3) << 8));
      if (lo > 32767) lo -= 65536;
      if (la > 32767) la -= 65536;
      lo /= 100; la /= 100;
      sinLat[i] = Math.sin(la * DEG);
      cosLat[i] = Math.cos(la * DEG);
      lon[i] = lo * DEG;
    }
    this.n = n;
    this.sinLat = sinLat;
    this.cosLat = cosLat;
    this.lonRad = lon;

    // coastline rings flattened into arrays with a break flag
    var rings = window.GEOPULSE_COAST || [];
    this.coast = rings.map(function (ring) {
      var lons = new Float32Array(ring.length), lats = new Float32Array(ring.length);
      for (var k = 0; k < ring.length; k++) { lons[k] = ring[k][0] * DEG; lats[k] = ring[k][1] * DEG; }
      return { lons: lons, lats: lats, n: ring.length };
    });

    this.pins = (window.GEOPULSE ? window.GEOPULSE.plates : []).map(function (p) {
      return {
        id: p.id,
        title: p.title,
        n: p.title,
        lat: p.lat * DEG,
        lon: p.lon * DEG,
        sinLat: Math.sin(p.lat * DEG),
        cosLat: Math.cos(p.lat * DEG),
        plate: p
      };
    });

    this.links = [['suez', 'hormuz'], ['amu', 'nile'], ['jakobshavn', 'cape'], ['anatolia', 'suez']];
  };

  Globe.prototype.resize = function () {
    var rect = this.holder.getBoundingClientRect();
    var w = Math.max(320, rect.width), h = Math.max(320, rect.height);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var wide = w > 900;
    this.cx = w * (wide ? 0.695 : 0.5);
    this.cy = h * (wide ? 0.485 : 0.6);
    this.R = Math.min(w * (wide ? 0.355 : 0.5), h * (wide ? 0.385 : 0.3));
    if (this.pinScreen.length) this._draw();
  };

  Globe.prototype._bind = function () {
    var self = this;
    var ro = new ResizeObserver(function () { self.resize(); });
    ro.observe(this.holder);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        self.visible = entries[0].isIntersecting;
        if (self.visible) { self.last = performance.now(); }
      }, { threshold: 0.05 }).observe(this.holder);
    }

    var pointerDown = false, moved = 0, lastX = 0, lastY = 0, downX = 0, downY = 0, lastT = 0;

    this.canvas.addEventListener('pointerdown', function (e) {
      pointerDown = true; moved = 0;
      lastX = downX = e.clientX; lastY = downY = e.clientY; lastT = performance.now();
      self.velLon = self.velLat = 0;
      self.spin = false;
      self.canvas.setPointerCapture && self.canvas.setPointerCapture(e.pointerId);
      document.body.classList.add('is-dragging');
    });

    this.canvas.addEventListener('pointermove', function (e) {
      if (pointerDown) {
        var dx = e.clientX - lastX, dy = e.clientY - lastY;
        var now = performance.now();
        var dt = Math.max(8, now - lastT);
        var k = 0.34 / self.scale;
        self.rotLon += dx * k;
        self.rotLat = Math.max(-72, Math.min(72, self.rotLat + dy * k));
        self.velLon = (dx * k) / dt * 16;
        self.velLat = (dy * k) / dt * 16;
        moved += Math.abs(dx) + Math.abs(dy);
        lastX = e.clientX; lastY = e.clientY; lastT = now;
        self.dragging = true;
      }
      var pin = self._pinAt(e.clientX, e.clientY);
      if (pin !== self.hovered) {
        self.hovered = pin;
        document.body.dataset.cursor = pin ? 'view' : '';
        var lbl = document.querySelector('[data-cursor-label]');
        if (lbl) lbl.textContent = pin ? 'Open ' + pin.plate.title : 'View plate';
        self._emitReadout(pin ? null : self._geoAt(e.clientX, e.clientY));
      }
    });

    var release = function (e) {
      if (!pointerDown) return;
      pointerDown = false;
      self.dragging = false;
      document.body.classList.remove('is-dragging');
      if (moved < 6) {
        var pin = self._pinAt(e.clientX, e.clientY);
        if (pin && self.opts.onSelect) self.opts.onSelect(pin.plate);
      }
      setTimeout(function () { self.spin = !self.reduced; }, 2600);
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
    this.canvas.addEventListener('pointerleave', function () {
      pointerDown = false; self.dragging = false;
      if (self.hovered) { self.hovered = null; document.body.dataset.cursor = ''; }
      self._emitReadout(null);
      document.body.classList.remove('is-dragging');
      self.spin = !self.reduced;
    });

    this.canvas.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 12 : 4;
      var handled = true;
      switch (e.key) {
        case 'ArrowLeft': self.rotLon -= step; break;
        case 'ArrowRight': self.rotLon += step; break;
        case 'ArrowUp': self.rotLat = Math.min(72, self.rotLat - step); break;
        case 'ArrowDown': self.rotLat = Math.max(-72, self.rotLat + step); break;
        case 'Enter': case ' ': self.openNearest(); break;
        case 'Home': self.rotLon = -18; self.rotLat = 18; break;
        default: handled = false;
      }
      if (handled) { e.preventDefault(); self.spin = false; }
    });
  };

  Globe.prototype.setPaused = function (paused) {
    this.paused = !!paused;
    if (this.paused) this.spin = false;
    else this.spin = !this.reduced;
  };

  Globe.prototype.openNearest = function () {
    var best = null, bestZ = -2;
    for (var i = 0; i < this.pins.length; i++) {
      var p = this._project(this.pins[i].sinLat, this.pins[i].cosLat, this.pins[i].lon);
      if (p.z > bestZ) { bestZ = p.z; best = this.pins[i]; }
    }
    if (best && bestZ > 0.2 && this.opts.onSelect) this.opts.onSelect(best.plate);
  };

  Globe.prototype._emitReadout = function (geo) {
    if (!this.opts.onReadout) return;
    this.opts.onReadout(geo);
  };

  Globe.prototype._geoAt = function (px, py) {
    var rect = this.canvas.getBoundingClientRect();
    var x = (px - rect.left - this.cx) / this.R;
    var y = -(py - rect.top - this.cy) / this.R;
    var r2 = x * x + y * y;
    if (r2 > 1) return null;
    var z = Math.sqrt(1 - r2);
    var cosT = Math.cos(this.tilt), sinT = Math.sin(this.tilt);
    var Y0 = cosT * y + sinT * z;
    var A = -sinT * y + cosT * z;
    var lat = Math.asin(Math.max(-1, Math.min(1, Y0))) / DEG;
    var l = Math.atan2(x, A) / DEG;
    var lon = ((l + this.rotLon + 540) % 360) - 180;
    return { lat: lat, lon: lon };
  };

  Globe.prototype._pinAt = function (px, py) {
    var rect = this.canvas.getBoundingClientRect();
    var mx = px - rect.left, my = py - rect.top;
    var best = null, bestD = 26 * 26;
    for (var i = 0; i < this.pinScreen.length; i++) {
      var p = this.pinScreen[i];
      if (!p.v) continue;
      var d = (p.x - mx) * (p.x - mx) + (p.y - my) * (p.y - my);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  };

  Globe.prototype._project = function (sinLat, cosLat, lonRad) {
    var l = lonRad - this.rotLon * DEG;
    var sinL = Math.sin(l), cosL = Math.cos(l);
    var x = cosLat * sinL;
    var y = Math.cos(this.tilt) * sinLat - Math.sin(this.tilt) * cosLat * cosL;
    var z = Math.sin(this.tilt) * sinLat + Math.cos(this.tilt) * cosLat * cosL;
    return { x: this.cx + x * this.R, y: this.cy - y * this.R, z: z, nx: x, ny: y };
  };

  Globe.prototype._draw = function () {
    var ctx = this.ctx, w = this.w, h = this.h, R = this.R, cx = this.cx, cy = this.cy;
    if (!R) return;
    ctx.clearRect(0, 0, w, h);

    // atmosphere
    var atm = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.32);
    atm.addColorStop(0, 'rgba(255,140,80,0.16)');
    atm.addColorStop(0.35, 'rgba(255,107,44,0.055)');
    atm.addColorStop(1, 'rgba(255,107,44,0)');
    ctx.fillStyle = atm;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, TAU); ctx.fill();

    // sphere body
    var body = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.38, R * 0.05, cx, cy, R * 1.02);
    body.addColorStop(0, '#151B22');
    body.addColorStop(0.55, '#0C1015');
    body.addColorStop(1, '#06080B');
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = body; ctx.fill();

    // graticule
    var i, k, p;
    ctx.strokeStyle = 'rgba(239,233,219,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var lonG = -180; lonG < 180; lonG += 30) {
      var started = false;
      for (var latG = -90; latG <= 90; latG += 4) {
        p = this._project(Math.sin(latG * DEG), Math.cos(latG * DEG), lonG * DEG);
        if (p.z > 0.001) {
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
        } else started = false;
      }
    }
    for (var latP = -60; latP <= 60; latP += 30) {
      var started2 = false;
      for (var lonP = -180; lonP <= 180; lonP += 4) {
        p = this._project(Math.sin(latP * DEG), Math.cos(latP * DEG), lonP * DEG);
        if (p.z > 0.001) {
          if (!started2) { ctx.moveTo(p.x, p.y); started2 = true; } else ctx.lineTo(p.x, p.y);
        } else started2 = false;
      }
    }
    ctx.stroke();

    // land dots, depth-bucketed
    var buckets = this._bucketBuffers || (this._bucketBuffers = (function () {
      var b = [];
      for (var i = 0; i < 7; i++) b.push([]);
      return b;
    })());
    for (var bi = 0; bi < buckets.length; bi++) buckets[bi].length = 0;
    var dotSize = Math.max(0.9, R / 210);
    var sinLat = this.sinLat, cosLat = this.cosLat, lonRad = this.lonRad;
    for (i = 0; i < this.n; i++) {
      p = this._project(sinLat[i], cosLat[i], lonRad[i]);
      if (p.z <= 0.01) continue;
      var b = (p.z * 6) | 0;
      if (b > 6) b = 6;
      buckets[b].push(p.x, p.y);
    }
    var cols = ['rgba(243,206,158,0.24)', 'rgba(244,203,150,0.34)', 'rgba(246,200,144,0.45)',
      'rgba(248,198,138,0.55)', 'rgba(250,196,132,0.66)', 'rgba(252,194,126,0.78)', 'rgba(255,193,120,0.92)'];
    for (var b2 = 0; b2 < buckets.length; b2++) {
      var arr = buckets[b2];
      if (!arr.length) continue;
      ctx.fillStyle = cols[b2];
      for (k = 0; k < arr.length; k += 2) ctx.fillRect(arr[k], arr[k + 1], dotSize, dotSize);
    }

    // coastlines — light crispness at the limb
    if (this.coast && R > 150) {
      ctx.strokeStyle = 'rgba(255,214,170,0.22)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (var c = 0; c < this.coast.length; c++) {
        var ring = this.coast[c], on = false;
        for (k = 0; k < ring.n; k++) {
          p = this._project(Math.sin(ring.lats[k]), Math.cos(ring.lats[k]), ring.lons[k]);
          if (p.z > 0.06) {
            if (!on) { ctx.moveTo(p.x, p.y); on = true; } else ctx.lineTo(p.x, p.y);
          } else on = false;
        }
      }
      ctx.stroke();
    }

    // day / night terminator
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    var term = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.9, cy + R * 0.8);
    term.addColorStop(0, 'rgba(4,6,9,0)');
    term.addColorStop(0.52, 'rgba(4,6,9,0.18)');
    term.addColorStop(1, 'rgba(4,6,9,0.78)');
    ctx.fillStyle = term;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();

    // limb
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU);
    ctx.strokeStyle = 'rgba(255,168,110,0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - R * 0.02, cy + R * 0.01, R * 0.995, Math.PI * 1.05, Math.PI * 1.72);
    ctx.strokeStyle = 'rgba(239,233,219,0.16)';
    ctx.stroke();

    // links between plates (great-circle, lifted)
    var self = this;
    this.links.forEach(function (pair) {
      var a = self.pins.filter(function (q) { return q.id === pair[0]; })[0];
      var b = self.pins.filter(function (q) { return q.id === pair[1]; })[0];
      if (!a || !b) return;
      ctx.beginPath();
      var startedL = false;
      for (var s = 0; s <= 60; s++) {
        var t = s / 60;
        var sl = a.sinLat + (b.sinLat - a.sinLat) * t;
        var cl = a.cosLat + (b.cosLat - a.cosLat) * t;
        var lo = a.lon + (b.lon - a.lon) * t;
        var lift = 1 + Math.sin(Math.PI * t) * 0.16;
        var pp = self._project(sl * lift, cl * lift, lo);
        if (pp.z > 0.02) {
          if (!startedL) { ctx.moveTo(pp.x, pp.y); startedL = true; } else ctx.lineTo(pp.x, pp.y);
        } else startedL = false;
      }
      ctx.strokeStyle = 'rgba(255,107,44,0.34)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    });

    // pins
    this.pinScreen = [];
    var time = this.t;
    for (i = 0; i < this.pins.length; i++) {
      var pin = this.pins[i];
      var pp2 = this._project(pin.sinLat, pin.cosLat, pin.lon);
      pin.x = pp2.x; pin.y = pp2.y; pin.v = pp2.z > 0.06;
      this.pinScreen.push({ id: pin.id, x: pp2.x, y: pp2.y, v: pin.v, plate: pin.plate });
      if (!pin.v) continue;
      var depth = Math.min(1, pp2.z * 1.4);
      var isHover = this.hovered && this.hovered.id === pin.id;
      var phase = ((time / 2600) + i * 0.17) % 1;
      // pulse
      ctx.beginPath();
      ctx.arc(pp2.x, pp2.y, 4 + phase * (isHover ? 26 : 16), 0, TAU);
      ctx.strokeStyle = 'rgba(255,107,44,' + ((1 - phase) * 0.55 * depth).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
      // core
      ctx.beginPath();
      ctx.arc(pp2.x, pp2.y, isHover ? 4.4 : 2.6, 0, TAU);
      ctx.fillStyle = 'rgba(255,107,44,' + (0.55 + 0.45 * depth).toFixed(3) + ')';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pp2.x, pp2.y, (isHover ? 4.4 : 2.6) + 2.4, 0, TAU);
      ctx.strokeStyle = 'rgba(239,233,219,' + (0.22 * depth).toFixed(3) + ')';
      ctx.stroke();

      if (isHover) {
        var labelText = pin.plate.title.toUpperCase();
        ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
        var tw = ctx.measureText(labelText).width;
        var lx = pp2.x + 16, ly = pp2.y - 12;
        if (lx + tw + 20 > w) lx = pp2.x - tw - 24;
        ctx.strokeStyle = 'rgba(255,107,44,0.5)';
        ctx.beginPath();
        ctx.moveTo(pp2.x + 5, pp2.y - 3); ctx.lineTo(lx - 6, ly + 3);
        ctx.stroke();
        ctx.fillStyle = 'rgba(10,12,15,0.82)';
        ctx.fillRect(lx - 8, ly - 8, tw + 30, 20);
        ctx.strokeStyle = 'rgba(255,107,44,0.55)';
        ctx.strokeRect(lx - 8, ly - 8, tw + 30, 20);
        ctx.fillStyle = '#EFE9DB';
        ctx.fillText(labelText, lx + 4, ly + 6);
        ctx.fillStyle = '#FF6B2C';
        ctx.fillText('↗', lx + tw + 12, ly + 6);
      }
    }

    // drag affordance is rendered in the DOM, not on the canvas
  };

  Globe.prototype._loop = function (now) {
    requestAnimationFrame(this._loop);
    if (!this.visible) return;
    var dt = Math.min(48, now - this.last);
    this.last = now;
    this.t = now;

    if (!this.dragging) {
      if (Math.abs(this.velLon) > 0.002 || Math.abs(this.velLat) > 0.002) {
        this.rotLon += this.velLon;
        this.rotLat = Math.max(-72, Math.min(72, this.rotLat + this.velLat));
        this.velLon *= 0.94;
        this.velLat *= 0.94;
      } else if (this.spin && !this.reduced && !this.paused) {
        this.rotLon += dt * 0.0022;
      }
    }
    this._draw();
  };

  Globe.prototype.focus = function (lat, lon) {
    this.spin = false;
    this.rotLon = lon;
    this.rotLat = Math.max(-60, Math.min(60, lat));
  };

  window.GeoGlobe = Globe;
})();
