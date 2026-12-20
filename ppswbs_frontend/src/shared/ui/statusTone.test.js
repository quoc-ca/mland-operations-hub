import { describe, expect, it } from 'vitest';
import { statusTone } from './statusTone';

describe('statusTone', () => {
  it.each([
    ['is-ok', ['ACTIVE', 'PUBLISHED', 'FINALIZED', 'CONFIRMED', 'APPROVED', 'REFUNDED', 'POSTED']],
    ['is-warn', ['OPEN', 'DRAFT', 'PENDING', 'PENDING_VERIFICATION', 'PENDING_TRANSFER', 'EXCESS', undefined]],
    ['is-danger', ['FAILED', 'REJECTED']],
    ['is-neutral', ['INACTIVE', 'RETIRED', 'CLOSED', 'CLOSED_UNREACHABLE', 'VOIDED', 'REVERSED', 'CANCELLED', 'EXPIRED']],
  ])('gives %s', (tone, statuses) => {
    statuses.forEach(status => expect(statusTone(status)).toBe(tone));
  });
});
