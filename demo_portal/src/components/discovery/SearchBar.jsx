import React from 'react';


export default function SearchBar({ query, onQueryChange, region, onRegionChange, regions = [] }) {
  const options = regions.includes('ALL') ? regions : ['ALL', ...regions];

  return (
    <div className="demo-toolbar">
      <label className="demo-search">
        <svg className="demo-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          className="demo-search-input"
          placeholder="Search demos by name or description"
          aria-label="Search demos"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="demo-search-clear"
            aria-label="Clear search"
            onClick={() => onQueryChange('')}
          >
            &times;
          </button>
        )}
      </label>

      <div className="demo-regions" role="group" aria-label="Filter by region">
        <span className="demo-regions-label">Region</span>
        {options.map((r) => (
          <button
            key={r}
            type="button"
            className={`demo-region-btn ${region === r ? 'is-active' : ''}`}
            aria-pressed={region === r}
            onClick={() => onRegionChange(r)}
          >
            {r}
          </button>
        ))}
      </div>
    </div>
  );
}