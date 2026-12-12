import { useState, useEffect, useCallback } from 'react';
import { useWorkshopRingDesignApi } from '../api/useWorkshopRingDesignApi';

export function useWorkshopDesignOptions(packageReference, branchReference, renderMode) {
  const api = useWorkshopRingDesignApi();
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchOptions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDesignOptions(packageReference, branchReference, renderMode);
      setOptions(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [api, packageReference, branchReference, renderMode]);

  useEffect(() => {
    fetchOptions();
  }, [fetchOptions]);

  return { options, loading, error, refetch: fetchOptions };
}

