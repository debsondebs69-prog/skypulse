const GEO_API = atob('aHR0cHM6Ly9nZW9jb2RpbmctYXBpLm9wZW4tbWV0ZW8uY29tL3YxL3NlYXJjaA==');
const WEATHER_API = atob('aHR0cHM6Ly9hcGkub3Blbi1tZXRlby5jb20vdjEvZm9yZWNhc3Q=');
const COUNTRIES_API = atob('aHR0cHM6Ly9yZXN0Y291bnRyaWVzLmNvbS92My4xL2FsbD9maWVsZHM9bmFtZSxjYXBpdGFsLGNhcGl0YWxJbmZvLGZsYWc=');

const form = document.getElementById('search-form');
const cityInput = document.getElementById('city-input');
const countrySelect = document.getElementById('country-select');
const gpsBtn = document.getElementById('gps-btn');
const statusMsg = document.getElementById('status-msg');
const currentCard = document.getElementById('current-card');
const forecastSection = document.getElementById('forecast-section');
const forecastGrid = document.getElementById('forecast-grid');

function getWeatherInfo(code) {
  if (code === 0) return { icon: '☀️', label: 'Clear Sky' };
  if (code <= 3) return { icon: '⛅', label: 'Partly Cloudy' };
  if (code <= 48) return { icon: '🌫️', label: 'Foggy / Hazy' };
  if (code <= 67) return { icon: '🌧️', label: 'Rainy' };
  if (code <= 77) return { icon: '❄️', label: 'Snow' };
  if (code <= 82) return { icon: '🌦️', label: 'Rain Showers' };
  if (code >= 95) return { icon: '⛈️', label: 'Thunderstorm' };
  return { icon: '🌤️', label: 'Mild Weather' };
}

async function loadAllCountries() {
  try {
    const res = await fetch(COUNTRIES_API);
    const countries = await res.json();
    countries.sort((a, b) => a.name.common.localeCompare(b.name.common));

    countrySelect.innerHTML = '<option value="">🌍 Select any country in the world (' + countries.length + ' countries)...</option>';
    countries.forEach(c => {
      const capital = (c.capital && c.capital[0]) ? c.capital[0] : c.name.common;
      const latlng = (c.capitalInfo && c.capitalInfo.latlng) ? c.capitalInfo.latlng : null;
      const opt = document.createElement('option');
      opt.value = JSON.stringify({
        name: capital + ', ' + c.name.common,
        capital,
        latlng
      });
      opt.textContent = (c.flag || '🏳️') + ' ' + c.name.common + ' (' + capital + ')';
      countrySelect.appendChild(opt);
    });
  } catch (err) {
    countrySelect.innerHTML = '<option value="">🌍 Type any city or country name above to search</option>';
  }
}

async function fetchWeatherByCoords(lat, lon, displayName) {
  statusMsg.textContent = 'Fetching live weather...';
  try {
    const params = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto'
    });

    const res = await fetch(WEATHER_API + '?' + params.toString());
    const data = await res.json();

    const cur = data.current;
    const daily = data.daily;
    const info = getWeatherInfo(cur.weather_code);
    const rainChance = daily.precipitation_probability_max[0] || 0;

    document.getElementById('city-name').textContent = displayName;
    document.getElementById('weather-desc').textContent = info.label;
    document.getElementById('local-time').textContent = 'Updated: ' + cur.time.replace('T', ' ') + ' (' + data.timezone_abbreviation + ')';
    document.getElementById('weather-icon').textContent = info.icon;
    document.getElementById('current-temp').textContent = Math.round(cur.temperature_2m) + '°C';
    document.getElementById('humidity-val').textContent = cur.relative_humidity_2m + '%';
    document.getElementById('wind-val').textContent = Math.round(cur.wind_speed_10m) + ' km/h';
    document.getElementById('rain-val').textContent = rainChance + '%';
    document.getElementById('feels-val').textContent = Math.round(cur.apparent_temperature) + '°C';

    const alertBox = document.getElementById('weather-alert');
    if (rainChance >= 60 || cur.weather_code >= 61) {
      alertBox.textContent = '⚠️ High chance of rain today (' + rainChance + '%). Carry an umbrella!';
      alertBox.classList.remove('hidden');
    } else if (cur.temperature_2m >= 34) {
      alertBox.textContent = '🔥 High heat advisory (' + Math.round(cur.temperature_2m) + '°C). Stay hydrated!';
      alertBox.classList.remove('hidden');
    } else {
      alertBox.classList.add('hidden');
    }

    forecastGrid.innerHTML = '';
    for (let i = 0; i < daily.time.length; i++) {
      const date = new Date(daily.time[i]);
      const dayName = i === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' });
      const dayInfo = getWeatherInfo(daily.weather_code[i]);

      const card = document.createElement('div');
      card.className = 'day-card';
      card.innerHTML =
        '<div class="day-name">' + dayName + '</div>' +
        '<div class="day-icon">' + dayInfo.icon + '</div>' +
        '<div class="day-temps">' + Math.round(daily.temperature_2m_max[i]) + '°<span>' + Math.round(daily.temperature_2m_min[i]) + '°</span></div>';
      forecastGrid.appendChild(card);
    }

    statusMsg.textContent = '';
    currentCard.classList.remove('hidden');
    forecastSection.classList.remove('hidden');
  } catch (err) {
    statusMsg.textContent = 'Could not load weather data. Check your internet connection.';
  }
}

async function searchCity(cityName) {
  statusMsg.textContent = 'Searching for ' + cityName + '...';
  try {
    const res = await fetch(GEO_API + '?' + new URLSearchParams({ name: cityName, count: 1 }));
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      const place = data.results[0];
      const fullName = place.name + (place.country ? ', ' + place.country : '');
      fetchWeatherByCoords(place.latitude, place.longitude, fullName);
    } else {
      statusMsg.textContent = 'Location not found. Try another city name.';
    }
  } catch (err) {
    statusMsg.textContent = 'Network error searching location.';
  }
}

countrySelect.addEventListener('change', () => {
  if (!countrySelect.value) return;
  const info = JSON.parse(countrySelect.value);
  cityInput.value = '';
  if (info.latlng && info.latlng.length === 2) {
    fetchWeatherByCoords(info.latlng[0], info.latlng[1], info.name);
  } else {
    searchCity(info.capital);
  }
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = cityInput.value.trim();
  if (q) {
    countrySelect.value = '';
    searchCity(q);
  }
});

document.querySelectorAll('.city-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    cityInput.value = btn.dataset.city;
    countrySelect.value = '';
    searchCity(btn.dataset.city);
  });
});

gpsBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    statusMsg.textContent = 'GPS not supported by your browser.';
    return;
  }
  statusMsg.textContent = 'Detecting your GPS location...';
  navigator.geolocation.getCurrentPosition(
    (pos) => fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude, 'Your Current GPS Location'),
    () => { statusMsg.textContent = 'Location permission denied. Search your city above.'; }
  );
});

window.addEventListener('DOMContentLoaded', () => {
  loadAllCountries();
  searchCity('Port Harcourt');
});
