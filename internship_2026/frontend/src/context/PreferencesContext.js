import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PREFERENCES, normalizePreferences } from '../services/preferences';

const PreferencesContext = createContext(null);
const STORAGE_KEY = 'jeepgo_preferences_v1';
export const usePreferences = () => useContext(PreferencesContext);

export function PreferencesProvider({ children }) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(null);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (!cancelled && raw) setPreferences(normalizePreferences(JSON.parse(raw)));
    }).catch(() => {
      if (!cancelled) setStorageError('Saved preferences could not be read. Default settings are in use.');
    }).finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    writes.current = writes.current.then(() => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)))
      .then(() => setStorageError(null))
      .catch(() => setStorageError('Changes work now, but could not be saved on this device.'));
  }, [preferences, ready]);

  const updatePreferences = (patch) => setPreferences((previous) => normalizePreferences({ ...previous, ...patch }));
  return <PreferencesContext.Provider value={{ preferences, updatePreferences, storageError }}>
    {ready ? children : null}
  </PreferencesContext.Provider>;
}

