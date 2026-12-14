import { describe, expect, it, vi } from 'vitest';
import { countWaitingFolios, workshopTasks } from './staffWork';

const session = (id, day) => ({ id, state: 'IN_PROGRESS', scheduledStartAt: `${day}T02:30:00Z`, scheduledEndAt: `${day}T05:00:00Z` });

describe('staff workshop tasks', () => {
  it('names the day of a session that is not today (BUG-E2E-0036)', () => {
    const [today, earlier] = workshopTasks([session('a', '2026-11-26'), session('b', '2026-11-25')], Date.parse('2026-11-26T10:00:00Z'))
      .sort((left, right) => right.start - left.start);
    expect(earlier.title).toContain('09:30 25/11');
    expect(today.title).toContain('09:30');
    expect(today.title).not.toContain('26/11');
  });
});

describe('waiting ticket folio count (003.3 FR-066)', () => {
  it('reads the waiting count of the folio endpoint', async () => {
    const http = vi.fn().mockResolvedValue({ waiting: 3 });
    await expect(countWaitingFolios(http)).resolves.toBe(3);
    expect(http).toHaveBeenCalledWith('/api/v1/workshop-ticket-folios/waiting-count');
  });

  it.each([[{}], [{ waiting: -1 }], [{ waiting: 1.5 }], [{ waiting: '2' }], [null]])(
    'refuses a body that is not a count (%j), so no badge is shown',
    async body => {
      await expect(countWaitingFolios(vi.fn().mockResolvedValue(body))).rejects.toThrow('WAITING_COUNT_INVALID');
    },
  );
});
