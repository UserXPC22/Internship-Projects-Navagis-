import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createTripTracker, passedLines } from '../services/tripTracker';
import { startLocation } from '../services/locationSource';
import { saveActiveTrip, clearActiveTrip } from '../services/tripStorage';
import { usePreferences } from '../context/PreferencesContext';
import { allowsTripAlert } from '../services/preferences';
import { prepareAlertSound, playAlertSound } from '../services/alertSound';





export default function useTripTracking() {
  const { preferences } = usePreferences();
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const trackerRef = useRef(null);
  const sourceRef = useRef(null);
  const onEventRef = useRef(null);
  const ctxRef = useRef(null);          
  const lastSaveRef = useRef(0);
  const needsResyncRef = useRef(false); 

  const [active, setActive] = useState(false);
  const [state, setState] = useState(null);
  const [user, setUser] = useState(null);
  const [follow, setFollow] = useState(false);
  const [error, setError] = useState(null);
  const [startedAt, setStartedAt] = useState(null);

  
  
  const stop = useCallback((clear = true) => {
    sourceRef.current?.stop();
    sourceRef.current = null;
    trackerRef.current = null;
    onEventRef.current = null;
    ctxRef.current = null;
    needsResyncRef.current = false;
    if (clear) clearActiveTrip();
    setActive(false); setState(null); setUser(null); setFollow(false); setStartedAt(null);
  }, []);

  
  const persist = useCallback((force) => {
    const tracker = trackerRef.current;
    const ctx = ctxRef.current;
    if (!tracker || !ctx) return;
    const now = Date.now();
    if (!force && now - lastSaveRef.current < 5000) return;
    lastSaveRef.current = now;
    saveActiveTrip({ ...ctx, snapshot: tracker.getSnapshot() });
  }, []);

  
  const onSample = useCallback((s) => {
    const tracker = trackerRef.current;
    if (!tracker) return;
    let resumedEvents = [];
    if (needsResyncRef.current && !(s.accuracy != null && s.accuracy > 50)) {
      needsResyncRef.current = false;
      resumedEvents = tracker.resync(s).events;   
    }
    const { state: st, events } = tracker.update(s);
    setState(st);
    
    
    if (st.ignored !== 'jump' && st.position) {
      setUser({ lat: st.position.lat, lng: st.position.lng, accuracy: s.accuracy, heading: st.heading != null ? st.heading : s.heading, speed: st.speed });
    }
    const all = [...resumedEvents, ...events];
    all.forEach((event) => {
      const current = preferencesRef.current;
      if (!allowsTripAlert(event.type, current)) return;
      if (current.alertSound && ['getReady', 'nextStop'].includes(event.type)) playAlertSound();
      onEventRef.current?.(event, st);
    });
    if (st.status === 'arrived') clearActiveTrip(); else persist(all.length > 0);
  }, [persist]);

  
  const onFix = useCallback((s) => {
    if (!trackerRef.current) return;
    setUser((prev) => prev || { lat: s.lat, lng: s.lng, accuracy: s.accuracy, heading: null, speed: 0 });
  }, []);

  
  
  const start = useCallback(async (trip, { walkPaths = [], onEvent, meta = null, initial = null, startedAt: startedAtIn = null } = {}) => {
    stop(false);
    setError(null);
    const current = preferencesRef.current;
    if (current.alertSound) prepareAlertSound();
    const tracker = createTripTracker(trip, { walkPaths, initial, options: { getReadyM: current.alertDistance } });
    trackerRef.current = tracker;
    onEventRef.current = onEvent || null;
    const began = startedAtIn || Date.now();
    ctxRef.current = { trip, walkPaths, meta, startedAt: began };
    needsResyncRef.current = !!initial;
    setState(tracker.getState());
    setActive(true); setFollow(current.autoFollow); setStartedAt(began);
    persist(true);

    const source = await startLocation(onSample, (msg) => { setError(msg); stop(true); }, onFix);
    if (!trackerRef.current) { source.stop(); return; } 
    sourceRef.current = source;
  }, [stop, onSample, onFix, persist]);

  const manualBoard = useCallback(() => {
    const r = trackerRef.current?.manualBoard();
    if (r) { setState(r.state); r.events.forEach((e) => onEventRef.current?.(e, r.state)); persist(true); }
  }, [persist]);

  const manualAlight = useCallback(() => {
    const r = trackerRef.current?.manualAlight();
    if (r) { setState(r.state); r.events.forEach((e) => onEventRef.current?.(e, r.state)); persist(true); }
  }, [persist]);

  const manualArrive = useCallback(() => {
    const r = trackerRef.current?.manualArrive();
    if (r) { setState(r.state); r.events.forEach((e) => onEventRef.current?.(e, r.state)); }
  }, []);

  useEffect(() => () => stop(false), [stop]); 

  const passed = useMemo(
    () => (trackerRef.current && state ? passedLines(trackerRef.current.steps, state) : []),
    [state]
  );

  
  const steps = useMemo(
    () => (trackerRef.current ? trackerRef.current.steps.map((s) => ({ kind: s.kind, label: s.label, route_id: s.route_id })) : []),
    [active]
  );

  return { active, state, user, passed, follow, setFollow, error, startedAt, steps, start, stop, manualBoard, manualAlight, manualArrive };
}
