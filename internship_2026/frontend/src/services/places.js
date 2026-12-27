const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
const CEBU = { latitude: 10.3157, longitude: 123.8854 };
const FIELDS = 'places.id,places.displayName,places.formattedAddress,places.location';
const BOX = { south: 10.15, north: 10.55, west: 123.70, east: 124.10 }; // Metro Cebu

const headers = {
  'Content-Type': 'application/json',
  'X-Goog-Api-Key': KEY,
  'X-Goog-FieldMask': FIELDS,
};

const inCebu = (lat, lng) => lat >= BOX.south && lat <= BOX.north && lng >= BOX.west && lng <= BOX.east;

const toPlace = (p) => ({
  id: p.id,
  name: p.displayName?.text || p.formattedAddress,
  address: p.formattedAddress,
  lat: p.location.latitude,
  lng: p.location.longitude,
  googlePlace: true, 
});

const dedupe = (list) => {
  const seen = new Set();
  return list.filter((p) => {
    const k = `${p.name}|${p.address}`.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};


let googleBlockedUntil = 0;
const googleOk = () => Date.now() >= googleBlockedUntil;
function blockGoogle(why) {
  console.warn(`Google place search failed (${why}). Using OpenStreetMap search for 10 minutes.`);
  googleBlockedUntil = Date.now() + 10 * 60 * 1000;
}

async function photonSearch(query, signal, location = CEBU) {
  const url = 'https://photon.komoot.io/api/?limit=5&lang=en'
    + `&q=${encodeURIComponent(query)}`
    + `&lat=${location.latitude}&lon=${location.longitude}`
    + `&bbox=${BOX.west},${BOX.south},${BOX.east},${BOX.north}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Photon search failed: ${res.status}`);
  const data = await res.json();
  return (data.features || []).map((f) => {
    const p = f.properties || {};
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const address = [street, p.district || p.locality, p.city].filter(Boolean).join(', ');
    return {
      id: `osm-${p.osm_type}${p.osm_id}`,
      name: p.name || street || address || query,
      address,
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
    };
  });
}


export async function geocodeAddress(query, signal) {
  const url = 'https://maps.googleapis.com/maps/api/geocode/json'
    + `?address=${encodeURIComponent(`${query}, Cebu, Philippines`)}`
    + '&components=country:PH'
    + `&bounds=${BOX.south},${BOX.west}|${BOX.north},${BOX.east}`
    + `&key=${KEY}`;
  const res = await fetch(url, { signal });
  const data = await res.json();
  if (data.status !== 'OK') return [];
  return (data.results || [])
    .filter((r) => inCebu(r.geometry.location.lat, r.geometry.location.lng))
    .slice(0, 3)
    .map((r) => {
      const [first, ...rest] = r.formatted_address.split(', ');
      return {
        id: `addr-${r.place_id}`,
        name: first,
        address: rest.join(', '),
        lat: r.geometry.location.lat,
        lng: r.geometry.location.lng,
      };
    });
}


async function googleAutocomplete(query, signal) {
  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY },
    body: JSON.stringify({
      input: query,
      includedRegionCodes: ['ph'],
      locationBias: { circle: { center: CEBU, radius: 30000 } },
      languageCode: 'en',
    }),
  });
  if (!res.ok) {
    const err = new Error(`Autocomplete failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  return (data.suggestions || [])
    .filter((s) => s.placePrediction)
    .map((s) => {
      const p = s.placePrediction;
      return {
        id: p.placeId,
        placeId: p.placeId,
        name: p.structuredFormat?.mainText?.text || p.text?.text,
        address: p.structuredFormat?.secondaryText?.text || '',
        lat: null,
        lng: null,
      };
    });
}


const suggestCache = new Map();

export async function suggestPlaces(query, signal) {
  const q = (query || '').trim();
  const key = q.toLowerCase();
  if (q.length < 3) return [];
  if (suggestCache.has(key)) return suggestCache.get(key);

  let list;
  if (!googleOk()) {
    list = await photonSearch(q, signal);
  } else {
    const hasNumber = /\d/.test(q);
    try {
      const [typed, addr] = await Promise.all([
        googleAutocomplete(q, signal),
        hasNumber
          ? geocodeAddress(q, signal).catch((e) => { if (e.name === 'AbortError') throw e; return []; })
          : Promise.resolve([]),
      ]);
      
      list = dedupe(/^\d/.test(q) ? [...addr, ...typed] : [...typed, ...addr]).slice(0, 6);
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      blockGoogle(e.status || e.message);
      list = await photonSearch(q, signal);
    }
  }
  suggestCache.set(key, list);
  return list;
}

export async function resolvePlace(item) {
  if (item.lat != null && item.lng != null) return { name: item.name, lat: item.lat, lng: item.lng };
  try {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?place_id=${encodeURIComponent(item.placeId)}&key=${KEY}`
    );
    const data = await res.json();
    const loc = data.results?.[0]?.geometry?.location;
    if (data.status === 'OK' && loc) return { name: item.name, lat: loc.lat, lng: loc.lng };
  } catch (e) { /* fall through to the name search */ }
  const found = await searchPlaces(`${item.name} ${item.address || ''}`);
  return found[0] ? { name: item.name, lat: found[0].lat, lng: found[0].lng } : null;
}


const searchCache = new Map();

export async function searchPlaces(query, signal, location) {
  const q = (query || '').trim().toLowerCase();
  if (q.length < 3) return [];
  const center = location
    && Number.isFinite(location.lat)
    && Number.isFinite(location.lng)
    ? { latitude: location.lat, longitude: location.lng }
    : CEBU;
  const cacheKey = `${q}|${center.latitude.toFixed(4)},${center.longitude.toFixed(4)}`;
  if (searchCache.has(cacheKey)) return searchCache.get(cacheKey);

  let places;
  if (!googleOk()) {
    places = await photonSearch(query, signal, center);
  } else {
    let addr = [];
    if (/\d/.test(q)) {
      try { addr = await geocodeAddress(query, signal); }
      catch (e) { if (e.name === 'AbortError') throw e; }
    }
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      signal,
      headers,
      body: JSON.stringify({
        textQuery: query,
        locationBias: { circle: { center, radius: 20000 } },
        regionCode: 'PH',
        maxResultCount: 5,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      places = dedupe([...addr, ...(data.places || []).map(toPlace)]);
    } else {
      blockGoogle(res.status);
      places = dedupe([...addr, ...(await photonSearch(query, signal, center))]);
    }
  }
  searchCache.set(cacheKey, places);
  return places;
}


export async function searchNearby(lat, lng, signal) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({
      locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: 500 } },
      maxResultCount: 3,
      rankPreference: 'DISTANCE',
    }),
  });
  if (!res.ok) throw new Error(`Nearby search failed: ${res.status}`);
  const data = await res.json();
  return (data.places || []).map(toPlace);
}

export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${KEY}`);
    const data = await res.json();
    return data.status === 'OK' && data.results[0] ? data.results[0].formatted_address : null;
  } catch (e) {
    return null;
  }
}

const walkCache = new Map();

function decodePolyline(str) {
  let index = 0, lat = 0, lng = 0;
  const coords = [];
  while (index < str.length) {
    let b, shift = 0, result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);
    shift = 0; result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);
    coords.push([lat / 1e5, lng / 1e5]);
  }
  return coords;
}

export async function walkingPath(from, to) {
  const key = [from.lat, from.lng, to.lat, to.lng].map((n) => n.toFixed(5)).join(',');
  if (walkCache.has(key)) return walkCache.get(key);

  const meters = Math.hypot(
    (to.lat - from.lat) * 110540,
    (to.lng - from.lng) * 111320 * Math.cos((from.lat * Math.PI) / 180)
  );
  if (meters < 30) return null;

  let path = null;
  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': KEY,
        'X-Goog-FieldMask': 'routes.polyline.encodedPolyline,routes.distanceMeters',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
        destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
        travelMode: 'WALK',
      }),
    });
    if (!res.ok) throw new Error(`Routes API returned ${res.status}`);
    const data = await res.json();
    const enc = data.routes?.[0]?.polyline?.encodedPolyline;
   
    if (enc) path = [[from.lat, from.lng], ...decodePolyline(enc), [to.lat, to.lng]];
  } catch (e) {
    console.warn('Walking path unavailable, using a straight line:', e.message);
  }
  walkCache.set(key, path);
  return path;
}