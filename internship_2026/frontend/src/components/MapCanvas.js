import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { mapHtml } from './mapHtml';
import { usePreferences } from '../context/PreferencesContext';
const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;


const MapCanvas = forwardRef(({
  onMove, onPick, onTerminalPick, onPoiPick, onFollowOff, route, markers, terminals, focusTerminal, pois, poiCategory, explore,
  userLocation, follow, followInset, passed,
}, ref) => {
  const { preferences } = usePreferences();
  const frame = useRef(null);
  const post = (msg) => frame.current?.contentWindow?.postMessage(JSON.stringify(msg), '*');

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng) => post({ type: 'fly', lat, lng }),
    recenter: () => post({ type: 'follow', on: true, zoom: 17 }),
  }));

  useEffect(() => { post({ type: 'preferences', traffic: preferences.showTraffic, landmarks: preferences.showLandmarks }); }, [preferences.showTraffic, preferences.showLandmarks]);

  // The colored traffic pieces on the route line always show. The Settings toggle
  // (preferences.showTraffic) still controls Google's full-map traffic layer.
  useEffect(() => { post({ type: 'route', route: route && { ...route, traffic: route.traffic || [] } }); }, [route]);
  useEffect(() => {
    if (markers) post({ type: 'markers', start: markers.start, dest: markers.dest });
  }, [markers]);
  useEffect(() => {
    post({ type: 'terminals', items: terminals || [], focus: focusTerminal ?? null });
  }, [terminals, focusTerminal]);
  useEffect(() => { post({ type: 'pois', items: pois || [], category: poiCategory }); }, [pois, poiCategory]);
  useEffect(() => { post({ type: 'explore', data: explore || null }); }, [explore]);
  useEffect(() => { post({ type: 'inset', value: followInset || 0 }); }, [followInset]);
  useEffect(() => { post({ type: 'user', user: userLocation || null }); }, [userLocation]);
  useEffect(() => { post({ type: 'follow', on: !!follow, zoom: follow ? 17 : undefined }); }, [follow]);
  useEffect(() => { post({ type: 'passed', lines: passed || [] }); }, [passed]);

  useEffect(() => {
    const h = (e) => {
      if (e.source !== frame.current?.contentWindow) return;
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'move') onMove?.(m);
        else if (m.type === 'pick') onPick?.(m);
        else if (m.type === 'terminal') onTerminalPick?.(m);
        else if (m.type === 'poi') onPoiPick?.(m);
        else if (m.type === 'followOff') onFollowOff?.();
      } catch (x) {}
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, [onMove, onPick, onTerminalPick, onPoiPick, onFollowOff]);

  return React.createElement('iframe', {
    ref: frame,
    srcDoc: mapHtml(KEY),
    onLoad: () => {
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
    },
    style: {
      border: 0,
      width: '100%',
      height: '100%',
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
  });
});

export default MapCanvas;