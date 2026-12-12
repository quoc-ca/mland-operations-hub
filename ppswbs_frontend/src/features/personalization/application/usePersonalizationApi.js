import { useMemo } from 'react';
import { useHttp } from '../../../shared/api/useHttp';
import { personalizationApi } from '../infrastructure/personalizationApi';

export function usePersonalizationApi() {
  const request = useHttp();
  return useMemo(() => personalizationApi(request), [request]);
}
