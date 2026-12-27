

import { LANDMARKS } from '../landmarks';

const TEMPLATES = [
  { code: '13C', time: '24\u201339 mins', km: 4.8, walk: 3, fare: 25, traffic: [3, 5],
    coords: [[10.3530, 123.9117], [10.3485, 123.9125], [10.3440, 123.9110], [10.3395, 123.9090], [10.3340, 123.9068], [10.3290, 123.9070], [10.3240, 123.9065], [10.3187, 123.9053]] },
  { code: '62B', time: '39\u201340 mins', km: 5.1, walk: 3, fare: 25, traffic: [2, 4],
    coords: [[10.3530, 123.9117], [10.3490, 123.9100], [10.3430, 123.9075], [10.3380, 123.9040], [10.3320, 123.9030], [10.3250, 123.9040], [10.3187, 123.9053]] },
  { code: '62C', time: '40 mins', km: 5.4, walk: 4, fare: 27, traffic: null,
    coords: [[10.3530, 123.9117], [10.3500, 123.9140], [10.3430, 123.9150], [10.3360, 123.9140], [10.3280, 123.9120], [10.3220, 123.9090], [10.3187, 123.9053]] },
];


const locate = (p) => (p.lat != null ? p : LANDMARKS.find((l) => l.name.toLowerCase() === (p.name || '').toLowerCase()));

export function getRoutes(start, dest) {
  const a = locate(start), b = locate(dest);
  const flip = a && b && a.lat < b.lat; 
  return TEMPLATES.map((t) => {
    const coords = t.coords.map((p) => [...p]);
    let traffic = t.traffic;
    if (flip) { coords.reverse(); if (traffic) traffic = [coords.length - 1 - traffic[1], coords.length - 1 - traffic[0]]; }
    if (a) coords[0] = [a.lat, a.lng];
    if (b) coords[coords.length - 1] = [b.lat, b.lng];
    return { ...t, coords, traffic, terminals: [coords[Math.floor(coords.length / 2)]],
      guidance: `Board near ${start.name}. Alight near ${dest.name}.` };
  });
}

export const DISCOUNT = 0.8; 