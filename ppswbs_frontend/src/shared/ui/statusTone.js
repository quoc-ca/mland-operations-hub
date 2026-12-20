// One colour rule for every status badge (`.ops-status`): green = done or active, yellow = waiting, red = failed or
// refused, grey = cancelled or stopped. The text of the badge always names the status; the colour only supports it.
const OK = ['ACTIVE', 'PUBLISHED', 'FINALIZED', 'CONFIRMED', 'APPROVED', 'REFUNDED', 'POSTED'];
const DANGER = ['FAILED', 'REJECTED'];
const NEUTRAL = ['INACTIVE', 'RETIRED', 'CLOSED', 'CLOSED_UNREACHABLE', 'VOIDED', 'REVERSED', 'CANCELLED', 'EXPIRED'];

/** Class of the badge for a status code; an unknown status counts as waiting. */
export function statusTone(status) {
  if (OK.includes(status)) return 'is-ok';
  if (DANGER.includes(status)) return 'is-danger';
  if (NEUTRAL.includes(status)) return 'is-neutral';
  return 'is-warn';
}
