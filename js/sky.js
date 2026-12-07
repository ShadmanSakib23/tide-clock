// Canvas sky: gradient from sun altitude, sun, moon with phase, stars, clouds, rain, hills and a river.
class Sky {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.place = null;
    this.time = new Date();
    this.weather = { cloud: 0, code: 0 };
    this.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.stars = Array.from({ length: 180 }, () => ({ x: rnd(), y: rnd() * 0.72, r: rnd() * 1.3 + 0.3, tw: rnd() * 6.28, sp: 0.5 + rnd() * 1.5 }));
    this.clouds = Array.from({ length: 9 }, (_, i) => ({ x: rnd(), y: 0.08 + rnd() * 0.38, s: 0.6 + rnd() * 0.8, v: 0.004 + rnd() * 0.006, i }));
    this.drops = Array.from({ length: 140 }, () => ({ x: rnd(), y: rnd(), l: 0.02 + rnd() * 0.03, v: 0.6 + rnd() * 0.5 }));
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.last = performance.now();
    this.running = true;
    const loop = (t) => { if (!this.running) return; this.draw(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  destroy() { this.running = false; this.ro.disconnect(); }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.c.getBoundingClientRect();
    this.w = r.width; this.h = r.height;
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  set(place, time, weather) {
    this.place = place; this.time = time;
    if (weather) this.weather = weather;
  }
  // Map azimuth (from south, west positive) and altitude to screen; viewer faces the equator.
  project(az, alt, horizon) {
    const south = !this.place || this.place.lat >= 0;
    let a = south ? az : (az > 0 ? az - Math.PI : az + Math.PI);
    const x = this.w / 2 + (a / (Math.PI * 0.62)) * (this.w / 2);
    const y = horizon - (alt / (Math.PI / 2)) * horizon * 0.92;
    return { x, y };
  }
  draw(t) {
    const ctx = this.ctx, w = this.w, h = this.h;
    if (!w || !this.place) return;
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    const { lat, lon } = this.place;
    const sun = SunCalc.getPosition(this.time, lat, lon);
    const moon = SunCalc.getMoonPosition(this.time, lat, lon);
    const ill = SunCalc.getMoonIllumination(this.time);
    const altDeg = sun.altitude * 180 / Math.PI;
    const horizon = h * 0.72;
    const cloud = (this.weather.cloud || 0) / 100;
    const overcastDim = 1 - cloud * 0.35;

    // Sky gradient (greyed by cloud cover).
    let [top, bottom] = Astro.skyColors(altDeg);
    const grey = altDeg > -6 ? '#8a94a6' : '#1b1f2a';
    top = Astro.mix(top, grey, cloud * 0.45); bottom = Astro.mix(bottom, grey, cloud * 0.4);
    const g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // Stars fade in after civil twilight.
    const starA = Math.min(1, Math.max(0, (-altDeg - 4) / 10)) * (1 - cloud * 0.9);
    if (starA > 0.01) {
      ctx.fillStyle = '#fff';
      for (const s of this.stars) {
        const tw = this.reduced ? 0.8 : 0.6 + 0.4 * Math.sin(t / 1000 * s.sp + s.tw);
        ctx.globalAlpha = starA * tw;
        ctx.beginPath(); ctx.arc(s.x * w, s.y * horizon, s.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun with glow.
    const skyLine = horizon - h * 0.07; // sun/moon horizon sits on the hilltops
    const sp = this.project(sun.azimuth, sun.altitude, skyLine);
    if (sun.altitude > -0.12) {
      const glowR = Math.max(w, h) * (altDeg < 8 ? 0.45 : 0.3);
      const gl = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, glowR);
      gl.addColorStop(0, `rgba(255,${altDeg < 6 ? 170 : 235},${altDeg < 6 ? 90 : 190},${0.55 * overcastDim})`);
      gl.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 0, w, horizon);
      ctx.fillStyle = altDeg < 6 ? '#ffc98a' : '#fff6d8';
      ctx.globalAlpha = overcastDim;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, Math.max(14, w * 0.022), 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Moon with correct phase.
    const mp = this.project(moon.azimuth, moon.altitude, skyLine);
    if (moon.altitude > -0.05) {
      const r = Math.max(11, w * 0.016);
      const dayA = altDeg > 0 ? 0.55 : 1;
      ctx.save(); ctx.translate(mp.x, mp.y);
      const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 5);
      mg.addColorStop(0, `rgba(220,230,255,${0.25 * ill.fraction * dayA})`); mg.addColorStop(1, 'rgba(220,230,255,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, r * 5, 0, 6.283); ctx.fill();
      ctx.globalAlpha = dayA;
      ctx.fillStyle = altDeg > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(40,46,70,0.9)';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#eef1ff';
      ctx.fill(new Path2D(Astro.moonPath(r, ill.phase)));
      ctx.restore(); ctx.globalAlpha = 1;
    }

    // Clouds drift and take the sky's light.
    const nClouds = Math.round(cloud * this.clouds.length);
    if (nClouds) {
      const lit = altDeg > 4 ? '#ffffff' : altDeg > -4 ? '#f4b39a' : '#3a4160';
      for (let i = 0; i < nClouds; i++) {
        const c = this.clouds[i];
        if (!this.reduced) c.x = (c.x + c.v * dt) % 1.3;
        this.cloud(ctx, (c.x - 0.15) * w, c.y * horizon, c.s * Math.max(60, w * 0.09), lit, 0.35 + cloud * 0.4);
      }
    }

    // Hills and river.
    const dark = Math.min(1, Math.max(0, (6 - altDeg) / 18));
    const hill1 = Astro.mix('#3f6f5a', '#0c1220', dark), hill2 = Astro.mix('#2c5244', '#070b15', dark);
    this.hills(ctx, horizon - h * 0.04, h * 0.07, hill1, 1.3, 0.2);
    this.hills(ctx, horizon + h * 0.03, h * 0.05, hill2, 2.1, 1.7);
    const river = ctx.createLinearGradient(0, horizon + h * 0.12, 0, h);
    river.addColorStop(0, Astro.mix(bottom, '#000000', 0.25)); river.addColorStop(1, Astro.mix(top, '#000000', 0.4));
    ctx.fillStyle = river; ctx.fillRect(0, horizon + h * 0.12, w, h);
    // Reflection shimmer of the sun or moon.
    const src = sun.altitude > -0.05 ? { p: sp, col: '255,200,140', a: 0.5 * overcastDim } : (moon.altitude > 0 ? { p: mp, col: '220,230,255', a: 0.35 * ill.fraction } : null);
    if (src && src.p.x > -50 && src.p.x < w + 50) {
      for (let i = 0; i < 14; i++) {
        const yy = horizon + h * 0.13 + i * (h * 0.012);
        const ww = (10 + i * 4) * (0.7 + 0.3 * Math.sin(t / 600 + i));
        ctx.fillStyle = `rgba(${src.col},${src.a * (1 - i / 14)})`;
        ctx.fillRect(src.p.x - ww / 2, yy, ww, 1.6);
      }
    }

    // Rain.
    if (Weather.isRain(this.weather.code)) {
      ctx.strokeStyle = 'rgba(200,215,235,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of this.drops) {
        if (!this.reduced) { d.y += d.v * dt; if (d.y > 1) d.y -= 1; }
        const x = d.x * w, y = d.y * h;
        ctx.moveTo(x, y); ctx.lineTo(x - 2, y + d.l * h);
      }
      ctx.stroke();
    }
    // Fog.
    if (Weather.isFog(this.weather.code)) {
      const fg = ctx.createLinearGradient(0, horizon - h * 0.25, 0, h);
      fg.addColorStop(0, 'rgba(200,205,215,0)'); fg.addColorStop(0.5, 'rgba(200,205,215,0.45)'); fg.addColorStop(1, 'rgba(200,205,215,0.3)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
    }
  }
  cloud(ctx, x, y, s, col, a) {
    ctx.fillStyle = col; ctx.globalAlpha = a;
    ctx.beginPath();
    // moveTo before each ellipse so the sub-paths aren't joined by stray lines.
    for (const [ex, ey, rx, ry] of [[0, 0, 1, 0.32], [-0.45, 0.06, 0.5, 0.26], [0.5, 0.05, 0.55, 0.25], [0.1, -0.15, 0.45, 0.3]]) {
      ctx.moveTo(x + (ex + rx) * s, y + ey * s);
      ctx.ellipse(x + ex * s, y + ey * s, rx * s, ry * s, 0, 0, 6.283);
    }
    ctx.fill(); ctx.globalAlpha = 1;
  }
  hills(ctx, base, amp, col, freq, ph) {
    const w = this.w;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, this.h);
    for (let x = 0; x <= w; x += 8) {
      const u = x / w;
      ctx.lineTo(x, base - amp * (0.6 * Math.sin(u * 6.28 * freq + ph) + 0.4 * Math.sin(u * 6.28 * freq * 2.3 + ph * 2)));
    }
    ctx.lineTo(w, this.h); ctx.closePath(); ctx.fill();
  }
}
