import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import '../../styles/hero.css';


const VIEW_W = 1440;
const VIEW_H = 400;
const FLIGHT_PATH = 'M 60 250 C 380 20, 980 10, 1340 190';
const SCROLL_RANGE = 0.55; 
const NEXT_BG = '#f8fafc'; 


const PUFFS = [
  [-70, -16, 34],
  [-30, -34, 44],
  [16, -44, 52],
  [64, -28, 42],
  [102, -12, 30],
];


const BACK_CLOUDS = [
  [-20, 270, 1.2], [200, 282, 1.0], [430, 268, 1.3], [670, 284, 1.1],
  [890, 266, 1.25], [1120, 282, 1.05], [1340, 268, 1.3],
];
const FRONT_CLOUDS = [
  [40, 302, 1.1], [255, 320, 1.3], [480, 298, 1.0], [705, 324, 1.35],
  [935, 300, 1.1], [1160, 318, 1.25], [1380, 298, 1.1],
];

function Cloud({ x, y, s, fill }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      {PUFFS.map(([dx, dy, r], i) => (
        <circle key={i} cx={dx} cy={dy} r={r} />
      ))}
      <rect x="-104" y="-12" width="240" height="220" />
    </g>
  );
}


function makeStars(count) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => ({
    top: rand() * 70,
    left: rand() * 100,
    size: 1 + Math.round(rand() * 2),
    delay: rand() * 3,
  }));
}

export default function Hero() {
  const heroRef = useRef(null);
  const pathRef = useRef(null);
  const trailRef = useRef(null);
  const planeRef = useRef(null);
  const lengthRef = useRef(0);
  const stars = useMemo(() => makeStars(48), []);

  
  const render = (p) => {
    const path = pathRef.current;
    const plane = planeRef.current;
    const trail = trailRef.current;
    const len = lengthRef.current;
    if (!path || !plane || !trail || !len) return;

    const l = p * len;
    const pt = path.getPointAtLength(l);
    const a = path.getPointAtLength(Math.min(len, l + 2));
    const b = path.getPointAtLength(Math.max(0, l - 2));
    
    const angle = (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI + 90;

    plane.setAttribute('transform', `translate(${pt.x} ${pt.y}) rotate(${angle})`);
    plane.style.opacity = Math.min(1, p / 0.05, (1 - p) / 0.06);
    trail.style.strokeDashoffset = len - l;
  };

  useLayoutEffect(() => {
    lengthRef.current = pathRef.current.getTotalLength();
    trailRef.current.style.strokeDasharray = lengthRef.current;
    render(0);
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let target = 0;
    let current = 0;
    let raf = 0;

    const readScroll = () => {
      const range = (heroRef.current?.offsetHeight || window.innerHeight) * SCROLL_RANGE;
      target = Math.min(1, Math.max(0, window.scrollY / range));
      if (!raf) raf = requestAnimationFrame(tick);
    };

    
    const tick = () => {
      current = reduce ? target : current + (target - current) * 0.14;
      if (Math.abs(target - current) < 0.0005) current = target;
      render(current);
      raf = current === target ? 0 : requestAnimationFrame(tick);
    };

    readScroll();
    window.addEventListener('scroll', readScroll, { passive: true });
    window.addEventListener('resize', readScroll);
    return () => {
      window.removeEventListener('scroll', readScroll);
      window.removeEventListener('resize', readScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const handleScrollToCategories = () => {
    const el = document.getElementById('categories-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="hero-container" ref={heroRef}>
      {/* Stars */}
      <div className="stars-container" aria-hidden="true">
        {stars.map((s, i) => (
          <span
            key={i}
            className="star"
            style={{
              top: `${s.top}%`,
              left: `${s.left}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Earth, sitting at the back on the right */}
      
        <div className="earth-wrapper" aria-hidden="true">
             <div className="earth-globe" />
        </div>

      {/* Text */}
      <div className="hero-content">
        <h1 className="hero-title">Navagis Demo Portal</h1>
        <p className="hero-subtitle">
          Explore interactive geospatial demos, location intelligence solutions, and client previews.
        </p>
      </div>

      {/* Sky scene: back clouds → plane → front clouds */}
      <svg
        className="sky-scene"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <defs>
          <path id="flight-path" d={FLIGHT_PATH} />
          <mask id="trail-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={VIEW_W} height={VIEW_H}>
            <path
              ref={trailRef}
              d={FLIGHT_PATH}
              fill="none"
              stroke="#fff"
              strokeWidth="8"
              strokeLinecap="round"
            />
          </mask>
        </defs>

        {/* invisible path used only for measuring */}
        <path ref={pathRef} d={FLIGHT_PATH} fill="none" stroke="none" />

        {/* Back clouds (slightly darker = depth) */}
        <g className="clouds-back">
          {BACK_CLOUDS.map(([x, y, s], i) => (
            <Cloud key={i} x={x} y={y} s={s} fill="#cfdae8" />
          ))}
        </g>

        {/* Dashed trail, revealed as the plane moves */}
        <g mask="url(#trail-mask)">
          <use
            href="#flight-path"
            fill="none"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="3"
            strokeDasharray="4 14"
            strokeLinecap="round"
          />
        </g>

        {/* Plane */}
        <g ref={planeRef} style={{ opacity: 0 }}>
          <g transform="scale(2.1) translate(-12 -12)" fill="#ffffff">
            <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
          </g>
        </g>

        {/* Front clouds blend into the category section */}
        <g className="clouds-front">
          {FRONT_CLOUDS.map(([x, y, s], i) => (
            <Cloud key={i} x={x} y={y} s={s} fill={NEXT_BG} />
          ))}
          <rect x="0" y="340" width={VIEW_W} height="70" fill={NEXT_BG} />
        </g>
      </svg>

         

            <button
        type="button"
        className="scroll-cue"
        onClick={handleScrollToCategories}
        aria-label="Scroll down to the categories"
      >
        <span className="scroll-cue-text">Explore the categories</span>
        <span className="scroll-cue-circle" aria-hidden="true">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </button>
   
    </section>
  );
}