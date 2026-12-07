// Time-zone, calendar and astronomy helpers. Depends on SunCalc (global) and I18N.
const Astro = {
  // Wall-clock parts of an instant in a time zone.
  parts(date, tz) {
    const p = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short'
    }).formatToParts(date).forEach(x => { p[x.type] = x.value; });
    return {
      y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, s: +p.second,
      wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday)
    };
  },
  // Offset of a time zone from UTC in minutes at a given instant.
  offsetMin(tz, date) {
    const p = this.parts(date, tz);
    return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - date.getTime()) / 60000);
  },
  // Instant at wall-clock y-m-d h:00 in tz.
  zoned(y, m, d, h, tz) {
    const guess = new Date(Date.UTC(y, m - 1, d, h || 0));
    let t = guess.getTime() - this.offsetMin(tz, guess) * 60000;
    t = guess.getTime() - this.offsetMin(tz, new Date(t)) * 60000;
    return new Date(t);
  },
  // Local midnight / noon for the day `dayOffset` days from `date` in tz.
  dayStart(date, tz, dayOffset = 0) {
    const p = this.parts(date, tz);
    const u = new Date(Date.UTC(p.y, p.m - 1, p.d + dayOffset));
    return this.zoned(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), 0, tz);
  },
  noon(date, tz, dayOffset = 0) {
    const p = this.parts(date, tz);
    const u = new Date(Date.UTC(p.y, p.m - 1, p.d + dayOffset));
    return this.zoned(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), 12, tz);
  },

  fmtTime(date, tz) {
    if (!date || isNaN(date)) return I18N.t('none');
    const s = new Intl.DateTimeFormat(I18N.locale(), { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
    return I18N.lang === 'bn' ? s.replace(/\s?AM/i, ' পূর্বাহ্ণ').replace(/\s?PM/i, ' অপরাহ্ণ') : s.replace(/\s?am/i, ' AM').replace(/\s?pm/i, ' PM');
  },
  fmtDate(date, tz, opts) {
    return new Intl.DateTimeFormat(I18N.locale(), Object.assign({ timeZone: tz }, opts || { weekday: 'long', day: 'numeric', month: 'long' })).format(date);
  },
  fmtDuration(ms) {
    const neg = ms < 0; ms = Math.abs(ms);
    const h = Math.floor(ms / 3600000), m = Math.round((ms % 3600000) / 60000);
    const s = (h ? h + I18N.t('hours') + ' ' : '') + m + I18N.t('minutes');
    return I18N.n((neg ? '−' : '') + s);
  },
  fmtCountdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return I18N.n((h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(s).padStart(2, '0'));
  },

  // Revised Bangladesh calendar (2019): Boishakh 1 = 14 April; first six months 31 days,
  // Falgun 30 in a Gregorian leap year, otherwise 29; the rest 30.
  banglaDate(y, m, d) {
    let startYear = (m > 4 || (m === 4 && d >= 14)) ? y : y - 1;
    let days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(startYear, 3, 14)) / 86400000);
    const leap = (yy) => (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0;
    const lens = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, leap(startYear + 1) ? 30 : 29, 30];
    let mi = 0;
    while (mi < 11 && days >= lens[mi]) { days -= lens[mi]; mi++; }
    return { year: startYear - 593, month: mi, day: days + 1 };
  },
  banglaDateStr(date, tz) {
    const p = this.parts(date, tz);
    const b = this.banglaDate(p.y, p.m, p.d);
    return `${I18N.n(b.day)} ${I18N.t('bnMonths')[b.month]} ${I18N.n(b.year)} ${I18N.t('bnYearSuffix')}`;
  },
  hijri(date, tz, adjustDays = 0) {
    const shifted = new Date(date.getTime() + adjustDays * 86400000);
    const p = {};
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: tz, day: 'numeric', month: 'numeric', year: 'numeric' })
      .formatToParts(shifted).forEach(x => { p[x.type] = x.value; });
    return { year: parseInt(p.year, 10), month: parseInt(p.month, 10), day: parseInt(p.day, 10) };
  },
  hijriStr(date, tz, adjustDays) {
    const h = this.hijri(date, tz, adjustDays);
    return `${I18N.n(h.day)} ${I18N.t('hijriMonths')[h.month - 1]} ${I18N.n(h.year)} ${I18N.t('hijriSuffix')}`;
  },

  // Sun summary for the local day of `date` in place.
  sunDay(date, place, dayOffset = 0) {
    const t = SunCalc.getTimes(this.noon(date, place.tz, dayOffset), place.lat, place.lon);
    const len = (t.sunset && t.sunrise && !isNaN(t.sunset) && !isNaN(t.sunrise)) ? t.sunset - t.sunrise : NaN;
    return Object.assign({}, t, { dayLength: len });
  },
  // Moonrise/moonset within the local day, by sampling altitude every 10 minutes.
  moonTimes(date, place, dayOffset = 0) {
    const start = this.dayStart(date, place.tz, dayOffset).getTime();
    const h0 = 0.133 * Math.PI / 180;
    let rise = null, set = null;
    let prev = SunCalc.getMoonPosition(new Date(start), place.lat, place.lon).altitude - h0;
    for (let i = 1; i <= 144; i++) {
      const t = start + i * 600000;
      const cur = SunCalc.getMoonPosition(new Date(t), place.lat, place.lon).altitude - h0;
      if (prev < 0 && cur >= 0 && !rise) rise = new Date(t - 600000 * cur / (cur - prev));
      if (prev >= 0 && cur < 0 && !set) set = new Date(t - 600000 * cur / (cur - prev));
      prev = cur;
    }
    return { rise, set };
  },
  phaseIndex(phase) { return Math.round(phase * 8) % 8; },
  phaseName(phase) { return I18N.t('phases')[this.phaseIndex(phase)]; },
  // Next instant (searching forward hourly) when the phase crosses `target` (0 = new, 0.5 = full).
  nextPhase(date, target) {
    let t = date.getTime();
    const dist = (p) => ((target - p + 1) % 1);
    let prev = dist(SunCalc.getMoonIllumination(new Date(t)).phase);
    for (let i = 0; i < 24 * 31; i++) {
      t += 3600000;
      const cur = dist(SunCalc.getMoonIllumination(new Date(t)).phase);
      if (cur > prev + 0.5) return new Date(t - 1800000);
      prev = cur;
    }
    return null;
  },

  // SVG path (centred at 0,0) for the lit part of the moon. phase: 0 new → 0.5 full → 1 new.
  moonPath(r, phase) {
    const k = Math.cos(2 * Math.PI * phase);
    const rx = Math.abs(k) * r;
    const waxing = phase < 0.5;
    const outer = waxing ? 1 : 0;
    const term = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    return `M0,${-r} A${r},${r} 0 0 ${outer} 0,${r} A${rx},${r} 0 0 ${term} 0,${-r}Z`;
  },
  moonSVG(size, phase) {
    const r = size / 2 - 1;
    return `<svg class="moon-ico" width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}" aria-hidden="true">
      <circle r="${r}" fill="var(--moon-dark)"/><path d="${this.moonPath(r, phase)}" fill="var(--moon-lit)"/></svg>`;
  },

  // Sky colours [top, bottom] for a sun altitude in degrees.
  skyStops: [
    [-90, '#04060d', '#0a0f22'], [-18, '#05081a', '#0d1430'], [-12, '#0a1233', '#1d2655'],
    [-6, '#16245a', '#4a3f74'], [-2, '#2c3f80', '#c9637a'], [0, '#3a5a9e', '#f28c5a'],
    [4, '#4a7cc4', '#f6b97c'], [10, '#3f86d4', '#acd2ef'], [30, '#2f78d6', '#a3d3f6'], [90, '#2a6fd0', '#9fd0f5']
  ],
  skyColors(altDeg) {
    const s = this.skyStops;
    let i = 0;
    while (i < s.length - 2 && altDeg > s[i + 1][0]) i++;
    const a = s[i], b = s[i + 1];
    const f = Math.min(1, Math.max(0, (altDeg - a[0]) / (b[0] - a[0])));
    return [this.mix(a[1], b[1], f), this.mix(a[2], b[2], f)];
  },
  mix(c1, c2, f) {
    const p = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const a = p(c1), b = p(c2);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join('');
  }
};
