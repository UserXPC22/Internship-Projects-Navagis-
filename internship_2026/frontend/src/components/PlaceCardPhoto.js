import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { kitTheme } from '../utils/kitTheme';

const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;

// Same as the web version: Google's Places UI Kit media element shows the place's first photo
// (Google loads and attributes the image), enlarged from the top-centre so the text caption under the
// photo falls outside the clipped square. Raise ZOOM if a caption still peeks in.
const ZOOM = 1.7;

const themeCss = Object.entries(kitTheme)
  .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v};`)
  .join('');

const pageHtml = (placeId, size) => `<!doctype html><html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=${size}, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
  html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent;}
  #clip{position:absolute;inset:0;width:${size}px;height:${size}px;overflow:hidden;}
  #zoom{width:${size}px;height:${size}px;transform:scale(${ZOOM});transform-origin:50% 0%;}
  gmp-place-details-compact{${themeCss}--gmp-mat-color-surface:transparent;display:block;width:${size}px;height:${size}px;border:none;border-radius:0;}
</style>
<script>
  var PLACE = ${JSON.stringify(String(placeId))};
  function post(o){ try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} }
  window.onerror = function (msg) { post({ type: 'error', msg: String(msg) }); };
  window.gm_authFailure = function () { post({ type: 'error', msg: 'Google rejected the API key' }); };
  function init(){
    google.maps.importLibrary('places').then(function () {
      var zoom = document.getElementById('zoom');
      var d = document.createElement('gmp-place-details-compact');
      var req = document.createElement('gmp-place-details-place-request');
      req.setAttribute('place', PLACE);
      var media = document.createElement('gmp-place-media');
      media.setAttribute('preferred-size', 'small');
      d.appendChild(req); d.appendChild(media);
      d.addEventListener('gmp-load', function () { post({ type: 'loaded' }); });
      d.addEventListener('gmp-requesterror', function () { post({ type: 'error', msg: 'photo request error' }); });
      zoom.appendChild(d);
    }).catch(function (e) { post({ type: 'error', msg: 'places library failed: ' + (e && e.message || e) }); });
  }
</script>
</head><body><div id="clip"><div id="zoom"></div></div>
<script async src="https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY || '')}&v=weekly&libraries=places&loading=async&callback=init"></script>
</body></html>`;

// One small WebView per card. They start one after another (index) so a long list doesn't load everything
// at once. The WebView stays invisible until Google's photo is ready, so the category icon shows meanwhile
// (and stays if the place has no photo). Touches pass through to the card.
export default function PlaceCardPhoto({ placeId, size = 76, index = 0 }) {
  const [go, setGo] = useState(false);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => pageHtml(placeId, size), [placeId, size]);

  useEffect(() => {
    const t = setTimeout(() => setGo(true), Math.min(index, 12) * 250);
    return () => clearTimeout(t);
  }, []);

  if (!placeId || !go) return null;

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, opacity: ready ? 1 : 0 }}>
      <WebView
        key={placeId}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost' }}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (m.type === 'loaded') setReady(true);
            else if (m.type === 'error') console.warn('[cardphoto]', m.msg);
          } catch (x) {}
        }}
        onError={(e) => console.warn('[cardphoto] webview error:', e.nativeEvent?.description)}
        style={{ width: size, height: size, backgroundColor: 'transparent' }}
      />
    </View>
  );
}