import { Platform } from 'react-native';
import Constants from 'expo-constants';

const devHost = (Constants.expoConfig?.hostUri || '').split(':')[0];
const webHost = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const onLocalPage = Platform.OS === 'web' && /^(localhost|127\.0\.0\.1)$/.test(webHost);
const host = Platform.OS === 'web' ? webHost : devHost || 'localhost';

export const API_BASE = onLocalPage
  ? 'http://localhost:8000/api'
  : process.env.EXPO_PUBLIC_API_BASE || `http://${host}:8000/api`;

if (
  Platform.OS === 'web' && typeof window !== 'undefined' &&
  !onLocalPage && !process.env.EXPO_PUBLIC_API_BASE && !/^\d+\.\d+\.\d+\.\d+$/.test(webHost)
) {
  console.warn(
    `[config] This page is served from ${webHost}, but EXPO_PUBLIC_API_BASE is not set, ` +
    `so API calls go to ${API_BASE}, which will not work. Tunnel the backend (port 8000) too and set EXPO_PUBLIC_API_BASE.`
  );
}