export const DEFAULT_PREFERENCES = {
  alertsEnabled: true, alertSound: false, alertDistance: 500,
  showTraffic: false, showLandmarks: false, autoFollow: true, passengerType: 'regular',
};

export function normalizePreferences(value) {
  const source = value && typeof value === 'object' ? value : {};
  const result = { ...DEFAULT_PREFERENCES };
  for (const key of ['alertsEnabled', 'alertSound', 'showTraffic', 'showLandmarks', 'autoFollow']) {
    if (typeof source[key] === 'boolean') result[key] = source[key];
  }
  if ([300, 500, 1000].includes(source.alertDistance)) result.alertDistance = source.alertDistance;
  if (['regular', 'student', 'senior', 'pwd'].includes(source.passengerType)) result.passengerType = source.passengerType;
  return result;
}

export function allowsTripAlert(type, preferences) {
  return !['getReady', 'nextStop'].includes(type) || preferences.alertsEnabled;
}

