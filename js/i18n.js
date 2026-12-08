// English / Bangla strings, digit conversion and formatting helpers.
const STR = {
  en: {
    appName: 'Tide Clock', tagline: 'Sky, weather & daylight',
    nav_sky: 'Sky', nav_weather: 'Weather', nav_week: 'Week', nav_places: 'Places',
    nav_moon: 'Moon', nav_year: 'Year', nav_prayer: 'Prayer', nav_about: 'About',
    nav_aurora: 'Aurora',
    aurSub: 'Live northern & southern lights', north: 'North', south: 'South',
    aurDrag: 'Drag to spin · tap a place', aurLegend: 'Aurora probability',
    aurUpdated: 'NOAA forecast for {t}', aurOffline: 'Aurora data unavailable right now.',
    kpNow: 'Geomagnetic activity', kpForecast: 'Kp forecast', kpObserved: 'Observed', kpPredicted: 'Forecast',
    kpLevels: ['Quiet', 'Unsettled', 'Active', 'Minor storm', 'Moderate storm', 'Strong storm', 'Severe storm', 'Extreme storm'],
    kpExplain: "Kp measures how disturbed Earth's magnetic field is, from 0 (calm) to 9 (extreme storm). The higher it goes, the further the aurora spreads from the poles.",
    kpPeak: 'Peak in the next 3 days: Kp {v} on {d}.',
    bestNow: 'Best places right now', scoreLevels: ['Unlikely', 'Possible', 'Good', 'Excellent'],
    scoreHelp: 'The score combines the NOAA aurora probability near each place with darkness, cloud cover and moonlight.',
    aurScore: 'Viewing score', aurNearby: 'Aurora nearby', skyState: 'Sky', kpNeeded: 'Kp needed',
    skyDark: 'Dark', skyTwilight: 'Twilight', skyDay: 'Daylight',
    moonUp: 'Up, {v} lit', moonDown: 'Below horizon',
    fromHere: 'From {p}', magLat: 'Magnetic latitude',
    homeOverhead: 'You live under the auroral oval — look up on any clear, dark night.',
    homeKp: 'Aurora reaches your horizon when Kp is about {k} or higher.',
    homeKpNow: 'Current activity may be strong enough — check a dark northern sky!',
    homeKpNowS: 'Current activity may be strong enough — check a dark southern sky!',
    homeNever: 'Practically never visible from here — it would take a storm beyond Kp 9. Enjoy it on the globe instead.',
    aurCredits: 'Aurora: NOAA SWPC OVATION model · Kp: NOAA SWPC · Map: Natural Earth · Cloud: Open-Meteo',
    now: 'Now', scrub: 'Drag to travel through the day',
    sunrise: 'Sunrise', sunset: 'Sunset', dayLength: 'Day length', goldenHour: 'Golden hour',
    vsYesterday: 'vs yesterday', moonPhase: 'Moon', illum: 'lit',
    feelsLike: 'Feels like', humidity: 'Humidity', wind: 'Wind', uv: 'UV index',
    rain: 'Rain', rainChance: 'Rain chance', cloud: 'Cloud cover', precipitation: 'Precipitation',
    airQuality: 'Air quality', aqi: 'AQI', pm25: 'PM2.5', pm10: 'PM10',
    hourly: 'Next 24 hours', sevenDay: '7-day forecast', today: 'Today', tomorrow: 'Tomorrow', tonight: 'Tonight',
    high: 'High', low: 'Low', loading: 'Loading…', offline: 'Weather unavailable right now.',
    nextPrayer: 'Next prayer', in: 'in', at: 'at',
    useLocation: 'Use my location', searchCity: 'Search a city…', add: 'Add', remove: 'Remove',
    current: 'Current', setActive: 'Show', yourPlaces: 'Your places', noResults: 'No matches',
    localTime: 'Local time', day: 'Day', night: 'Night',
    moonrise: 'Moonrise', moonset: 'Moonset', nextFull: 'Next full moon', nextNew: 'Next new moon',
    moonCalendar: 'Moon calendar', none: '—',
    yearTitle: 'Daylight through the year', longest: 'Longest day', shortest: 'Shortest day',
    equinox: 'Equinox', todayMark: 'Today', hours: 'h', minutes: 'm',
    prayerTitle: 'Prayer times', sehri: 'Sehri ends', iftar: 'Iftar', ramadanNote: 'Ramadan timetable',
    method: 'Method: University of Islamic Sciences, Karachi · Asr: Hanafi',
    hijriAdjust: 'Hijri date adjustment', weekTimes: 'This week',
    fajr: 'Fajr', sunrisePrayer: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
    alerts: 'Heads-up', umbrellaYes: 'Take an umbrella — rain likely around {t}.',
    umbrellaNo: 'No rain expected in the next 12 hours.',
    fogAlert: 'Fog likely around {t} — careful on roads, ferries and flights.',
    heatAlert: 'Very hot: feels like {v}. Stay hydrated and avoid midday sun.',
    uvAlert: 'Strong sun: UV {v} at midday. Use shade or sunscreen.',
    aqiAlert: 'Air quality is {v}. Consider a mask outdoors.',
    hint_rain: 'Rain likely ({v}) — an indoor day.',
    hint_golden: 'Clear evening — golden hour from {t}.',
    hint_stars: 'Good stargazing after {t} — dark, clear sky.',
    hint_morning: 'Fresh, clear morning — nice for a walk before {t}.',
    hint_cloudy: 'Mostly cloudy — soft light all day.',
    hint_badair: 'Poor air today — keep outdoor time short.',
    hint_default: 'Mild day. Sunset at {t}.',
    aboutTitle: 'About Tide Clock',
    aboutBody: [
      'Tide Clock draws the sky above you as it is right now — the sun, the moon and its phase, the stars and the clouds — and tells you what the day will bring.',
      'Sun and moon positions are calculated in your browser using standard astronomy formulas (SunCalc). Prayer times use the Adhan library with the Karachi method and Hanafi Asr, as commonly used in Bangladesh.',
      'Weather, air quality and city search come from Open-Meteo, a free, open weather service. Nothing you enter leaves your browser except the coordinates sent to Open-Meteo.',
      'The Aurora page uses the NOAA Space Weather Prediction Center OVATION model (a 30–90 minute aurora forecast) and the planetary Kp index. Map outlines are from Natural Earth.',
      'Bangla dates follow the revised Bangladesh calendar (Pohela Boishakh on 14 April). Hijri dates use the Umm al-Qura calendar with an adjustable offset, since the Bangladesh date depends on local moon sighting.'
    ],
    credits: 'Data: Open-Meteo · Aurora: NOAA SWPC · Astronomy: SunCalc · Prayer: Adhan',
    phases: ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    bnMonths: ['Boishakh', 'Jyoishtho', 'Asharh', 'Shrabon', 'Bhadro', 'Ashwin', 'Kartik', 'Agrahayan', 'Poush', 'Magh', 'Falgun', 'Chaitra'],
    hijriMonths: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah'],
    bnYearSuffix: 'BS', hijriSuffix: 'AH',
    aqiCats: ['Good', 'Moderate', 'Unhealthy for sensitive groups', 'Unhealthy', 'Very unhealthy', 'Hazardous'],
    wx: {
      0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog',
      51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
      61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
      71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
      80: 'Light showers', 81: 'Showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Snow showers',
      95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail'
    }
  },
  bn: {
    appName: 'টাইড ক্লক', tagline: 'আকাশ, আবহাওয়া ও দিনের আলো',
    nav_sky: 'আকাশ', nav_weather: 'আবহাওয়া', nav_week: 'সপ্তাহ', nav_places: 'স্থান',
    nav_moon: 'চাঁদ', nav_year: 'বছর', nav_prayer: 'নামাজ', nav_about: 'পরিচিতি',
    nav_aurora: 'অরোরা',
    aurSub: 'উত্তর ও দক্ষিণ মেরুজ্যোতি, সরাসরি', north: 'উত্তর', south: 'দক্ষিণ',
    aurDrag: 'টেনে ঘোরান · কোনো স্থানে ট্যাপ করুন', aurLegend: 'অরোরার সম্ভাবনা',
    aurUpdated: '{t}-এর জন্য NOAA পূর্বাভাস', aurOffline: 'এই মুহূর্তে অরোরার তথ্য পাওয়া যাচ্ছে না।',
    kpNow: 'ভূ-চৌম্বকীয় সক্রিয়তা', kpForecast: 'Kp পূর্বাভাস', kpObserved: 'পর্যবেক্ষিত', kpPredicted: 'পূর্বাভাস',
    kpLevels: ['শান্ত', 'অস্থির', 'সক্রিয়', 'মৃদু ঝড়', 'মাঝারি ঝড়', 'প্রবল ঝড়', 'তীব্র ঝড়', 'চরম ঝড়'],
    kpExplain: 'Kp সূচক পৃথিবীর চৌম্বকক্ষেত্র কতটা আলোড়িত তা মাপে — ০ (শান্ত) থেকে ৯ (চরম ঝড়)। মান যত বাড়ে, অরোরা মেরু থেকে তত দূরে ছড়িয়ে পড়ে।',
    kpPeak: 'আগামী ৩ দিনের সর্বোচ্চ: {d}, Kp {v}।',
    bestNow: 'এই মুহূর্তে সেরা স্থান', scoreLevels: ['সম্ভাবনা কম', 'সম্ভব', 'ভালো', 'চমৎকার'],
    scoreHelp: 'স্কোরে প্রতিটি স্থানের কাছাকাছি NOAA-র অরোরা সম্ভাবনার সাথে অন্ধকার, মেঘ ও চাঁদের আলো হিসাব করা হয়।',
    aurScore: 'দেখার স্কোর', aurNearby: 'কাছাকাছি অরোরা', skyState: 'আকাশ', kpNeeded: 'প্রয়োজনীয় Kp',
    skyDark: 'অন্ধকার', skyTwilight: 'গোধূলি', skyDay: 'দিনের আলো',
    moonUp: 'আকাশে, {v} আলোকিত', moonDown: 'দিগন্তের নিচে',
    fromHere: '{p} থেকে', magLat: 'চৌম্বকীয় অক্ষাংশ',
    homeOverhead: 'আপনি অরোরা বলয়ের নিচেই থাকেন — যেকোনো পরিষ্কার, অন্ধকার রাতে আকাশে তাকান।',
    homeKp: 'Kp প্রায় {k} বা তার বেশি হলে অরোরা আপনার দিগন্তে দেখা যায়।',
    homeKpNow: 'বর্তমান সক্রিয়তা হয়তো যথেষ্ট — অন্ধকার উত্তর আকাশে তাকান!',
    homeKpNowS: 'বর্তমান সক্রিয়তা হয়তো যথেষ্ট — অন্ধকার দক্ষিণ আকাশে তাকান!',
    homeNever: 'এখান থেকে প্রায় কখনোই দেখা যায় না — এর জন্য Kp ৯-এর চেয়েও বড় ঝড় লাগবে। বরং গ্লোবেই উপভোগ করুন।',
    aurCredits: 'অরোরা: NOAA SWPC OVATION মডেল · Kp: NOAA SWPC · মানচিত্র: Natural Earth · মেঘ: Open-Meteo',
    now: 'এখন', scrub: 'টেনে দিনের যেকোনো সময়ে যান',
    sunrise: 'সূর্যোদয়', sunset: 'সূর্যাস্ত', dayLength: 'দিনের দৈর্ঘ্য', goldenHour: 'গোল্ডেন আওয়ার',
    vsYesterday: 'গতকালের তুলনায়', moonPhase: 'চাঁদ', illum: 'আলোকিত',
    feelsLike: 'অনুভূত তাপমাত্রা', humidity: 'আর্দ্রতা', wind: 'বাতাস', uv: 'ইউভি সূচক',
    rain: 'বৃষ্টি', rainChance: 'বৃষ্টির সম্ভাবনা', cloud: 'মেঘের পরিমাণ', precipitation: 'বৃষ্টিপাত',
    airQuality: 'বায়ুর মান', aqi: 'একিউআই', pm25: 'পিএম২.৫', pm10: 'পিএম১০',
    hourly: 'পরবর্তী ২৪ ঘণ্টা', sevenDay: '৭ দিনের পূর্বাভাস', today: 'আজ', tomorrow: 'আগামীকাল', tonight: 'আজ রাতে',
    high: 'সর্বোচ্চ', low: 'সর্বনিম্ন', loading: 'লোড হচ্ছে…', offline: 'এই মুহূর্তে আবহাওয়ার তথ্য পাওয়া যাচ্ছে না।',
    nextPrayer: 'পরবর্তী নামাজ', in: 'বাকি', at: '',
    useLocation: 'আমার অবস্থান', searchCity: 'শহর খুঁজুন…', add: 'যোগ করুন', remove: 'সরান',
    current: 'বর্তমান', setActive: 'দেখুন', yourPlaces: 'আপনার স্থানগুলো', noResults: 'কিছু পাওয়া যায়নি',
    localTime: 'স্থানীয় সময়', day: 'দিন', night: 'রাত',
    moonrise: 'চন্দ্রোদয়', moonset: 'চন্দ্রাস্ত', nextFull: 'পরবর্তী পূর্ণিমা', nextNew: 'পরবর্তী অমাবস্যা',
    moonCalendar: 'চাঁদের ক্যালেন্ডার', none: '—',
    yearTitle: 'সারা বছরের দিনের আলো', longest: 'দীর্ঘতম দিন', shortest: 'ক্ষুদ্রতম দিন',
    equinox: 'বিষুব', todayMark: 'আজ', hours: 'ঘ', minutes: 'মি',
    prayerTitle: 'নামাজের সময়সূচি', sehri: 'সেহরির শেষ সময়', iftar: 'ইফতার', ramadanNote: 'রমজানের সময়সূচি',
    method: 'পদ্ধতি: ইউনিভার্সিটি অব ইসলামিক সায়েন্সেস, করাচি · আসর: হানাফি',
    hijriAdjust: 'হিজরি তারিখ সমন্বয়', weekTimes: 'এই সপ্তাহ',
    fajr: 'ফজর', sunrisePrayer: 'সূর্যোদয়', dhuhr: 'যোহর', asr: 'আসর', maghrib: 'মাগরিব', isha: 'এশা',
    alerts: 'সতর্কতা', umbrellaYes: 'ছাতা নিন — {t} নাগাদ বৃষ্টির সম্ভাবনা।',
    umbrellaNo: 'আগামী ১২ ঘণ্টায় বৃষ্টির সম্ভাবনা নেই।',
    fogAlert: '{t} নাগাদ কুয়াশার সম্ভাবনা — সড়ক, ফেরি ও ফ্লাইটে সাবধান।',
    heatAlert: 'প্রচণ্ড গরম: অনুভূত {v}। পর্যাপ্ত পানি পান করুন, দুপুরের রোদ এড়িয়ে চলুন।',
    uvAlert: 'কড়া রোদ: দুপুরে ইউভি {v}। ছায়ায় থাকুন বা সানস্ক্রিন ব্যবহার করুন।',
    aqiAlert: 'বায়ুর মান {v}। বাইরে মাস্ক ব্যবহার করুন।',
    hint_rain: 'বৃষ্টির সম্ভাবনা ({v}) — ঘরে থাকার দিন।',
    hint_golden: 'পরিষ্কার বিকেল — {t} থেকে গোল্ডেন আওয়ার।',
    hint_stars: '{t}-এর পর তারা দেখার জন্য চমৎকার — অন্ধকার, পরিষ্কার আকাশ।',
    hint_morning: 'ঝলমলে সকাল — {t}-এর আগে হাঁটতে বের হওয়ার জন্য ভালো।',
    hint_cloudy: 'বেশিরভাগ সময় মেঘলা — সারাদিন নরম আলো।',
    hint_badair: 'আজ বাতাস দূষিত — বাইরে কম সময় থাকুন।',
    hint_default: 'মনোরম দিন। সূর্যাস্ত {t}-এ।',
    aboutTitle: 'টাইড ক্লক সম্পর্কে',
    aboutBody: [
      'টাইড ক্লক আপনার মাথার ওপরের আকাশ ঠিক এই মুহূর্তে যেমন, তেমনভাবে আঁকে — সূর্য, চাঁদ ও তার কলা, তারা আর মেঘ — এবং জানায় দিনটা কেমন যাবে।',
    'সূর্য ও চাঁদের অবস্থান আপনার ব্রাউজারেই প্রচলিত জ্যোতির্বিজ্ঞানের সূত্র (SunCalc) দিয়ে হিসাব করা হয়। নামাজের সময় Adhan লাইব্রেরি দিয়ে করাচি পদ্ধতি ও হানাফি আসর অনুযায়ী হিসাব করা হয়, যা বাংলাদেশে প্রচলিত।',
      'আবহাওয়া, বায়ুর মান ও শহর খোঁজার তথ্য আসে Open-Meteo থেকে — একটি বিনামূল্যের উন্মুক্ত আবহাওয়া সেবা। Open-Meteo-তে পাঠানো স্থানাঙ্ক ছাড়া আপনার কোনো তথ্য ব্রাউজারের বাইরে যায় না।',
      'অরোরা পাতায় NOAA স্পেস ওয়েদার প্রেডিকশন সেন্টারের OVATION মডেল (৩০–৯০ মিনিটের অরোরা পূর্বাভাস) ও প্ল্যানেটারি Kp সূচক ব্যবহার করা হয়। মানচিত্রের রেখা Natural Earth থেকে নেওয়া।',
      'বাংলা তারিখ সংশোধিত বাংলাদেশি বর্ষপঞ্জি অনুসরণ করে (১৪ এপ্রিল পহেলা বৈশাখ)। হিজরি তারিখ উম্ম আল-কুরা ক্যালেন্ডার থেকে নেওয়া, এবং স্থানীয় চাঁদ দেখার ওপর নির্ভর করে বলে সমন্বয় করা যায়।'
    ],
    credits: 'তথ্য: Open-Meteo · অরোরা: NOAA SWPC · জ্যোতির্বিজ্ঞান: SunCalc · নামাজ: Adhan',
    phases: ['অমাবস্যা', 'শুক্লপক্ষের বাঁকা চাঁদ', 'প্রথম চতুর্থাংশ', 'শুক্লপক্ষের কুঁজো চাঁদ', 'পূর্ণিমা', 'কৃষ্ণপক্ষের কুঁজো চাঁদ', 'শেষ চতুর্থাংশ', 'কৃষ্ণপক্ষের বাঁকা চাঁদ'],
    weekdaysShort: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'],
    bnMonths: ['বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন', 'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র'],
    hijriMonths: ['মুহাররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি', 'জমাদিউল আউয়াল', 'জমাদিউস সানি', 'রজব', 'শাবান', 'রমজান', 'শাওয়াল', 'জিলকদ', 'জিলহজ'],
    bnYearSuffix: 'বঙ্গাব্দ', hijriSuffix: 'হিজরি',
    aqiCats: ['ভালো', 'মাঝারি', 'সংবেদনশীলদের জন্য অস্বাস্থ্যকর', 'অস্বাস্থ্যকর', 'খুবই অস্বাস্থ্যকর', 'বিপজ্জনক'],
    wx: {
      0: 'পরিষ্কার আকাশ', 1: 'প্রায় পরিষ্কার', 2: 'আংশিক মেঘলা', 3: 'মেঘাচ্ছন্ন', 45: 'কুয়াশা', 48: 'ঘন কুয়াশা',
      51: 'হালকা গুঁড়ি বৃষ্টি', 53: 'গুঁড়ি গুঁড়ি বৃষ্টি', 55: 'ঘন গুঁড়ি বৃষ্টি', 56: 'হিমশীতল গুঁড়ি বৃষ্টি', 57: 'হিমশীতল গুঁড়ি বৃষ্টি',
      61: 'হালকা বৃষ্টি', 63: 'বৃষ্টি', 65: 'ভারী বৃষ্টি', 66: 'হিমশীতল বৃষ্টি', 67: 'হিমশীতল বৃষ্টি',
      71: 'হালকা তুষারপাত', 73: 'তুষারপাত', 75: 'ভারী তুষারপাত', 77: 'তুষারকণা',
      80: 'হালকা ঝাপটা বৃষ্টি', 81: 'ঝাপটা বৃষ্টি', 82: 'প্রবল ঝাপটা বৃষ্টি', 85: 'তুষারঝড়', 86: 'তুষারঝড়',
      95: 'বজ্রঝড়', 96: 'শিলাবৃষ্টিসহ বজ্রঝড়', 99: 'শিলাবৃষ্টিসহ বজ্রঝড়'
    }
  }
};

const I18N = {
  lang: 'en',
  init() {
    let saved = null;
    try { saved = localStorage.getItem('tc.lang'); } catch (e) {}
    this.lang = saved || ((navigator.language || '').startsWith('bn') ? 'bn' : 'en');
    document.documentElement.lang = this.lang;
  },
  set(lang) {
    this.lang = lang;
    try { localStorage.setItem('tc.lang', lang); } catch (e) {}
    document.documentElement.lang = lang;
  },
  t(key, vars) {
    let s = STR[this.lang][key];
    if (s === undefined) s = STR.en[key];
    if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
    return s;
  },
  // Converts ASCII digits to Bangla digits when Bangla is active.
  n(v) {
    const s = String(v);
    return this.lang === 'bn' ? s.replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : s;
  },
  locale() { return this.lang === 'bn' ? 'bn-BD' : 'en-GB'; }
};
