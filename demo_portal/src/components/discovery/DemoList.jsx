import React, { useEffect, useRef, useState } from 'react';


const DEFAULT_THUMBNAIL = '/Navagis-Default-Thumbnail.png';


const getHowTo = (demo) => demo?.howto ?? demo?.howTo;

const toSteps = (howTo) => {
  if (!howTo) return [];
  const list = Array.isArray(howTo) ? howTo : String(howTo).split('\n');
  return list.map((step) => String(step).trim()).filter(Boolean);
};

export default function DemoList({ demos }) {
  const listRef = useRef(null);
  const closeBtnRef = useRef(null);
  const triggerRef = useRef(null);
  const [howToDemo, setHowToDemo] = useState(null);

  
  useEffect(() => {
    const rows = listRef.current?.querySelectorAll('.demo-row');
    if (!rows?.length) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      rows.forEach((r) => r.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' }
    );

    rows.forEach((r) => io.observe(r));
    return () => io.disconnect();
  }, [demos]);

  
  useEffect(() => {
    if (!howToDemo) return;

    const onKey = (e) => {
      if (e.key === 'Escape') setHowToDemo(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    closeBtnRef.current?.focus();

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      triggerRef.current?.focus();
    };
  }, [howToDemo]);

  const openHowTo = (demo, e) => {
    triggerRef.current = e.currentTarget;
    setHowToDemo(demo);
  };

  const modalSteps = howToDemo ? toSteps(getHowTo(howToDemo)) : [];

  return (
    <>
      <ul className="demo-list" ref={listRef}>
        {demos.map((demo) => {
          const hasUrl = Boolean(demo.url && demo.url.startsWith('http'));
          const description = demo.description || 'Details for this demo are coming soon.';

          const media = (
            <>
              {/* Placeholder sits behind the image and shows if there is no image or it fails to load */}
              <div className="demo-media-placeholder">
                <span>{demo.name}</span>
              </div>

              <img
                src={String(demo.thumbnail || '').trim() || DEFAULT_THUMBNAIL}
                alt=""
                className="demo-media-img"
                loading="lazy"
                onError={(e) => {
                  const img = e.currentTarget;
                  
                  if (!img.src.endsWith(DEFAULT_THUMBNAIL)) {
                    img.src = DEFAULT_THUMBNAIL;
                  } else {
                    img.style.display = 'none';
                  }
                }}
              />
            </>
          );

          return (
            <li
              key={demo.id}
              id={`demo-${demo.id}`}
              data-demo-id={demo.id}
              className="demo-row"
            >
              {hasUrl ? (
                <a
                  className="demo-media"
                  href={demo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Launch ${demo.name}`}
                >
                  {media}
                </a>
              ) : (
                <div className="demo-media demo-media-static">{media}</div>
              )}

              <div className="demo-info">
                {/* Top row: title + region on the left, how-to "?" on the right */}
                <div className="demo-info-top">
                  <div className="demo-title-group">
                    <h3 className="demo-title">{demo.name}</h3>
                    {demo.region && <span className="demo-region">{demo.region}</span>}
                  </div>

                  <button
                    type="button"
                    className="demo-howto-btn"
                    onClick={(e) => openHowTo(demo, e)}
                    aria-label={`How to use ${demo.name}`}
                    title="How to use this demo"
                  >
                    ?
                  </button>
                </div>

                <p className="demo-desc" title={description}>
                  {description}
                </p>

                {hasUrl ? (
                  <a
                    className="demo-launch"
                    href={demo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Launch demo <span className="demo-launch-arrow" aria-hidden="true">&rarr;</span>
                  </a>
                ) : (
                  <span className="demo-launch demo-launch-disabled">Coming soon</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* HOW-TO MODAL */}
      {howToDemo && (
        <div
          className="howto-overlay"
          onClick={() => setHowToDemo(null)}
        >
          <div
            className="howto-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="howto-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="howto-modal-title" id="howto-modal-title">
              How to use {howToDemo.name}
            </h4>

            {modalSteps.length > 0 ? (
              <ol className="howto-modal-steps">
                {modalSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            ) : (
              <p className="howto-modal-empty">
                Step-by-step instructions for this demo are coming soon.
              </p>
            )}

            <div className="howto-modal-footer">
              <button
                type="button"
                className="howto-modal-close"
                ref={closeBtnRef}
                onClick={() => setHowToDemo(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}