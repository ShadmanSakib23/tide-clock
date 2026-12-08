// Aurora data from NOAA SWPC (OVATION probability grid + Kp index), viewing spots and scoring.
// Depends on SunCalc, Weather (for its cached fetch) and I18N.
const Aurora = {
  OVATION: 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',
  KP: 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json',
  TTL: 10 * 60 * 1000,
  cache: {},

  async cached(key, fn) {
    const hit = this.cache[key];
    if (hit && Date.now() - hit.at < this.TTL) return hit.data;
    if (hit && hit.pending) return hit.pending;
    const pending = fn().then(data => { this.cache[key] = { at: Date.now(), data }; return data; })
      .catch(e => { delete this.cache[key]; throw e; });
    this.cache[key] = Object.assign({}, hit, { pending });
    return pending;
  },

  // 360 x 181 probability grid (0–100), indexed [(lat + 90) * 360 + lon] with lon 0..359 east.
  ovation() {
    return this.cached('ovation', async () => {
      const res = await fetch(this.OVATION);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const d = await res.json();
      const grid = new Float32Array(360 * 181);
      let max = 0;
      for (const [lon, lat, v] of d.coordinates) {
        const i = (Math.round(lat) + 90) * 360 + ((Math.round(lon) % 360 + 360) % 360);
        if (i >= 0 && i < grid.length) { grid[i] = v; if (v > max) max = v; }
      }
      return { grid, max, observed: new Date(d['Observation Time']), forecast: new Date(d['Forecast Time']) };
    });
  },

  // Kp series: [{ time, kp, kind: 'observed' | 'estimated' | 'predicted' }].
  kp() {
    return this.cached('kp', async () => {
      const res = await fetch(this.KP);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      let rows = await res.json();
      // Older format: array of arrays with a header row.
      if (Array.isArray(rows[0])) {
        const [head, ...rest] = rows;
        rows = rest.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
      }
      return rows.map(r => ({
        time: new Date(String(r.time_tag).replace(' ', 'T') + 'Z'),
        kp: +(r.kp != null ? r.kp : r.Kp),
        kind: r.observed || 'predicted'
      })).filter(r => !isNaN(r.kp) && !isNaN(r.time));
    });
  },

  // Current Kp: the 3-hour slot containing now, falling back to the latest known value.
  kpNow(series, now = new Date()) {
    let cur = null;
    for (const r of series) if (r.time <= now) cur = r;
    return cur;
  },

  // Bilinear sample of the grid at lat/lon degrees.
  sample(grid, lat, lon) {
    const y = Math.max(-90, Math.min(90, lat)) + 90;
    const x = ((lon % 360) + 360) % 360;
    const x0 = Math.floor(x), y0 = Math.min(179, Math.floor(y));
    const fx = x - x0, fy = y - y0, x1 = (x0 + 1) % 360;
    const a = grid[y0 * 360 + x0], b = grid[y0 * 360 + x1], c = grid[(y0 + 1) * 360 + x0], d = grid[(y0 + 1) * 360 + x1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  },

  // Aurora can be seen low on the horizon several hundred km away, so look a few degrees poleward.
  nearby(grid, lat, lon) {
    const dir = lat >= 0 ? 1 : -1;
    let best = 0;
    for (let dl = 0; dl <= 8; dl++) {
      for (let dx = -4; dx <= 4; dx += 2) {
        const v = this.sample(grid, lat + dir * dl, lon + dx) * (1 - dl / 11);
        if (v > best) best = v;
      }
    }
    return best;
  },

  // Geomagnetic latitude from a centred dipole (pole ~80.8°N, 72.8°W, IGRF epoch 2025).
  magLat(lat, lon) {
    const r = Math.PI / 180, pl = 80.8 * r, pn = -72.8 * r;
    const s = Math.sin(lat * r) * Math.sin(pl) + Math.cos(lat * r) * Math.cos(pl) * Math.cos(lon * r - pn);
    return Math.asin(s) / r;
  },
  // Rough Kp at which aurora reaches the horizon for an observer (NOAA boundary ≈ 66.5° − 2.05·Kp mag. latitude).
  kpNeeded(lat, lon) {
    return Math.max(0, (64 - Math.abs(this.magLat(lat, lon))) / 2.05);
  },

  kpLevel(kp) {
    const lv = kp < 3 ? 0 : kp < 4 ? 1 : kp < 5 ? 2 : Math.min(7, Math.floor(kp) - 2);
    return {
      lv, name: I18N.t('kpLevels')[lv],
      g: kp >= 5 ? 'G' + Math.min(5, Math.floor(kp) - 4) : '',
      color: ['#3ecf8e', '#9ad84a', '#f5c84c', '#f59a4c', '#ef6b6b', '#e0479e', '#b45cf0', '#8c5cff'][lv]
    };
  },

  // Darkness 0–1 from the sun's altitude (dark only past ~12° below the horizon).
  darkness(altDeg) { return Math.max(0, Math.min(1, (-altDeg - 4) / 8)); },

  // Viewing score 0–100 for a spot right now.
  score(grid, spot, cloud, now = new Date()) {
    const chance = grid ? this.nearby(grid, spot.lat, spot.lon) : 0;
    const sunAlt = SunCalc.getPosition(now, spot.lat, spot.lon).altitude * 180 / Math.PI;
    const dark = this.darkness(sunAlt);
    const clear = cloud == null ? 0.7 : 1 - Math.pow(cloud / 100, 1.5) * 0.92;
    const moon = SunCalc.getMoonPosition(now, spot.lat, spot.lon);
    const moonF = moon.altitude > 0 ? 1 - 0.35 * SunCalc.getMoonIllumination(now).fraction : 1;
    const strength = Math.min(1, chance / 30);
    return {
      chance, sunAlt, dark, cloud, clear, moonF,
      score: Math.round(100 * strength * dark * clear * moonF)
    };
  },
  scoreLevel(s) {
    const lv = s >= 60 ? 3 : s >= 35 ? 2 : s >= 15 ? 1 : 0;
    return { lv, name: I18N.t('scoreLevels')[lv], color: ['#6b7591', '#f5c84c', '#7ee0a6', '#3effa0'][lv] };
  },

  // Cloud cover for many spots in a single Open-Meteo call.
  async clouds(spots) {
    const q = new URLSearchParams({
      latitude: spots.map(s => s.lat).join(','), longitude: spots.map(s => s.lon).join(','),
      current: 'cloud_cover,weather_code,temperature_2m'
    });
    const d = await Weather.get('https://api.open-meteo.com/v1/forecast?' + q);
    const arr = Array.isArray(d) ? d : [d];
    return spots.map((s, i) => arr[i] && arr[i].current ? {
      cloud: arr[i].current.cloud_cover, code: arr[i].current.weather_code, temp: arr[i].current.temperature_2m
    } : null);
  },

  // Well-known aurora destinations in both hemispheres.
  SPOTS: [
    { id: 'tromso', lat: 69.65, lon: 18.96, tz: 'Europe/Oslo', en: ['Tromsø', 'Norway'], bn: ['ত্রমসো', 'নরওয়ে'] },
    { id: 'lofoten', lat: 68.23, lon: 14.57, tz: 'Europe/Oslo', en: ['Lofoten', 'Norway'], bn: ['লোফোটেন', 'নরওয়ে'] },
    { id: 'svalbard', lat: 78.22, lon: 15.65, tz: 'Arctic/Longyearbyen', en: ['Longyearbyen', 'Svalbard'], bn: ['লংইয়ারবিয়েন', 'স্বালবার্ড'] },
    { id: 'abisko', lat: 68.35, lon: 18.83, tz: 'Europe/Stockholm', en: ['Abisko', 'Sweden'], bn: ['আবিস্কো', 'সুইডেন'] },
    { id: 'rovaniemi', lat: 66.50, lon: 25.73, tz: 'Europe/Helsinki', en: ['Rovaniemi', 'Finland'], bn: ['রোভানিয়েমি', 'ফিনল্যান্ড'] },
    { id: 'inari', lat: 68.66, lon: 27.54, tz: 'Europe/Helsinki', en: ['Inari', 'Finland'], bn: ['ইনারি', 'ফিনল্যান্ড'] },
    { id: 'murmansk', lat: 68.97, lon: 33.08, tz: 'Europe/Moscow', en: ['Murmansk', 'Russia'], bn: ['মুরমানস্ক', 'রাশিয়া'] },
    { id: 'reykjavik', lat: 64.15, lon: -21.94, tz: 'Atlantic/Reykjavik', en: ['Reykjavík', 'Iceland'], bn: ['রেইকিয়াভিক', 'আইসল্যান্ড'] },
    { id: 'akureyri', lat: 65.68, lon: -18.09, tz: 'Atlantic/Reykjavik', en: ['Akureyri', 'Iceland'], bn: ['আকুরেইরি', 'আইসল্যান্ড'] },
    { id: 'torshavn', lat: 62.01, lon: -6.77, tz: 'Atlantic/Faroe', en: ['Tórshavn', 'Faroe Islands'], bn: ['তোর্সহাভন', 'ফারো দ্বীপপুঞ্জ'] },
    { id: 'lerwick', lat: 60.15, lon: -1.15, tz: 'Europe/London', en: ['Shetland', 'Scotland'], bn: ['শেটল্যান্ড', 'স্কটল্যান্ড'] },
    { id: 'inverness', lat: 57.48, lon: -4.22, tz: 'Europe/London', en: ['Inverness', 'Scotland'], bn: ['ইনভারনেস', 'স্কটল্যান্ড'] },
    { id: 'kangerlussuaq', lat: 67.01, lon: -50.71, tz: 'America/Nuuk', en: ['Kangerlussuaq', 'Greenland'], bn: ['কাঙ্গারলুসুয়াক', 'গ্রিনল্যান্ড'] },
    { id: 'churchill', lat: 58.77, lon: -94.17, tz: 'America/Winnipeg', en: ['Churchill', 'Canada'], bn: ['চার্চিল', 'কানাডা'] },
    { id: 'yellowknife', lat: 62.45, lon: -114.37, tz: 'America/Edmonton', en: ['Yellowknife', 'Canada'], bn: ['ইয়েলোনাইফ', 'কানাডা'] },
    { id: 'whitehorse', lat: 60.72, lon: -135.06, tz: 'America/Whitehorse', en: ['Whitehorse', 'Canada'], bn: ['হোয়াইটহর্স', 'কানাডা'] },
    { id: 'banff', lat: 51.18, lon: -115.57, tz: 'America/Edmonton', en: ['Banff', 'Canada'], bn: ['বানফ', 'কানাডা'] },
    { id: 'fairbanks', lat: 64.84, lon: -147.72, tz: 'America/Anchorage', en: ['Fairbanks', 'Alaska'], bn: ['ফেয়ারব্যাংকস', 'আলাস্কা'] },
    { id: 'hobart', lat: -42.88, lon: 147.33, tz: 'Australia/Hobart', en: ['Hobart', 'Tasmania'], bn: ['হোবার্ট', 'তাসমানিয়া'] },
    { id: 'tekapo', lat: -44.00, lon: 170.48, tz: 'Pacific/Auckland', en: ['Lake Tekapo', 'New Zealand'], bn: ['লেক টেকাপো', 'নিউজিল্যান্ড'] },
    { id: 'stewart', lat: -46.90, lon: 168.13, tz: 'Pacific/Auckland', en: ['Stewart Island', 'New Zealand'], bn: ['স্টুয়ার্ট দ্বীপ', 'নিউজিল্যান্ড'] },
    { id: 'ushuaia', lat: -54.80, lon: -68.30, tz: 'America/Argentina/Ushuaia', en: ['Ushuaia', 'Argentina'], bn: ['উশুয়াইয়া', 'আর্জেন্টিনা'] },
    { id: 'puntaarenas', lat: -53.16, lon: -70.91, tz: 'America/Punta_Arenas', en: ['Punta Arenas', 'Chile'], bn: ['পুন্তা আরেনাস', 'চিলি'] },
    { id: 'mcmurdo', lat: -77.85, lon: 166.67, tz: 'Antarctica/McMurdo', en: ['McMurdo', 'Antarctica'], bn: ['ম্যাকমার্ডো', 'অ্যান্টার্কটিকা'] }
  ],
  spotName(s) { return (I18N.lang === 'bn' ? s.bn : s.en)[0]; },
  spotRegion(s) { return (I18N.lang === 'bn' ? s.bn : s.en)[1]; },

  // Sub-solar point as a unit vector (x toward lon 0, y toward lon 90°E, z north).
  sunVector(date) {
    const r = Math.PI / 180;
    const d = date.getTime() / 86400000 - 10957.5;
    const g = (357.529 + 0.98560028 * d) * r;
    const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r;
    const e = (23.439 - 0.00000036 * d) * r;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = ((280.46061837 + 360.98564736629 * d) % 360) * r;
    const lon = ra - gmst;
    return [Math.cos(dec) * Math.cos(lon), Math.cos(dec) * Math.sin(lon), Math.sin(dec)];
  }
};
