export const LANDMARKS = [
  { name: 'USC Talamban Campus', zone: 'Talamban', lat: 10.3542, lng: 123.9123 },
  { name: 'Cebu IT Park Terminal', zone: 'Lahug', lat: 10.3292, lng: 123.9063 },
  { name: 'Ayala Center Cebu Terminal', zone: 'Cebu Business Park', lat: 10.3181, lng: 123.9050 },
  { name: 'Colon Street (Metro Colon)', zone: 'Downtown', lat: 10.2965, lng: 123.8988 },
  { name: 'SM City Cebu Terminal', zone: 'North Reclamation', lat: 10.3117, lng: 123.9180 },
  { name: 'Pit-os Terminal', zone: 'Pit-os', lat: 10.3712, lng: 123.9285 },
];

export const SAVED = ['Pit-os Terminal', 'USC Talamban Campus', 'Cebu IT Park Terminal'];

const rad = (d) => (d * Math.PI) / 180;
export const km = (a, b) => {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
export const nearest = (c, n) =>
  LANDMARKS.map((l) => ({ ...l, km: km(c, l) })).sort((a, b) => a.km - b.km).slice(0, n);