import { API_BASE } from '../config';

export async function fetchDirectRoutes(startLat, startLng, destLat, destLng, radius = 500) {
  try {
    const url = `${API_BASE}/routes/direct?start_lat=${startLat}&start_lng=${startLng}&dest_lat=${destLat}&dest_lng=${destLng}&radius_meters=${radius}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }
    const data = await response.json();
    return data.direct_routes || [];
  } catch (error) {
    console.error('Error fetching direct routes from backend:', error);
    return [];
  }
}

export async function fetchRouteStops(routeId) {
  try {
    const response = await fetch(`${API_BASE}/routes/${routeId}/stops`);
    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }
    const data = await response.json();
    const stopsList = data.stops || data || [];
    
    return stopsList.map(stop => [
      parseFloat(stop.latitude || stop.lat),
      parseFloat(stop.longitude || stop.lng)
    ]);
  } catch (error) {
    console.error(`Error fetching stops for route ${routeId}:`, error);
    return [];
  }
}

export async function fetchRouteGeometry(routeId, boardOrder, alightOrder) {
  try {
    const q = (boardOrder != null && alightOrder != null) 
      ? `?board_order=${boardOrder}&alight_order=${alightOrder}` 
      : '';
    const res = await fetch(`${API_BASE}/routes/${routeId}/geometry${q}`);
    
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    return data.coords; 
  } catch (e) {
    console.warn('No geometry, falling back to stops:', e);
    return null;
  }
}

export async function fetchTransferRoutes(startLat, startLng, destLat, destLng, radius = 700) {
  try {
    const url = `${API_BASE}/routes/transfer?start_lat=${startLat}&start_lng=${startLng}&dest_lat=${destLat}&dest_lng=${destLng}&radius_meters=${radius}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Server returned status ${res.status}`);
    const data = await res.json();
    return data.itineraries || [];
  } catch (error) {
    console.error('Error fetching transfer routes from backend:', error);
    return [];
  }
}

export async function fetchPlan(startLat, startLng, destLat, destLng, maxTransfers = 3) {
  try {
    const url = `${API_BASE}/routes/plan?start_lat=${startLat}&start_lng=${startLng}&dest_lat=${destLat}&dest_lng=${destLng}&max_transfers=${maxTransfers}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Server returned status ${res.status}`);
    const data = await res.json();
    return { itineraries: data.itineraries || [], fallback: data.fallback || null };
  } catch (error) {
    console.error('Error fetching trip plan from backend:', error);
    return { itineraries: [], fallback: null };
  }
}

export async function fetchTerminals() {
  try {
    const res = await fetch(`${API_BASE}/terminals`);
    if (!res.ok) throw new Error(`Server returned status ${res.status}`);
    const data = await res.json();
    return (data.terminals || []).map((t) => ({
      id: t.terminal_id,
      name: t.name,
      area: t.area,
      lat: t.lat,
      lng: t.lng,
      codes: (t.routes || []).map((r) => r.route_id),
      termini: (t.routes || []).filter((r) => r.terminus).map((r) => r.route_id),
    }));
  } catch (error) {
    console.error('Error fetching terminals from backend:', error);
    return [];
  }

}

export async function fetchRoutesNearPin(lat, lng, radius = 500) {
  try {
    const res = await fetch(`${API_BASE}/routes/nearby?lat=${lat}&lng=${lng}&radius_meters=${radius}`);
    if (!res.ok) throw new Error(`Server returned status ${res.status}`);
    const data = await res.json();
    return data.routes || [];
  } catch (error) {
    console.error('Error fetching routes near pin:', error);
    return [];
  }
}