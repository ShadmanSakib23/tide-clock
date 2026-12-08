// Aurora globe: orthographic Earth on a canvas with day/night, the live OVATION oval as a glowing layer,
// coastlines, borders and viewing spots. Drag to spin, tap a spot to pick it. Depends on WORLD and Aurora.
const R2D = 180 / Math.PI, D2R = Math.PI / 180;

// Land mask (equirectangular, 1 = land) and coastline/border points in radians, built once.
const GlobeData = {
  ready: false,
  build() {
    if (this.ready) return;
    const W = 1024, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath();
    for (const ring of WORLD.land) {
      for (let i = 0; i < ring.length; i += 2) {
        const x = (ring[i] / 10 + 180) / 360 * W, y = (90 - ring[i + 1] / 10) / 180 * H;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
    }
    g.fill('evenodd');
    const px = g.getImageData(0, 0, W, H).data;
    this.mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) this.mask[i] = px[i * 4 + 3] > 127 ? 1 : 0;
    this.mw = W; this.mh = H;
    const toRad = (arr) => {
      const out = new Float32Array(arr.length / 2 * 3);
      for (let i = 0, j = 0; i < arr.length; i += 2, j += 3) {
        const lat = arr[i + 1] / 10 * D2R;
        out[j] = Math.sin(lat); out[j + 1] = Math.cos(lat); out[j + 2] = arr[i] / 10 * D2R;
      }
      return out;
    };
    this.coast = WORLD.land.map(toRad);
    this.borders = WORLD.borders.map(toRad);
    // Arctic and Antarctic circles.
    this.circles = [66.56, -66.56].map(lat => {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 3) pts.push(lon * 10, lat * 10);
      return toRad(pts);
    });
    this.ready = true;
  },
  isLand(lat, lon) {
    const x = Math.min(this.mw - 1, Math.floor((lon + 180) / 360 * this.mw));
    const y = Math.min(this.mh - 1, Math.floor((90 - lat) / 180 * this.mh));
    return this.mask[y * this.mw + x];
  }
};

class AuroraGlobe {
  constructor(canvas, opts = {}) {
    GlobeData.build();
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.onPick = opts.onPick || (() => {});
    this.lat0 = opts.lat0 != null ? opts.lat0 : 62;
    this.lon0 = opts.lon0 != null ? opts.lon0 : 10;
    this.grid = null; this.kp = 2; this.spots = []; this.selected = null; this.home = null;
    this.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.autoSpin = !this.reduced; this.idleAt = 0; this.tween = null; this.dirty = true; this.slow = 0;
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.stars = Array.from({ length: 260 }, () => ({ x: rnd(), y: rnd(), r: rnd() * 1.2 + 0.2, tw: rnd() * 6.28, sp: 0.4 + rnd() * 1.4 }));
    this.font = getComputedStyle(document.body).fontFamily;
    this.raster = document.createElement('canvas');
    this.aur = document.createElement('canvas');
    this.glow = document.createElement('canvas');
    this.bind();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.running = true; this.last = performance.now();
    const loop = (t) => { if (!this.running) return; this.frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  destroy() { this.running = false; this.ro.disconnect(); }

  setGrid(grid) { this.grid = grid; this.dirty = this.dirtyRaster = true; }
  setKp(kp) { this.kp = kp || 0; }
  setSpots(spots) { this.spots = spots; this.dirty = true; }
  setHome(home) { this.home = home; this.dirty = true; }
  select(id) { this.selected = id; this.dirty = true; }
  view() { return { lat0: this.lat0, lon0: this.lon0 }; }
  focus(lat, lon, opts = {}) {
    const tilt = opts.tilt != null ? opts.tilt : Math.sign(lat || 1) * Math.min(72, Math.max(35, Math.abs(lat) - 4));
    let dLon = ((lon - this.lon0 + 540) % 360) - 180;
    this.tween = { from: [this.lat0, this.lon0], to: [tilt, this.lon0 + dLon], t0: performance.now(), dur: this.reduced ? 1 : 1100 };
    this.autoSpin = false; this.hold = !!opts.hold;
  }

  bind() {
    const c = this.c;
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, lat0: this.lat0, lon0: this.lon0, moved: 0 };
      this.tween = null; this.hold = false; c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag) { this.hover(e); return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
      const k = 90 / this.R;
      this.lon0 = drag.lon0 - dx * k;
      this.lat0 = Math.max(-89, Math.min(89, drag.lat0 + dy * k));
      this.autoSpin = false; this.idleAt = performance.now(); this.dirty = this.dirtyRaster = true;
    });
    this.up = (e) => {
      if (!drag) return;
      if (drag.moved < 6) this.pick(e);
      drag = null; this.idleAt = performance.now();
    };
    c.addEventListener('pointerup', this.up);
    c.addEventListener('pointercancel', () => { drag = null; });
    c.addEventListener('pointerleave', () => { c.style.cursor = ''; });
  }
  local(e) { const r = this.c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  hit(e) {
    const p = this.local(e);
    let best = null, bd = 22 * 22;
    for (const s of this.spots) {
      const q = this.project(s.lat, s.lon);
      if (q.z < 0.05) continue;
      const d = (q.X - p.x) ** 2 + (q.Y - p.y) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  hover(e) { this.c.style.cursor = this.hit(e) ? 'pointer' : 'grab'; }
  pick(e) { const s = this.hit(e); if (s) { this.select(s.id); this.onPick(s.id); } }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.c.getBoundingClientRect();
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.R = Math.min(this.w * 0.46, this.h * 0.43);
    this.cx = this.w / 2; this.cy = this.h * 0.53;
    // Raster resolution: enough for a smooth disc without per-frame cost exploding.
    this.alloc(Math.max(180, Math.min(this.cap || 420, Math.round(this.R * 2 * dpr * 0.6))));
  }
  alloc(N) {
    this.N = N; this.rastAt = 0; this.cost = 0;
    this.raster.width = this.raster.height = N;
    this.aur.width = this.aur.height = N;
    this.glow.width = this.glow.height = Math.max(40, Math.round(N / 6));
    this.base = this.raster.getContext('2d').createImageData(N, N);
    this.aurImg = this.aur.getContext('2d').createImageData(N, N);
    this.dirty = true;
  }

  // Orthographic projection of lat/lon (degrees) for the current view centre.
  project(lat, lon) {
    const p = lat * D2R, l = (lon - this.lon0) * D2R, p0 = this.lat0 * D2R;
    const sp = Math.sin(p), cp = Math.cos(p);
    const x = cp * Math.sin(l);
    const y = sp * Math.cos(p0) - cp * Math.sin(p0) * Math.cos(l);
    const z = sp * Math.sin(p0) + cp * Math.cos(p0) * Math.cos(l);
    return { X: this.cx + x * this.R, Y: this.cy - y * this.R, z };
  }

  frame(t) {
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    if (this.tween) {
      const k = Math.min(1, (t - this.tween.t0) / this.tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.lat0 = this.tween.from[0] + (this.tween.to[0] - this.tween.from[0]) * e;
      this.lon0 = this.tween.from[1] + (this.tween.to[1] - this.tween.from[1]) * e;
      if (k >= 1) { this.tween = null; this.idleAt = t; }
      this.dirty = this.dirtyRaster = true;
    } else if (!this.reduced && !this.autoSpin && !this.hold && t - this.idleAt > 6000) {
      this.autoSpin = true;
    }
    if (this.autoSpin) { this.lon0 += dt * 4; this.dirty = true; }
    if (this.reduced && !this.dirty) return;
    this.draw(t / 1000);
    this.dirty = false;
  }

  draw(time) {
    const ctx = this.ctx, w = this.w, h = this.h, R = this.R, cx = this.cx, cy = this.cy;
    if (!w || !h) return;
    const anim = this.reduced ? 0 : time;

    // Space.
    const bg = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, Math.max(w, h));
    bg.addColorStop(0, '#0a1430'); bg.addColorStop(1, '#03050d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    for (const s of this.stars) {
      ctx.globalAlpha = 0.25 + 0.55 * (this.reduced ? 0.7 : 0.5 + 0.5 * Math.sin(anim * s.sp + s.tw));
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.curtains(ctx, anim);

    // Atmosphere halo.
    const halo = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.14);
    halo.addColorStop(0, 'rgba(110,170,255,0.35)'); halo.addColorStop(1, 'rgba(110,170,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.14, 0, 6.283); ctx.fill();

    // The per-pixel pass runs at most ~30 fps and drops resolution on slow devices.
    const nowMs = performance.now();
    if (this.dirtyRaster || nowMs - this.rastAt > 33) {
      this.rasterise(anim);
      const cost = performance.now() - nowMs;
      this.rastAt = nowMs; this.dirtyRaster = false;
      this.cost = this.cost ? this.cost * 0.9 + cost * 0.1 : cost;
      if (this.cost > 14 && this.N > 200 && ++this.slow > 20) { this.cap = Math.round(this.N * 0.85); this.alloc(this.cap); this.slow = 0; }
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.raster, cx - R, cy - R, R * 2, R * 2);
    this.lines(ctx, GlobeData.circles, 'rgba(160,190,240,0.18)', 0.8, [3, 5]);
    this.lines(ctx, GlobeData.borders, 'rgba(170,195,235,0.16)', 0.6);
    this.lines(ctx, GlobeData.coast, 'rgba(175,205,245,0.42)', 0.8);
    ctx.restore();

    // Aurora: a soft upscaled glow (spills past the limb) plus the sharper layer.
    if (this.grid) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = this.glow.getContext('2d');
      g.clearRect(0, 0, this.glow.width, this.glow.height);
      g.drawImage(this.aur, 0, 0, this.glow.width, this.glow.height);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(this.glow, cx - R * 1.04, cy - R * 1.04, R * 2.08, R * 2.08);
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
      ctx.drawImage(this.aur, cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
    }

    // Night-side limb shading so the globe feels round.
    const shade = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.2, cx, cy, R);
    shade.addColorStop(0, 'rgba(255,255,255,0.05)'); shade.addColorStop(0.75, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,10,0.45)');
    ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();

    this.markers(ctx, anim);
  }

  // Per-pixel Earth (ocean/land/ice with day–night) and the aurora layer.
  rasterise(time) {
    const N = this.N, base = this.base.data, aur = this.aurImg.data;
    const p0 = this.lat0 * D2R, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
    const l0 = this.lon0 * D2R, sl0 = Math.sin(l0), cl0 = Math.cos(l0);
    const [sx, sy, sz] = Aurora.sunVector(new Date());
    const grid = this.grid, half = N / 2;
    const mask = GlobeData.mask, mw = GlobeData.mw, mh = GlobeData.mh, mkx = mw / 360, mky = mh / 180;
    const asin = Math.asin, atan2 = Math.atan2, sin = Math.sin, sqrt = Math.sqrt;
    base.fill(0); aur.fill(0);
    for (let j = 0; j < N; j++) {
      const y = (half - j - 0.5) / half;
      const xr = sqrt(Math.max(0, 1 - y * y));
      const i0 = Math.max(0, Math.floor(half - xr * half)), i1 = Math.min(N, Math.ceil(half + xr * half));
      for (let i = i0; i < i1; i++) {
        const x = (i + 0.5 - half) / half;
        const rr = x * x + y * y;
        if (rr > 1.0) continue;
        const z = sqrt(1 - rr);
        const sinLat = y * cp0 + z * sp0;
        const A = z * cp0 - y * sp0; // cos(lat)·cos(lon − lon0)
        const wx = A * cl0 - x * sl0, wy = A * sl0 + x * cl0;
        const lat = asin(sinLat) * R2D;
        const lon = atan2(wy, wx) * R2D;
        const sun = wx * sx + wy * sy + sinLat * sz; // sine of the sun's elevation
        const day = sun < -0.12 ? 0 : sun > 0.1 ? 1 : (sun + 0.12) / 0.22;
        const alat = lat < 0 ? -lat : lat;
        let mx = ((lon + 180) * mkx) | 0, my = ((90 - lat) * mky) | 0;
        if (mx >= mw) mx = mw - 1; if (my >= mh) my = mh - 1;
        const land = lat < -84 || mask[my * mw + mx];
        let r, g, b;
        if (land) {
          const ice = alat > 60 ? Math.min(1, (alat - 60) / 14) : 0;
          r = 18 + 34 * day; g = 28 + 54 * day; b = 48 + 38 * day;
          r += ice * (26 + 80 * day); g += ice * (32 + 82 * day); b += ice * (50 + 90 * day);
        } else {
          r = 5 + 15 * day; g = 11 + 38 * day; b = 26 + 72 * day;
        }
        // Faint warm glow along the terminator.
        const tw = 1 - Math.abs(sun + 0.03) / 0.07;
        if (tw > 0) { r += 16 * tw; g += 6 * tw; }
        const limb = 0.45 + 0.55 * z;
        const o = (j * N + i) * 4;
        base[o] = r * limb; base[o + 1] = g * limb; base[o + 2] = b * limb; base[o + 3] = 255;

        if (grid && alat > 35) {
          // Bilinear sample of the 1° OVATION grid.
          const gx = lon < 0 ? lon + 360 : lon, gy = lat + 90;
          const x0 = gx | 0, fx = gx - x0, x1 = x0 >= 359 ? 0 : x0 + 1;
          let y0 = gy | 0; if (y0 > 179) y0 = 179;
          const fy = gy - y0, r0 = y0 * 360, r1 = r0 + 360;
          const p = (grid[r0 + x0] * (1 - fx) + grid[r0 + x1] * fx) * (1 - fy) + (grid[r1 + x0] * (1 - fx) + grid[r1 + x1] * fx) * fy;
          if (p > 1) {
            const a = Math.min(1, (p - 1) / 32);
            const night = 0.3 + 0.7 * (1 - day);
            const shimmer = time ? 0.75 + 0.25 * sin(time * 1.6 + lon * 0.15 + lat * 0.8) * sin(time * 0.7 - lon * 0.05) : 1;
            // Teal at the faint edge, green in the body, violet where it is strongest.
            const hot = p > 30 ? Math.min(1, (p - 30) / 50) : 0;
            const cool = 1 - a;
            aur[o] = 50 + 150 * hot;
            aur[o + 1] = 255 - 120 * hot - 25 * cool;
            aur[o + 2] = 140 + 110 * hot + 70 * cool * cool;
            aur[o + 3] = 255 * a * night * shimmer * (0.6 + 0.4 * z);
          }
        }
      }
    }
    this.raster.getContext('2d').putImageData(this.base, 0, 0);
    this.aur.getContext('2d').putImageData(this.aurImg, 0, 0);
  }

  // Polylines on the visible hemisphere; segments break where they go behind the globe.
  lines(ctx, sets, color, width, dash) {
    const p0 = this.lat0 * D2R, sp0 = Math.sin(p0), cp0 = Math.cos(p0), l0 = this.lon0 * D2R;
    const R = this.R, cx = this.cx, cy = this.cy;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []);
    ctx.beginPath();
    for (const pts of sets) {
      let pen = false;
      for (let k = 0; k < pts.length; k += 3) {
        const sp = pts[k], cp = pts[k + 1], l = pts[k + 2] - l0;
        const cl = Math.cos(l);
        const z = sp * sp0 + cp * cp0 * cl;
        if (z < 0) { pen = false; continue; }
        const X = cx + cp * Math.sin(l) * R, Y = cy - (sp * cp0 - cp * sp0 * cl) * R;
        if (pen) ctx.lineTo(X, Y); else { ctx.moveTo(X, Y); pen = true; }
      }
    }
    ctx.stroke(); ctx.setLineDash([]);
  }

  // Decorative aurora curtains across the top of the sky; brighter when Kp is higher.
  curtains(ctx, time) {
    const w = this.w, h = this.h;
    const strength = Math.min(1, 0.35 + this.kp / 9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const bands = [
      { y: 0.08, amp: 0.05, f: 1.6, sp: 0.18, col: [70, 255, 170], a: 0.16 },
      { y: 0.14, amp: 0.04, f: 2.4, sp: -0.12, col: [90, 220, 255], a: 0.1 },
      { y: 0.05, amp: 0.035, f: 3.1, sp: 0.25, col: [180, 110, 255], a: 0.08 * (0.4 + this.kp / 6) }
    ];
    for (const b of bands) {
      const top = [], bottom = [];
      for (let x = 0; x <= w + 8; x += 8) {
        const u = x / w;
        const wave = Math.sin(u * 6.283 * b.f + time * b.sp) * 0.6 + Math.sin(u * 6.283 * b.f * 2.7 - time * b.sp * 1.7) * 0.4;
        const yy = (b.y + b.amp * wave) * h;
        top.push([x, yy - h * 0.06]); bottom.push([x, yy + h * (0.12 + 0.05 * Math.sin(u * 19 + time * 0.6))]);
      }
      const gr = ctx.createLinearGradient(0, (b.y - 0.1) * h, 0, (b.y + 0.24) * h);
      const [r, g, bl] = b.col;
      gr.addColorStop(0, `rgba(${r},${g},${bl},0)`);
      gr.addColorStop(0.55, `rgba(${r},${g},${bl},${b.a * strength})`);
      gr.addColorStop(1, `rgba(${r},${g},${bl},0)`);
      ctx.fillStyle = gr; ctx.beginPath();
      top.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i][0], bottom[i][1]);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  markers(ctx, time) {
    const all = this.home ? this.spots.concat([this.home]) : this.spots;
    const shown = [];
    for (const s of all) {
      const q = this.project(s.lat, s.lon);
      if (q.z < 0.02) continue;
      shown.push({ s, q });
    }
    const top = new Set(this.spots.slice().sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 3).filter(s => s.score > 0).map(s => s.id));
    for (const { s, q } of shown) {
      const sel = s.id === this.selected, isHome = s.home;
      const col = isHome ? '#f6b97c' : (s.color || '#9aa4c0');
      const fade = Math.min(1, q.z * 4);
      ctx.globalAlpha = fade;
      if (sel || top.has(s.id)) {
        const pulse = time ? 0.5 + 0.5 * Math.sin(time * 2.4) : 0.6;
        ctx.strokeStyle = col; ctx.lineWidth = 1.5;
        ctx.globalAlpha = fade * (0.35 + 0.4 * pulse);
        ctx.beginPath(); ctx.arc(q.X, q.Y, 9 + pulse * 5, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = fade;
      }
      ctx.fillStyle = col;
      ctx.shadowColor = col; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(q.X, q.Y, sel ? 5.5 : 4, 0, 6.283); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      if (sel || isHome || top.has(s.id)) {
        ctx.font = `${sel ? 600 : 500} ${sel ? 13 : 12}px ${this.font}`;
        ctx.fillStyle = sel ? '#fff' : 'rgba(238,241,251,0.85)';
        ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
        ctx.fillText(s.label || '', q.X + 9, q.Y - 7);
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
  }
}
