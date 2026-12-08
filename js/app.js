// Tide Clock — app shell, state, router and pages.
const DEFAULT_PLACES = [
  { id: 'dhaka', name: 'Dhaka', region: 'Bangladesh', lat: 23.8103, lon: 90.4125, tz: 'Asia/Dhaka' }
];
const PAGES = ['sky', 'weather', 'week', 'places', 'compare', 'moon', 'aurora', 'year', 'prayer', 'about'];

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = (k, v) => I18N.t(k, v);
const n = (v) => I18N.n(v);

const Store = {
  get(k, def) { try { const v = localStorage.getItem('tc.' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem('tc.' + k, JSON.stringify(v)); } catch (e) {} }
};

const App = {
  places: [], activeId: null, hijriAdj: -1, page: 'sky',
  data: {}, // placeId -> { fc, aq, err, loading }
  sky: null, timers: [], leaving: [], offsetMin: 0,

  init() {
    I18N.init();
    this.places = Store.get('places', DEFAULT_PLACES);
    if (!this.places.length) this.places = DEFAULT_PLACES.slice();
    this.activeId = Store.get('active', this.places[0].id);
    if (!this.places.find(p => p.id === this.activeId)) this.activeId = this.places[0].id;
    this.hijriAdj = Store.get('hijriAdj', -1);
    document.getElementById('lang-toggle').addEventListener('click', () => {
      I18N.set(I18N.lang === 'en' ? 'bn' : 'en');
      this.renderShell(); this.render();
    });
    window.addEventListener('hashchange', () => this.route());
    this.renderShell();
    this.route();
  },
  get place() { return this.places.find(p => p.id === this.activeId) || this.places[0]; },
  savePlaces() { Store.set('places', this.places); Store.set('active', this.activeId); },
  setActive(id) { this.activeId = id; this.savePlaces(); this.renderShell(); this.load(); },

  route() {
    const p = (location.hash.replace(/^#\/?/, '') || 'sky').split('?')[0];
    this.page = PAGES.includes(p) ? p : 'sky';
    this.renderShell();
    this.render();
    this.load();
    window.scrollTo(0, 0);
  },

  async load() {
    const pl = this.place;
    const d = this.data[pl.id] || (this.data[pl.id] = {});
    // Pages that don't show the active place's forecast keep running instead of being rebuilt.
    const rerender = () => { if (!Pages[this.page].ownData) this.render(); };
    if (d.loading || (d.at && Date.now() - d.at < Weather.TTL)) { rerender(); return; }
    d.loading = true;
    try {
      const [fc, aq] = await Promise.all([Weather.forecast(pl), Weather.air(pl).catch(() => null)]);
      Object.assign(d, { fc, aq, err: null, at: Date.now() });
    } catch (e) {
      d.err = e;
    }
    d.loading = false;
    if (pl.id === this.activeId) rerender();
  },
  get wx() { return this.data[this.place.id] || {}; },

  renderShell() {
    document.getElementById('brand-name').textContent = t('appName');
    document.getElementById('brand-tag').textContent = t('tagline');
    document.getElementById('lang-toggle').innerHTML = I18N.lang === 'en' ? '<b>EN</b> · বাং' : 'EN · <b>বাং</b>';
    document.getElementById('lang-toggle').setAttribute('aria-label', I18N.lang === 'en' ? 'Switch to Bangla' : 'Switch to English');
    const pb = document.getElementById('place-btn');
    pb.innerHTML = `<span class="pin">📍</span>${esc(this.placeName(this.place))}`;
    document.getElementById('nav').innerHTML = PAGES.map(p =>
      `<a href="#/${p}" class="${p === this.page ? 'on' : ''}" ${p === this.page ? 'aria-current="page"' : ''}>${t('nav_' + p)}</a>`).join('');
    document.getElementById('footer').innerHTML = esc(t('credits'));
    document.title = `${t('appName')} — ${t('nav_' + this.page)}`;
    const on = document.querySelector('#nav a.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  },
  placeName(p) { return p.mine ? (I18N.lang === 'bn' ? 'আমার অবস্থান' : 'My location') : p.name; },

  clearTimers() {
    this.timers.forEach(clearInterval); this.timers = [];
    if (this.sky) { this.sky.destroy(); this.sky = null; }
    this.leaving.splice(0).forEach(fn => fn());
  },
  onLeave(fn) { this.leaving.push(fn); },
  every(ms, fn) { fn(); this.timers.push(setInterval(fn, ms)); },

  render() {
    this.clearTimers();
    const main = document.getElementById('view');
    main.innerHTML = Pages[this.page].html.call(Pages[this.page]);
    if (Pages[this.page].mount) Pages[this.page].mount.call(Pages[this.page], main);
  },

  // ---------- shared logic ----------
  prayers(date, pl, dayOffset = 0) {
    const p = Astro.parts(Astro.noon(date, pl.tz, dayOffset), pl.tz);
    const params = adhan.CalculationMethod.Karachi();
    params.madhab = adhan.Madhab.Hanafi;
    const pt = new adhan.PrayerTimes(new adhan.Coordinates(pl.lat, pl.lon), new Date(p.y, p.m - 1, p.d), params);
    return [['fajr', pt.fajr], ['sunrisePrayer', pt.sunrise], ['dhuhr', pt.dhuhr], ['asr', pt.asr], ['maghrib', pt.maghrib], ['isha', pt.isha]];
  },
  nextPrayer(now, pl) {
    const today = this.prayers(now, pl).filter(x => x[0] !== 'sunrisePrayer');
    const nx = today.find(x => x[1] > now);
    return nx || this.prayers(now, pl, 1)[0];
  },
  hint(i, pl) {
    const { fc, aq } = this.wx;
    const now = new Date();
    const s = Astro.sunDay(now, pl, i);
    if (!fc || !fc.daily[i]) return t('hint_default', { t: Astro.fmtTime(s.sunset, pl.tz) });
    const d = fc.daily[i];
    if (i === 0 && aq && aq.current && aq.current.us_aqi > 150) return t('hint_badair');
    if (d.pop >= 60 && Weather.isRain(d.code)) return t('hint_rain', { v: n(d.pop) + '%' });
    if (d.cloud != null && d.cloud >= 75) return t('hint_cloudy');
    if (d.cloud == null || d.cloud <= 40) {
      const moon = SunCalc.getMoonIllumination(new Date(s.sunset.getTime() + 3 * 3600000));
      if (moon.fraction < 0.35 && !isNaN(s.night)) return t('hint_stars', { t: Astro.fmtTime(s.night, pl.tz) });
      if (i === 0 && now > s.sunset) return t('hint_stars', { t: Astro.fmtTime(s.nauticalDusk, pl.tz) });
      if (d.max >= 33) return t('hint_morning', { t: Astro.fmtTime(new Date(s.sunrise.getTime() + 2.5 * 3600000), pl.tz) });
      return t('hint_golden', { t: Astro.fmtTime(s.goldenHour, pl.tz) });
    }
    return t('hint_default', { t: Astro.fmtTime(s.sunset, pl.tz) });
  },
  alerts(pl) {
    const { fc, aq } = this.wx;
    if (!fc) return [];
    const out = [];
    const next12 = Weather.upcoming(fc, 12);
    const wet = next12.find(h => h.pop >= 50);
    out.push(wet ? { ico: '☂️', txt: t('umbrellaYes', { t: Astro.fmtTime(wet.time, pl.tz) }), lv: 'warn' } : { ico: '🌂', txt: t('umbrellaNo'), lv: 'ok' });
    const fog = Weather.upcoming(fc, 18).find(h => Weather.isFog(h.code));
    if (fog) out.push({ ico: '🌫️', txt: t('fogAlert', { t: Astro.fmtTime(fog.time, pl.tz) }), lv: 'warn' });
    if (fc.daily[0].feelsMax >= 40) out.push({ ico: '🥵', txt: t('heatAlert', { v: Weather.temp(fc.daily[0].feelsMax) }), lv: 'bad' });
    if (fc.daily[0].uv >= 8) out.push({ ico: '🧴', txt: t('uvAlert', { v: n(Math.round(fc.daily[0].uv)) }), lv: 'warn' });
    if (aq && aq.current && aq.current.us_aqi > 150) out.push({ ico: '😷', txt: t('aqiAlert', { v: Weather.aqiLevel(aq.current.us_aqi).name }), lv: 'bad' });
    return out;
  },
  dates(now, pl) {
    return `<span>${esc(Astro.fmtDate(now, pl.tz))}</span><span>${esc(Astro.banglaDateStr(now, pl.tz))}</span><span>${esc(Astro.hijriStr(now, pl.tz, this.hijriAdj))}</span>`;
  },
  loadingCard() {
    const d = this.wx;
    return d.err ? `<p class="muted">${t('offline')}</p>` : `<p class="muted shimmer">${t('loading')}</p>`;
  }
};

// ---------- pages ----------
const Pages = {};

Pages.sky = {
  html() {
    return `
    <section class="hero" aria-label="${esc(t('nav_sky'))}">
      <canvas id="sky" role="img" aria-label="${esc(t('nav_sky'))}"></canvas>
      <div class="hero-top">
        <div class="clock" id="clock"></div>
        <div class="dates" id="dates"></div>
      </div>
      <div class="hero-bottom">
        <div class="scrub">
          <input type="range" id="scrub" min="-720" max="720" step="5" value="${App.offsetMin}" aria-label="${esc(t('scrub'))}">
          <button id="now-btn" class="chip">${t('now')}</button>
        </div>
        <div class="scrub-hint">${t('scrub')}</div>
      </div>
    </section>
    <div class="hint-bar" id="hint"></div>
    <section class="grid">
      <article class="card" id="sun-card"></article>
      <article class="card" id="moon-card"></article>
      <a class="card link" href="#/weather" id="wx-card"></a>
      <a class="card link" href="#/prayer" id="pr-card"></a>
    </section>`;
  },
  mount() {
    const pl = App.place;
    App.sky = new Sky(document.getElementById('sky'));
    const scrub = document.getElementById('scrub');
    const nowBtn = document.getElementById('now-btn');
    const upd = () => {
      const real = new Date();
      const tm = new Date(real.getTime() + App.offsetMin * 60000);
      const fc = App.wx.fc;
      let w = fc ? { cloud: fc.current.cloud, code: fc.current.code } : { cloud: 0, code: 0 };
      if (fc && App.offsetMin) {
        const h = fc.hourly.reduce((a, b) => Math.abs(b.time - tm) < Math.abs(a.time - tm) ? b : a);
        w = { cloud: h.cloud, code: h.code };
      }
      App.sky.set(pl, tm, w);
      document.getElementById('clock').innerHTML = `${esc(Astro.fmtTime(tm, pl.tz))}${App.offsetMin ? `<small>${App.offsetMin > 0 ? '+' : ''}${Astro.fmtDuration(App.offsetMin * 60000)}</small>` : ''}`;
      document.getElementById('dates').innerHTML = App.dates(tm, pl);
      nowBtn.classList.toggle('hide', !App.offsetMin);
      this.prayerCard(real, pl);
    };
    scrub.addEventListener('input', () => { App.offsetMin = +scrub.value; upd(); });
    nowBtn.addEventListener('click', () => { App.offsetMin = 0; scrub.value = 0; upd(); });
    App.every(1000, upd);
    this.sunCard(pl); this.moonCard(pl); this.wxCard(pl);
    document.getElementById('hint').innerHTML = `<span>✨</span> ${esc(App.hint(0, pl))}`;
  },
  sunCard(pl) {
    const now = new Date();
    const s = Astro.sunDay(now, pl), y = Astro.sunDay(now, pl, -1);
    const delta = s.dayLength - y.dayLength;
    document.getElementById('sun-card').innerHTML = `
      <h3>☀️ ${t('dayLength')}</h3>
      <div class="big">${Astro.fmtDuration(s.dayLength)}</div>
      <div class="muted">${this.delta(delta)} ${t('vsYesterday')}</div>
      <dl class="kv">
        <div><dt>${t('sunrise')}</dt><dd>${Astro.fmtTime(s.sunrise, pl.tz)}</dd></div>
        <div><dt>${t('sunset')}</dt><dd>${Astro.fmtTime(s.sunset, pl.tz)}</dd></div>
        <div><dt>${t('goldenHour')}</dt><dd>${Astro.fmtTime(s.goldenHour, pl.tz)}</dd></div>
      </dl>`;
  },
  delta(ms) {
    const s = Math.round(Math.abs(ms) / 1000), m = Math.floor(s / 60);
    const sec = I18N.lang === 'bn' ? 'সে' : 's';
    return n((ms >= 0 ? '+' : '−') + (m ? m + t('minutes') + ' ' : '') + (s % 60) + sec);
  },
  moonCard(pl) {
    const now = new Date();
    const ill = SunCalc.getMoonIllumination(now);
    const mt = Astro.moonTimes(now, pl);
    document.getElementById('moon-card').innerHTML = `
      <h3>🌙 ${t('moonPhase')}</h3>
      <div class="row">${Astro.moonSVG(48, ill.phase)}<div><div class="big sm">${esc(Astro.phaseName(ill.phase))}</div>
      <div class="muted">${n(Math.round(ill.fraction * 100))}% ${t('illum')}</div></div></div>
      <dl class="kv">
        <div><dt>${t('moonrise')}</dt><dd>${Astro.fmtTime(mt.rise, pl.tz)}</dd></div>
        <div><dt>${t('moonset')}</dt><dd>${Astro.fmtTime(mt.set, pl.tz)}</dd></div>
      </dl>`;
  },
  wxCard(pl) {
    const { fc, aq } = App.wx;
    const el = document.getElementById('wx-card');
    if (!fc) { el.innerHTML = `<h3>🌤️ ${t('nav_weather')}</h3>${App.loadingCard()}`; return; }
    const c = fc.current, a = aq && aq.current ? Weather.aqiLevel(aq.current.us_aqi) : null;
    el.innerHTML = `
      <h3>${Weather.icon(c.code, c.isDay)} ${t('nav_weather')} <span class="arrow">→</span></h3>
      <div class="big">${Weather.temp(c.temp)}</div>
      <div class="muted">${esc(Weather.desc(c.code))} · ${t('feelsLike')} ${Weather.temp(c.feels)}</div>
      <dl class="kv">
        <div><dt>${t('rainChance')}</dt><dd>${n(fc.daily[0].pop ?? 0)}%</dd></div>
        ${a ? `<div><dt>${t('airQuality')}</dt><dd><span class="dot" style="background:${a.color}"></span>${n(Math.round(aq.current.us_aqi))} · ${esc(a.name)}</dd></div>` : ''}
      </dl>`;
  },
  prayerCard(now, pl) {
    const el = document.getElementById('pr-card');
    if (!el) return;
    const [k, time] = App.nextPrayer(now, pl);
    el.innerHTML = `
      <h3>🕌 ${t('nextPrayer')} <span class="arrow">→</span></h3>
      <div class="big">${t(k)}</div>
      <div class="muted">${Astro.fmtTime(time, pl.tz)}</div>
      <div class="countdown">${t('in')} ${Astro.fmtCountdown(time - now)}</div>`;
  }
};

Pages.weather = {
  html() {
    const pl = App.place;
    const { fc, aq } = App.wx;
    if (!fc) return `<h1 class="page-title">${t('nav_weather')}</h1><div class="card">${App.loadingCard()}</div>`;
    const c = fc.current;
    const a = aq && aq.current ? Weather.aqiLevel(aq.current.us_aqi) : null;
    const hrs = Weather.upcoming(fc, 24);
    const alerts = App.alerts(pl);
    const lo = Math.min(...fc.daily.map(d => d.min)), hi = Math.max(...fc.daily.map(d => d.max));
    return `
    <h1 class="page-title">${t('nav_weather')} <span class="muted">· ${esc(App.placeName(pl))}</span></h1>
    <section class="wx-hero card">
      <div class="wx-now">
        <div class="wx-icon">${Weather.icon(c.code, c.isDay)}</div>
        <div><div class="huge">${Weather.temp(c.temp)}</div><div>${esc(Weather.desc(c.code))}</div>
        <div class="muted">${t('high')} ${Weather.temp(fc.daily[0].max)} · ${t('low')} ${Weather.temp(fc.daily[0].min)}</div></div>
      </div>
      <dl class="stats">
        <div><dt>${t('feelsLike')}</dt><dd>${Weather.temp(c.feels)}</dd></div>
        <div><dt>${t('humidity')}</dt><dd>${n(c.humidity)}%</dd></div>
        <div><dt>${t('wind')}</dt><dd>${n(Math.round(c.wind))} km/h ${Weather.windDir(c.windDir)}</dd></div>
        <div><dt>${t('uv')}</dt><dd>${n(Math.round(c.uv ?? 0))}</dd></div>
        <div><dt>${t('cloud')}</dt><dd>${n(c.cloud)}%</dd></div>
        <div><dt>${t('rainChance')}</dt><dd>${n(fc.daily[0].pop ?? 0)}%</dd></div>
      </dl>
    </section>
    <section class="alerts">
      ${alerts.map(x => `<div class="alert ${x.lv}"><span>${x.ico}</span>${esc(x.txt)}</div>`).join('')}
    </section>
    ${a ? `
    <section class="card aqi">
      <h3>${t('airQuality')}</h3>
      <div class="row"><div class="big" style="color:${a.color}">${n(Math.round(aq.current.us_aqi))}</div><div><b>${esc(a.name)}</b><div class="muted">US ${t('aqi')}</div></div></div>
      <div class="aqi-bar"><span style="left:${Math.min(100, aq.current.us_aqi / 3)}%"></span></div>
      <dl class="kv"><div><dt>${t('pm25')}</dt><dd>${n(Math.round(aq.current.pm2_5))} µg/m³</dd></div><div><dt>${t('pm10')}</dt><dd>${n(Math.round(aq.current.pm10))} µg/m³</dd></div></dl>
    </section>` : ''}
    <section class="card">
      <h3>${t('hourly')}</h3>
      ${this.chart(hrs, pl)}
      <div class="hours">${hrs.map(h => `
        <div class="hr"><div class="muted">${esc(Astro.fmtTime(h.time, pl.tz).replace(/:00/, ''))}</div>
        <div class="ico">${Weather.icon(h.code, SunCalc.getPosition(h.time, pl.lat, pl.lon).altitude > 0)}</div>
        <div>${Weather.temp(h.temp)}</div><div class="pop">${h.pop ? '💧' + n(h.pop) + '%' : ''}</div></div>`).join('')}
      </div>
    </section>
    <section class="card">
      <h3>${t('sevenDay')}</h3>
      <div class="days">${fc.daily.map((d, i) => `
        <div class="dayrow">
          <div class="dname">${i === 0 ? t('today') : esc(Astro.fmtDate(Astro.noon(new Date(), pl.tz, i), pl.tz, { weekday: 'short', day: 'numeric' }))}</div>
          <div class="ico" title="${esc(Weather.desc(d.code))}">${Weather.icon(d.code)}</div>
          <div class="pop">${d.pop ? '💧' + n(d.pop) + '%' : ''}</div>
          <div class="tmin">${Weather.temp(d.min)}</div>
          <div class="range"><span style="left:${(d.min - lo) / (hi - lo || 1) * 100}%;right:${(hi - d.max) / (hi - lo || 1) * 100}%"></span></div>
          <div class="tmax">${Weather.temp(d.max)}</div>
        </div>`).join('')}
      </div>
    </section>`;
  },
  chart(hrs, pl) {
    if (!hrs.length) return '';
    const W = 720, H = 120, pad = 18;
    const temps = hrs.map(h => h.temp);
    const lo = Math.min(...temps) - 1, hi = Math.max(...temps) + 1;
    const x = (i) => pad + i * (W - pad * 2) / (hrs.length - 1);
    const y = (v) => H - 28 - (v - lo) / (hi - lo) * (H - 50);
    const line = hrs.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(h.temp).toFixed(1)}`).join(' ');
    const bars = hrs.map((h, i) => h.pop ? `<rect x="${x(i) - 6}" y="${H - 8 - h.pop * 0.2}" width="12" height="${h.pop * 0.2}" rx="2" class="popbar"/>` : '').join('');
    const maxI = temps.indexOf(Math.max(...temps)), minI = temps.indexOf(Math.min(...temps));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(t('hourly'))}">
      <path d="${line} L${x(hrs.length - 1)},${H - 28} L${x(0)},${H - 28}Z" class="area"/>
      <path d="${line}" class="line"/>${bars}
      <text x="${x(maxI)}" y="${y(temps[maxI]) - 6}" text-anchor="middle">${Weather.temp(temps[maxI])}</text>
      <text x="${x(minI)}" y="${y(temps[minI]) + 16}" text-anchor="middle">${Weather.temp(temps[minI])}</text>
    </svg>`;
  }
};

Pages.week = {
  html() {
    const pl = App.place, now = new Date();
    const { fc } = App.wx;
    return `<h1 class="page-title">${t('nav_week')} <span class="muted">· ${esc(App.placeName(pl))}</span></h1>
    <section class="week">${Array.from({ length: 7 }, (_, i) => {
      const noon = Astro.noon(now, pl.tz, i);
      const s = Astro.sunDay(now, pl, i);
      const ill = SunCalc.getMoonIllumination(new Date(noon.getTime() + 9 * 3600000));
      const d = fc && fc.daily[i];
      return `<article class="card wk">
        <div class="wk-head"><div><b>${i === 0 ? t('today') : i === 1 ? t('tomorrow') : esc(Astro.fmtDate(noon, pl.tz, { weekday: 'long' }))}</b>
          <div class="muted">${esc(Astro.fmtDate(noon, pl.tz, { day: 'numeric', month: 'short' }))} · ${esc(Astro.banglaDateStr(noon, pl.tz))}</div></div>
          ${d ? `<div class="wk-wx"><span class="ico">${Weather.icon(d.code)}</span><span>${Weather.temp(d.max)}<small class="muted"> / ${Weather.temp(d.min)}</small></span></div>` : ''}
        </div>
        <div class="wk-body">
          <div><span class="muted">${t('sunrise')}</span><b>${Astro.fmtTime(s.sunrise, pl.tz)}</b></div>
          <div><span class="muted">${t('sunset')}</span><b>${Astro.fmtTime(s.sunset, pl.tz)}</b></div>
          <div><span class="muted">${t('dayLength')}</span><b>${Astro.fmtDuration(s.dayLength)}</b></div>
          <div><span class="muted">${t('moonPhase')}</span><b class="row tight">${Astro.moonSVG(18, ill.phase)} ${n(Math.round(ill.fraction * 100))}%</b></div>
          ${d ? `<div><span class="muted">${t('rainChance')}</span><b>${n(d.pop ?? 0)}%</b></div>` : ''}
        </div>
        <div class="wk-hint">✨ ${esc(App.hint(i, pl))}</div>
      </article>`;
    }).join('')}</section>`;
  }
};

Pages.places = {
  html() {
    return `<h1 class="page-title">${t('nav_places')}</h1>
    <section class="card search">
      <div class="search-row">
        <input id="q" type="search" placeholder="${esc(t('searchCity'))}" autocomplete="off" aria-label="${esc(t('searchCity'))}">
        <button id="geo" class="btn">📍 ${t('useLocation')}</button>
      </div>
      <ul id="results" class="results"></ul>
    </section>
    <h3 class="section-h">${t('yourPlaces')}</h3>
    <section class="places" id="plist"></section>`;
  },
  mount() {
    const q = document.getElementById('q'), res = document.getElementById('results');
    let timer, found = [];
    q.addEventListener('input', () => {
      clearTimeout(timer);
      const v = q.value.trim();
      if (v.length < 2) { res.innerHTML = ''; return; }
      timer = setTimeout(async () => {
        try { found = await Weather.search(v); } catch (e) { found = []; }
        res.innerHTML = found.length ? found.map((r, i) => `<li><button data-i="${i}"><b>${esc(r.name)}</b> <span class="muted">${esc(r.region)}</span></button></li>`).join('') : `<li class="muted">${t('noResults')}</li>`;
      }, 300);
    });
    res.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const r = found[+b.dataset.i];
      const id = `${r.lat.toFixed(3)},${r.lon.toFixed(3)}`;
      if (!App.places.find(p => p.id === id)) App.places.push(Object.assign({ id }, r));
      q.value = ''; res.innerHTML = '';
      App.setActive(id); this.list();
    });
    document.getElementById('geo').addEventListener('click', () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        App.places = App.places.filter(p => !p.mine);
        const p = { id: 'mine', mine: true, name: 'My location', region: '', lat: pos.coords.latitude, lon: pos.coords.longitude, tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
        App.places.unshift(p);
        App.setActive('mine'); this.list();
      }, () => {}, { timeout: 10000 });
    });
    this.list();
    App.every(30000, () => this.times());
  },
  list() {
    const el = document.getElementById('plist');
    el.innerHTML = App.places.map(p => `
      <article class="pcard ${p.id === App.activeId ? 'active' : ''}" data-id="${esc(p.id)}">
        <div class="pbg"></div>
        <div class="pc-body">
          <div><b>${esc(App.placeName(p))}</b><div class="muted small">${esc(p.region || '')}</div></div>
          <div class="ptime"></div>
          <div class="pwx muted"></div>
          <div class="pc-actions">
            ${p.id === App.activeId ? `<span class="chip on">${t('current')}</span>` : `<button class="chip" data-act="show">${t('setActive')}</button>`}
            ${App.places.length > 1 ? `<button class="chip ghost" data-act="rm" aria-label="${esc(t('remove'))} ${esc(p.name)}">✕</button>` : ''}
          </div>
        </div>
      </article>`).join('');
    el.onclick = (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const id = b.closest('.pcard').dataset.id;
      if (b.dataset.act === 'show') { App.setActive(id); this.list(); }
      if (b.dataset.act === 'rm') {
        App.places = App.places.filter(p => p.id !== id);
        if (App.activeId === id) App.activeId = App.places[0].id;
        App.savePlaces(); App.renderShell(); this.list();
      }
    };
    this.times();
    App.places.forEach(async (p) => {
      try {
        const d = await Weather.current(p);
        const card = el.querySelector(`[data-id="${CSS.escape(p.id)}"] .pwx`);
        if (card) card.innerHTML = `${Weather.icon(d.current.weather_code, d.current.is_day)} ${Weather.temp(d.current.temperature_2m)} · ${esc(Weather.desc(d.current.weather_code))}`;
      } catch (e) {}
    });
  },
  times() {
    const now = new Date();
    App.places.forEach(p => {
      const card = document.querySelector(`.pcard[data-id="${CSS.escape(p.id)}"]`);
      if (!card) return;
      const alt = SunCalc.getPosition(now, p.lat, p.lon).altitude * 180 / Math.PI;
      const [a, b] = Astro.skyColors(alt);
      card.querySelector('.pbg').style.background = `linear-gradient(160deg, ${a}, ${b})`;
      card.classList.toggle('night', alt < -4);
      card.querySelector('.ptime').innerHTML = `<span class="ptm">${esc(Astro.fmtTime(now, p.tz))}</span> <span class="muted small">${alt > 0 ? '☀️ ' + t('day') : '🌙 ' + t('night')}</span>`;
    });
  }
};

Pages.moon = {
  html() {
    const pl = App.place, now = new Date();
    const ill = SunCalc.getMoonIllumination(now);
    const mt = Astro.moonTimes(now, pl);
    const full = Astro.nextPhase(now, 0.5), nw = Astro.nextPhase(now, 0);
    const p = Astro.parts(now, pl.tz);
    const first = Astro.zoned(p.y, p.m, 1, 12, pl.tz);
    const startWd = Astro.parts(first, pl.tz).wd;
    const days = new Date(Date.UTC(p.y, p.m, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < startWd; i++) cells.push('<div class="mc empty"></div>');
    for (let d = 1; d <= days; d++) {
      const at = Astro.zoned(p.y, p.m, d, 21, pl.tz);
      const ph = SunCalc.getMoonIllumination(at).phase;
      // One day ≈ 1/29.53 of a cycle, so only the day nearest the exact full/new moon is marked.
      const half = 0.5 / 29.53;
      const mark = Math.abs(ph - 0.5) < half ? `<i title="${esc(t('phases')[4])}">●</i>` : (Math.min(ph, 1 - ph) < half ? `<i class="nm" title="${esc(t('phases')[0])}">○</i>` : '');
      cells.push(`<div class="mc ${d === p.d ? 'today' : ''}" title="${esc(Astro.phaseName(ph))}"><span>${n(d)}</span>${Astro.moonSVG(26, ph)}${mark}</div>`);
    }
    return `<h1 class="page-title">${t('nav_moon')}</h1>
    <section class="moon-hero card">
      <div class="moon-big">${Astro.moonSVG(160, ill.phase)}</div>
      <div>
        <div class="big">${esc(Astro.phaseName(ill.phase))}</div>
        <div class="muted">${n(Math.round(ill.fraction * 100))}% ${t('illum')}</div>
        <dl class="kv">
          <div><dt>${t('moonrise')}</dt><dd>${Astro.fmtTime(mt.rise, pl.tz)}</dd></div>
          <div><dt>${t('moonset')}</dt><dd>${Astro.fmtTime(mt.set, pl.tz)}</dd></div>
          <div><dt>${t('nextFull')}</dt><dd>${full ? esc(Astro.fmtDate(full, pl.tz, { weekday: 'short', day: 'numeric', month: 'short' })) : '—'}</dd></div>
          <div><dt>${t('nextNew')}</dt><dd>${nw ? esc(Astro.fmtDate(nw, pl.tz, { weekday: 'short', day: 'numeric', month: 'short' })) : '—'}</dd></div>
        </dl>
      </div>
    </section>
    <section class="card">
      <h3>${t('moonCalendar')} · ${esc(Astro.fmtDate(now, pl.tz, { month: 'long', year: 'numeric' }))}</h3>
      <div class="mcal">${t('weekdaysShort').map(w => `<div class="wd">${w}</div>`).join('')}${cells.join('')}</div>
    </section>`;
  }
};

Pages.year = {
  html() {
    const pl = App.place, now = new Date();
    const y = Astro.parts(now, pl.tz).y;
    const pts = [];
    const ndays = ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
    for (let i = 0; i < ndays; i++) {
      const u = new Date(Date.UTC(y, 0, 1 + i));
      const noon = Astro.zoned(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), 12, pl.tz);
      const tm = SunCalc.getTimes(noon, pl.lat, pl.lon);
      let len = (tm.sunset - tm.sunrise) / 3600000;
      if (isNaN(len)) len = SunCalc.getPosition(noon, pl.lat, pl.lon).altitude > 0 ? 24 : 0;
      pts.push({ i, len, date: noon });
    }
    const W = 760, H = 300, L = 40, R = 16, T = 20, B = 34;
    const lo = Math.floor(Math.min(...pts.map(p => p.len))) - 0.5, hi = Math.ceil(Math.max(...pts.map(p => p.len))) + 0.5;
    const x = (i) => L + i / (ndays - 1) * (W - L - R);
    const yy = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${yy(p.len).toFixed(1)}`).join('');
    const maxP = pts.reduce((a, b) => b.len > a.len ? b : a), minP = pts.reduce((a, b) => b.len < a.len ? b : a);
    const todayI = Math.round((Date.UTC(y, Astro.parts(now, pl.tz).m - 1, Astro.parts(now, pl.tz).d) - Date.UTC(y, 0, 1)) / 86400000);
    const eq = [Math.round((Date.UTC(y, 2, 20) - Date.UTC(y, 0, 1)) / 86400000), Math.round((Date.UTC(y, 8, 22) - Date.UTC(y, 0, 1)) / 86400000)];
    const months = Array.from({ length: 12 }, (_, m) => {
      const i = Math.round((Date.UTC(y, m, 1) - Date.UTC(y, 0, 1)) / 86400000);
      return `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(i) + 3}" y="${H - 14}" class="axis">${esc(new Intl.DateTimeFormat(I18N.locale(), { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m, 15))))}</text>`;
    }).join('');
    const yt = [];
    for (let v = Math.ceil(lo); v <= hi; v++) yt.push(`<line x1="${L}" x2="${W - R}" y1="${yy(v)}" y2="${yy(v)}" class="grid"/><text x="${L - 6}" y="${yy(v) + 4}" text-anchor="end" class="axis">${n(v)}${t('hours')}</text>`);
    const mark = (p, label, cls) => `<g class="${cls}"><circle cx="${x(p.i)}" cy="${yy(p.len)}" r="5"/><text x="${Math.min(W - 80, Math.max(L + 40, x(p.i)))}" y="${yy(p.len) + (cls === 'mk-min' ? 22 : -12)}" text-anchor="middle">${esc(label)}</text></g>`;
    const fmtD = (d) => Astro.fmtDate(d, pl.tz, { day: 'numeric', month: 'short' });
    return `<h1 class="page-title">${t('yearTitle')} <span class="muted">· ${esc(App.placeName(pl))}</span></h1>
    <section class="card">
      <svg class="ychart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('yearTitle'))}">
        ${yt.join('')}${months}
        <path d="${path} L${x(ndays - 1)},${H - B} L${x(0)},${H - B}Z" class="area"/>
        <path d="${path}" class="line"/>
        ${eq.map(i => `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" class="eq"/>`).join('')}
        ${mark(maxP, t('longest'), 'mk-max')}${mark(minP, t('shortest'), 'mk-min')}
        <g class="mk-today"><line x1="${x(todayI)}" x2="${x(todayI)}" y1="${T}" y2="${H - B}"/><circle cx="${x(todayI)}" cy="${yy(pts[todayI].len)}" r="6"/></g>
      </svg>
      <dl class="stats">
        <div><dt>${t('todayMark')}</dt><dd>${Astro.fmtDuration(pts[todayI].len * 3600000)}</dd></div>
        <div><dt>${t('longest')}</dt><dd>${esc(fmtD(maxP.date))} · ${Astro.fmtDuration(maxP.len * 3600000)}</dd></div>
        <div><dt>${t('shortest')}</dt><dd>${esc(fmtD(minP.date))} · ${Astro.fmtDuration(minP.len * 3600000)}</dd></div>
        <div><dt>${t('equinox')}</dt><dd>${esc(fmtD(pts[eq[0]].date))} · ${esc(fmtD(pts[eq[1]].date))}</dd></div>
      </dl>
    </section>`;
  }
};

Pages.prayer = {
  html() {
    const pl = App.place, now = new Date();
    const today = App.prayers(now, pl);
    const h = Astro.hijri(now, pl.tz, App.hijriAdj);
    const ramadan = h.month === 9;
    const rows = Array.from({ length: 7 }, (_, i) => {
      const pr = App.prayers(now, pl, i);
      const d = Astro.noon(now, pl.tz, i);
      return `<tr class="${i === 0 ? 'cur' : ''}"><th>${esc(Astro.fmtDate(d, pl.tz, { weekday: 'short', day: 'numeric' }))}</th>${pr.filter(x => x[0] !== 'sunrisePrayer').map(x => `<td>${esc(Astro.fmtTime(x[1], pl.tz))}</td>`).join('')}</tr>`;
    }).join('');
    return `<h1 class="page-title">${t('prayerTitle')} <span class="muted">· ${esc(App.placeName(pl))}</span></h1>
    <section class="card pr-next">
      <div class="muted">${t('nextPrayer')}</div>
      <div class="huge" id="pn-name"></div>
      <div class="countdown big" id="pn-count"></div>
      <div class="muted">${App.dates(now, pl)}</div>
    </section>
    <section class="grid two">
      <article class="card">
        <h3>${t('today')}</h3>
        <ul class="plist" id="plist-today">${today.map(([k, tm]) => `<li data-k="${k}"><span>${t(k)}</span><b>${esc(Astro.fmtTime(tm, pl.tz))}</b></li>`).join('')}</ul>
      </article>
      <article class="card ${ramadan ? 'ramadan' : ''}">
        <h3>${ramadan ? '🌙 ' + t('ramadanNote') : `${t('sehri')} · ${t('iftar')}`}</h3>
        <dl class="kv big-kv">
          <div><dt>${t('sehri')}</dt><dd>${esc(Astro.fmtTime(today[0][1], pl.tz))}</dd></div>
          <div><dt>${t('iftar')}</dt><dd>${esc(Astro.fmtTime(today[4][1], pl.tz))}</dd></div>
        </dl>
        <label class="adj">${t('hijriAdjust')}
          <select id="hadj">${[-2, -1, 0, 1].map(v => `<option value="${v}" ${v === App.hijriAdj ? 'selected' : ''}>${v > 0 ? '+' : ''}${n(v)}</option>`).join('')}</select>
        </label>
      </article>
    </section>
    <section class="card">
      <h3>${t('weekTimes')}</h3>
      <div class="table-wrap"><table class="ptable"><thead><tr><th></th>${['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => `<th>${t(k)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      <p class="muted small">${t('method')}</p>
    </section>`;
  },
  mount() {
    const pl = App.place;
    document.getElementById('hadj').addEventListener('change', (e) => { App.hijriAdj = +e.target.value; Store.set('hijriAdj', App.hijriAdj); App.render(); });
    App.every(1000, () => {
      const now = new Date();
      const [k, tm] = App.nextPrayer(now, pl);
      document.getElementById('pn-name').textContent = `${t(k)} · ${Astro.fmtTime(tm, pl.tz)}`;
      document.getElementById('pn-count').textContent = `${t('in')} ${Astro.fmtCountdown(tm - now)}`;
      document.querySelectorAll('#plist-today li').forEach(li => li.classList.toggle('next', li.dataset.k === k));
    });
  }
};

Pages.aurora = {
  ownData: true,
  view: null, sel: null, hemi: null, gen: 0,
  html() {
    return `<h1 class="page-title">${t('nav_aurora')} <span class="muted">· ${t('aurSub')}</span></h1>
    <section class="hero aur-hero" aria-label="${esc(t('nav_aurora'))}">
      <canvas id="globe" role="img" aria-label="${esc(t('aurLegend'))}"></canvas>
      <div class="aur-top">
        <div class="aur-kp" id="aur-kp"><span class="muted small">Kp</span> <span class="shimmer">…</span></div>
        <div class="seg" role="group">
          <button class="chip" data-h="north">${t('north')}</button>
          <button class="chip" data-h="south">${t('south')}</button>
        </div>
      </div>
      <div class="aur-bottom">
        <div class="aur-legend"><span>${t('aurLegend')}</span><i></i><span>${n(0)}–${n(50)}%+</span></div>
        <div class="scrub-hint" id="aur-time">${t('aurDrag')}</div>
      </div>
    </section>
    <section class="card aur-detail" id="aur-detail"><p class="muted shimmer">${t('loading')}</p></section>
    <section class="grid two">
      <article class="card" id="aur-kpcard"><h3>${t('kpNow')}</h3><p class="muted shimmer">${t('loading')}</p></article>
      <article class="card" id="aur-fc"><h3>${t('kpForecast')}</h3><p class="muted shimmer">${t('loading')}</p></article>
    </section>
    <section class="card">
      <h3>✨ ${t('bestNow')}</h3>
      <ol class="spots" id="aur-list"></ol>
      <p class="muted small">${t('scoreHelp')}</p>
    </section>
    <section class="card" id="aur-home"></section>
    <p class="muted small aur-credits">${esc(t('aurCredits'))}</p>`;
  },

  mount() {
    const gen = ++this.gen, alive = () => gen === this.gen;
    const pl = App.place;
    if (!this.hemi) this.hemi = pl.lat < -20 ? 'south' : 'north';
    // Start facing the night side, where the aurora shows best.
    const sv = Aurora.sunVector(new Date());
    const night = Math.atan2(sv[1], sv[0]) * 180 / Math.PI + 180;
    const v = this.view || { lat0: this.hemi === 'south' ? -60 : 62, lon0: night };
    const globe = this.globe = new AuroraGlobe(document.getElementById('globe'), Object.assign({ onPick: (id) => this.pick(id, false) }, v));
    App.onLeave(() => { this.view = globe.view(); globe.destroy(); this.gen++; });
    globe.setHome({ id: 'home', home: true, lat: pl.lat, lon: pl.lon, label: '📍 ' + App.placeName(pl) });
    if (this.sel) globe.select(this.sel);

    this.spots = Aurora.SPOTS.map(s => Object.assign({}, s, { label: Aurora.spotName(s), score: 0 }));
    this.grid = null; this.wx = null; this.kpSeries = null;
    this.hemiButtons();

    document.querySelector('.aur-hero .seg').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-h]'); if (!b) return;
      this.hemi = b.dataset.h; this.hemiButtons();
      globe.focus(this.hemi === 'south' ? -60 : 62, globe.lon0, { tilt: this.hemi === 'south' ? -60 : 62 });
    });
    document.getElementById('aur-list').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-id]'); if (!b) return;
      this.pick(b.dataset.id, true);
    });

    Aurora.ovation().then(d => {
      if (!alive()) return;
      this.grid = d.grid; this.ovation = d; globe.setGrid(d.grid); this.update();
    }).catch(() => {
      if (!alive()) return;
      document.getElementById('aur-time').textContent = t('aurOffline');
      this.update();
    });
    Aurora.kp().then(series => {
      if (!alive()) return;
      this.kpSeries = series; this.kpCards();
    }).catch(() => {
      if (!alive()) return;
      ['aur-kpcard', 'aur-fc'].forEach(id => { document.getElementById(id).querySelector('p').outerHTML = `<p class="muted">${t('aurOffline')}</p>`; });
      document.getElementById('aur-kp').innerHTML = '<span class="muted small">Kp</span> —';
    });
    Aurora.clouds(Aurora.SPOTS).then(wx => { if (alive()) { this.wx = wx; this.update(); } }).catch(() => {});
    App.every(60000, () => this.update());
  },

  hemiButtons() {
    document.querySelectorAll('.aur-hero .seg button').forEach(b => {
      const on = b.dataset.h === this.hemi;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
  },

  pick(id, fromList) {
    const s = this.spots.find(x => x.id === id);
    if (!s) return;
    this.sel = id;
    this.globe.select(id);
    this.globe.focus(s.lat, s.lon, { hold: true });
    this.userSel = true;
    const h = s.lat >= 0 ? 'north' : 'south';
    if (h !== this.hemi) { this.hemi = h; this.hemiButtons(); }
    this.detail(); this.list();
    if (fromList) document.querySelector('.aur-hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  // Recompute scores (darkness and moon change through the night) and redraw the lists.
  update() {
    const now = new Date();
    this.spots.forEach((s, i) => {
      const w = this.wx && this.wx[i];
      const r = Aurora.score(this.grid, s, w ? w.cloud : null, now);
      Object.assign(s, r, { wxCode: w ? w.code : null, temp: w ? w.temp : null, color: Aurora.scoreLevel(r.score).color });
    });
    this.ranked = this.spots.slice().sort((a, b) => b.score - a.score || b.chance - a.chance);
    // Follow the best spot until the user picks one.
    if (!this.userSel && (this.grid || !this.sel)) this.sel = this.ranked[0].id;
    this.globe.select(this.sel);
    this.globe.setSpots(this.spots);
    if (this.ovation) {
      document.getElementById('aur-time').textContent = `${t('aurUpdated', { t: Astro.fmtTime(this.ovation.forecast, App.place.tz) })} · ${t('aurDrag')}`;
    }
    this.detail(); this.list(); this.home();
  },

  skyLabel(s) {
    return s.sunAlt < -12 ? t('skyDark') : s.sunAlt < -4 ? t('skyTwilight') : t('skyDay');
  },
  moonLabel(s) {
    const now = new Date();
    const up = SunCalc.getMoonPosition(now, s.lat, s.lon).altitude > 0;
    return up ? t('moonUp', { v: n(Math.round(SunCalc.getMoonIllumination(now).fraction * 100)) + '%' }) : t('moonDown');
  },

  detail() {
    const el = document.getElementById('aur-detail');
    const s = this.spots.find(x => x.id === this.sel);
    if (!el || !s) return;
    const lv = Aurora.scoreLevel(s.score);
    const kpN = Aurora.kpNeeded(s.lat, s.lon);
    const pct = (v) => v == null ? '—' : n(Math.round(v)) + '%';
    el.innerHTML = `
      <div class="ad-head">
        <div>
          <div class="big">${esc(Aurora.spotName(s))}</div>
          <div class="muted">${esc(Aurora.spotRegion(s))} · ${esc(Astro.fmtTime(new Date(), s.tz))} ${s.wxCode != null ? Weather.icon(s.wxCode, s.sunAlt > 0) + ' ' + Weather.temp(s.temp) : ''}</div>
        </div>
        <div class="ad-score" style="--c:${lv.color}">
          <span class="huge">${this.grid ? n(s.score) : '…'}</span>
          <span><b>${esc(lv.name)}</b><small class="muted">${t('aurScore')}</small></span>
        </div>
      </div>
      <dl class="stats">
        <div><dt>${t('aurNearby')}</dt><dd>${this.grid ? pct(s.chance) : '…'}</dd></div>
        <div><dt>${t('skyState')}</dt><dd>${this.skyLabel(s)}</dd></div>
        <div><dt>${t('cloud')}</dt><dd>${pct(s.cloud)}</dd></div>
        <div><dt>${t('moonPhase')}</dt><dd>${esc(this.moonLabel(s))}</dd></div>
        <div><dt>${t('kpNeeded')}</dt><dd>${n(kpN < 0.5 ? 0 : kpN.toFixed(0))}</dd></div>
      </dl>`;
  },

  list() {
    const el = document.getElementById('aur-list');
    if (!el || !this.ranked) return;
    el.innerHTML = this.ranked.map((s, i) => {
      const lv = Aurora.scoreLevel(s.score);
      return `<li><button data-id="${s.id}" class="${s.id === this.sel ? 'on' : ''}">
        <span class="rk">${n(i + 1)}</span>
        <span class="sn"><b>${esc(Aurora.spotName(s))}</b><small class="muted">${esc(Aurora.spotRegion(s))} · ${esc(Astro.fmtTime(new Date(), s.tz))}</small></span>
        <span class="sm muted small">${s.cloud != null ? '☁️ ' + n(Math.round(s.cloud)) + '%' : ''} ${s.dark >= 1 ? '🌌' : s.dark > 0 ? '🌆' : '☀️'}</span>
        <span class="sb"><i style="width:${Math.max(3, s.score)}%;background:${lv.color}"></i></span>
        <b class="sc" style="color:${lv.color}">${n(s.score)}</b>
      </button></li>`;
    }).join('');
  },

  home() {
    const el = document.getElementById('aur-home');
    if (!el) return;
    const pl = App.place;
    const mlat = Aurora.magLat(pl.lat, pl.lon), need = Aurora.kpNeeded(pl.lat, pl.lon);
    const cur = this.kpSeries ? Aurora.kpNow(this.kpSeries) : null;
    let msg;
    if (need < 1) msg = t('homeOverhead');
    else if (need > 9) msg = t('homeNever');
    else if (cur && cur.kp >= need) msg = t(pl.lat >= 0 ? 'homeKpNow' : 'homeKpNowS');
    else msg = t('homeKp', { k: n(Math.ceil(need)) });
    el.innerHTML = `<h3>📍 ${t('fromHere', { p: esc(App.placeName(pl)) })}</h3>
      <p class="big sm">${esc(msg)}</p>
      <dl class="kv">
        <div><dt>${t('magLat')}</dt><dd>${n(Math.abs(mlat).toFixed(1))}° ${mlat >= 0 ? 'N' : 'S'}</dd></div>
        <div><dt>${t('kpNeeded')}</dt><dd>${need > 9 ? '9+' : n(Math.ceil(need))}</dd></div>
        ${this.grid ? `<div><dt>${t('aurNearby')}</dt><dd>${n(Math.round(Aurora.nearby(this.grid, pl.lat, pl.lon)))}%</dd></div>` : ''}
      </dl>`;
  },

  kpCards() {
    const series = this.kpSeries, now = new Date();
    const cur = Aurora.kpNow(series, now);
    if (!cur) return;
    const lv = Aurora.kpLevel(cur.kp);
    this.globe.setKp(cur.kp);
    document.getElementById('aur-kp').innerHTML = `<span class="muted small">Kp</span>
      <b style="color:${lv.color}">${n(cur.kp.toFixed(1))}</b>
      <span class="small">${esc(lv.name)}${lv.g ? ' · ' + lv.g : ''}</span>`;

    // Semicircle gauge, 0–9.
    const cx = 110, cy = 100, r = 82;
    const pt = (k, rr) => { const a = Math.PI * (1 - k / 9); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; };
    let arcs = '';
    for (let i = 0; i < 9; i++) {
      const [x0, y0] = pt(i + 0.06, r), [x1, y1] = pt(i + 0.94, r);
      arcs += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${Aurora.kpLevel(i + 0.5).color}" opacity="${i + 0.5 <= cur.kp + 0.5 ? 1 : 0.25}"/>`;
    }
    const [nx, ny] = pt(cur.kp, r - 22);
    const fut = series.filter(x => x.time > now && x.kind === 'predicted');
    const peak = fut.reduce((m, x) => (!m || x.kp > m.kp ? x : m), null);
    document.getElementById('aur-kpcard').innerHTML = `<h3>${t('kpNow')}</h3>
      <div class="gauge-row">
        <svg class="gauge" viewBox="0 0 220 120" aria-hidden="true">
          <g fill="none" stroke-width="14" stroke-linecap="round">${arcs}</g>
          <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
          <circle cx="${cx}" cy="${cy}" r="6" fill="#fff"/>
          <text x="${cx - r}" y="${cy + 18}" text-anchor="middle">${n(0)}</text>
          <text x="${cx + r}" y="${cy + 18}" text-anchor="middle">${n(9)}</text>
        </svg>
        <div>
          <div class="huge" style="color:${lv.color}">${n(cur.kp.toFixed(1))}</div>
          <div><b>${esc(lv.name)}</b>${lv.g ? ` <span class="chip on">${lv.g}</span>` : ''}</div>
        </div>
      </div>
      <p class="muted small">${t('kpExplain')}</p>
      ${peak ? `<p class="small">${t('kpPeak', { v: n(peak.kp.toFixed(1)), d: esc(Astro.fmtDate(peak.time, App.place.tz, { weekday: 'short', hour: 'numeric', minute: '2-digit' })) })}</p>` : ''}`;

    // Bars: last 24 h observed + forecast.
    const from = now.getTime() - 24 * 3600000;
    const bars = series.filter(x => x.time.getTime() >= from);
    const W = 640, H = 170, L = 26, B = 26, T = 10;
    const bw = (W - L) / Math.max(1, bars.length);
    const y = (k) => T + (1 - k / 9) * (H - T - B);
    let lastDay = null, body = '';
    bars.forEach((x, i) => {
      const c = Aurora.kpLevel(x.kp).color;
      const bx = L + i * bw;
      body += `<rect x="${(bx + 1).toFixed(1)}" y="${y(Math.max(0.15, x.kp)).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(H - B - y(Math.max(0.15, x.kp))).toFixed(1)}" rx="2" fill="${c}" opacity="${x.kind === 'predicted' ? 0.95 : 0.45}"><title>${esc(Astro.fmtDate(x.time, App.place.tz, { weekday: 'short', hour: 'numeric' }))} · Kp ${x.kp}</title></rect>`;
      const day = Astro.fmtDate(x.time, App.place.tz, { weekday: 'short' });
      if (day !== lastDay) {
        body += `<line x1="${bx.toFixed(1)}" x2="${bx.toFixed(1)}" y1="${T}" y2="${H - B + 4}" class="dv"/><text x="${(bx + 4).toFixed(1)}" y="${H - 8}">${esc(day)}</text>`;
        lastDay = day;
      }
    });
    const nowX = bars.length ? L + Math.min(bars.length, (now - bars[0].time) / 10800000) * bw : L;
    document.getElementById('aur-fc').innerHTML = `<h3>${t('kpForecast')}</h3>
      <svg class="kpbars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('kpForecast'))}">
        ${[0, 3, 5, 7, 9].map(k => `<line x1="${L}" x2="${W}" y1="${y(k)}" y2="${y(k)}" class="${k === 5 ? 'storm' : 'gl'}"/><text x="2" y="${y(k) + 4}" class="ax">${n(k)}</text>`).join('')}
        ${body}
        <line x1="${nowX.toFixed(1)}" x2="${nowX.toFixed(1)}" y1="${T - 4}" y2="${H - B}" class="nowl"/>
        <text x="${(nowX + 4).toFixed(1)}" y="${T + 6}" class="nowt">${t('now')}</text>
      </svg>
      <div class="kp-key small muted"><span><i class="o"></i>${t('kpObserved')}</span><span><i></i>${t('kpPredicted')}</span><span><i class="g"></i>G1+ (Kp ${n(5)})</span></div>`;
    this.home();
  }
};

Pages.about = {
  html() {
    return `<h1 class="page-title">${t('aboutTitle')}</h1>
    <section class="card prose">${t('aboutBody').map(p => `<p>${esc(p)}</p>`).join('')}
      <p class="muted small">${esc(t('credits'))}</p>
      <p><a href="https://github.com/ShadmanSakib23/tide-clock" target="_blank" rel="noopener">GitHub →</a></p>
    </section>`;
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
