// Open-Meteo data (forecast, air quality, geocoding) with a short in-memory cache.
const Weather = {
  cache: new Map(),
  TTL: 15 * 60 * 1000,

  async get(url) {
    const hit = this.cache.get(url);
    if (hit && Date.now() - hit.at < this.TTL) return hit.data;
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    this.cache.set(url, { at: Date.now(), data });
    return data;
  },

  async forecast(place) {
    const q = new URLSearchParams({
      latitude: place.lat, longitude: place.lon, timezone: 'auto', forecast_days: 7, wind_speed_unit: 'kmh',
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,precipitation,uv_index,is_day',
      hourly: 'temperature_2m,apparent_temperature,precipitation_probability,weather_code,cloud_cover,uv_index,relative_humidity_2m,wind_speed_10m,wind_direction_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,uv_index_max,cloud_cover_mean'
    });
    const d = await this.get('https://api.open-meteo.com/v1/forecast?' + q);
    return this.normalise(d);
  },

  async air(place) {
    const q = new URLSearchParams({
      latitude: place.lat, longitude: place.lon, timezone: 'auto', forecast_days: 1,
      current: 'us_aqi,pm2_5,pm10'
    });
    return this.get('https://air-quality-api.open-meteo.com/v1/air-quality?' + q);
  },

  async current(place) {
    const q = new URLSearchParams({ latitude: place.lat, longitude: place.lon, timezone: 'auto', current: 'temperature_2m,weather_code,is_day' });
    return this.get('https://api.open-meteo.com/v1/forecast?' + q);
  },

  async search(name) {
    const q = new URLSearchParams({ name, count: 6, language: 'en', format: 'json' });
    const d = await this.get('https://geocoding-api.open-meteo.com/v1/search?' + q);
    return (d.results || []).map(r => ({
      name: r.name, region: [r.admin1, r.country].filter(Boolean).join(', '),
      lat: r.latitude, lon: r.longitude, tz: r.timezone
    }));
  },

  // Convert local-time strings to real instants using the response's UTC offset.
  normalise(d) {
    const off = d.utc_offset_seconds * 1000;
    const toDate = (s) => new Date(Date.parse(s + (s.length === 10 ? 'T00:00' : '') + 'Z') - off);
    const hourly = d.hourly.time.map((t, i) => ({
      time: toDate(t), temp: d.hourly.temperature_2m[i], feels: d.hourly.apparent_temperature[i],
      pop: d.hourly.precipitation_probability[i], code: d.hourly.weather_code[i],
      cloud: d.hourly.cloud_cover[i], uv: d.hourly.uv_index[i],
      hum: d.hourly.relative_humidity_2m ? d.hourly.relative_humidity_2m[i] : null,
      wind: d.hourly.wind_speed_10m ? d.hourly.wind_speed_10m[i] : null,
      windDir: d.hourly.wind_direction_10m ? d.hourly.wind_direction_10m[i] : null
    }));
    const daily = d.daily.time.map((t, i) => ({
      date: toDate(t), code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i],
      feelsMax: d.daily.apparent_temperature_max[i], pop: d.daily.precipitation_probability_max[i],
      rain: d.daily.precipitation_sum[i], wind: d.daily.wind_speed_10m_max[i], uv: d.daily.uv_index_max[i],
      cloud: d.daily.cloud_cover_mean[i]
    }));
    const c = d.current;
    return {
      tz: d.timezone,
      current: {
        temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m, code: c.weather_code,
        cloud: c.cloud_cover, wind: c.wind_speed_10m, windDir: c.wind_direction_10m, precip: c.precipitation, uv: c.uv_index, isDay: c.is_day
      },
      hourly, daily
    };
  },

  // Everything the animated sky reacts to, for now or (with `at`) the nearest forecast hour.
  skyState(fc, aq, at) {
    if (!fc) return null;
    const c = fc.current;
    let s = { cloud: c.cloud, code: c.code, temp: c.temp, hum: c.humidity, wind: c.wind, windDir: c.windDir, uv: c.uv };
    if (at && Math.abs(at - Date.now()) > 30 * 60000) {
      const h = fc.hourly.reduce((a, b) => Math.abs(b.time - at) < Math.abs(a.time - at) ? b : a);
      if (Math.abs(h.time - at) < 2 * 3600000) {
        s = { cloud: h.cloud, code: h.code, temp: h.temp, hum: h.hum, wind: h.wind, windDir: h.windDir, uv: h.uv };
      }
    }
    s.aqi = aq && aq.current ? aq.current.us_aqi : null;
    return s;
  },

  // Hours from now onward.
  upcoming(fc, hours) {
    const now = Date.now() - 3600000;
    return fc.hourly.filter(h => h.time.getTime() >= now).slice(0, hours);
  },

  icon(code, isDay = true) {
    if (code === 0) return isDay ? '☀️' : '🌙';
    if (code === 1) return isDay ? '🌤️' : '🌙';
    if (code === 2) return isDay ? '⛅' : '☁️';
    if (code === 3) return '☁️';
    if (code === 45 || code === 48) return '🌫️';
    if (code >= 51 && code <= 57) return '🌦️';
    if (code >= 61 && code <= 67) return '🌧️';
    if (code >= 71 && code <= 77) return '🌨️';
    if (code >= 80 && code <= 82) return '🌦️';
    if (code === 85 || code === 86) return '🌨️';
    if (code >= 95) return '⛈️';
    return '🌡️';
  },
  desc(code) { return I18N.t('wx')[code] || I18N.t('wx')[Math.floor(code / 10) * 10] || ''; },
  isRain(code) { return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95; },
  isFog(code) { return code === 45 || code === 48; },

  aqiLevel(v) {
    const lv = v <= 50 ? 0 : v <= 100 ? 1 : v <= 150 ? 2 : v <= 200 ? 3 : v <= 300 ? 4 : 5;
    return { level: lv, name: I18N.t('aqiCats')[lv], color: ['#3ecf8e', '#f5c84c', '#f59a4c', '#ef5b5b', '#a660d8', '#8c2a3c'][lv] };
  },
  temp(v) { return v == null ? '—' : I18N.n(Math.round(v)) + '°'; },
  windDir(deg) {
    const en = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const bn = ['উ', 'উপূ', 'পূ', 'দপূ', 'দ', 'দপ', 'প', 'উপ'];
    return (I18N.lang === 'bn' ? bn : en)[Math.round(deg / 45) % 8];
  }
};
