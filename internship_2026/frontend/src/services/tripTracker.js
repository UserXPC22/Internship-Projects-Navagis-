const R = 6371000;
const toRad = (d) => (d * Math.PI) / 180;

export const RIDE_MIN_PER_KM = 5;

export const DEFAULTS = {
  maxAccuracy: 50,       // ignore GPS readings worse than this (metres)
  maxJumpSpeed: 40,      // ignore readings that imply faster than this (m/s, about 144 km/h)...
  maxJumpMin: 150,       // ...but only if they are also this far from the last reading (metres)
  boardSpeed: 3.5,       // faster than this (m/s, about 12.6 km/h) = on a vehicle, not walking
  boardStreak: 3,        // this many fast readings in a row...
  boardOffset: 40,       // ...while within this distance of the jeepney's line (metres)
  boardMinTravel: 15,    // ...and having moved this far along it (metres)
  walkSpeedMax: 2.0,     // slower than this (m/s) = walking or stopped
  alightRadius: 80,      // within this of the drop-off stop (metres)...
  alightStreak: 2,       // ...and slow for this many readings = got off
  earlyAlightOffset: 60, // far from the line and walking after riding a while = got off early
  earlyAlightStreak: 5,
  arriveRadius: 30,      // within this of the destination = arrived (metres)
  atStopRadius: 25,      // within this of the boarding stop = "wait here" (metres)
  offRouteM: 80,         // further than this from the jeepney's line (metres)...
  offRouteStreak: 4,     // ...for this many readings = off route
  getReadyM: 400,        // "get ready to get off" this far from the drop-off
  nextStopM: 120,        // "next stop" this far from the drop-off
  snapGateMin: 40,       // a reading this close to the route line (or 2x its accuracy) is snapped onto it (metres)
  walkMps: 80 / 60,      // 80 m per minute, same as the app's walking estimate
  rideFallbackMps: 1000 / (RIDE_MIN_PER_KM * 60),
};

// ---------- geometry ----------

const pt = (c) => (Array.isArray(c) ? { lat: c[0], lng: c[1] } : c);

export function haversine(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

// Running distance
export function cumulative(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1] + haversine(pt(coords[i - 1]), pt(coords[i])));
  }
  return cum;
}

// Closest point on a line
export function project(coords, cum, p) {
  let best = { offset: Infinity, along: 0, seg: 0 };
  const kx = 111320 * Math.cos(toRad(p.lat));
  const ky = 110540;
  for (let i = 0; i < coords.length - 1; i++) {
    const ax = (coords[i][1] - p.lng) * kx, ay = (coords[i][0] - p.lat) * ky;
    const bx = (coords[i + 1][1] - p.lng) * kx, by = (coords[i + 1][0] - p.lat) * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    const offset = Math.hypot(ax + t * dx, ay + t * dy);
    if (offset < best.offset) best = { offset, along: cum[i] + t * (cum[i + 1] - cum[i]), seg: i };
  }
  return best;
}


export function pointAt(coords, cum, d) {
  const total = cum[cum.length - 1];
  const dd = Math.max(0, Math.min(total, d));
  let i = 1;
  while (i < cum.length - 1 && cum[i] < dd) i++;
  const span = cum[i] - cum[i - 1] || 1;
  const t = Math.max(0, Math.min(1, (dd - cum[i - 1]) / span));
  return {
    lat: coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t,
    lng: coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t,
  };
}


function bearing(a, b) {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

export function splitLine(coords, along) {
  const cum = cumulative(coords);
  const total = cum[cum.length - 1];
  if (along <= 0) return { passed: [], remaining: coords.slice() };
  if (along >= total) return { passed: coords.slice(), remaining: [] };
  const cut = pointAt(coords, cum, along);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < along) i++;
  const mid = [cut.lat, cut.lng];
  return {
    passed: [...coords.slice(0, i), mid],
    remaining: [mid, ...coords.slice(i)],
  };
}

// ---------- turn a planned trip into steps ----------

function makeWalk(walk, path, phase, index, nextRoute) {
  const from = pt(walk?.from) || { lat: 0, lng: 0 };
  const to = pt(walk?.to) || from;
  const coords = path && path.length > 1 ? path : [[from.lat, from.lng], [to.lat, to.lng]];
  const cum = cumulative(coords);
  const label = phase === 'toBoard' ? `Walk to the ${nextRoute} stop`
    : phase === 'transfer' ? `Walk to transfer to ${nextRoute}`
    : 'Walk to your destination';
  return { kind: 'walk', phase, index, label, coords, cum, length: Math.max(1, cum[cum.length - 1]), to };
}

function makeRide(leg, board, alight, legIndex) {
  const coords = leg.coords;
  const cum = cumulative(coords);
  const last = coords[coords.length - 1];
  return {
    kind: 'ride', legIndex, route_id: leg.route_id, label: `Ride ${leg.route_id}`,
    coords, cum, length: Math.max(1, cum[cum.length - 1]),
    board: pt(board) || pt(coords[0]), alight: pt(alight) || pt(last),
  };
}


export function buildSteps(trip, walkPaths = []) {
  const steps = [];
  const stops = trip.stops || [];
  trip.legs.forEach((leg, i) => {
    steps.push(makeWalk(trip.walks[i], walkPaths[i], i === 0 ? 'toBoard' : 'transfer', i, leg.route_id));
    steps.push(makeRide(leg, stops[2 * i], stops[2 * i + 1], i));
  });
  const n = trip.legs.length;
  steps.push(makeWalk(trip.walks[n], walkPaths[n], 'toDest', n));
  return steps;
}

// ---------- the tracker ----------


export function createTripTracker(trip, { walkPaths = [], options = {}, initial = null } = {}) {
  const o = { ...DEFAULTS, ...options };
  const steps = buildSteps(trip, walkPaths);

  let i = 0;
  let done = false;
  let last = null;            // last accepted sample
  const recent = [];          // recent moving speeds, for ETA
  let progress = 0;           // metres travelled along the current ride (filtered, never goes backwards)
  let vAlong = 0;             // speed along the route (m/s), used to predict where the rider is
  let lastRideT = null;       // time of the previous ride reading (ms)
  let disp = null;            // smoothed position while walking
  let display = null;         // position shown on the map (snapped to the route line while riding)
  let headingOut = null;      // direction of travel shown on the map arrow
  let curRemaining = steps[0].length;
  let boardStreak = { count: 0, startAlong: 0 };
  let alightStreak = 0, earlyStreak = 0, offStreak = 0;
  let offRoute = false, atBoardingStop = false, getReady = false;
  let firedGetReady = false, firedNextStop = false, firedAtStop = false;

  if (initial) {
    i = Math.max(0, Math.min(steps.length - 1, initial.stepIndex || 0));
    progress = steps[i].kind === 'ride' ? Math.max(0, Math.min(steps[i].length, initial.progress || 0)) : 0;
    curRemaining = steps[i].kind === 'ride' ? steps[i].length - progress : steps[i].length;
  }

  const resetStepFlags = () => {
    boardStreak = { count: 0, startAlong: 0 };
    alightStreak = 0; earlyStreak = 0; offStreak = 0;
    offRoute = false; atBoardingStop = false; getReady = false;
    firedGetReady = false; firedNextStop = false; firedAtStop = false;
    disp = null; display = null; headingOut = null; lastRideT = null;
  };

  const rideMps = () => {
    if (recent.length < 3) return o.rideFallbackMps;
    const s = recent.slice().sort((a, b) => a - b)[Math.floor(recent.length / 2)];
    return Math.max(2, Math.min(12, s));
  };

  const stepEta = (s, remaining) => (s.kind === 'walk' ? remaining / o.walkMps : remaining / rideMps());

  function board(along, events) {
    const ride = steps[i + 1];
    i += 1;
    resetStepFlags();
    progress = along;
    vAlong = last ? last.speed : 0;
    lastRideT = last ? last.t : null;
    curRemaining = Math.max(0, ride.length - progress);
    events.push({ type: 'boarded', stepIndex: i, legIndex: ride.legIndex, route_id: ride.route_id });
  }

  function alight(events, early = false) {
    const ride = steps[i];
    i += 1;
    curRemaining = steps[i].length;
    resetStepFlags();
    events.push({ type: 'alighted', stepIndex: i, legIndex: ride.legIndex, route_id: ride.route_id, early });
  }

  function finish(events) {
    done = true;
    curRemaining = 0;
    events.push({ type: 'arrived', stepIndex: i });
  }

  function snapshot(events, extra = {}) {
    const step = steps[Math.min(i, steps.length - 1)];
    let totalRemaining = curRemaining;
    let totalEta = done ? 0 : stepEta(step, curRemaining);
    if (!done) {
      for (let k = i + 1; k < steps.length; k++) {
        totalRemaining += steps[k].length;
        totalEta += stepEta(steps[k], steps[k].length);
      }
    } else {
      totalRemaining = 0;
    }
    const totalLength = steps.reduce((s, x) => s + x.length, 0);
    return {
      state: {
        status: done ? 'arrived' : 'active',
        stepIndex: i,
        stepCount: steps.length,
        step: { kind: step.kind, phase: step.phase, label: step.label, route_id: step.route_id, legIndex: step.legIndex },
        remainingM: Math.round(curRemaining),
        etaSec: Math.round(done ? 0 : stepEta(step, curRemaining)),
        totalRemainingM: Math.round(totalRemaining),
        totalEtaSec: Math.round(totalEta),
        fractionDone: done ? 1 : Math.max(0, Math.min(1, 1 - totalRemaining / totalLength)),
        rideAlong: step.kind === 'ride' ? progress : null, 
        offRoute,
        atBoardingStop,
        getReady,
        position: display || (last ? last.p : null),   
        rawPosition: last ? last.p : null,
        heading: headingOut,
        speed: last ? last.speed : 0,
        ...extra,
      },
      events,
    };
  }

  function update(sample) {
    const events = [];
    if (done) return snapshot(events);

    if (sample.accuracy != null && sample.accuracy > o.maxAccuracy) {
      return snapshot(events, { ignored: 'accuracy' });
    }
    const p = { lat: sample.lat, lng: sample.lng };
    const t = sample.t ?? Date.now();

    let speed = sample.speed;
    if (last) {
      const dt = (t - last.t) / 1000;
      const d = haversine(last.p, p);
      const implied = dt > 0 ? d / dt : 0;
      if (dt > 0 && implied > o.maxJumpSpeed && d > o.maxJumpMin) return snapshot(events, { ignored: 'jump' });
      if (speed == null || !(speed >= 0)) speed = dt >= 0.5 ? implied : last.speed;
    }
    speed = speed ?? 0;
    last = { p, t, speed };
    if (speed > 1) { recent.push(speed); if (recent.length > 8) recent.shift(); }

    const step = steps[i];

    if (step.kind === 'walk') {
      
      const acc = sample.accuracy ?? 20;
      const a = acc <= 15 ? 0.7 : acc <= 30 ? 0.5 : 0.3;
      disp = disp ? { lat: disp.lat + a * (p.lat - disp.lat), lng: disp.lng + a * (p.lng - disp.lng) } : p;
      display = disp;
      headingOut = null;
      const proj = project(step.coords, step.cum, p);
      const distTo = haversine(p, step.to);
      curRemaining = proj.offset < 60 ? Math.max(0, step.length - proj.along) : distTo * 1.25;

      if (step.phase === 'toDest') {
        if (distTo <= o.arriveRadius) finish(events);
      } else {
        atBoardingStop = distTo <= o.atStopRadius;
        if (atBoardingStop && !firedAtStop) {
          firedAtStop = true;
          events.push({ type: 'atBoardingStop', stepIndex: i, route_id: steps[i + 1].route_id });
        }
        
        const ride = steps[i + 1];
        const rp = project(ride.coords, ride.cum, p);
        if (speed >= o.boardSpeed && rp.offset <= o.boardOffset) {
          if (boardStreak.count === 0) boardStreak.startAlong = rp.along;
          boardStreak.count += 1;
          if (boardStreak.count >= o.boardStreak && rp.along - boardStreak.startAlong >= o.boardMinTravel) {
            board(rp.along, events);
          }
        } else {
          boardStreak.count = 0;
        }
      }
    } else {
      const proj = project(step.coords, step.cum, p);

     
      const acc = sample.accuracy ?? 15;
      const gate = Math.min(100, Math.max(o.snapGateMin, acc * 2));
      const rawDt = lastRideT == null ? 0 : (t - lastRideT) / 1000;
      const dt = Math.max(0, Math.min(5, rawDt));
      lastRideT = t;
      const deviceSpeed = sample.speed != null && sample.speed >= 0 ? sample.speed : null;
      const useSpeed = deviceSpeed != null ? deviceSpeed : vAlong;
      const onLine = proj.offset <= gate;
      let along = progress;
      if (offRoute) {
        along = progress;                               
      } else if (rawDt > 5 && onLine) {
        along = proj.along;                             
      } else if (speed >= 1 || dt === 0) {
        const pred = progress + useSpeed * dt;
        if (onLine) {
          const jump = Math.max(60, useSpeed * Math.max(dt, 1) * 3 + 40);
          along = Math.abs(proj.along - pred) <= jump ? pred + 0.5 * (proj.along - pred) : pred;
        } else {
          along = pred;                                 
        }
      } else if (onLine && proj.along - progress > 40) {
        along = proj.along;                            
      }
      along = Math.min(step.length, Math.max(progress, along));   
      if (dt > 0.2) vAlong = Math.max(0, Math.min(25, 0.7 * vAlong + 0.3 * (deviceSpeed != null ? deviceSpeed : (along - progress) / dt)));
      progress = along;
      curRemaining = Math.max(0, step.length - progress);

      
      if (!offRoute) {
        display = pointAt(step.coords, step.cum, progress);
        headingOut = bearing(pointAt(step.coords, step.cum, Math.max(0, progress - 8)), pointAt(step.coords, step.cum, Math.min(step.length, progress + 8)));
      } else {
        display = p;
        headingOut = null;
      }

    
      if (proj.offset > o.offRouteM) {
        offStreak += 1;
        if (offStreak >= o.offRouteStreak && !offRoute) {
          offRoute = true;
          events.push({ type: 'offRoute', stepIndex: i, route_id: step.route_id });
        }
      } else {
        if (offRoute) events.push({ type: 'backOnRoute', stepIndex: i, route_id: step.route_id });
        offRoute = false; offStreak = 0;
      }

      
      if (!firedGetReady && curRemaining <= o.getReadyM) {
        firedGetReady = true; getReady = true;
        events.push({ type: 'getReady', stepIndex: i, route_id: step.route_id, remainingM: Math.round(curRemaining) });
      }
      if (!firedNextStop && curRemaining <= o.nextStopM) {
        firedNextStop = true;
        events.push({ type: 'nextStop', stepIndex: i, route_id: step.route_id, remainingM: Math.round(curRemaining) });
      }

      
      const slow = speed <= o.walkSpeedMax;
      const distToAlight = haversine(p, step.alight);
      alightStreak = distToAlight <= o.alightRadius && slow ? alightStreak + 1 : 0;
      if (alightStreak >= o.alightStreak) {
        alight(events);
      } else {
        
        earlyStreak = proj.offset > o.earlyAlightOffset && slow && progress >= 0.3 * step.length ? earlyStreak + 1 : 0;
        if (earlyStreak >= o.earlyAlightStreak) alight(events, true);
      }
    }

    return snapshot(events);
  }

  
  function manualBoard() {
    const events = [];
    if (!done && steps[i].kind === 'walk' && steps[i].phase !== 'toDest') {
      const ride = steps[i + 1];
      const along = last ? project(ride.coords, ride.cum, last.p).along : 0;
      board(along, events);
    }
    return snapshot(events);
  }

  function manualAlight() {
    const events = [];
    if (!done && steps[i].kind === 'ride') alight(events, true);
    return snapshot(events);
  }

  function manualArrive() {
    const events = [];
    if (!done && i >= steps.length - 2) {
      i = steps.length - 1;
      finish(events);
    }
    return snapshot(events);
  }

  function resync(sample) {
    const events = [];
    if (done) return snapshot(events);
    const p = { lat: sample.lat, lng: sample.lng };
    let best = null;
    for (let k = i; k < steps.length; k++) {
      const pr = project(steps[k].coords, steps[k].cum, p);
      if (pr.offset <= 60 && (!best || pr.offset < best.off - 5)) best = { k, off: pr.offset, along: pr.along };
    }
    if (best) {
      if (best.k > i) { i = best.k; resetStepFlags(); }
      if (steps[i].kind === 'ride') { progress = Math.max(progress, best.along); curRemaining = Math.max(0, steps[i].length - progress); }
      events.push({ type: 'resumed', stepIndex: i });
    }
    return snapshot(events);
  }

  const getSnapshot = () => ({ stepIndex: i, progress, done });

  return { steps, update, manualBoard, manualAlight, manualArrive, resync, getSnapshot, getState: () => snapshot([]).state };
}

export function passedLines(steps, state) {
  const lines = [];
  steps.forEach((s, k) => {
    if (s.kind !== 'ride') return;
    if (k < state.stepIndex) {
      lines.push(s.coords);
    } else if (k === state.stepIndex && state.rideAlong > 0) {
      const { passed } = splitLine(s.coords, state.rideAlong);
      if (passed.length > 1) lines.push(passed);
    }
  });
  return lines;
}