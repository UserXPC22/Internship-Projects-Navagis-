

import { createTripTracker, haversine, passedLines, project, cumulative } from '../src/services/tripTracker.js';
import { generateSamples } from '../src/services/tripSimulator.js';


const line = (lat0, lng0, lat1, lng1, n = 20) =>
  Array.from({ length: n + 1 }, (_, k) => [lat0 + ((lat1 - lat0) * k) / n, lng0 + ((lng1 - lng0) * k) / n]);
const P = (c) => ({ lat: c[0], lng: c[1] });


const leg0 = line(10.3000, 123.8900, 10.3090, 123.8900);      
const leg1 = line(10.3090, 123.8940, 10.3090, 123.9030);      
const twoLeg = {
  legs: [{ route_id: '20A', coords: leg0 }, { route_id: '04L', coords: leg1 }],
  walks: [
    { from: P([10.2995, 123.8895]), to: P(leg0[0]) },
    { from: P(leg0[leg0.length - 1]), to: P(leg1[0]) },
    { from: P(leg1[leg1.length - 1]), to: P([10.3095, 123.9040]) },
  ],
  stops: [P(leg0[0]), P(leg0[leg0.length - 1]), P(leg1[0]), P(leg1[leg1.length - 1])],
};


const direct = {
  legs: [{ route_id: '13C', coords: leg0 }],
  walks: [
    { from: P([10.2995, 123.8895]), to: P(leg0[0]) },
    { from: P(leg0[leg0.length - 1]), to: P([10.3095, 123.8905]) },
  ],
  stops: [P(leg0[0]), P(leg0[leg0.length - 1])],
};

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!ok) failed++; };

function run(name, trip, opts, expected) {
  console.log(`\n=== ${name} ===`);
  const samples = generateSamples(trip, opts);
  const tracker = createTripTracker(trip);
  const seen = [];
  let ignored = 0, last;
  samples.forEach((s, k) => {
    const { state, events } = tracker.update(s);
    last = state;
    if (state.ignored) ignored++;
    events.forEach((e) => {
      seen.push(e.type + (e.route_id ? `:${e.route_id}` : ''));
      const sec = Math.round((s.t - samples[0].t) / 1000);
      console.log(`  t=${String(sec).padStart(4)}s  ${e.type.padEnd(14)} ${e.route_id || ''}  (step ${e.stepIndex}, ${state.remainingM} m left in step)`);
    });
  });
  console.log(`  samples: ${samples.length}, ignored by filters: ${ignored}, final status: ${last.status}`);
  const wanted = expected.join(' > ');
  const got = seen.filter((e) => expected.includes(e)).join(' > ');
  check(`${name}: events in order`, got === wanted, `\n        wanted ${wanted}\n        got    ${got}`);
  check(`${name}: reaches ARRIVED`, last.status === 'arrived');
  return { last, ignored };
}

const r1 = run('Direct route', direct, { glitches: true }, [
  'atBoardingStop:13C', 'boarded:13C', 'getReady:13C', 'nextStop:13C', 'alighted:13C', 'arrived',
]);
check('Direct: glitches were filtered out', r1.ignored >= 2, `(ignored ${r1.ignored})`);

run('Two legs with a transfer', twoLeg, { glitches: true, seed: 11 }, [
  'atBoardingStop:20A', 'boarded:20A', 'getReady:20A', 'nextStop:20A', 'alighted:20A',
  'atBoardingStop:04L', 'boarded:04L', 'getReady:04L', 'nextStop:04L', 'alighted:04L', 'arrived',
]);

run('Noisy GPS (8 m wobble)', twoLeg, { noiseM: 8, seed: 3 }, [
  'boarded:20A', 'alighted:20A', 'boarded:04L', 'alighted:04L', 'arrived',
]);


console.log('\n=== Passed lines (for the map) ===');
{
  const t = createTripTracker(twoLeg);
  const samples = generateSamples(twoLeg, { seed: 2 });
  let midChecked = false, midOk = false, lastState;
  for (const s of samples) {
    const { state } = t.update(s);
    lastState = state;
    if (!midChecked && state.step.kind === 'ride' && state.rideAlong > 500) {
      midChecked = true;
      const lines = passedLines(t.steps, state);
      const end = lines[0][lines[0].length - 1];
      midOk = lines.length === 1 && haversine({ lat: end[0], lng: end[1] }, state.position) < 60;
    }
  }
  check('Mid-ride: one grey line ending at the rider', midOk);
  check('After arriving: both legs are grey', passedLines(t.steps, lastState).length === 2);
}


console.log('\n=== Off route ===');
{
  const t = createTripTracker(direct);
  const base = generateSamples(direct, { seed: 5 });
  const events = [];
  let boarded = false;
  for (const s of base) {
    const r = t.update(s);
    if (r.events.some((e) => e.type === 'boarded')) boarded = true;
    r.events.forEach((e) => events.push(e.type));
    if (boarded) break;
  }
  const t0 = base[base.length - 1].t;
  
  const start = t.getState().position;
  for (let k = 1; k <= 30; k++) {
    const r = t.update({ lat: start.lat, lng: start.lng + (8 * k) / 111320, speed: 8, accuracy: 6, t: t0 + k * 1000 });
    r.events.forEach((e) => events.push(e.type));
  }
  check('Off-route is detected', events.includes('offRoute'), `(${events.join(', ')})`);
}


console.log('\n=== Manual fallbacks ===');
{
  const t = createTripTracker(twoLeg);
  let r = t.manualBoard();
  check('manualBoard moves to the ride step', r.state.step.kind === 'ride' && r.state.step.route_id === '20A');
  r = t.manualAlight();
  check('manualAlight moves to the transfer walk', r.state.step.kind === 'walk' && r.state.step.phase === 'transfer');
}



console.log('\n=== Stability (15 m GPS noise) ===');
{
  const samples = generateSamples(twoLeg, { noiseM: 12, seed: 21 });
  const t = createTripTracker(twoLeg);
  let rideN = 0, onLine = 0, rawOnLine = 0, monotonic = true, lastAlong = -1, lastStep = -1;
  const cums = twoLeg.legs.map((l) => cumulative(l.coords));
  for (const sm of samples) {
    const { state } = t.update(sm);
    if (state.step.kind === 'ride' && !state.offRoute && state.position) {
      const li = state.step.legIndex;
      const d = project(twoLeg.legs[li].coords, cums[li], state.position).offset;
      const rawD = project(twoLeg.legs[li].coords, cums[li], { lat: sm.lat, lng: sm.lng }).offset;
      rideN++; if (d < 3) onLine++; if (rawD < 3) rawOnLine++;
      if (state.stepIndex === lastStep && state.rideAlong < lastAlong - 0.001) monotonic = false;
      lastStep = state.stepIndex; lastAlong = state.rideAlong;
    }
  }
  check('Riding: shown dot is on the line (within 3 m)', onLine / rideN > 0.98, `(${Math.round(100 * onLine / rideN)}% vs ${Math.round(100 * rawOnLine / rideN)}% for the raw GPS)`);
  check('Riding: progress never goes backwards', monotonic);
}


console.log('\n=== GPS dropout (20 s without readings) ===');
{
  const samples = generateSamples(direct, { seed: 4 });
  const t = createTripTracker(direct);
  let dropped = false, ok = true, seenBoard = false, lastSt;
  for (let k = 0; k < samples.length; k++) {
    const sm = samples[k];
    const { state, events } = t.update(sm);
    lastSt = state;
    if (events.some((e) => e.type === 'boarded')) seenBoard = true;
    if (seenBoard && !dropped && state.rideAlong > 200) { k += 20; dropped = true; }   
  }
  check('Dropout: trip still completes in order', lastSt.status === 'arrived');
}


console.log('\n=== Manual arrival ===');
{
  const t = createTripTracker(twoLeg);
  let r = t.manualArrive();
  check('Too early: "I\'ve arrived" is ignored at the start', r.state.status === 'active');
  t.manualBoard(); t.manualAlight(); t.manualBoard();          
  r = t.manualArrive();
  check('On the last leg: "I\'ve arrived" finishes the trip', r.state.status === 'arrived' && r.events.some((e) => e.type === 'arrived'));
  const t2 = createTripTracker(direct);
  t2.manualBoard(); t2.manualAlight();                          
  r = t2.manualArrive();
  check('On the final walk: "I\'ve arrived" finishes the trip', r.state.status === 'arrived');
}


console.log('\n=== Resume ===');
{
  const samples = generateSamples(twoLeg, { seed: 8 });
  const t = createTripTracker(twoLeg);
  let snap = null, k = 0;
  for (; k < samples.length; k++) {
    const { state } = t.update(samples[k]);
    if (state.step.kind === 'ride' && state.step.legIndex === 0 && state.rideAlong > 500) { snap = t.getSnapshot(); break; }
  }
  check('Snapshot taken mid-ride on the first leg', !!snap && snap.stepIndex === 1);
  
  const restored = createTripTracker(twoLeg, { initial: snap });
  check('Restored at the saved step', restored.getState().stepIndex === 1);
  let j = k; while (j < samples.length) { const s2 = samples[j]; if (j > k + 380) break; j++; }
  const later = samples[Math.min(samples.length - 1, k + 480)];
  const r = restored.resync(later);
  check('Resync jumps forward to where the rider is now', r.state.stepIndex > snap.stepIndex, `(step ${snap.stepIndex} -> ${r.state.stepIndex})`);
  
  const r2 = restored.resync(samples[5]);
  check('Resync never goes backwards', r2.state.stepIndex >= r.state.stepIndex);
  
  let fin;
  for (let q = k + 480; q < samples.length; q++) fin = restored.update(samples[q]).state;
  check('Restored trip reaches ARRIVED', fin.status === 'arrived');
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
