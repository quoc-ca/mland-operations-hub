import { useEffect, useState } from 'react';
import { listWorkshopSessions } from '../api/workshops';

/**
 * Re-reads the public session list of every cart line, so a session that filled up after the line was added is shown
 * as such. Returns `{ [lineId]: { code, left } }` for the lines that cannot be booked as they stand. The list only
 * holds sessions still open for sale; a failed read blocks nothing, because the quote stays authoritative (FR-031).
 */
export function useCartAvailability(lines, reload) {
  return useCartAvailabilityDetails(lines, reload).blocked;
}

/**
 * As {@link useCartAvailability}, plus `remaining`: the free seats read per session reference (Clarifications
 * 2026-12-01), so the cart can warn when lines of one session add up beyond them, and `sessions`: the sessions read,
 * per reference, so a line shows the current time of its session in the current language.
 */
export function useCartAvailabilityDetails(lines, reload) {
  const [reads, setReads] = useState({});
  const linesKey = lines.map(line => line.lineId).join(',');

  useEffect(() => {
    let active = true;
    setReads({});
    const pairs = new Map(lines.filter(line => line.locationId != null)
      .map(line => [`${line.packageId}:${line.locationId}`, line]));
    pairs.forEach((line, pair) => {
      const store = read => { if (active) setReads(previous => ({ ...previous, [pair]: read })); };
      listWorkshopSessions(line.packageId, { locationId: line.locationId })
        .then(data => { if (Array.isArray(data)) store({ sessions: data }); })
        .catch(error => { if (error?.code === 'PACKAGE_NOT_AVAILABLE_AT_LOCATION') store({ code: error.code }); });
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey, reload]);

  const blocked = Object.fromEntries(lines.flatMap(line => {
    const read = reads[`${line.packageId}:${line.locationId}`];
    const problem = read && problemOf(line, read);
    return problem ? [[line.lineId, problem]] : [];
  }));
  const remaining = {};
  const sessions = {};
  Object.values(reads).forEach(read => (read.sessions || []).forEach(item => {
    remaining[item.sessionReference] = Number(item.remainingCapacity);
    sessions[item.sessionReference] = item;
  }));
  return { blocked, remaining, sessions };
}

function problemOf(line, read) {
  if (read.code) return { code: read.code };
  const found = line.sessionReferences.map(reference => read.sessions.find(item => item.sessionReference === reference));
  if (found.some(item => !item || !item.customerSelectable || Number(item.remainingCapacity) < 1)) {
    return { code: 'CLOSED' };
  }
  const left = Math.min(...found.map(item => Number(item.remainingCapacity)));
  return left < Number(line.participantCount) ? { code: 'NOT_ENOUGH', left } : null;
}
