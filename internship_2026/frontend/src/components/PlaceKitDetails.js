import React, { useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { kitTheme } from '../utils/kitTheme';
import { C } from '../theme';

const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;


const themeCss = Object.entries(kitTheme)
  .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v};`)
  .join('');


const pageHtml = (placeId) => `<!doctype html><html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
  html,body{margin:0;padding:0;background:${C.creamLight};font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif;color:${C.ink};}
  gmp-place-details-compact{display:block;width:100%;${themeCss}}
  .c img{width:100%;height:170px;object-fit:cover;display:block;background:${C.cream}}
  .c .b{padding:14px 16px 16px}
  .c h2{margin:0 36px 4px 0;font-size:18px}
  .c .m{font-size:13px;color:${C.brown};margin-top:4px}
  .c .open{font-weight:800}
  .c ul{margin:8px 0 0;padding:0;list-style:none;font-size:12px;color:${C.brown};line-height:1.6}
  .c a{color:${C.red};font-weight:700;text-decoration:none;margin-right:14px;font-size:13px}
  .c .l{margin-top:12px}
</style>
<script>
  var PLACE = ${JSON.stringify(String(placeId))};
  function post(o){ try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} }
  function log(msg){ post({ type: 'log', msg: String(msg) }); }
  window.onerror = function (msg, src, line) { log('js error: ' + msg + ' (line ' + line + ')'); };
  window.addEventListener('unhandledrejection', function (e) { log('promise rejected: ' + (e.reason && e.reason.message || e.reason)); });
  window.gm_authFailure = function () { post({ type: 'error', msg: 'Google rejected the API key for this page (check the key restrictions / referrer)' }); };
</script>
</head><body><div id="root"></div>
<script>
  var root = document.getElementById('root');
  var last = 0, done = false;
  function report(){ var h = Math.ceil(root.getBoundingClientRect().height); if (h && h !== last) { last = h; post({ type: 'h', h: h }); } }
  if (window.ResizeObserver) new ResizeObserver(report).observe(root);

  function finish(mode){ if (done) return; done = true; post({ type: 'loaded', mode: mode }); report(); }

  function el(tag, props, kids){
    var n = document.createElement(tag);
    for (var k in (props || {})) { if (k === 'text') n.textContent = props[k]; else n.setAttribute(k, props[k]); }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function mountKit(){
    if (!window.customElements || !customElements.get('gmp-place-details-compact')) { log('kit element is not defined in this WebView'); return customCard('kit element missing'); }
    var details = el('gmp-place-details-compact', {}, [
      el('gmp-place-details-place-request', { place: PLACE }),
      el('gmp-place-all-content')
    ]);
    details.addEventListener('gmp-load', function () { finish('kit'); });
    details.addEventListener('gmp-requesterror', function () { log('kit request error'); customCard('kit request error'); });
    root.appendChild(details);
    setTimeout(function () {
      if (done) return;
      var h = details.getBoundingClientRect().height;
      if (h > 150) { log('kit has no load event, showing it anyway (' + Math.round(h) + 'px)'); finish('kit'); }
      else { log('kit did not render in time'); customCard('kit timeout'); }
    }, 6000);
  }

  function customCard(why){
    if (done) return;
    log('using fallback card: ' + why);
    google.maps.importLibrary('places').then(function (lib) {
      var pl = new lib.Place({ id: PLACE });
      return pl.fetchFields({ fields: ['displayName','formattedAddress','rating','userRatingCount','photos','regularOpeningHours','utcOffsetMinutes','nationalPhoneNumber','websiteURI','googleMapsURI','primaryTypeDisplayName'] }).then(function () {
        return (pl.isOpen ? pl.isOpen().catch(function () { return null; }) : Promise.resolve(null)).then(function (open) { return { pl: pl, open: open }; });
      });
    }).then(function (r) {
      var pl = r.pl;
      root.innerHTML = '';
      var c = el('div', { class: 'c' });
      if (pl.photos && pl.photos.length) c.appendChild(el('img', { src: pl.photos[0].getURI({ maxWidth: 800 }) }));
      var b = el('div', { class: 'b' });
      b.appendChild(el('h2', { text: pl.displayName || '' }));
      var meta = [];
      if (typeof pl.rating === 'number') meta.push('\\u2605 ' + pl.rating.toFixed(1) + (pl.userRatingCount ? ' (' + pl.userRatingCount + ')' : ''));
      if (pl.primaryTypeDisplayName) meta.push(pl.primaryTypeDisplayName);
      if (meta.length) b.appendChild(el('div', { class: 'm', text: meta.join(' \\u00b7 ') }));
      if (r.open !== null) { var o = el('div', { class: 'm open', text: r.open ? 'Open now' : 'Closed' }); o.style.color = r.open ? '#2E7D32' : '${C.red}'; b.appendChild(o); }
      if (pl.formattedAddress) b.appendChild(el('div', { class: 'm', text: pl.formattedAddress }));
      if (pl.nationalPhoneNumber) b.appendChild(el('div', { class: 'm', text: pl.nationalPhoneNumber }));
      var wk = pl.regularOpeningHours && pl.regularOpeningHours.weekdayDescriptions;
      if (wk && wk.length) b.appendChild(el('ul', {}, wk.map(function (t) { return el('li', { text: t }); })));
      var links = el('div', { class: 'l' });
      if (pl.googleMapsURI) links.appendChild(el('a', { href: pl.googleMapsURI, text: 'Open in Maps' }));
      if (pl.websiteURI) links.appendChild(el('a', { href: pl.websiteURI, text: 'Website' }));
      b.appendChild(links);
      c.appendChild(b);
      root.appendChild(c);
      finish('card');
    }).catch(function (e) { post({ type: 'error', msg: 'details failed: ' + (e && e.message || e) }); });
  }

  function init(){
    log('maps loaded, importing places');
    google.maps.importLibrary('places').then(mountKit).catch(function (e) { post({ type: 'error', msg: 'places library failed: ' + (e && e.message || e) }); });
  }
  // Safety net: if Google's script never calls back (blocked / offline), say so
  setTimeout(function () { if (!window.google || !window.google.maps) post({ type: 'error', msg: 'Google Maps script did not load (network or key problem)' }); }, 10000);
</script>
<script async src="https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY || '')}&v=weekly&libraries=places&loading=async&callback=init" onerror="post({type:'error',msg:'Google Maps script request failed'})"></script>
</body></html>`;

const Fallback = ({ place, reason }) => (
  <View style={{ padding: 16, paddingRight: 52, gap: 6 }}>
    <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{place.name}</Text>
    <Text style={{ color: C.brown, fontSize: 13 }}>{place.address || 'Details unavailable right now.'}</Text>
    {!!reason && <Text style={{ color: C.brown, fontSize: 11, opacity: 0.7 }}>{reason}</Text>}
  </View>
);


export default function PlaceKitDetails({ place, maxHeight }) {
  const [height, setHeight] = useState(240);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState(null);
  const html = useMemo(() => pageHtml(place.id), [place.id]);

  if (failure) return <Fallback place={place} reason={failure} />;


  const shownHeight = maxHeight ? Math.min(height, maxHeight) : height;
  const scrolls = !!maxHeight && height > maxHeight;

  return (
    <View style={{ height: shownHeight, backgroundColor: C.creamLight }}>
      <WebView
        key={place.id}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost' }}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={scrolls}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        setSupportMultipleWindows={false}
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (m.type === 'h') setHeight(Math.max(140, m.h + 6));
            else if (m.type === 'loaded') { setLoaded(true); console.log('[kit] shown as', m.mode); }
            else if (m.type === 'log') console.log('[kit]', m.msg);
            else if (m.type === 'error') { console.warn('[kit] error:', m.msg); setFailure(m.msg); }
          } catch (x) {}
        }}
        
        onShouldStartLoadWithRequest={(req) => {
          const u = req.url || '';
          if (u === 'about:blank' || u.startsWith('https://localhost') || u.startsWith('data:')) return true;
          Linking.openURL(u).catch(() => {});
          return false;
        }}
        onError={(e) => { console.warn('[kit] webview error:', e.nativeEvent?.description); setFailure('WebView error: ' + (e.nativeEvent?.description || 'unknown')); }}
        onHttpError={(e) => console.warn('[kit] http error:', e.nativeEvent?.statusCode, e.nativeEvent?.url)}
        style={{ flex: 1, backgroundColor: 'transparent' }}
      />
      {!loaded && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={C.red} />
        </View>
      )}
    </View>
  );
}