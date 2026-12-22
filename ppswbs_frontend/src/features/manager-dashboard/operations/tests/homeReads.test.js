import { describe, expect, it, vi } from 'vitest';
import { createHomeReads } from '../infrastructure/homeReads';

describe('homeReads', () => {
  it('counts the items of the owner lists, bare or wrapped', async () => {
    const http = vi.fn(async path => (path.includes('design') ? { items: [1, 2] } : [1, 2, 3]));
    const reads = createHomeReads(http);
    expect(await reads.countChangeRequests()).toBe(3);
    expect(await reads.countDesignReviews()).toBe(2);
  });

  it('counts sessions of the day with cancelled ones included and counted apart', async () => {
    const http = vi.fn(async () => [{ state: 'PUBLISHED' }, { state: 'CANCELLED' }, { state: 'PUBLISHED' }]);
    const strip = await createHomeReads(http).fetchSessionsOfDay('2026-11-18', 'l1');
    expect(strip).toEqual({ date: '2026-11-18', sessions: 3, cancelledSessions: 1 });
    expect(http).toHaveBeenCalledWith('/api/v1/workshop-sessions', { query: { from: '2026-11-18', to: '2026-11-18', locationId: 'l1' } });
  });

  it('sums the day over the given branches and keeps check-in progress only when every branch has it', async () => {
    const summaries = { l1: { sessions: 2, cancelledSessions: 1, checkedIn: 1, expected: 3 }, l2: { sessions: 3, cancelledSessions: 0, checkedIn: 2, expected: 4 } };
    const http = vi.fn(async (path, { query }) => (path === '/api/v1/workshop-day-summaries' ? summaries[query.locationId] : []));
    expect(await createHomeReads(http).fetchDayStripOfBranches('2026-11-18', ['l1', 'l2']))
      .toEqual({ date: '2026-11-18', sessions: 5, cancelledSessions: 1, checkedIn: 3, expected: 7 });
    expect(http.mock.calls.every(([, options]) => ['l1', 'l2'].includes(options.query.locationId))).toBe(true);

    // l2's summary cannot be read: its session list still counts, but progress is no longer known for the whole scope.
    const partial = vi.fn(async (path, { query }) => {
      if (path === '/api/v1/workshop-day-summaries') {
        if (query.locationId === 'l2') throw new Error('down');
        return summaries.l1;
      }
      return [{ state: 'CANCELLED' }];
    });
    expect(await createHomeReads(partial).fetchDayStripOfBranches('2026-11-18', ['l1', 'l2']))
      .toEqual({ date: '2026-11-18', sessions: 3, cancelledSessions: 2 });
  });

  it('reads nothing for an empty branch list', async () => {
    const http = vi.fn();
    expect(await createHomeReads(http).fetchDayStripOfBranches('2026-11-18', []))
      .toEqual({ date: '2026-11-18', sessions: 0, cancelledSessions: 0, checkedIn: 0, expected: 0 });
    expect(http).not.toHaveBeenCalled();
  });

  it('never lets an audit reason or metadata through', async () => {
    const http = vi.fn(async () => ({ items: [{ id: 'e', occurredAt: 't', actor: { accountId: 5, displayName: 'A' }, action: 'X', reason: 'private', metadata: { a: 1 } }] }));
    const [row] = await createHomeReads(http).fetchOperationsDenials('since');
    expect(row).toEqual({ id: 'e', time: 't', actor: 'A #5', kind: 'REFUSED_ATTEMPT', source: 'operations', action: 'X' });
    expect(JSON.stringify(row)).not.toMatch(/private|metadata/);
  });

});
