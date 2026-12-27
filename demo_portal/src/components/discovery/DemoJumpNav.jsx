import React, { useEffect, useState } from 'react';

export default function DemoJumpNav({ demos, startIndex = 0 }) {
  const [activeId, setActiveId] = useState(String(demos[0]?.id));


  useEffect(() => {
    setActiveId(String(demos[0]?.id));

    const rows = demos
      .map((d) => document.getElementById(`demo-${d.id}`))
      .filter(Boolean);
    if (!rows.length || !('IntersectionObserver' in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.dataset.demoId);
        });
      },
      { rootMargin: '-40% 0px -50% 0px' }
    );

    rows.forEach((r) => io.observe(r));
    return () => io.disconnect();
  }, [demos]);

  const handleJump = (id) => {
    const el = document.getElementById(`demo-${id}`);
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <nav className="demo-jump" aria-label="Jump to a demo">
      <span className="demo-jump-label">Jump to demo</span>
      <ul className="demo-jump-list">
        {demos.map((demo, i) => {
          const active = String(demo.id) === activeId;
          return (
            <li key={demo.id}>
              <button
                type="button"
                className={`demo-jump-btn ${active ? 'is-active' : ''}`}
                onClick={() => handleJump(demo.id)}
                aria-label={`Jump to demo ${startIndex + i + 1}: ${demo.name}`}
                aria-current={active ? 'true' : undefined}
              >
                {startIndex + i + 1}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}