# Tide Clock

A live sky for wherever you are, plus weather, air quality, moon phases, a live aurora globe and prayer times. The whole site is available in **English and বাংলা**.

**Live:** https://shadmansakib23.github.io/tide-clock/

![Sunset over the hills](docs/sunset.png)

## Pages

| Page | What it shows |
|---|---|
| **Sky** | Animated sky drawn from the real sun and moon positions, with stars, clouds and rain from live weather. Drag the slider to move through the day. Shows day length, sunrise and sunset, golden hour, moon phase, weather, AQI and a countdown to the next prayer. |
| **Weather** | Current conditions, alerts (umbrella, fog, heat, UV, air quality), AQI with PM2.5/PM10, a 24-hour chart and a 7-day forecast. |
| **Week** | Seven days of sunrise and sunset, day length, moon, forecast and a "good time for…" hint for each day. |
| **Places** | Search any city or use your location. Each card shows a live sky colour, local time and current weather. |
| **Compare** | Up to 3 places side by side for any day this week: live skies that move through the same moment together, each day as a colour strip (real sun, rain, temperature), and head-to-head cards for temperature, daylight, darkness, rain, humidity, wind, UV, cloud, air quality, fasting length and aurora odds. Comparisons can be shared as a link. |
| **Moon** | Phase, illumination, moonrise and moonset, next full and new moon, and a month calendar. |
| **Aurora map** | A spinning 3D globe with NOAA's live aurora oval glowing over the night side, current Kp and a 3-day Kp forecast. 24 aurora destinations (Norway, Iceland, Finland, Canada, Alaska, Tasmania, New Zealand, Patagonia and more) are ranked by a viewing score from aurora probability, darkness, cloud cover and moonlight. Also shows the Kp your own place would need. |
| **Year** | Day length through the year, with the longest and shortest days, equinoxes and today marked. |
| **Prayer** | Next prayer countdown, today's times, sehri and iftar, and a 7-day timetable. Uses the Karachi method with Hanafi Asr. |

![Weather page](docs/weather.png)

Dates are shown in Gregorian, Bangla (revised Bangladesh calendar) and Hijri, with an adjustable Hijri offset.

## Tech

- Plain HTML, CSS and JavaScript. No build step and no backend.
- [SunCalc](https://github.com/mourner/suncalc) (BSD-2) for sun and moon positions, and [Adhan](https://github.com/batoulapps/adhan-js) (MIT) for prayer times. Both are bundled in `vendor/`.
- [Open-Meteo](https://open-meteo.com) for forecasts, air quality and geocoding. It's free and needs no API key.
- [NOAA SWPC](https://www.swpc.noaa.gov) for the OVATION aurora forecast and the Kp index (public, no key).
- Map outlines from [Natural Earth](https://www.naturalearthdata.com) (public domain) via world-atlas, simplified into `vendor/world.js`.
- Settings and saved places are stored in the browser's `localStorage`.

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```
