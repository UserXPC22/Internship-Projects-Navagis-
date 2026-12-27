import React from 'react';
import { useDemoFilter } from '../../hooks/useDemoFilter';
import SearchBar from './SearchBar';

export default function NavPane({ entries, onFilterResults }) {
  const { query, setQuery, region, setRegion, regions, groups, matchCount } = useDemoFilter(entries);
  const filtering = Boolean(query.trim() || region);

  function changeQuery(value) {
    setQuery(value);
  }

  function changeRegion(value) {
    setRegion(value);
  }

  return (
    <section className="discovery-pane" aria-label="Demo search and filters">
      {/* SEARCH AND REGION FILTERS */}
      <SearchBar 
        query={query} 
        onQueryChange={changeQuery} 
        region={region} 
        onRegionChange={changeRegion} 
        regions={regions} 
      />

      {/* FILTER SUMMARY BAR */}
      <div className="discovery-summary" role="status" aria-live="polite" aria-atomic="true">
        Showing <strong>{matchCount}</strong> {matchCount === 1 ? 'demo' : 'demos'}
        {filtering && (
          <button 
            type="button" 
            className="btn-clear-filters"
            onClick={() => { changeQuery(''); changeRegion(''); }}
            style={{ marginLeft: '12px', background: 'none', border: 'none', color: '#d32f2f', cursor: 'pointer', textDecoration: 'underline' }}
          >
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}