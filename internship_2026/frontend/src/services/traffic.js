const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;

export const RIDE_MIN_PER_KM = 5;   // our baseline jeepney speed, about 12 km/h
const TTL_MS = 5 * 60 * 1000;       // reuse a good answer for 5 minutes
const FAIL_TTL_MS = 20 * 1000;      // retry a failed answer after 20 seconds (NOT 5 minutes)
const MAX_CONCURRENT = 2;           // at most 2 Routes API calls in flight
const GAP_MS = 200;                 // small pause between calls
const MAX_RETRIES = 3;              // retries for 429 / 503
const cache = new Map();            // key -> { at, ttl, promise }


const DEBUG_TRAFFIC = true;


const SPEED_COLOR = { SLOW: '#D69E2E', TRAFFIC_JAM: '#A31621' };

const wp = (p, via) => ({
  location: { latLng: { latitude: p[0], longitude: p[1] } },
  ...(via ? { via: true } : {}),    
});


function pickInner(coords, n) {
  const out = [];
  for (let i = 1; i <= n; i++) out.push(coords[Math.round((i * (coords.length - 1)) / (n + 1))]);
  return out;
}

const seconds = (s) => parseInt(String(s || '0').replace('s', ''), 10) || 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));



let active = 0;
const waiting = [];

function pump() {
  while (active < MAX_CONCURRENT && waiting.length) {
    const { task, resolve, reject } = waiting.shift();
    active += 1;
    task()
      .then(resolve, reject)
      .finally(() => {
        active -= 1;
        setTimeout(pump, GAP_MS);
      });
  }
}

function limited(task) {
  return new Promise((resolve, reject) => {
    waiting.push({ task, resolve, reject });
    pump();
  });
}

export function routesFetch(body, fieldMask) {
  return limited(async () => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': KEY,
          'X-Goog-FieldMask': fieldMask,
        },
        body: JSON.stringify(body),
      });
      if (res.ok) return res.json();
      const retryable = res.status === 429 || res.status === 503;
      if (!retryable || attempt >= MAX_RETRIES) {
        throw new Error(`Routes API returned ${res.status}`);
      }
      const retryAfter = Number(res.headers?.get?.('retry-after'));
      const wait = retryAfter > 0
        ? retryAfter * 1000
        : 700 * 2 ** attempt + Math.random() * 300;  
      await sleep(wait);
    }
  });
}

// ---------- Polyline helpers (for per-segment traffic colors) ----------

// Decode Google's encoded polyline string into [[lat, lng], ...]
function decodePolyline(str) {
  const pts = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const axis of [0, 1]) {
      let shift = 0, result = 0, b;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += d; else lng += d;
    }
    pts.push([lat / 1e5, lng / 1e5]);
  }
  return pts;
}

const segLen = (a, b) => Math.hypot((b[0] - a[0]) * 110540, (b[1] - a[1]) * 111320);


function cumulative(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + segLen(pts[i - 1], pts[i]));
  return cum;
}


const WINDOW = 80;
const FAR_M = 150;
const SNAP_M = 80; 

function project(pts, cum, p, from) {
  const scan = (lo, hi) => {
    let best = null;
    for (let i = lo; i <= hi; i++) {
      const ax = pts[i][1] * 111320, ay = pts[i][0] * 110540;
      const bx = pts[i + 1][1] * 111320, by = pts[i + 1][0] * 110540;
      const px = p[1] * 111320, py = p[0] * 110540;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (!best || d < best.d) best = { i, t, d };
    }
    return best;
  };
  const last = pts.length - 2;
  let best = scan(from, Math.min(last, from + WINDOW));
  if (best.d > FAR_M && from + WINDOW < last) {
    const wide = scan(from, last);
    if (wide.d < best.d) best = wide;
  }
  return { i: best.i, off: best.d, dist: cum[best.i] + best.t * (cum[best.i + 1] - cum[best.i]) };
}


function sliceByDistance(pts, cum, d0, d1) {
  const at = (d) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const span = cum[i] - cum[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (d - cum[i - 1]) / span));
    return [
      pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
      pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
      i,
    ];
  };
  const [aLat, aLng, ai] = at(d0);
  const [bLat, bLng, bi] = at(d1);
  return [[aLat, aLng], ...pts.slice(ai, bi), [bLat, bLng]];
}


function buildSegments(coords, route) {
  const enc = route?.polyline?.encodedPolyline;
  const intervals = route?.travelAdvisory?.speedReadingIntervals;
  if (!enc || !intervals?.length || coords.length < 2) return [];

  const g = decodePolyline(enc);
  if (g.length < 2) return [];
  const lCum = cumulative(coords);
  const gCum = cumulative(g);


  const lTotal = lCum[lCum.length - 1];
  const pos = new Array(g.length).fill(null);
  let from = 0, lastK = -1, lastPos = 0;
  for (let k = 0; k < g.length; k++) {
    const hit = project(coords, lCum, g[k], from);
    if (hit.off > SNAP_M) continue;
    if (lastK >= 0) {
      const ours = hit.dist - lastPos;
      const theirs = gCum[k] - gCum[lastK];
      if (ours < -30 || ours > theirs * 1.6 + 150) continue;
    }
    pos[k] = Math.max(hit.dist, lastPos);
    lastK = k;
    lastPos = pos[k];
    from = Math.max(from, hit.i);
  }
  const anchors = [];
  pos.forEach((v, k) => { if (v !== null) anchors.push(k); });
  if (!anchors.length) return [];
  const firstK = anchors[0], endK = anchors[anchors.length - 1];
  for (let k = 0; k < firstK; k++) {
    pos[k] = Math.max(0, pos[firstK] - (gCum[firstK] - gCum[k]));
  }
  for (let k = endK + 1; k < g.length; k++) {
    pos[k] = Math.min(lTotal, pos[endK] + (gCum[k] - gCum[endK]));
  }
  for (let a = 0; a < anchors.length - 1; a++) {
    const k0 = anchors[a], k1 = anchors[a + 1];
    for (let k = k0 + 1; k < k1; k++) {
      const t = (gCum[k] - gCum[k0]) / ((gCum[k1] - gCum[k0]) || 1);
      pos[k] = pos[k0] + t * (pos[k1] - pos[k0]);
    }
  }

 
  const speeds = new Array(g.length - 1).fill('NORMAL');
  intervals.forEach((iv) => {
    const s = iv.startPolylinePointIndex || 0;
    const e = iv.endPolylinePointIndex || 0;
    for (let k = s; k < e && k < speeds.length; k++) speeds[k] = iv.speed || 'NORMAL';
  });

  
  const out = [];
  let start = 0;
  for (let k = 1; k <= speeds.length; k++) {
    if (k === speeds.length || speeds[k] !== speeds[start]) {
      const color = SPEED_COLOR[speeds[start]];
      const d0 = pos[start], d1 = pos[k];
      if (color && DEBUG_TRAFFIC) {
        console.log(
          `[traffic] ${speeds[start]} piece: ${Math.round(gCum[k] - gCum[start])} m on Google's road, ` +
          `${Math.round(d1 - d0)} m on our line` +
          (d1 - d0 > 15 ? '' : ' -> NOT drawn (under 15 m)')
        );
      }
      if (color && d1 - d0 > 15) {      
        out.push({
          speed: speeds[start],
          color,
          coords: sliceByDistance(coords, lCum, d0, d1),
        });
      }
      start = k;
    }
  }
  return out;
}

// ---------- Live traffic for one leg ----------

async function fetchLegTraffic(coords) {
  try {
    const data = await routesFetch({
      origin: wp(coords[0]),
      destination: wp(coords[coords.length - 1]),
      intermediates: pickInner(coords, 8).map((p) => wp(p, true)),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',  
      extraComputations: ['TRAFFIC_ON_POLYLINE'],   
    },
    'routes.duration,routes.staticDuration,routes.distanceMeters,' +
    'routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals');

    const r = data.routes?.[0];
    const duration = seconds(r?.duration);
    const staticDuration = seconds(r?.staticDuration);
    if (duration && staticDuration) {
      const segments = buildSegments(coords, r);
      if (DEBUG_TRAFFIC) {
        const counts = {};
        (r?.travelAdvisory?.speedReadingIntervals || []).forEach((iv) => {
          const k = iv.speed || 'NORMAL';
          counts[k] = (counts[k] || 0) + 1;
        });
        console.log(
          `[traffic] ${duration}s now vs ${staticDuration}s free-flow ` +
          `(x${(duration / staticDuration).toFixed(2)}) | ` +
          `speed pieces from Google: ${JSON.stringify(counts)} | ` +
          `colored pieces drawn: ${segments.length}`
        );
      }
      return {
        duration,
        staticDuration,
        factor: Math.min(3, Math.max(0.7, duration / staticDuration)),
        segments,
      };
    }
    if (DEBUG_TRAFFIC) console.log('[traffic] Google answered but gave no duration for this leg');
  } catch (e) {
    console.warn('Live traffic unavailable:', e.message);
  }
  return null;
}


export async function legTraffic(coords) {
  if (!coords || coords.length < 2) return null;
  if (!KEY) {
    console.warn('Live traffic unavailable: EXPO_PUBLIC_GOOGLE_MAPS_KEY is not set');
    return null;
  }

  
  const lineM = cumulative(coords).pop();
  if (lineM < 200) return null; 

  const first = coords[0];
  const last = coords[coords.length - 1];
  const key = [first, coords[Math.floor(coords.length / 2)], last]
    .map((p) => p.map((n) => n.toFixed(4)).join(',')).join('|');

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.promise;

 
  const entry = { at: Date.now(), ttl: TTL_MS, promise: null };
  entry.promise = fetchLegTraffic(coords).then((value) => {
    entry.at = Date.now();
    entry.ttl = value ? TTL_MS : FAIL_TTL_MS;   
    return value;
  });
  cache.set(key, entry);
  return entry.promise;
}

export function clearTrafficCache() {
  cache.clear();
}

const levelOf = (f) => (f < 1.15 ? 'Light' : f < 1.4 ? 'Moderate' : 'Heavy');


export async function tripTraffic(legs) {
  const results = await Promise.all(legs.map((l) => legTraffic(l.coords)));
  let extra = 0, dur = 0, stat = 0, got = 0;
  results.forEach((r, i) => {
    if (!r) return;
    got += 1;
    const km = legs[i].km ?? legs[i].distance_km ?? 0;
    const baseline = km * RIDE_MIN_PER_KM;     
    extra += baseline * (r.factor - 1);        
    dur += r.duration;
    stat += r.staticDuration;
  });
  if (!got || !stat) return null;
  const factor = dur / stat;
  const segments = results.flatMap((r) => r?.segments || []);
  return { factor, extraMin: Math.round(extra), level: levelOf(factor), segments };
}