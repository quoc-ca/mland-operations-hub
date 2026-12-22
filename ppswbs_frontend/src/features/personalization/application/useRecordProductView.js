import { useEffect, useRef } from 'react';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { useRole } from '../../../shared/auth/useRole';
import { usePersonalizationApi } from './usePersonalizationApi';

/**
 * Records one view of a loaded product page for a signed-in Member (015 WF-03, FR-013–017): at most one call per
 * product ID during the page's lifetime; Guests and accounts known to have another role never call; every failure is
 * ignored and changes nothing on the page (FR-016). The server decides whether anything is stored.
 *
 * The role can stay unknown right after a registration (it is read before the account exists), so a signed-in user
 * whose role is not known yet still calls; the server answers 403 for a non-Member, which is ignored.
 *
 * @param productId public product ID of the loaded product, or null/undefined while it is not loaded
 */
export function useRecordProductView(productId) {
  const { status } = useAuth();
  const role = useRole();
  const api = usePersonalizationApi();
  const recorded = useRef(new Set());

  useEffect(() => {
    if (status !== 'signed-in' || (role && role !== 'MEMBER')) return;
    if (productId === null || productId === undefined || productId === '') return;
    const key = String(productId);
    if (recorded.current.has(key)) return;
    recorded.current.add(key);
    Promise.resolve()
      .then(() => api.recordView(key))
      .catch(() => {});
  }, [status, role, productId, api]);
}
