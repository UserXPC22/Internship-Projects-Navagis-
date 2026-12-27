import { API_BASE } from '../config';
const TOKEN_KEY = 'jeepgo_token';
let memoryToken = null; 

export const getToken = () => {
  try { if (typeof localStorage !== 'undefined') return localStorage.getItem(TOKEN_KEY) || memoryToken; } catch (e) {}
  return memoryToken;
};
export const setToken = (t) => {
  memoryToken = t;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(TOKEN_KEY, t); } catch (e) {}
};
export const clearToken = () => {
  memoryToken = null;
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(TOKEN_KEY); } catch (e) {}
};


async function call(path, { method = 'GET', body, token } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error('Cannot reach the server. Check that the backend is running.');
  }
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    const err = new Error(typeof data?.detail === 'string' ? data.detail : 'Please check your details and try again.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const signupRequest = (name, email, password) =>
  call('/auth/signup', { method: 'POST', body: { full_name: name, email, password } });

export const loginRequest = (email, password) =>
  call('/auth/login', { method: 'POST', body: { email, password } });

export const meRequest = async (token) => (await call('/auth/me', { token })).user;

const placeBody = (p) => ({ name: p.name, lat: p.lat, lng: p.lng });

export async function saveBookmark({ start, dest }) {
  try {
    return await call('/bookmarks', {
      method: 'POST', token: getToken(), body: { start: placeBody(start), dest: placeBody(dest) },
    });
  } catch (e) {
    if (e.status === 401) clearToken(); 
    throw e;
  }
}


export const listBookmarks = async () => (await call('/bookmarks', { token: getToken() })).bookmarks;
export const deleteBookmark = (id) => call(`/bookmarks/${id}`, { method: 'DELETE', token: getToken() });


const tripBody = (r) => ({
  start: { name: r.start.name, lat: r.start.lat, lng: r.start.lng },
  dest: { name: r.dest.name, lat: r.dest.lat, lng: r.dest.lng },
  route_code: r.route_code, route_name: r.route_name || null,
  km: r.km ?? null, fare: r.fare ?? null,
  planned_minutes: r.planned_minutes ?? null, actual_minutes: r.actual_minutes ?? null,
  started_at: r.started_at, ended_at: r.ended_at,
});


export const saveTripHistory = (record) =>
  call('/trip-history', { method: 'POST', token: getToken(), body: tripBody(record) });
export const listTripHistory = async () => (await call('/trip-history', { token: getToken() })).trips;
export const deleteTripHistory = (id) => call(`/trip-history/${id}`, { method: 'DELETE', token: getToken() });