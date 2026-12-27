// Web-only. Installs Google's official inline bootstrap loader, which defines
// google.maps.importLibrary() immediately and queues calls until the API has loaded.
// (My earlier hand-rolled <script> loader could finish before importLibrary existed,
// which caused "Maps loaded without importLibrary".)
// Key: EXPO_PUBLIC_GOOGLE_MAPS_KEY
const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;

function install() {
  if (typeof window === 'undefined' || window.google?.maps?.importLibrary) return;
  ((g) => {
    var h, a, k, p = 'The Google Maps JavaScript API', c = 'google', l = 'importLibrary', q = '__ib__',
      m = document, b = window;
    b = b[c] || (b[c] = {});
    var d = b.maps || (b.maps = {}), r = new Set(), e = new URLSearchParams(),
      u = () => h || (h = new Promise(async (f, n) => {
        await (a = m.createElement('script'));
        e.set('libraries', [...r] + '');
        for (k in g) e.set(k.replace(/[A-Z]/g, (t) => '_' + t[0].toLowerCase()), g[k]);
        e.set('callback', c + '.maps.' + q);
        a.src = 'https://maps.' + c + 'apis.com/maps/api/js?' + e;
        d[q] = f;
        a.onerror = () => (h = n(Error(p + ' could not load.')));
        a.nonce = m.querySelector('script[nonce]')?.nonce || '';
        m.head.append(a);
      }));
    d[l] ? console.warn(p + ' only loads once. Ignoring:', g)
      : (d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n)));
  })({ key: KEY, v: 'weekly' });
}

let placesPromise = null;
// Call early (e.g. when the screen mounts) so the first chip tap isn't a cold start.
export function loadPlacesLibrary() {
  if (!KEY) return Promise.reject(new Error('Missing EXPO_PUBLIC_GOOGLE_MAPS_KEY'));
  if (!placesPromise) {
    install();
    placesPromise = window.google.maps.importLibrary('places').catch((e) => { placesPromise = null; throw e; });
  }
  return placesPromise;
}