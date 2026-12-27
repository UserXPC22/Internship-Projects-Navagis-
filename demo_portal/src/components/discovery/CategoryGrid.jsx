import React, { useEffect, useRef } from 'react';
import '../../styles/category.css';

function CategoryCard({ category, index, onSelect }) {
  return (
    <button
      type="button"
      className="cat-card"
      style={{ '--stagger': `${(index % 3) * 110}ms` }}
      onClick={() => onSelect(category.name)}
      aria-label={`See live demos in ${category.name}`}
    >
      <span className="cat-card-media">
        <img
          src={category.image}
          alt=""
          className="cat-card-img"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
        <span className="cat-card-shade" />
        <span className="cat-card-title">{category.name}</span>
      </span>
      <span className="cat-card-body">
        <span className="cat-card-desc">{category.description}</span>
        <span className="cat-card-cta">
          See live demos <span className="cat-card-arrow" aria-hidden="true">&rarr;</span>
        </span>
      </span>
    </button>
  );
}

export default function CategoryGrid({ categories, searchQuery, onSearchChange, onSelect, onSelectDemo }) {
  const gridRef = useRef(null);
  const hasSearch = Boolean(searchQuery.trim());

  
  useEffect(() => {
  const targets = gridRef.current?.querySelectorAll(hasSearch ? '.cat-result' : '.cat-card');
  if (!targets?.length) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) {
    targets.forEach((t) => t.classList.add('is-visible'));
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
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );

  targets.forEach((t) => io.observe(t));
  return () => io.disconnect();
}, [categories, hasSearch]);

  return (
    <section className="cat-section" id="categories">
      <div className="cat-intro">
        <div className="cat-intro-text">
          <h2 className="cat-heading">What are you looking for?</h2>
          {/* <p className="cat-subheading">
            Pick a business goal below and try live demos built for it. No setup, no sign-up.
          </p> */}
        </div>

        <input
          type="text"
          className="cat-search"
          placeholder="Search by goal, e.g. delivery, tracking, real estate"
          aria-label="Search categories and demos"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      {categories.length > 0 ? (
        <div className={hasSearch ? 'cat-results' : 'cat-grid'} ref={gridRef}>
          {categories.map((category, index) => (
            hasSearch ? (
              <div className="cat-result" key={category.name}>
                <CategoryCard category={category} index={index} onSelect={onSelect} />
                <div className="cat-result-demos">
                  {category.matchedDemos.length ? (
                    <ul className="cat-result-list">
                      {category.matchedDemos.map((demo, i) => (
                          <li key={demo.id} style={{ '--i': i }}>
                          <button
                            type="button"
                            className="cat-result-demo"
                            onClick={() => onSelectDemo(category.name, demo)}
                            aria-label={`View ${demo.name} in ${category.name}`}
                          >
                            <img
                              src={String(demo.thumbnail || '').trim() || '/Navagis-Default-Thumbnail.png'}
                              alt=""
                              className="cat-result-thumb"
                              loading="lazy"
                              onError={(e) => {
                                if (!e.currentTarget.src.endsWith('/Navagis-Default-Thumbnail.png')) {
                                  e.currentTarget.src = '/Navagis-Default-Thumbnail.png';
                                }
                              }}
                            />
                            <span className="cat-result-copy">
                              <span className="cat-result-name">{demo.name}</span>
                              {demo.description && <span className="cat-result-description">{demo.description}</span>}
                            </span>
                            <span className="cat-result-arrow" aria-hidden="true">&rarr;</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="cat-result-empty">No demos in this category yet.</p>
                  )}
                </div>
              </div>
            ) : (
              <CategoryCard key={category.name} category={category} index={index} onSelect={onSelect} />
            )
          ))}
        </div>
      ) : (
        <div className="discovery-empty">
          <p>No categories or demos match that search. Try a broader word like &ldquo;tracking&rdquo; or &ldquo;mapping&rdquo;.</p>
        </div>
      )}
    </section>
  );
}
