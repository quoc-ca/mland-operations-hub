import { describe, expect, it } from 'vitest';
import { dateWindowProblem, sessionCreateProblem } from './sessionDateRules';

const iso = offsetDays => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
};

describe('session date rules', () => {
  it('accepts today through 365 days ahead and refuses the rest', () => {
    expect(dateWindowProblem(iso(0))).toBeNull();
    expect(dateWindowProblem(iso(365))).toBeNull();
    expect(dateWindowProblem(iso(366))).toBe('tooFar');
    expect(dateWindowProblem(iso(-1))).toBe('past');
  });

  it('refuses a check-in opening after the slot start and a start that has passed', () => {
    const slots = [{ id: 's1', startsAtLocal: '09:00' }];
    const base = { slotId: 's1', workshopDate: iso(5) };
    expect(sessionCreateProblem(base, slots)).toBeNull();
    expect(sessionCreateProblem({ ...base, checkInOpensAt: `${iso(5)}T09:30` }, slots)).toBe('sessionEdit.openingAfterStart');
    expect(sessionCreateProblem({ ...base, checkInOpensAt: `${iso(5)}T08:00` }, slots)).toBeNull();
    expect(sessionCreateProblem({ slotId: 's1', workshopDate: iso(-1) }, slots)).toBe('date.past');
  });
});
