import { Locality, SupportedCity } from '@/types/hawasaathi';

export const DELHI_NCR_LOCALITIES: Locality[] = [
  {
    id: 'anand-vihar',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'Anand Vihar', hi: 'आनंद विहार' },
    zone: { en: 'East Delhi', hi: 'पूर्वी दिल्ली' },
    lat: 28.6469,
    lon: 77.3164,
  },
  {
    id: 'ito',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'ITO / Central Delhi', hi: 'आईटीओ / मध्य दिल्ली' },
    zone: { en: 'Central Delhi', hi: 'मध्य दिल्ली' },
    lat: 28.6289,
    lon: 77.2414,
  },
  {
    id: 'rk-puram',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'R.K. Puram', hi: 'आर.के. पुरम' },
    zone: { en: 'South Delhi', hi: 'दक्षिण दिल्ली' },
    lat: 28.566,
    lon: 77.1767,
  },
  {
    id: 'dwarka-sec8',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'Dwarka Sector 8', hi: 'द्वारका सेक्टर 8' },
    zone: { en: 'South West Delhi', hi: 'दक्षिण-पश्चिम दिल्ली' },
    lat: 28.5698,
    lon: 77.0672,
  },
  {
    id: 'rohini',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'Rohini Sector 16', hi: 'रोहिणी सेक्टर 16' },
    zone: { en: 'North West Delhi', hi: 'उत्तर-पश्चिम दिल्ली' },
    lat: 28.7325,
    lon: 77.1199,
  },
  {
    id: 'gurugram-sec51',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'Gurugram Sector 51', hi: 'गुरुग्राम सेक्टर 51' },
    zone: { en: 'Gurugram NCR', hi: 'गुरुग्राम एनसीआर' },
    lat: 28.4227,
    lon: 77.0667,
  },
  {
    id: 'noida-sec62',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'Noida Sector 62', hi: 'नोएडा सेक्टर 62' },
    zone: { en: 'Noida NCR', hi: 'नोएडा एनसीआर' },
    lat: 28.6279,
    lon: 77.3649,
  },
  {
    id: 'faridabad-sec16a',
    cityId: 'delhi',
    resolutionLevel: 'locality_grid',
    name: { en: 'Faridabad Sector 16A', hi: 'फरीदाबाद सेक्टर 16A' },
    zone: { en: 'Faridabad NCR', hi: 'फरीदाबाद एनसीआर' },
    lat: 28.4089,
    lon: 77.3178,
  },
];

// Alphabetically ordered curated coverage list (not ranked by pollution or population).
// All 10 cities are verified against Open-Meteo Air Quality API (CAMS ~45 km regional grid).
export const VERIFIED_CITIES: SupportedCity[] = [
  {
    id: 'bengaluru',
    name: { en: 'Bengaluru', hi: 'बेंगलुरु' },
    region: { en: 'Karnataka', hi: 'कर्नाटक' },
    searchTerms: [
      'bengaluru',
      'bangalore',
      'bengalur',
      'bengluru',
      'बेंगलुरु',
      'बंगलुरु',
      'बंगलौर',
      'बेंगलोर',
      'कर्नाटक',
      'karnataka',
    ],
    defaultLocalityId: 'bengaluru',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 12.9716,
    lon: 77.5946,
  },
  {
    id: 'bhopal',
    name: { en: 'Bhopal', hi: 'भोपाल' },
    region: { en: 'Madhya Pradesh', hi: 'मध्य प्रदेश' },
    searchTerms: [
      'bhopal',
      'bhopaal',
      'भोपाल',
      'मध्य प्रदेश',
      'madhya pradesh',
    ],
    defaultLocalityId: 'bhopal',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 23.2599,
    lon: 77.4126,
  },
  {
    id: 'chennai',
    name: { en: 'Chennai', hi: 'चेन्नई' },
    region: { en: 'Tamil Nadu', hi: 'तमिलनाडु' },
    searchTerms: [
      'chennai',
      'madras',
      'chenai',
      'चेन्नई',
      'मद्रास',
      'तमिलनाडु',
      'tamil nadu',
    ],
    defaultLocalityId: 'chennai',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 13.0827,
    lon: 80.2707,
  },
  {
    id: 'delhi',
    name: { en: 'Delhi NCR', hi: 'दिल्ली एनसीआर' },
    region: { en: 'National Capital Region', hi: 'राष्ट्रीय राजधानी क्षेत्र' },
    searchTerms: [
      'delhi',
      'delhi ncr',
      'new delhi',
      'ncr',
      'dilli',
      'nayi dilli',
      'nai dilli',
      'anand vihar',
      'ito',
      'rk puram',
      'dwarka',
      'rohini',
      'gurugram',
      'gurgaon',
      'noida',
      'faridabad',
      'दिल्ली',
      'नई दिल्ली',
      'दिल्ली एनसीआर',
      'एनसीआर',
      'गुरुग्राम',
      'गुड़गांव',
      'नोएडा',
      'फरीदाबाद',
      'आनंद विहार',
      'रोहिणी',
      'द्वारका',
    ],
    defaultLocalityId: 'anand-vihar',
    resolutionLevel: 'locality_grid',
    hasLocalities: true,
    lat: 28.6289,
    lon: 77.2414,
  },
  {
    id: 'hyderabad',
    name: { en: 'Hyderabad', hi: 'हैदराबाद' },
    region: { en: 'Telangana', hi: 'तेलंगाना' },
    searchTerms: [
      'hyderabad',
      'haidarabad',
      'hydrabad',
      'हैदराबाद',
      'तेलंगाना',
      'telangana',
    ],
    defaultLocalityId: 'hyderabad',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 17.385,
    lon: 78.4867,
  },
  {
    id: 'indore',
    name: { en: 'Indore', hi: 'इंदौर' },
    region: { en: 'Madhya Pradesh', hi: 'मध्य प्रदेश' },
    searchTerms: [
      'indore',
      'indaur',
      'इंदौर',
      'मध्य प्रदेश',
      'madhya pradesh',
    ],
    defaultLocalityId: 'indore',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 22.7196,
    lon: 75.8577,
  },
  {
    id: 'jaipur',
    name: { en: 'Jaipur', hi: 'जयपुर' },
    region: { en: 'Rajasthan', hi: 'राजस्थान' },
    searchTerms: [
      'jaipur',
      'jaypur',
      'pink city',
      'जयपुर',
      'राजस्थान',
      'rajasthan',
    ],
    defaultLocalityId: 'jaipur',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 26.9124,
    lon: 75.7873,
  },
  {
    id: 'kolkata',
    name: { en: 'Kolkata', hi: 'कोलकाता' },
    region: { en: 'West Bengal', hi: 'पश्चिम बंगाल' },
    searchTerms: [
      'kolkata',
      'calcutta',
      'kalkatta',
      'kolkatta',
      'कोलकाता',
      'कलकत्ता',
      'पश्चिम बंगाल',
      'west bengal',
    ],
    defaultLocalityId: 'kolkata',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 22.5726,
    lon: 88.3639,
  },
  {
    id: 'lucknow',
    name: { en: 'Lucknow', hi: 'लखनऊ' },
    region: { en: 'Uttar Pradesh', hi: 'उत्तर प्रदेश' },
    searchTerms: [
      'lucknow',
      'lakhnau',
      'lakhnow',
      'लखनऊ',
      'उत्तर प्रदेश',
      'uttar pradesh',
    ],
    defaultLocalityId: 'lucknow',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 26.8467,
    lon: 80.9462,
  },
  {
    id: 'mumbai',
    name: { en: 'Mumbai', hi: 'मुंबई' },
    region: { en: 'Maharashtra', hi: 'महाराष्ट्र' },
    searchTerms: [
      'mumbai',
      'bombay',
      'bambai',
      'mumbaee',
      'मुंबई',
      'बंबई',
      'बॉम्बे',
      'महाराष्ट्र',
      'maharashtra',
    ],
    defaultLocalityId: 'mumbai',
    resolutionLevel: 'city_grid',
    hasLocalities: false,
    lat: 19.076,
    lon: 72.8777,
  },
];

export const CITY_LEVEL_LOCATIONS: Locality[] = VERIFIED_CITIES.filter(
  (city) => !city.hasLocalities
).map((city) => ({
  id: city.defaultLocalityId,
  cityId: city.id,
  resolutionLevel: 'city_grid' as const,
  name: city.name,
  zone: city.region,
  lat: city.lat,
  lon: city.lon,
}));

export const SUPPORTED_LOCATIONS: Locality[] = [
  ...DELHI_NCR_LOCALITIES,
  ...CITY_LEVEL_LOCATIONS,
];

export function isSupportedLocalityId(id: string): boolean {
  return SUPPORTED_LOCATIONS.some((loc) => loc.id === id);
}

export function isSupportedCityId(cityId: string): boolean {
  return VERIFIED_CITIES.some((city) => city.id === cityId);
}

export function getLocalityById(id: string): Locality {
  return (
    SUPPORTED_LOCATIONS.find((loc) => loc.id === id) ??
    DELHI_NCR_LOCALITIES[0]
  );
}

export function getCityById(cityId: string): SupportedCity {
  return (
    VERIFIED_CITIES.find((city) => city.id === cityId) ??
    VERIFIED_CITIES.find((city) => city.id === 'delhi') ??
    VERIFIED_CITIES[0]
  );
}

export function getCityForLocalityId(localityId: string): SupportedCity {
  const loc = SUPPORTED_LOCATIONS.find((item) => item.id === localityId);
  if (loc?.cityId) {
    return getCityById(loc.cityId);
  }
  return getCityById('delhi');
}

export function getLocalitiesForCity(cityId: string): Locality[] {
  if (cityId === 'delhi') {
    return DELHI_NCR_LOCALITIES;
  }
  const city = VERIFIED_CITIES.find((c) => c.id === cityId);
  if (!city || !city.hasLocalities) {
    return [];
  }
  return SUPPORTED_LOCATIONS.filter((loc) => loc.cityId === cityId);
}

export function getAlphabeticalCities(lang: 'en' | 'hi' = 'en'): SupportedCity[] {
  const locale = lang === 'hi' ? 'hi' : 'en';
  return [...VERIFIED_CITIES].sort((a, b) =>
    a.name[locale].localeCompare(b.name[locale], locale)
  );
}

export function searchVerifiedCities(
  query: string,
  lang: 'en' | 'hi' = 'en'
): SupportedCity[] {
  const ordered = getAlphabeticalCities(lang);
  const normalized = query.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalized) {
    return ordered;
  }

  const tokens = normalized.split(' ').filter(Boolean);
  return ordered.filter((city) => {
    const haystack = [
      city.id,
      city.name.en.toLowerCase(),
      city.name.hi.toLowerCase(),
      city.region.en.toLowerCase(),
      city.region.hi.toLowerCase(),
      ...city.searchTerms.map((term) => term.toLowerCase()),
    ];
    return tokens.every((token) =>
      haystack.some((entry) => entry.includes(token))
    );
  });
}
