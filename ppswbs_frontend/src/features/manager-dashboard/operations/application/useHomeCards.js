import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useHttp } from '../../../../shared/api/useHttp';
import { useAuth } from '../../../../shared/auth/AuthProvider';
import { registerPrivateStateCleanup } from '../../../../shared/auth/privateStateCleanup';
import { createHomeReads } from '../infrastructure/homeReads';
import { hoursAgoInstant, todayInVietnam } from './vietnamTime';

const MAX_EVENTS = 5;
const idle = { state: 'loading', value: null, error: null };

// The Manager's assigned branch ids; unknown assignments fail the read rather than widen it to every branch.
const assignedOf = ids => {
  if (!Array.isArray(ids)) throw new Error('BRANCH_SCOPE_UNKNOWN');
  return ids.map(String);
};

/**
 * Loads every block of the Manager dashboard's operations part on its own: a failure stays in its own block, a block is
 * dropped on session loss, nothing refreshes on a timer (spec 010 FR-037, FR-023; 014 FR-012). `branch` ('all' or a
 * location id) only affects the today strip (FR-008). `assignedLocationIds` are the Manager's active branch assignments
 * (the profile's `locations`, the same set the revenue report's "All" uses): the today strip lists and counts only
 * those (spec 010 FR-035, SC-011, Session 2026-12-14); when they are unknown the strip is unavailable, never system-wide.
 * Waiting-work counts are not read here: the navigation rail shows them as badges (`useNavBadges`). Returns the state of
 * each block ({ state: loading | ready | unavailable, value, error }).
 */
export function useHomeCards({ branch = 'all', assignedLocationIds = null } = {}) {
  const http = useHttp();
  const { status } = useAuth();
  const reads = useMemo(() => createHomeReads(http), [http]);
  const [sections, setSections] = useState({});
  const sequence = useRef({});
  const branchRef = useRef(branch);
  branchRef.current = branch;
  const assignedRef = useRef(assignedLocationIds);
  assignedRef.current = assignedLocationIds;

  const patch = useCallback((id, next) => setSections(current => ({ ...current, [id]: next })), []);

  const runSection = useCallback(async (id, load) => {
    const mine = (sequence.current[id] || 0) + 1;
    sequence.current[id] = mine;
    // Keep the previous value on screen while a newer read is in flight.
    setSections(current => ({ ...current, [id]: { ...(current[id] || idle), state: current[id]?.value != null ? 'ready' : 'loading', error: null } }));
    try {
      const value = await load();
      if (sequence.current[id] === mine) patch(id, { state: 'ready', value, error: null });
    } catch (error) {
      if (sequence.current[id] === mine) patch(id, { state: 'unavailable', value: null, error });
    }
  }, [patch]);

  const loaders = useMemo(() => ({
    strip: async () => {
      const ids = assignedOf(assignedRef.current);
      const day = todayInVietnam();
      if (branchRef.current === 'all') return reads.fetchDayStripOfBranches(day, ids);
      if (!ids.includes(String(branchRef.current))) throw new Error('BRANCH_OUTSIDE_SCOPE');
      return reads.fetchDayStrip(day, branchRef.current);
    },
    locations: async () => {
      const ids = new Set(assignedOf(assignedRef.current));
      return (await reads.fetchLocations()).filter(item => ids.has(String(item.id)));
    },
    events: async () => {
      const since = hoursAgoInstant(new Date(), 24);
      const results = await Promise.allSettled([
        reads.fetchOperationsDenials(since), reads.fetchPackageAvailabilityChanges(since), reads.fetchSettlementDenials(since),
      ]);
      const readable = results.filter(result => result.status === 'fulfilled');
      // No source could be read: the block is unavailable. Some failing leaves a note, not a blank.
      if (readable.length === 0) throw results[0].reason;
      const items = readable.flatMap(result => result.value)
        .sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0))
        .slice(0, MAX_EVENTS);
      return { items, partial: readable.length < results.length, settlementIncluded: results[2].status === 'fulfilled' };
    },
  }), [reads]);

  const reloadSection = useCallback(id => runSection(id, loaders[id]), [runSection, loaders]);

  // Open: load everything once. A different `reads` object means a different session, so load again.
  useEffect(() => {
    if (status !== 'signed-in') return;
    Object.keys(loaders).forEach(id => reloadSection(id));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, loaders]);

  // Another branch: only the today strip is read again.
  const firstBranch = useRef(true);
  useEffect(() => {
    if (firstBranch.current) { firstBranch.current = false; return; }
    if (status === 'signed-in') reloadSection('strip');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch]);

  // Session lost or signed out: nothing from this visit stays in memory.
  useEffect(() => {
    const drop = () => { sequence.current = {}; setSections({}); };
    const unregister = registerPrivateStateCleanup(drop);
    if (status !== 'signed-in') drop();
    return unregister;
  }, [status]);

  return { sections, reloadSection, section: id => sections[id] || idle };
}
