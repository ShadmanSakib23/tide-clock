// Compare page: up to three places side by side — live skies, the day as a strip, and head-to-head cards.
// Depends on App, Pages, Store, Weather, Astro, Sky, Aurora, I18N and the helpers t/n/esc from app.js.
const CMP_COLORS = ['#f6b97c', '#7fb2ff', '#c792ff'];
const CMP_CITIES = {
  dhaka: { name: 'Dhaka', bn: 'ঢাকা', region: 'Bangladesh', lat: 23.8103, lon: 90.4125, tz: 'Asia/Dhaka' },
  chattogram: { name: 'Chattogram', bn: 'চট্টগ্রাম', region: 'Bangladesh', lat: 22.3569, lon: 91.7832, tz: 'Asia/Dhaka' },
  sylhet: { name: 'Sylhet', bn: 'সিলেট', region: 'Bangladesh', lat: 24.8949, lon: 91.8687, tz: 'Asia/Dhaka' },
  coxsbazar: { name: "Cox's Bazar", bn: 'কক্সবাজার', region: 'Bangladesh', lat: 21.4272, lon: 92.0058, tz: 'Asia/Dhaka' },
  london: { name: 'London', bn: 'লন্ডন', region: 'United Kingdom', lat: 51.5072, lon: -0.1276, tz: 'Europe/London' },
  dubai: { name: 'Dubai', bn: 'দুবাই', region: 'UAE', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' },
  tromso: { name: 'Tromsø', bn: 'ত্রমসো', region: 'Norway', lat: 69.6492, lon: 18.9553, tz: 'Europe/Oslo' },
  sydney: { name: 'Sydney', bn: 'সিডনি', region: 'Australia', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' },
  newyork: { name: 'New York', bn: 'নিউ ইয়র্ক', region: 'United States', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
  toronto: { name: 'Toronto', bn: 'টরন্টো', region: 'Canada', lat: 43.6532, lon: -79.3832, tz: 'America/Toronto' },
  makkah: { name: 'Makkah', bn: 'মক্কা', region: 'Saudi Arabia', lat: 21.3891, lon: 39.8579, tz: 'Asia/Riyadh' },
  kualalumpur: { name: 'Kuala Lumpur', bn: 'কুয়ালালামপুর', region: 'Malaysia', lat: 3.139, lon: 101.6869, tz: 'Asia/Kuala_Lumpur' }
};
const CMP_PRESETS = [['dhaka', 'london', 'dubai'], ['dhaka', 'tromso', 'sydney'], ['chattogram', 'sylhet', 'coxsbazar'], ['makkah', 'kualalumpur', 'toronto']];

const cmpPlace = (key) => Object.assign({ id: `${CMP_CITIES[key].lat.toFixed(3)},${CMP_CITIES[key].lon.toFixed(3)}` }, CMP_CITIES[key]);
const cmpName = (p) => (I18N.lang === 'bn' && p.bn) ? p.bn : App.placeName(p);

Pages.compare = {
  ownData: true,
  day: 0, offsetMin: 0, cities: null, gen: 0,

  // Cities come from a shared link first, then the last comparison, then sensible defaults.
  initCities() {
    const q = (location.hash.split('?')[1] || '');
    const c = new URLSearchParams(q).get('c');
    if (c) {
      const list = c.split('|').map(s => {
        const [name, lat, lon, tz] = s.split('~');
        if (!name || isNaN(+lat) || isNaN(+lon) || !tz) return null;
        const known = Object.values(CMP_CITIES).find(k => k.name === name);
        return Object.assign({ id: `${(+lat).toFixed(3)},${(+lon).toFixed(3)}`, name, region: '', lat: +lat, lon: +lon, tz }, known ? { bn: known.bn, region: known.region } : {});
      }).filter(Boolean).slice(0, 3);
      if (list.length) { this.cities = list; this.save(); return; }
    }
    if (this.cities) return;
    const saved = Store.get('compare', null);
    if (saved && saved.length) { this.cities = saved.slice(0, 3); return; }
    const first = Object.assign({}, App.place);
    const others = ['london', 'dubai', 'tromso'].map(cmpPlace).filter(p => p.id !== `${first.lat.toFixed(3)},${first.lon.toFixed(3)}` && p.name !== first.name);
    this.cities = [first].concat(others).slice(0, 3);
  },
  save() { Store.set('compare', this.cities); },
  shareUrl() {
    const c = this.cities.map(p => [p.name, p.lat.toFixed(4), p.lon.toFixed(4), p.tz].join('~')).join('|');
    return location.origin + location.pathname + '#/compare?c=' + encodeURIComponent(c);
  },

  html() {
    this.initCities();
    return `<h1 class="page-title">${t('nav_compare')} <span class="muted">· ${t('cmpSub')}</span></h1>
    <section class="card cmp-pick">
      <div class="cmp-chips" id="cmp-chips"></div>
      <div class="cmp-search">
        <input id="cmp-q" type="search" placeholder="${esc(t('cmpAdd'))}" autocomplete="off" aria-label="${esc(t('cmpAdd'))}">
        <ul id="cmp-results" class="results"></ul>
      </div>
      <div class="cmp-quick" id="cmp-quick"></div>
    </section>
    <nav class="cmp-days" id="cmp-days" aria-label="${esc(t('cmpDay'))}"></nav>
    <section class="cmp-skies" id="cmp-skies"></section>
    <div class="card cmp-scrub">
      <div class="scrub">
        <input type="range" id="cmp-scrub" min="-720" max="720" step="5" value="${this.offsetMin}" aria-label="${esc(t('cmpScrub'))}">
        <button id="cmp-now" class="chip ${this.offsetMin ? '' : 'hide'}">${t('now')}</button>
      </div>
      <div class="scrub-hint muted">${t('cmpScrub')}</div>
    </div>
    <section class="card">
      <h3>🗓️ ${t('cmpDayStrip')}</h3>
      <div id="cmp-strips" class="strips"></div>
      <p class="muted small">${t('cmpStripHelp')}</p>
    </section>
    <h3 class="section-h">⚔️ ${t('cmpHeadToHead')}</h3>
    <section class="cmp-cats" id="cmp-cats"></section>`;
  },

  mount() {
    const gen = ++this.gen;
    this.alive = () => gen === this.gen;
    this.skies = [];
    this.data = {};
    this.sig = null;
    App.onLeave(() => { this.skies.forEach(s => s.destroy()); this.skies = []; this.gen++; });

    const q = document.getElementById('cmp-q'), res = document.getElementById('cmp-results');
    let timer, found = [];
    q.addEventListener('input', () => {
      clearTimeout(timer);
      const v = q.value.trim();
      if (v.length < 2) { res.innerHTML = ''; return; }
      timer = setTimeout(async () => {
        try { found = await Weather.search(v); } catch (e) { found = []; }
        if (!this.alive()) return;
        res.innerHTML = found.length ? found.map((r, i) => `<li><button data-i="${i}"><b>${esc(r.name)}</b> <span class="muted">${esc(r.region)}</span></button></li>`).join('') : `<li class="muted">${t('noResults')}</li>`;
      }, 300);
    });
    res.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const r = found[+b.dataset.i];
      this.add(Object.assign({ id: `${r.lat.toFixed(3)},${r.lon.toFixed(3)}` }, r));
      q.value = ''; res.innerHTML = '';
    });
    document.querySelector('.cmp-pick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'rm') { this.cities = this.cities.filter(p => p.id !== b.dataset.id); this.changed(); }
      if (act === 'add') { const p = App.places.find(x => x.id === b.dataset.id); if (p) this.add(Object.assign({}, p)); }
      if (act === 'preset') { this.cities = CMP_PRESETS[+b.dataset.i].map(cmpPlace); this.changed(); }
      if (act === 'share') {
        const url = this.shareUrl();
        const done = () => { b.textContent = '✓ ' + t('cmpCopied'); setTimeout(() => { if (b.isConnected) b.textContent = '🔗 ' + t('cmpShare'); }, 1800); };
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => window.prompt(t('cmpShare'), url));
        else window.prompt(t('cmpShare'), url);
      }
    });
    document.getElementById('cmp-days').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-d]'); if (!b) return;
      this.day = +b.dataset.d; this.offsetMin = 0;
      document.getElementById('cmp-scrub').value = 0;
      this.dayChips(); this.refresh();
    });
    const scrub = document.getElementById('cmp-scrub');
    scrub.addEventListener('input', () => { this.offsetMin = +scrub.value; this.tick(); });
    document.getElementById('cmp-now').addEventListener('click', () => { this.offsetMin = 0; scrub.value = 0; this.tick(); });

    this.changed(true);
    App.every(1000, () => this.tick());
    App.every(60000, () => this.refresh());
  },

  add(p) {
    if (this.cities.length >= 3 || this.cities.find(c => c.id === p.id)) return;
    this.cities.push(p); this.changed();
  },

  // Rebuild everything that depends on which cities are picked.
  changed(first) {
    this.save();
    if (!first) history.replaceState(null, '', '#/compare');
    this.chips(); this.dayChips(); this.buildSkies();
    this.cities.forEach(p => this.fetch(p));
    this.refresh();
  },

  fetch(p) {
    if (this.data[p.id] && (this.data[p.id].fc || this.data[p.id].loading)) return;
    const d = this.data[p.id] = { loading: true };
    Promise.all([Weather.forecast(p), Weather.air(p).catch(() => null)]).then(([fc, aq]) => {
      Object.assign(d, { fc, aq, loading: false });
    }).catch(() => { d.err = true; d.loading = false; }).then(() => { if (this.alive()) { this.tick(); this.refresh(); } });
    // Aurora odds only matter (and are only worth the download) for high-latitude cities.
    if (Math.abs(p.lat) > 45 && !this.ovation) {
      Aurora.ovation().then(o => { this.ovation = o; if (this.alive()) this.refresh(); }).catch(() => {});
    }
  },

  chips() {
    const el = document.getElementById('cmp-chips');
    el.innerHTML = this.cities.map((p, i) => `<span class="cmp-chip" style="--c:${CMP_COLORS[i]}">
        <i></i><b>${esc(cmpName(p))}</b>${p.region ? `<small class="muted">${esc(p.region)}</small>` : ''}
        ${this.cities.length > 1 ? `<button data-act="rm" data-id="${esc(p.id)}" aria-label="${esc(t('remove'))} ${esc(p.name)}">✕</button>` : ''}
      </span>`).join('') + (this.cities.length < 3 ? `<span class="cmp-chip empty">+ ${t('cmpSlot')}</span>` : '') +
      `<button class="chip ghost cmp-share" data-act="share">🔗 ${t('cmpShare')}</button>`;
    const full = this.cities.length >= 3;
    const q = document.getElementById('cmp-q');
    q.disabled = full; q.placeholder = full ? t('cmpFull') : t('cmpAdd');
    const ids = new Set(this.cities.map(c => c.id));
    const saved = App.places.filter(p => !ids.has(p.id));
    document.getElementById('cmp-quick').innerHTML =
      (saved.length && !full ? `<div><span class="muted small">${t('yourPlaces')}</span>${saved.map(p => `<button class="chip" data-act="add" data-id="${esc(p.id)}">+ ${esc(App.placeName(p))}</button>`).join('')}</div>` : '') +
      `<div><span class="muted small">${t('cmpPresets')}</span>${CMP_PRESETS.map((ks, i) => `<button class="chip" data-act="preset" data-i="${i}">${ks.map(k => esc(cmpName(CMP_CITIES[k]))).join(' × ')}</button>`).join('')}</div>`;
  },

  dayChips() {
    const tz = this.cities[0].tz, now = new Date();
    document.getElementById('cmp-days').innerHTML = Array.from({ length: 7 }, (_, i) => {
      const label = i === 0 ? t('today') : i === 1 ? t('tomorrow') : Astro.fmtDate(Astro.noon(now, tz, i), tz, { weekday: 'short', day: 'numeric' });
      return `<button class="chip ${i === this.day ? 'on' : ''}" data-d="${i}" ${i === this.day ? 'aria-pressed="true"' : ''}>${esc(label)}</button>`;
    }).join('');
  },

  buildSkies() {
    this.skies.forEach(s => s.destroy()); this.skies = [];
    const el = document.getElementById('cmp-skies');
    el.style.setProperty('--n', this.cities.length);
    el.innerHTML = this.cities.map((p, i) => `<article class="cmp-sky" style="--c:${CMP_COLORS[i]}">
        <canvas role="img" aria-label="${esc(cmpName(p))}"></canvas>
        <div class="cs-top"><b>${esc(cmpName(p))}</b><span class="cs-tz"></span></div>
        <div class="cs-time"></div>
        <div class="cs-wx"></div>
      </article>`).join('');
    el.querySelectorAll('canvas').forEach(c => this.skies.push(new Sky(c)));
  },

  // The shared instant shown in all skies.
  instant() { return new Date(Date.now() + this.day * 86400000 + this.offsetMin * 60000); },

  nearestHour(fc, tm) {
    if (!fc) return null;
    const h = fc.hourly.reduce((a, b) => Math.abs(b.time - tm) < Math.abs(a.time - tm) ? b : a);
    return Math.abs(h.time - tm) < 2 * 3600000 ? h : null;
  },

  tick() {
    if (!this.alive()) return;
    const tm = this.instant(), live = !this.day && !this.offsetMin;
    const cards = document.querySelectorAll('.cmp-sky');
    const base = Astro.offsetMin(this.cities[0].tz, tm);
    this.cities.forEach((p, i) => {
      const fc = this.data[p.id] && this.data[p.id].fc;
      const h = live || !fc ? null : this.nearestHour(fc, tm);
      const w = fc ? (h ? { cloud: h.cloud, code: h.code, temp: h.temp } : { cloud: fc.current.cloud, code: fc.current.code, temp: fc.current.temp }) : null;
      if (this.skies[i]) this.skies[i].set(p, tm, w ? { cloud: w.cloud, code: w.code } : { cloud: 0, code: 0 });
      const card = cards[i]; if (!card) return;
      const diff = (Astro.offsetMin(p.tz, tm) - base) / 60;
      card.querySelector('.cs-tz').textContent = i === 0 ? '' : !diff ? '±0h' : `${diff > 0 ? '+' : '−'}${n(Math.abs(diff))}h`;
      card.querySelector('.cs-time').innerHTML = `${esc(Astro.fmtTime(tm, p.tz))}<small>${esc(Astro.fmtDate(tm, p.tz, { weekday: 'short', day: 'numeric', month: 'short' }))}</small>`;
      const isDay = SunCalc.getPosition(tm, p.lat, p.lon).altitude > 0;
      card.querySelector('.cs-wx').innerHTML = w ? `${Weather.icon(w.code, isDay)} <b>${Weather.temp(w.temp)}</b> <span>${esc(Weather.desc(w.code))}</span>` : `<span class="shimmer">${t('loading')}</span>`;
    });
    document.getElementById('cmp-now').classList.toggle('hide', !this.offsetMin);
  },

  // Sun samples through a city's local day: sky colours for the strip plus daylight/darkness totals.
  sunSamples(p, day) {
    const now = new Date();
    const start = Astro.dayStart(now, p.tz, day).getTime(), end = Astro.dayStart(now, p.tz, day + 1).getTime();
    const step = 10 * 60000, pts = [];
    let light = 0, dark = 0;
    for (let tt = start; tt <= end; tt += step) {
      const alt = SunCalc.getPosition(new Date(tt), p.lat, p.lon).altitude * 180 / Math.PI;
      pts.push({ t: tt, alt });
      if (tt < end) { if (alt > -0.833) light += step; if (alt < -12) dark += step; }
    }
    return { start, end, pts, light, dark };
  },

  stats(p) {
    const d = this.data[p.id] || {}, fc = d.fc, i = this.day;
    const sun = this.sunSamples(p, i);
    const sd = Astro.sunDay(new Date(), p, i);
    const pr = App.prayers(new Date(), p, i);
    const fajr = pr[0][1], maghrib = pr[4][1];
    const out = { p, sun, sd, fast: fajr && maghrib && !isNaN(fajr) && !isNaN(maghrib) ? maghrib - fajr : null };
    if (fc && fc.daily[i]) {
      const dd = fc.daily[i];
      const hrs = fc.hourly.filter(h => h.time.getTime() >= sun.start && h.time.getTime() < sun.end);
      const hums = hrs.map(h => h.hum).filter(v => v != null);
      Object.assign(out, {
        hours: hrs, max: dd.max, min: dd.min, feels: dd.feelsMax, pop: dd.pop, rain: dd.rain,
        wind: dd.wind, uv: dd.uv, cloud: dd.cloud, code: dd.code,
        hum: hums.length ? hums.reduce((a, b) => a + b, 0) / hums.length : null
      });
    }
    if (i === 0 && d.aq && d.aq.current) out.aqi = d.aq.current.us_aqi;
    if (i === 0 && this.ovation) out.aurora = Aurora.nearby(this.ovation.grid, p.lat, p.lon);
    else if (i === 0 && Math.abs(p.lat) <= 45) out.aurora = 0;
    return out;
  },

  refresh() {
    if (!this.alive()) return;
    const S = this.cities.map(p => this.stats(p));
    this.strips(S);
    this.cats(S);
  },

  strips(S) {
    const all = S.flatMap(s => (s.hours || []).map(h => h.temp)).filter(v => v != null);
    const lo = all.length ? Math.min(...all) - 2 : 0, hi = all.length ? Math.max(...all) + 2 : 1;
    const now = Date.now();
    const html = S.map((s, i) => {
      const { p, sun } = s, span = sun.end - sun.start;
      const pos = (tt) => ((tt - sun.start) / span * 100).toFixed(2);
      const stops = sun.pts.filter((_, k) => k % 3 === 0 || k === sun.pts.length - 1).map(pt => {
        const [top, bottom] = Astro.skyColors(pt.alt);
        return `${Astro.mix(top, bottom, pt.alt < 12 ? 0.7 : 0.35)} ${pos(pt.t)}%`;
      }).join(',');
      const hours = s.hours || [];
      const rain = hours.filter(h => h.pop >= 20).map(h =>
        `<i class="rain" style="left:${pos(h.time.getTime())}%;width:${(3600000 / span * 100).toFixed(2)}%;opacity:${(0.25 + h.pop / 130).toFixed(2)}"></i>`).join('');
      const line = hours.length > 1 ? hours.map(h => `${pos(h.time.getTime() + 1800000)},${(100 - (h.temp - lo) / (hi - lo) * 100).toFixed(1)}`).join(' ') : '';
      const hot = hours.length ? hours.reduce((a, b) => b.temp > a.temp ? b : a) : null;
      const sr = s.sd.sunrise, ss = s.sd.sunset;
      const mark = (d, ico) => d && !isNaN(d) && d.getTime() >= sun.start && d.getTime() <= sun.end
        ? `<span class="sm-mark" style="left:${pos(d.getTime())}%">${ico} ${esc(Astro.fmtTime(d, p.tz))}</span>` : '';
      const nowMark = now >= sun.start && now < sun.end ? `<i class="now" style="left:${pos(now)}%"></i>` : '';
      return `<div class="strip" style="--c:${CMP_COLORS[i]}">
        <div class="st-name"><i></i><b>${esc(cmpName(p))}</b><small class="muted">☀️ ${esc(Astro.fmtDuration(sun.light))}</small></div>
        <div class="st-bar" style="background:linear-gradient(90deg,${stops})">
          ${rain}
          ${line ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${line}"/></svg>` : ''}
          ${hot ? `<span class="st-hot" style="left:${pos(hot.time.getTime() + 1800000)}%;top:${(100 - (hot.temp - lo) / (hi - lo) * 100).toFixed(1)}%">${Weather.temp(hot.temp)}</span>` : ''}
          ${nowMark}
        </div>
        <div class="st-marks">${mark(sr, '🌅')}${mark(ss, '🌇')}</div>
      </div>`;
    }).join('');
    const axis = `<div class="st-axis"><span></span><div>${[0, 6, 12, 18, 24].map(h => `<span style="left:${h / 24 * 100}%">${n(String(h).padStart(2, '0'))}:00</span>`).join('')}</div></div>`;
    document.getElementById('cmp-strips').innerHTML = html + axis;
  },

  // Head-to-head categories. hi/lo are the badges for the largest and smallest value.
  CATS: [
    { k: 'max', ico: '🌡️', title: 'cat_temp', hi: '🔥', lo: '🥶', mid: '😌', fmt: v => Weather.temp(v), sub: s => s.min != null ? `${t('low')} ${Weather.temp(s.min)}` : '', gap: v => n(Math.round(v)) + '°' },
    { k: 'feels', ico: '🥵', title: 'feelsLike', hi: '🫠', lo: '🧊', mid: '🙂', fmt: v => Weather.temp(v), gap: v => n(Math.round(v)) + '°' },
    { k: 'daylight', ico: '☀️', title: 'cat_daylight', hi: '😎', lo: '🌚', mid: '🌤️', dur: true, zero: true, fmt: v => Astro.fmtDuration(v), gap: v => Astro.fmtDuration(v) },
    { k: 'darkness', ico: '🌑', title: 'cat_dark', hi: '✨', lo: '💡', mid: '🌗', dur: true, zero: true, fmt: v => Astro.fmtDuration(v), gap: v => Astro.fmtDuration(v) },
    { k: 'sun', ico: '🌅', title: 'cat_sun', times: true },
    { k: 'pop', ico: '☔', title: 'rainChance', hi: '☔', lo: '🌂', mid: '🌦️', zero: true, fmt: v => n(Math.round(v)) + '%', sub: s => s.rain ? `${n(s.rain.toFixed(1))} mm` : '', gap: v => n(Math.round(v)) + '%' },
    { k: 'hum', ico: '💧', title: 'humidity', hi: '💦', lo: '🏜️', mid: '💧', zero: true, fmt: v => n(Math.round(v)) + '%', gap: v => n(Math.round(v)) + '%' },
    { k: 'wind', ico: '💨', title: 'wind', hi: '🌬️', lo: '🍃', mid: '🎐', zero: true, fmt: v => n(Math.round(v)) + ' km/h', gap: v => n(Math.round(v)) + ' km/h' },
    { k: 'uv', ico: '🕶️', title: 'uv', hi: '🧴', lo: '☁️', mid: '🧢', zero: true, fmt: v => n(Math.round(v)), gap: v => n(Math.round(v)) },
    { k: 'cloud', ico: '☁️', title: 'cloud', hi: '☁️', lo: '🌞', mid: '⛅', zero: true, fmt: v => n(Math.round(v)) + '%', gap: v => n(Math.round(v)) + '%' },
    { k: 'aqi', ico: '😷', title: 'airQuality', hi: '😷', lo: '🍃', mid: '😐', zero: true, fmt: v => n(Math.round(v)), sub: s => s.aqi != null ? Weather.aqiLevel(s.aqi).name : '', gap: v => n(Math.round(v)), color: v => Weather.aqiLevel(v).color },
    { k: 'fast', ico: '🕌', title: 'cat_fast', hi: '⏳', lo: '🍽️', mid: '⌛', dur: true, zero: true, fmt: v => Astro.fmtDuration(v), gap: v => Astro.fmtDuration(v) },
    { k: 'aurora', ico: '🌌', title: 'cat_aurora', hi: '🤩', lo: '🙈', mid: '🤞', zero: true, fmt: v => n(Math.round(v)) + '%', gap: v => n(Math.round(v)) + '%' }
  ],

  value(s, k) {
    if (k === 'daylight') return s.sun.light;
    if (k === 'darkness') return s.sun.dark;
    return s[k] != null && !isNaN(s[k]) ? s[k] : null;
  },

  cats(S) {
    const el = document.getElementById('cmp-cats');
    const cards = this.CATS.map((c, ci) => {
      if (c.times) return this.sunCard(c, S, ci);
      const vals = S.map(s => this.value(s, c.k));
      const have = vals.filter(v => v != null);
      // Hide cards with nothing to compare (e.g. air quality for future days).
      if (have.length < Math.min(2, S.length)) return '';
      if (c.k === 'aurora' && Math.max(...have) < 0.5) return '';
      const mx = Math.max(...have), mn = Math.min(...have);
      const lo = c.zero ? Math.min(0, mn) : mn - Math.max(1, (mx - mn) * 0.5), span = (mx - lo) || 1;
      // Badges and the gap use the values as displayed, so numbers that look equal rank equal.
      const shown = (v) => v == null ? null : c.dur ? Math.round(v / 60000) : Math.round(v);
      const rv = vals.map(shown), rh = rv.filter(v => v != null);
      const rmx = Math.max(...rh), rmn = Math.min(...rh);
      const tie = rmx === rmn;
      const rows = S.map((s, i) => {
        const v = vals[i], r = rv[i];
        const badge = v == null || tie || S.length < 2 ? '' : r === rmx ? c.hi : r === rmn ? c.lo : c.mid;
        const sub = c.sub ? c.sub(s) : '';
        return `<div class="h2h-row" style="--c:${CMP_COLORS[i]}">
          <span class="h2h-name">${esc(cmpName(s.p))}</span>
          <span class="h2h-bar"><i style="--w:${v == null ? 0 : Math.max(2, (v - lo) / span * 100).toFixed(1)}%;${c.color && v != null ? `background:${c.color(v)}` : ''}"></i></span>
          <span class="h2h-val"><b>${v == null ? '—' : c.fmt(v)}</b>${sub ? `<small class="muted">${esc(sub)}</small>` : ''}</span>
          <span class="h2h-badge">${badge}</span>
        </div>`;
      }).join('');
      const gap = S.length > 1 && have.length > 1 ? (tie ? t('cmpTie') : `${t('cmpGap')} ${c.gap((rmx - rmn) * (c.dur ? 60000 : 1))}`) : '';
      return `<article class="card h2h" style="--d:${ci * 40}ms"><h3>${c.ico} ${t(c.title)}<span class="h2h-gap">${gap}</span></h3>${rows}</article>`;
    }).join('');
    el.innerHTML = cards;
    // Grow the bars in when the comparison itself changes (not on the minute refresh).
    const sig = this.cities.map(c => c.id).join() + '|' + this.day + '|' + S.filter(s => s.max != null).length;
    if (sig !== this.sig) {
      this.sig = sig;
      el.classList.remove('grown'); el.classList.add('anim'); void el.offsetWidth;
      requestAnimationFrame(() => el.classList.add('grown'));
      clearTimeout(this.animT); this.animT = setTimeout(() => el.classList.remove('anim'), 1500);
    }
  },

  sunCard(c, S, ci) {
    const rows = S.map((s, i) => {
      const { sd, p, sun } = s;
      const ok = (d) => d && !isNaN(d);
      let txt;
      if (!ok(sd.sunrise) && !ok(sd.sunset)) txt = sun.light > 0 ? t('noSunset') : t('noSunrise');
      else txt = `🌅 ${ok(sd.sunrise) ? esc(Astro.fmtTime(sd.sunrise, p.tz)) : '—'} · 🌇 ${ok(sd.sunset) ? esc(Astro.fmtTime(sd.sunset, p.tz)) : '—'}`;
      return `<div class="h2h-row times" style="--c:${CMP_COLORS[i]}"><span class="h2h-name">${esc(cmpName(p))}</span><span class="h2h-val"><b>${txt}</b></span></div>`;
    }).join('');
    return `<article class="card h2h" style="--d:${ci * 40}ms"><h3>${c.ico} ${t(c.title)}</h3>${rows}</article>`;
  }
};
