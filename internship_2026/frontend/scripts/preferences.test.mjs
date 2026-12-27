import assert from 'node:assert/strict';
import { DEFAULT_PREFERENCES, normalizePreferences, allowsTripAlert } from '../src/services/preferences.js';
import { createTripTracker } from '../src/services/tripTracker.js';
import { generateSamples } from '../src/services/tripSimulator.js';

assert.deepEqual(normalizePreferences(null), DEFAULT_PREFERENCES);
assert.deepEqual(normalizePreferences({ alertDistance: -1, passengerType: 'bad', autoFollow: 'false' }), DEFAULT_PREFERENCES);
const saved = normalizePreferences({ showTraffic: true, passengerType: 'pwd', alertDistance: 1000, autoFollow: false });
assert.deepEqual(normalizePreferences(JSON.parse(JSON.stringify(saved))), saved);
assert.equal(allowsTripAlert('getReady', { alertsEnabled: false }), false);
assert.equal(allowsTripAlert('nextStop', { alertsEnabled: false }), false);
assert.equal(allowsTripAlert('arrived', { alertsEnabled: false }), true);
assert.equal(allowsTripAlert('getReady', { alertsEnabled: true }), true);
const coords = Array.from({ length: 41 }, (_, index) => [10.3 + index * 0.0005, 123.89]);
const point = (coordinate) => ({ lat: coordinate[0], lng: coordinate[1] });
const trip = {
  legs: [{ route_id: 'TEST', coords }],
  walks: [{ from: point([10.2995, 123.89]), to: point(coords[0]) },
    { from: point(coords.at(-1)), to: point([10.3205, 123.89]) }],
  stops: [point(coords[0]), point(coords.at(-1))],
};
for (const distance of [300, 500, 1000]) {
  const tracker = createTripTracker(trip, { options: { getReadyM: distance } });
  const reminders = [];
  for (const sample of generateSamples(trip, { seed: 2 })) {
    const { events } = tracker.update(sample);
    reminders.push(...events.filter((event) => event.type === 'getReady'));
  }
  assert.equal(reminders.length, 1);
  assert.ok(reminders[0].remainingM <= distance);
  assert.ok(reminders[0].remainingM > distance - 80);
}
console.log('PASS: preference validation, persistence round-trip, alert gating, and all three simulated drop-off thresholds.');
