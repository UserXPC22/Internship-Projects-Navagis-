import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { WebView } from 'react-native-webview';
import { mapHtml } from './mapHtml';
import { usePreferences } from '../context/PreferencesContext';

const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;

const MapCanvas = forwardRef(({
  onMove, onPick, onTerminalPick, onPoiPick, onFollowOff, route, markers, terminals, focusTerminal, pois, poiCategory, explore,
  userLocation, follow, followInset, passed,
}, ref) => {
  const { preferences } = usePreferences();
  const web = useRef(null);
  const ready = useRef(false);

 
  const post = useCallback((msg) => {
    if (!web.current || !ready.current) return;
    try {
      const payload = JSON.stringify(JSON.stringify(msg)); 
      web.current.injectJavaScript(
        `window.dispatchEvent(new MessageEvent('message', { data: ${payload} })); true;`
      );
    } catch (e) {}
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng) => post({ type: 'fly', lat, lng }),
    recenter: () => post({ type: 'follow', on: true, zoom: 17 }),
  }));

  useEffect(() => { post({ type: 'preferences', traffic: preferences.showTraffic, landmarks: preferences.showLandmarks }); }, [preferences.showTraffic, preferences.showLandmarks]);

  useEffect(() => { post({ type: 'route', route: route && { ...route, traffic: route.traffic || [] } }); }, [route, post]);
  useEffect(() => {
    if (markers) post({ type: 'markers', start: markers.start, dest: markers.dest });
  }, [markers, post]);
  useEffect(() => {
    post({ type: 'terminals', items: terminals || [], focus: focusTerminal ?? null });
  }, [terminals, focusTerminal, post]);
  useEffect(() => { post({ type: 'pois', items: pois || [], category: poiCategory }); }, [pois, poiCategory, post]);
  useEffect(() => { post({ type: 'explore', data: explore || null }); }, [explore, post]);
  useEffect(() => { post({ type: 'inset', value: followInset || 0 }); }, [followInset, post]);
  useEffect(() => { post({ type: 'user', user: userLocation || null }); }, [userLocation, post]);
  useEffect(() => { post({ type: 'follow', on: !!follow, zoom: follow ? 17 : undefined }); }, [follow, post]);
  useEffect(() => { post({ type: 'passed', lines: passed || [] }); }, [passed, post]);


  const onMessage = (e) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.type === 'move') onMove?.(m);
      else if (m.type === 'pick') onPick?.(m);
      else if (m.type === 'terminal') onTerminalPick?.(m);
      else if (m.type === 'poi') onPoiPick?.(m);
      else if (m.type === 'followOff') onFollowOff?.();
      else if (m.type === 'error') console.warn('[map] error', m.msg);
    } catch (x) {}
  };


  const onLoadEnd = () => {
    ready.current = true;
      post({ type: 'preferences', traffic: preferences.showTraffic, landmarks: preferences.showLandmarks });
      post({ type: 'route', route: route && { ...route, traffic: route.traffic || [] } });
    if (markers) post({ type: 'markers', start: markers.start, dest: markers.dest });
    post({ type: 'terminals', items: terminals || [], focus: focusTerminal ?? null });
    post({ type: 'pois', items: pois || [], category: poiCategory });
    post({ type: 'explore', data: explore || null });
    post({ type: 'inset', value: followInset || 0 });
    post({ type: 'user', user: userLocation || null });
    post({ type: 'passed', lines: passed || [] });
    if (follow) post({ type: 'follow', on: true, zoom: 17 });
  };

  return (
    <WebView
      ref={web}
      originWhitelist={['*']}
      source={{ html: mapHtml(KEY), baseUrl: 'https://localhost' }}
      onMessage={onMessage}
      onLoadEnd={onLoadEnd}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'transparent' }}
    />
  );
});

export default MapCanvas;