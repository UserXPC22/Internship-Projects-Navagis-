import { useState, useEffect, useCallback } from 'react';
import { fetchSheetRows } from '../api/appsScriptApi';

export function useDemoData() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  
  const loadInitialData = async () => {
    try {
      setLoading(true);
      setError(null);
      const formattedEntries = await fetchSheetRows();
      setEntries(formattedEntries);
    } catch (err) {
      console.error('Error in useDemoData:', err);
      setError(err.message || 'Failed to fetch data from Google Sheet');
    } finally {
      setLoading(false);
    }
  };

  
  const refetch = useCallback(async () => {
    try {
      setError(null);
      const formattedEntries = await fetchSheetRows();
      setEntries(formattedEntries);
    } catch (err) {
      console.error('Error background refetching in useDemoData:', err);
      setError(err.message || 'Failed to refresh data from Google Sheet');
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, []);

  return { entries, loading, error, refetch };
}