const axios = require('axios');
const logger = require('../../utils/logger');

// Curated list of high-traffic cities categorized by top Shorts consumption regions
const REGIONAL_CITIES = {
  india: [
    { name: 'Mumbai', country: 'India', lat: 19.0760, lon: 72.8777, region: 'india' },
    { name: 'Delhi', country: 'India', lat: 28.6139, lon: 77.2090, region: 'india' },
    { name: 'Bengaluru', country: 'India', lat: 12.9716, lon: 77.5946, region: 'india' },
    { name: 'Kolkata', country: 'India', lat: 22.5726, lon: 88.3639, region: 'india' },
    { name: 'Chennai', country: 'India', lat: 13.0827, lon: 80.2707, region: 'india' },
    { name: 'Hyderabad', country: 'India', lat: 17.3850, lon: 78.4867, region: 'india' },
    { name: 'Ahmedabad', country: 'India', lat: 23.0225, lon: 72.5714, region: 'india' },
    { name: 'Jaipur', country: 'India', lat: 26.9124, lon: 75.7873, region: 'india' },
    { name: 'Pune', country: 'India', lat: 18.5204, lon: 73.8567, region: 'india' },
    { name: 'Goa', country: 'India', lat: 15.2993, lon: 74.1240, region: 'india' },
    { name: 'Shimla', country: 'India', lat: 31.1048, lon: 77.1734, region: 'india' },
    { name: 'Srinagar', country: 'India', lat: 34.0837, lon: 74.7973, region: 'india' }
  ],
  global: [
    { name: 'Mumbai', country: 'India', lat: 19.0760, lon: 72.8777, region: 'india' },
    { name: 'Delhi', country: 'India', lat: 28.6139, lon: 77.2090, region: 'india' },
    { name: 'Tokyo', country: 'Japan', lat: 35.6895, lon: 139.6917, region: 'global' },
    { name: 'New York', country: 'United States', lat: 40.7128, lon: -74.0060, region: 'global' },
    { name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278, region: 'global' },
    { name: 'Paris', country: 'France', lat: 48.8566, lon: 2.3522, region: 'global' },
    { name: 'Dubai', country: 'United Arab Emirates', lat: 25.2048, lon: 55.2708, region: 'global' },
    { name: 'Bengaluru', country: 'India', lat: 12.9716, lon: 77.5946, region: 'india' },
    { name: 'Sydney', country: 'Australia', lat: -33.8688, lon: 151.2093, region: 'global' },
    { name: 'Singapore', country: 'Singapore', lat: 1.3521, lon: 103.8198, region: 'global' },
    { name: 'Toronto', country: 'Canada', lat: 43.6532, lon: -79.3832, region: 'global' }
  ],
  us: [
    { name: 'New York', country: 'United States', lat: 40.7128, lon: -74.0060, region: 'us' },
    { name: 'Los Angeles', country: 'United States', lat: 34.0522, lon: -118.2437, region: 'us' },
    { name: 'Chicago', country: 'United States', lat: 41.8781, lon: -87.6298, region: 'us' },
    { name: 'Miami', country: 'United States', lat: 25.7617, lon: -80.1918, region: 'us' },
    { name: 'Las Vegas', country: 'United States', lat: 36.1699, lon: -115.1398, region: 'us' },
    { name: 'Honolulu', country: 'United States', lat: 21.3069, lon: -157.8583, region: 'us' }
  ]
};

const DEFAULT_CITIES = REGIONAL_CITIES.global;

let lastCityIndex = 0;

/**
 * Maps WMO weather code to condition name, icon type, and theme colors
 */
const getWeatherCondition = (code) => {
  if (code === 0) {
    return { name: 'Clear & Sunny', icon: 'sunny', color: '#f59e0b', bgGradient: ['#0f172a', '#1e293b', '#d97706'] };
  } else if ([1, 2, 3].includes(code)) {
    return { name: 'Partly Cloudy', icon: 'cloudy', color: '#38bdf8', bgGradient: ['#0f172a', '#1e293b', '#0284c7'] };
  } else if ([45, 48].includes(code)) {
    return { name: 'Misty & Foggy', icon: 'fog', color: '#94a3b8', bgGradient: ['#090d16', '#1e293b', '#475569'] };
  } else if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) {
    return { name: 'Rainy Showers', icon: 'rain', color: '#60a5fa', bgGradient: ['#081226', '#1e293b', '#1d4ed8'] };
  } else if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { name: 'Snow & Flurries', icon: 'snow', color: '#e0f2fe', bgGradient: ['#0f172a', '#1e293b', '#38bdf8'] };
  } else if ([95, 96, 99].includes(code)) {
    return { name: 'Thunderstorm', icon: 'thunder', color: '#facc15', bgGradient: ['#0f172a', '#1e1b4b', '#4338ca'] };
  }
  return { name: 'Fair Skies', icon: 'cloudy', color: '#38bdf8', bgGradient: ['#0f172a', '#1e293b', '#0284c7'] };
};

/**
 * Resolves city coordinates via Open-Meteo geocoding
 */
const resolveCity = async (cityName, region = 'global') => {
  const cityList = REGIONAL_CITIES[region] || REGIONAL_CITIES.global;
  if (!cityName) {
    const city = cityList[lastCityIndex % cityList.length];
    lastCityIndex++;
    return city;
  }

  // Check all regional lists
  const allCities = [...REGIONAL_CITIES.india, ...REGIONAL_CITIES.global, ...REGIONAL_CITIES.us];
  const existing = allCities.find(c => c.name.toLowerCase() === cityName.toLowerCase());
  if (existing) return existing;

  try {
    const res = await axios.get('https://geocoding-api.open-meteo.com/v1/search', {
      params: { name: cityName, count: 1, language: 'en', format: 'json' }
    });
    if (res.data && res.data.results && res.data.results.length > 0) {
      const r = res.data.results[0];
      return {
        name: r.name,
        country: r.country || '',
        lat: r.latitude,
        lon: r.longitude,
        region: r.country === 'India' ? 'india' : 'global'
      };
    }
  } catch (err) {
    logger.warn('Geocoding search failed for %s, falling back to default', cityName);
  }

  return cityList[0];
};

/**
 * Fetches live weather for a given or rotating city
 */
const fetchWeatherReport = async (cityName = null, region = 'global') => {
  try {
    const city = await resolveCity(cityName, region);
    logger.info('Fetching live weather for %s (%s) [Region: %s]', city.name, city.country, region);

    const res = await axios.get('https://api.open-meteo.com/v1/forecast', {
      params: {
        latitude: city.lat,
        longitude: city.lon,
        current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
        daily: 'temperature_2m_max,temperature_2m_min',
        timezone: 'auto'
      },
      timeout: 8000
    });

    const current = res.data.current;
    const daily = res.data.daily;

    const tempC = Math.round(current.temperature_2m);
    const tempF = Math.round((tempC * 9) / 5 + 32);
    const maxTempC = daily && daily.temperature_2m_max ? Math.round(daily.temperature_2m_max[0]) : tempC + 2;
    const minTempC = daily && daily.temperature_2m_min ? Math.round(daily.temperature_2m_min[0]) : tempC - 4;
    const humidity = current.relative_humidity_2m || 50;
    const windSpeed = Math.round(current.wind_speed_10m || 10);
    const condition = getWeatherCondition(current.weather_code);

    // High-retention infinite loops and comment magnet hooks
    const scriptVariants = [
      `You won't believe the temperature in ${city.name} today! Right now it is sitting at ${tempC} degrees under ${condition.name.toLowerCase()} skies, peaking at ${maxTempC} degrees with ${windSpeed} km/h winds. Which city should we feature next? Drop your city below, because...`,
      `Here is your urgent weather flash for ${city.name}! Temperatures are hitting ${tempC} degrees Celsius with ${condition.name.toLowerCase()} conditions and highs of ${maxTempC} degrees. Tell us your local weather in the comments, and don't forget that...`,
      `Today in ${city.name}, the skies are ${condition.name.toLowerCase()} with temps reaching ${tempC} degrees and ${humidity} percent humidity. Highs are peaking at ${maxTempC} degrees! Which country is hotter right now? Comment below, because...`
    ];

    const chosenScript = scriptVariants[Math.floor(Math.random() * scriptVariants.length)];

    return {
      type: 'weather',
      city: city.name,
      country: city.country,
      tempC,
      tempF,
      maxTempC,
      minTempC,
      humidity,
      windSpeed,
      conditionName: condition.name,
      conditionIcon: condition.icon,
      conditionColor: condition.color,
      bgGradient: condition.bgGradient,
      script: chosenScript,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    };
  } catch (error) {
    logger.error('Error fetching weather:', error.message);
    // Fallback safe payload
    return {
      type: 'weather',
      city: 'Tokyo',
      country: 'Japan',
      tempC: 22,
      tempF: 72,
      maxTempC: 25,
      minTempC: 18,
      humidity: 60,
      windSpeed: 12,
      conditionName: 'Partly Cloudy',
      conditionIcon: 'cloudy',
      conditionColor: '#38bdf8',
      bgGradient: ['#0f172a', '#1e293b', '#0284c7'],
      script: 'Live weather flash for Tokyo today! Expect partly cloudy skies with temperatures reaching twenty-two degrees Celsius. Stay safe and have a great day!',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    };
  }
};

module.exports = {
  fetchWeatherReport,
  DEFAULT_CITIES,
  REGIONAL_CITIES
};
