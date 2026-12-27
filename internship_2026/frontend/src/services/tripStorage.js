import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'jeepgo_active_trip_v1';
const MAX_AGE_MS = 3 * 60 * 60 * 1000;

const round = (n) => Math.round(n * 1e5) / 1e5;                 
const slimLine = (line) => (line || []).map((c) => [round(c[0]), round(c[1])]);


function slimTrip(trip) {
  return {
    ...trip,
    legs: trip.legs.map((l) => ({ ...l, coords: slimLine(l.coords) })),
  };
}

export async function saveActiveTrip({ trip, walkPaths, meta, startedAt, snapshot }) {
  if (Platform.OS === 'web') return;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({
      trip: slimTrip(trip),
      walkPaths: (walkPaths || []).map((w) => (w ? slimLine(w) : null)),
      meta, startedAt, snapshot, savedAt: Date.now(),
    }));
  } catch (e) { /* saving is best effort */ }
}

// Returns the saved trip, or null if there is none, it is too old, or it was already finished
export async function loadActiveTrip() {
  if (Platform.OS === 'web') return null;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved?.trip || !saved?.snapshot || saved.snapshot.done) { await clearActiveTrip(); return null; }
    if (Date.now() - (saved.savedAt || 0) > MAX_AGE_MS) { await clearActiveTrip(); return null; }
    return saved;
  } catch (e) { return null; }
}

export async function clearActiveTrip() {
  if (Platform.OS === 'web') return;
  try { await AsyncStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}