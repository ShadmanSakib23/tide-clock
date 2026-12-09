// Canvas sky: gradient from sun altitude, a living sun and moon, stars, clouds and rain moved by the real wind,
// air haze from AQI, heat shimmer on hot days, and hills with trees that sway in the wind.
const clamp01 = (v) => Math.max(0, Math.min(1, v));

class Sky {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.place = null;
    this.time = new Date();
    this.weather = Sky.calm();
    this.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.stars = Array.from({ length: 180 }, () => ({ x: rnd(), y: rnd() * 0.72, r: rnd() * 1.3 + 0.3, tw: rnd() * 6.28, sp: 0.5 + rnd() * 1.5 }));
    this.clouds = Array.from({ length: 9 }, (_, i) => ({ x: rnd() * 1.3, y: 0.08 + rnd() * 0.38, s: 0.6 + rnd() * 0.8, v: 0.004 + rnd() * 0.006, i }));
    this.drops = Array.from({ length: 140 }, () => ({ x: rnd(), y: rnd(), l: 0.02 + rnd() * 0.03, v: 0.6 + rnd() * 0.5 }));
    this.motes = Array.from({ length: 46 }, () => ({ x: rnd(), y: 0.25 + rnd() * 0.6, r: 0.6 + rnd() * 1.2, ph: rnd() * 6.28, v: 0.5 + rnd() }));
    this.streaks = Array.from({ length: 12 }, () => ({ x: rnd(), y: 0.1 + rnd() * 0.55, l: 0.04 + rnd() * 0.06, v: 0.8 + rnd() * 0.8 }));
    // Trees on the near hill: [position, kind, size, sway phase].
    this.trees = [[0.05, 'palm', 1.15], [0.11, 'round', 0.8], [0.17, 'palm', 0.9], [0.36, 'round', 0.7], [0.42, 'palm', 1.0],
      [0.68, 'palm', 0.85], [0.75, 'round', 0.95], [0.88, 'palm', 1.2], [0.95, 'round', 0.75]].map(([u, kind, k]) => ({ u, kind, k, ph: rnd() * 6.28 }));
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.last = performance.now();
    this.running = true;
    const loop = (t) => { if (!this.running) return; this.draw(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  static calm() { return { cloud: 0, code: 0, wind: 6, windDir: 270, temp: 24, hum: 60, uv: 0, aqi: null }; }
  destroy() { this.running = false; this.ro.disconnect(); }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.c.getBoundingClientRect();
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  set(place, time, weather) {
    this.place = place; this.time = time;
    this.weather = Object.assign(Sky.calm(), weather || {});
    for (const k of Object.keys(this.weather)) if (this.weather[k] == null) this.weather[k] = Sky.calm()[k];
    // Sideways part of the wind as seen on screen. The viewer faces the equator, and the
    // meteorological direction is where the wind comes from.
    const toward = (this.weather.windDir + 180) * Math.PI / 180;
    const east = Math.sin(toward);
    this.windX = (place && place.lat < 0) ? east : -east;
    this.windN = clamp01(this.weather.wind / 45);
  }
  // Map azimuth (from south, west positive) and altitude to screen; viewer faces the equator.
  project(az, alt, horizon) {
    const south = !this.place || this.place.lat >= 0;
    let a = south ? az : (az > 0 ? az - Math.PI : az + Math.PI);
    const x = this.w / 2 + (a / (Math.PI * 0.62)) * (this.w / 2);
    const y = horizon - (alt / (Math.PI / 2)) * horizon * 0.92;
    return { x, y };
  }
  hillY(base, amp, freq, ph, u) {
    return base - amp * (0.6 * Math.sin(u * 6.28 * freq + ph) + 0.4 * Math.sin(u * 6.28 * freq * 2.3 + ph * 2));
  }

  draw(t) {
    const ctx = this.ctx, w = this.w, h = this.h;
    if (!w || !this.place) return;
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    const sec = this.reduced ? 0 : t / 1000;
    const wx = this.weather;
    const { lat, lon } = this.place;
    const sun = SunCalc.getPosition(this.time, lat, lon);
    const moon = SunCalc.getMoonPosition(this.time, lat, lon);
    const ill = SunCalc.getMoonIllumination(this.time);
    const altDeg = sun.altitude * 180 / Math.PI;
    const horizon = h * 0.72;
    const cloud = (wx.cloud || 0) / 100;
    const overcastDim = 1 - cloud * 0.35;
    const heat = clamp01((wx.temp - 28) / 10);   // 28° → 0, 38° → 1
    const cold = clamp01((8 - wx.temp) / 15);     // 8° → 0, −7° → 1
    const aqiN = wx.aqi == null ? 0 : clamp01((wx.aqi - 50) / 200);
    const windX = this.windX || 0, windN = this.windN || 0;
    const windSign = Math.abs(windX) < 0.15 ? 1 : Math.sign(windX);

    // Sky gradient (greyed by cloud cover).
    let [top, bottom] = Astro.skyColors(altDeg);
    const grey = altDeg > -6 ? '#8a94a6' : '#1b1f2a';
    top = Astro.mix(top, grey, cloud * 0.45); bottom = Astro.mix(bottom, grey, cloud * 0.4);
    const g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // Stars fade in after civil twilight (cold, dry air makes them crisper).
    const starA = Math.min(1, Math.max(0, (-altDeg - 4) / 10)) * (1 - cloud * 0.9) * (1 - aqiN * 0.4);
    if (starA > 0.01) {
      ctx.fillStyle = '#fff';
      for (const s of this.stars) {
        const tw = this.reduced ? 0.8 : 0.6 + 0.4 * Math.sin(sec * s.sp * (1 + cold * 0.6) + s.tw);
        ctx.globalAlpha = starA * tw;
        ctx.beginPath(); ctx.arc(s.x * w, s.y * horizon, s.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    const skyLine = horizon - h * 0.07; // sun/moon horizon sits on the hilltops
    const sp = this.project(sun.azimuth, sun.altitude, skyLine);
    this.drawSun(ctx, sp, altDeg, sec, { cloud, overcastDim, heat, cold, horizon });
    const mp = this.project(moon.azimuth, moon.altitude, skyLine);
    this.drawMoon(ctx, mp, moon, ill, altDeg, sec, { cloud });

    // Clouds drift with the real wind.
    const nClouds = Math.round(cloud * this.clouds.length);
    if (nClouds) {
      const lit = altDeg > 4 ? '#ffffff' : altDeg > -4 ? '#f4b39a' : '#3a4160';
      const speed = (0.35 + windN * 4) * windSign;
      for (let i = 0; i < nClouds; i++) {
        const c = this.clouds[i];
        if (!this.reduced) {
          c.x += c.v * dt * speed;
          if (c.x > 1.4) c.x -= 1.6; else if (c.x < -0.2) c.x += 1.6;
        }
        this.cloud(ctx, (c.x - 0.15) * w, c.y * horizon, c.s * Math.max(60, w * 0.09), lit, 0.35 + cloud * 0.4);
      }
    }

    // Polluted air: a brownish haze that thickens toward the horizon.
    if (aqiN > 0.02) {
      const hz = ctx.createLinearGradient(0, horizon - h * 0.4, 0, horizon + h * 0.05);
      const hc = altDeg > -4 ? '179,155,122' : '58,53,48';
      hz.addColorStop(0, `rgba(${hc},0)`); hz.addColorStop(1, `rgba(${hc},${0.42 * aqiN})`);
      ctx.fillStyle = hz; ctx.fillRect(0, 0, w, horizon + h * 0.05);
    }

    // Hills, trees and river.
    const dark = Math.min(1, Math.max(0, (6 - altDeg) / 18));
    const hill1 = Astro.mix('#3f6f5a', '#0c1220', dark), hill2 = Astro.mix('#2c5244', '#070b15', dark);
    const H1 = [horizon - h * 0.04, h * 0.07, 1.3, 0.2], H2 = [horizon + h * 0.03, h * 0.05, 2.1, 1.7];
    this.hills(ctx, ...H1, hill1);
    this.drawTrees(ctx, H2, Astro.mix(hill2, '#000000', 0.12), sec, windX, windN);
    this.hills(ctx, ...H2, hill2);
    const river = ctx.createLinearGradient(0, horizon + h * 0.12, 0, h);
    river.addColorStop(0, Astro.mix(bottom, '#000000', 0.25)); river.addColorStop(1, Astro.mix(top, '#000000', 0.4));
    ctx.fillStyle = river; ctx.fillRect(0, horizon + h * 0.12, w, h);
    // Reflection of the sun or moon; choppier when it's windy.
    const src = sun.altitude > -0.05 ? { p: sp, col: '255,200,140', a: 0.5 * overcastDim } : (moon.altitude > 0 ? { p: mp, col: '220,230,255', a: 0.35 * ill.fraction } : null);
    if (src && src.p.x > -50 && src.p.x < w + 50) {
      const chop = 1 + windN * 2.5;
      for (let i = 0; i < 14; i++) {
        const yy = horizon + h * 0.13 + i * (h * 0.012);
        const ww = (10 + i * 4) * (0.7 + 0.3 * Math.sin(sec * 1.7 * chop + i)) * (1 + windN * 0.6);
        const shift = Math.sin(sec * 1.1 * chop + i * 1.3) * windN * 6;
        ctx.fillStyle = `rgba(${src.col},${src.a * (1 - i / 14)})`;
        ctx.fillRect(src.p.x - ww / 2 + shift, yy, ww, 1.6);
      }
    }

    // Heat shimmer: the air above the hills wobbles on hot sunny days.
    if (heat > 0 && altDeg > 3 && !this.reduced && cloud < 0.85) this.shimmer(ctx, horizon, heat * (1 - cloud * 0.6), sec);

    this.drawAir(ctx, altDeg, sec, dt, { horizon, cloud, aqiN, windX, windN, windSign, sp, heat });

    // Rain, slanted and pushed by the wind.
    if (Weather.isRain(wx.code)) {
      const slant = windSign * (0.15 + windN * 0.9);
      ctx.strokeStyle = 'rgba(200,215,235,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of this.drops) {
        if (!this.reduced) {
          d.y += d.v * dt; d.x += slant * d.v * dt * 0.35;
          if (d.y > 1) d.y -= 1;
          if (d.x > 1.05) d.x -= 1.1; else if (d.x < -0.05) d.x += 1.1;
        }
        const x = d.x * w, y = d.y * h, len = d.l * h;
        ctx.moveTo(x, y); ctx.lineTo(x + slant * len * 0.6, y + len);
      }
      ctx.stroke();
    }
    // Fog.
    if (Weather.isFog(wx.code)) {
      const fg = ctx.createLinearGradient(0, horizon - h * 0.25, 0, h);
      fg.addColorStop(0, 'rgba(200,205,215,0)'); fg.addColorStop(0.5, 'rgba(200,205,215,0.45)'); fg.addColorStop(1, 'rgba(200,205,215,0.3)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
    }
  }

  // The sun: bigger and redder near the horizon, white-hot at midday, with slowly turning rays
  // whose strength follows clear sky and UV, and a horizon glow at sunrise and sunset.
  drawSun(ctx, sp, altDeg, sec, o) {
    if (altDeg < -7) return;
    const w = this.w, h = this.h;
    const low = clamp01(1 - altDeg / 18);
    const clear = 1 - o.cloud;
    const uvN = clamp01((this.weather.uv || 0) / 10);

    // Sunrise/sunset band along the horizon on the sun's side (visible a little before sunrise too).
    if (altDeg < 14) {
      const band = clamp01((altDeg + 7) / 7) * clamp01((14 - altDeg) / 10);
      ctx.save();
      ctx.translate(sp.x, o.horizon - h * 0.07); ctx.scale(1, 0.28);
      const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.75);
      bg.addColorStop(0, `rgba(255,150,80,${0.5 * band * (0.4 + 0.6 * clear)})`);
      bg.addColorStop(0.5, `rgba(255,110,90,${0.18 * band * (0.4 + 0.6 * clear)})`);
      bg.addColorStop(1, 'rgba(255,110,90,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, w * 0.75, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    if (altDeg < -0.9) return;

    const r = Math.max(14, w * 0.022) * (1 + 0.32 * low);
    const warm = Astro.mix('#ff6f3c', '#ffc98a', clamp01((altDeg + 1) / 7));
    let core = Astro.mix(warm, '#fff7e0', clamp01((altDeg - 6) / 16));
    if (o.cold) core = Astro.mix(core, '#eef3ff', o.cold * 0.35 * (1 - low));
    const pulse = this.reduced ? 1 : 1 + 0.06 * Math.sin(sec * 1.1) + 0.03 * Math.sin(sec * 2.7);

    // Wide atmospheric glow; stronger on hot days.
    const glowR = Math.max(w, h) * (low > 0.6 ? 0.45 : 0.3) * (1 + 0.2 * o.heat);
    const gl = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, glowR);
    gl.addColorStop(0, `rgba(255,${altDeg < 6 ? 170 : 235},${altDeg < 6 ? 90 : 190},${(0.5 + 0.15 * o.heat) * o.overcastDim})`);
    gl.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, w, o.horizon);

    // Rays: slowly turning, breathing; longer at golden hour, brighter with high UV, gone under heavy cloud.
    const rayA = 0.2 * clear * clear * (0.5 + 0.5 * uvN + 0.3 * low) * o.overcastDim;
    if (rayA > 0.01) {
      const n = 16, rot = sec * 0.025;
      const maxL = r * (3 + 1.6 * o.heat + 1.4 * low + 1.2 * uvN);
      const rg = ctx.createRadialGradient(sp.x, sp.y, r * 0.8, sp.x, sp.y, maxL);
      rg.addColorStop(0, `rgba(255,236,190,${rayA})`); rg.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = rg; ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const a = rot + k * 6.283 / n;
        const len = maxL * (0.6 + 0.4 * Math.sin(sec * 0.7 + k * 1.9));
        const wd = 0.05 + 0.03 * (k % 2);
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(sp.x + Math.cos(a - wd) * len, sp.y + Math.sin(a - wd) * len);
        ctx.lineTo(sp.x + Math.cos(a + wd) * len, sp.y + Math.sin(a + wd) * len);
        ctx.closePath();
      }
      ctx.fill();
    }

    // Corona around the disc, breathing gently.
    const cr = r * 2.2 * pulse;
    const co = ctx.createRadialGradient(sp.x, sp.y, r * 0.9, sp.x, sp.y, cr);
    co.addColorStop(0, `rgba(255,${low > 0.6 ? 190 : 240},${low > 0.6 ? 120 : 200},${0.55 * o.overcastDim})`);
    co.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = co; ctx.beginPath(); ctx.arc(sp.x, sp.y, cr, 0, 6.283); ctx.fill();

    // The disc; near the horizon it flattens slightly, like the real low sun.
    ctx.save();
    ctx.globalAlpha = o.overcastDim * (1 - o.cloud * 0.35);
    ctx.translate(sp.x, sp.y); ctx.scale(1, 1 - 0.12 * low * low);
    const disc = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    disc.addColorStop(0, '#ffffff'); disc.addColorStop(0.55, core); disc.addColorStop(1, Astro.mix(core, warm, 0.6));
    ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    ctx.restore();

    // Golden-hour flare: a soft horizontal streak through the low sun.
    if (low > 0.55 && clear > 0.3) {
      const fa = (low - 0.55) / 0.45 * clear * 0.35;
      ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(1, 0.06);
      const fl = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.4);
      fl.addColorStop(0, `rgba(255,210,150,${fa})`); fl.addColorStop(1, 'rgba(255,210,150,0)');
      ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(0, 0, w * 0.4, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  // The moon with its real phase, a slowly breathing glow, earthshine on crescents,
  // and a faint halo on humid nights with thin cloud.
  drawMoon(ctx, mp, moon, ill, altDeg, sec, o) {
    if (moon.altitude <= -0.05) return;
    const w = this.w;
    const r = Math.max(11, w * 0.016);
    const dayA = altDeg > 0 ? 0.55 : 1;
    const breathe = this.reduced ? 1 : 0.9 + 0.1 * Math.sin(sec * 0.6);
    ctx.save(); ctx.translate(mp.x, mp.y);
    const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 6);
    mg.addColorStop(0, `rgba(220,230,255,${0.28 * ill.fraction * dayA * breathe})`); mg.addColorStop(1, 'rgba(220,230,255,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, r * 6, 0, 6.283); ctx.fill();
    // Halo (ice crystals in thin high cloud).
    if (altDeg < -4 && this.weather.hum >= 80 && o.cloud > 0.15 && o.cloud < 0.75 && ill.fraction > 0.3) {
      const hr = r * 9;
      const hg = ctx.createRadialGradient(0, 0, hr * 0.85, 0, 0, hr * 1.12);
      hg.addColorStop(0, 'rgba(220,230,255,0)'); hg.addColorStop(0.5, `rgba(220,230,255,${0.1 * breathe})`); hg.addColorStop(1, 'rgba(220,230,255,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, hr * 1.12, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = dayA;
    // Dark side: faint earthshine on a thin crescent at night.
    const earthshine = altDeg < -6 ? Math.pow(1 - ill.fraction, 2) : 0;
    ctx.fillStyle = altDeg > 0 ? 'rgba(255,255,255,0.08)' : Astro.mix('#282e46', '#5a6286', earthshine);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#eef1ff';
    ctx.fill(new Path2D(Astro.moonPath(r, ill.phase)));
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // Air you can see: dust motes catching the sunlight (more in polluted air), and streaks on windy days.
  drawAir(ctx, altDeg, sec, dt, o) {
    if (this.reduced) return;
    const w = this.w, h = this.h;
    if (altDeg > 0 && o.cloud < 0.9) {
      const lowSun = clamp01(1 - altDeg / 25);
      const a = (0.12 + 0.35 * o.aqiN + 0.25 * lowSun) * (1 - o.cloud * 0.8);
      const n = Math.round(this.motes.length * (0.4 + 0.6 * Math.max(o.aqiN, lowSun * 0.6)));
      ctx.fillStyle = altDeg < 10 ? '#ffd9a0' : '#fff3d6';
      for (let i = 0; i < n; i++) {
        const m = this.motes[i];
        m.x += (o.windSign * (0.004 + o.windN * 0.05) * m.v) * dt;
        if (m.x > 1.02) m.x -= 1.04; else if (m.x < -0.02) m.x += 1.04;
        const y = (m.y + 0.015 * Math.sin(sec * 0.6 * m.v + m.ph)) * o.horizon;
        // Brighter near the sun, like dust in a sunbeam.
        const near = 1 - clamp01(Math.hypot(m.x * w - o.sp.x, y - o.sp.y) / (w * 0.6));
        ctx.globalAlpha = a * (0.35 + 0.65 * near) * (0.6 + 0.4 * Math.sin(sec * 2 + m.ph));
        ctx.beginPath(); ctx.arc(m.x * w, y, m.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Wind streaks once it's properly breezy (~20 km/h+).
    const sA = clamp01((o.windN - 0.4) / 0.5);
    if (sA > 0) {
      ctx.strokeStyle = altDeg > -4 ? 'rgba(255,255,255,0.5)' : 'rgba(180,195,230,0.35)';
      ctx.lineWidth = 1;
      for (const s of this.streaks) {
        s.x += o.windSign * s.v * (0.15 + o.windN * 0.35) * dt;
        if (s.x > 1.2) s.x -= 1.4; else if (s.x < -0.2) s.x += 1.4;
        const fade = Math.sin(clamp01((s.x + 0.2) / 1.4) * Math.PI);
        ctx.globalAlpha = 0.22 * sA * fade;
        const x = s.x * w, y = s.y * o.horizon + Math.sin(sec * 1.5 + s.v * 9) * 3;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - o.windSign * s.l * w, y + 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Heat haze: re-draw thin horizontal slices of the scene just above the hills with a wavy offset.
  shimmer(ctx, horizon, k, sec) {
    const h = this.h, w = this.w, dpr = this.dpr || 1;
    const y0 = horizon - h * 0.16, y1 = horizon + h * 0.02, step = 3;
    for (let y = y0; y < y1; y += step) {
      const fall = 1 - Math.abs((y - (horizon - h * 0.05)) / (h * 0.11));
      if (fall <= 0) continue;
      const off = Math.sin(sec * 7 + y * 0.35) * 1.8 * k * fall;
      ctx.drawImage(this.c, 0, Math.round(y * dpr), Math.round(w * dpr), Math.round(step * dpr), off, y, w, step);
    }
  }

  // Palm and round trees standing on the near hill, swaying with the wind and leaning downwind.
  drawTrees(ctx, H2, col, sec, windX, windN) {
    const w = this.w, h = this.h;
    const [base, amp, freq, ph] = H2;
    const amp0 = 0.025 + 0.22 * windN;
    const lean = windX * amp0 * 0.7;
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
    for (const tr of this.trees) {
      const x = tr.u * w;
      const y = this.hillY(base, amp, freq, ph, tr.u) + 2;
      const H = h * 0.11 * tr.k;
      const gust = 0.65 + 0.35 * Math.sin(sec * 0.37 + tr.ph) * Math.sin(sec * 0.23 + tr.ph * 2);
      const s = this.reduced ? lean : lean + amp0 * gust * Math.sin(sec * (1.1 + windN * 1.6) + tr.ph);
      if (tr.kind === 'palm') this.palm(ctx, x, y, H, s, sec, tr.ph, windN);
      else this.roundTree(ctx, x, y, H * 0.85, s);
    }
  }
  palm(ctx, x, y, H, s, sec, ph, windN) {
    const tx = x + Math.sin(s) * H * 0.55, ty = y - H * Math.cos(s * 0.5);
    ctx.lineWidth = Math.max(1.5, H * 0.055);
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.sin(s) * H * 0.1 + H * 0.05, y - H * 0.55, tx, ty); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, H * 0.045);
    const L = H * 0.5;
    for (let k = 0; k < 7; k++) {
      const flutter = this.reduced ? 0 : (0.06 + windN * 0.18) * Math.sin(sec * (3 + windN * 4) + k * 1.3 + ph);
      const a = -Math.PI / 2 + (k - 3) * 0.52 + s * 1.6 + flutter;
      const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L + L * 0.45 * Math.abs(Math.cos(a));
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * L * 0.55, ty + Math.sin(a) * L * 0.55 - L * 0.18, ex, ey);
      ctx.stroke();
    }
  }
  roundTree(ctx, x, y, H, s) {
    const tx = x + Math.sin(s) * H * 0.35, ty = y - H * 0.55;
    ctx.lineWidth = Math.max(1.5, H * 0.07);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    const sway = Math.sin(s) * H * 0.12;
    ctx.beginPath();
    for (const [dx, dy, rr] of [[0, -0.16, 0.3], [-0.2, 0.02, 0.22], [0.21, 0.03, 0.23], [0.02, 0.06, 0.24]]) {
      const cx = tx + dx * H + sway * (1 + dy), cy = ty + dy * H;
      ctx.moveTo(cx + rr * H, cy); ctx.arc(cx, cy, rr * H, 0, 6.283);
    }
    ctx.fill();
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
  hills(ctx, base, amp, freq, ph, col) {
    const w = this.w;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, this.h);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, this.hillY(base, amp, freq, ph, x / w));
    ctx.lineTo(w, this.h); ctx.closePath(); ctx.fill();
  }
}
