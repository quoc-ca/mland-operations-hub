import { useEffect, useState } from 'react';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { useRole } from '../../../shared/auth/useRole';
import { usePersonalizationApi } from './usePersonalizationApi';

const NONE = Object.freeze([]);
const ids = list => (Array.isArray(list) ? list.map(String) : NONE);

/**
 * The signed-in Member's categories by interest, highest first, for the "for you" order of the public product list
 * (thinh 2026-12-01). `ready` turns true once the answer is known; Guests and accounts known to have another role are
 * ready at once with no categories, and any failure also gives none (the list then keeps its normal order).
 *
 * @returns {{ ready: boolean, ids: string[], productIds: string[] }} productIds: best sellers of those categories
 */
export function usePreferredCategories() {
  const { status } = useAuth();
  const role = useRole();
  const api = usePersonalizationApi();
  // A role that is still unknown asks anyway (the server answers 403 for a non-Member), so a role arriving later
  // does not reload the list.
  const blocked = status !== 'signed-in' || Boolean(role && role !== 'MEMBER');
  const [state, setState] = useState({ ready: false, ids: NONE, productIds: NONE });

  useEffect(() => {
    if (status === 'loading') return undefined;
    if (blocked) {
      setState({ ready: true, ids: NONE, productIds: NONE });
      return undefined;
    }
    let active = true;
    setState({ ready: false, ids: NONE, productIds: NONE });
    api.listCategoryInterests()
      .then(answer => {
        if (!active) return;
        setState({ ready: true, ids: ids(answer?.categoryIds), productIds: ids(answer?.bestSellerProductIds) });
      })
      .catch(() => { if (active) setState({ ready: true, ids: NONE, productIds: NONE }); });
    return () => { active = false; };
  }, [status, blocked, api]);

  return state;
}
