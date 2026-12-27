import { buildSteps, pointAt } from './tripTracker.js';


function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


export function generateSamples(trip, opts = {}) {
  const {
    walkPaths = [], walkMps = 1.33, rideMps = 7, dwellSec = 6, noiseM = 3,
    hz = 1, seed = 7, glitches = false, startT = 1_700_000_000_000,
  } = opts;
  const rand = rng(seed);
  const gauss = () => (rand() + rand() + rand() - 1.5) * 2; 
  const dt = 1 / hz;
  const steps = buildSteps(trip, walkPaths);
  const out = [];
  let t = startT;

  const push = (p, speed, accuracy) => {
    out.push({
      lat: p.lat + (gauss() * noiseM) / 110540,
      lng: p.lng + (gauss() * noiseM) / 111320,
      speed: Math.max(0, speed + gauss() * 0.15),
      accuracy: accuracy ?? 4 + rand() * 8,
      t,
    });
    t += dt * 1000;
  };

  const dwell = (p, seconds) => { for (let k = 0; k < seconds * hz; k++) push(p, 0); };

  steps.forEach((step, si) => {
    const isRide = step.kind === 'ride';
    const cruise = isRide ? rideMps : walkMps;
    let s = 0;
    if (isRide) dwell(pointAt(step.coords, step.cum, 0), dwellSec); 
    while (s < step.length) {
      
      const frac = s / step.length;
      const speed = isRide && frac > 0.4 && frac < 0.55 ? 1.8 : cruise;
      push(pointAt(step.coords, step.cum, s), speed);
      s += speed * dt;
    }
    push(pointAt(step.coords, step.cum, step.length), 0);
    if (isRide && si < steps.length - 1) dwell(pointAt(step.coords, step.cum, step.length), dwellSec); 
  });

  if (glitches) {
    
    const a = Math.floor(out.length * 0.25);
    const b = Math.floor(out.length * 0.6);
    out[a] = { ...out[a], accuracy: 140 };
    out[b] = { ...out[b], lat: out[b].lat + 0.05, lng: out[b].lng + 0.05 };
  }
  return out;
}



export function startSimulator(trip, onSample, opts = {}) {
  const { speedUp = 10, ...rest } = opts;
  const samples = generateSamples(trip, rest);
  const hz = rest.hz ?? 1;
  let k = 0;
  const timer = setInterval(() => {
    if (k >= samples.length) { clearInterval(timer); return; }
    onSample(samples[k++]);
  }, 1000 / hz / speedUp);
  return { stop: () => clearInterval(timer), total: samples.length };
}