import { useMemo, useState } from 'react';

export function useDemoFilter(entries = []) {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('ALL'); 

  
  
  const regions = useMemo(() => {
    const defaultRegions = ['ALL', 'US', 'APAC', 'EMEA', 'JP'];
    
    const dynamicRegions = entries
      .map((entry) => (entry.region || entry.Region || '').toString().toUpperCase().trim())
      .filter(Boolean);

    
    return [...new Set([...defaultRegions, ...dynamicRegions])].sort();
  }, [entries]);

  const { groups, matchCount } = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

    const matching = entries.filter((entry) => {
      
      const entryRegion = (entry.region || '').toUpperCase().trim();
      const selectedRegion = region.toUpperCase().trim();

      if (selectedRegion && selectedRegion !== 'ALL') {
        
        const isExactMatch = entryRegion === selectedRegion;
        const isGlobalDemo = entryRegion === 'ALL' || entryRegion === 'GLOBAL';

        if (!isExactMatch && !isGlobalDemo) {
          return false;
        }
      }

      
      const text = [entry.name, entry.category, entry.region, entry.description, entry.apis]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return words.every((word) => text.includes(word));
    });

    
    const categories = new Map();
    matching.forEach((entry) => {
      const category = entry.category || 'Uncategorized';
      if (!categories.has(category)) categories.set(category, []);
      categories.get(category).push(entry);
    });

    return {
      groups: [...categories.entries()].sort(([a], [b]) => a.localeCompare(b)),
      matchCount: matching.length,
    };
  }, [entries, query, region]);

  return { query, setQuery, region, setRegion, regions, groups, matchCount };
}