import React, { useEffect, useRef, useState } from 'react';
import { SessionMatrix, SessionMatrixLegend } from './SessionMatrix';

const BOTH = 'BOTH';

const EN = {
  loading: 'Loading the sessions this ticket can move to…',
  loadFailed: 'The sessions could not be loaded.',
  retry: 'Try again',
  sessionToChange: 'Session to change',
  bothSessions: 'Both sessions together',
  sessionLabel: ordinal => `Session ${ordinal}`,
  notChangeable: 'cannot be changed',
  noOptions: 'No other session can replace this one right now.',
  noPairs: 'No pair of sessions fits the package rules right now.',
  seatsLeft: count => `${count} seat${count === 1 ? '' : 's'} left`,
  quotaLeft: count => `${count} change${count === 1 ? '' : 's'} left`,
  quotaLastOne: 'this session takes one more change only',
  full: 'Full',
  needsManager: 'Needs a Manager to approve',
  priceIncrease: amount => `Price increase ${amount}`,
  allowanceUsed: 'The one change of this ticket is already used.',
  windowClosed: 'The change window has closed for this session.',
  rule: {
    CHANGE_ALLOWANCE_EXHAUSTED: 'the ticket’s change is used',
    ADVANCE_CHANGE_WINDOW_EXPIRED: 'less than 24 hours before the session',
    RESCHEDULE_QUOTA_EXHAUSTED: 'the session’s reschedule quota is full',
  },
  choose: 'Choose the new session',
  chooseFirst: 'New first session',
  chooseSecond: 'New second session',
  pickFirstHint: 'Pick the new first session to see the second sessions that fit.',
  branch: 'Branch',
  timeCol: 'Time',
  legendAvailable: 'Available',
  legendSelected: 'Selected',
  legendManager: 'Needs a Manager',
  legendSeats: 'The number is the seats left',
  picked: 'Chosen',
  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  locationFallback: reference => `Location ${reference}`,
};

const defaultWindow = (start, end) => {
  const from = new Date(start);
  const to = new Date(end);
  if (Number.isNaN(from.getTime())) return '';
  const day = from.toLocaleDateString();
  const clock = value => value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return Number.isNaN(to.getTime()) ? `${day} ${clock(from)}` : `${day} ${clock(from)}–${clock(to)}`;
};

// FR-058/FR-063: every choice names its location; a null name falls back to the reference, never to an empty label.
const locationText = (item, text) => item.locationName || (item.locationReference != null ? text.locationFallback(item.locationReference) : '');
const locationKey = item => (item.locationReference != null ? `ref:${item.locationReference}` : `name:${item.locationName || ''}`);

const defaultMoney = value => `${Number(value || 0).toLocaleString()} VND`;

/**
 * One choice step: a branch filter (only when the choices span several branches; the ticket's own branch first) and
 * the schedule grid of the workshop pages. Each candidate is { key, session, selectable, requiresManager, managerRules,
 * priceIncreaseAmountVnd }, where session carries start, end, seats, quota and location. The full description of a
 * choice (location, time, seats, Manager rule, price increase) is its accessible name and tooltip, and is repeated
 * under the grid once it is picked.
 */
function SessionChoiceStep({ name, legend, candidates, picked, onPick, text, formatWindow, formatMoney, preferredLocation, mergedManager, managerNote }) {
  const locations = [];
  candidates.forEach(candidate => {
    const key = locationKey(candidate.session);
    const label = locationText(candidate.session, text);
    // A choice saved without any location (before 2026-11-17) belongs to no branch and shows under every one.
    if (label && !locations.some(item => item.key === key)) locations.push({ key, name: label });
  });
  const preferredKey = preferredLocation && locations.find(item => (preferredLocation.reference != null && item.key === `ref:${preferredLocation.reference}`)
    || (preferredLocation.name && item.name === preferredLocation.name))?.key;
  const pickedLocation = candidates.find(candidate => candidate.key === picked);
  const [branch, setBranch] = useState(null);
  const shownBranch = branch || (pickedLocation && locationKey(pickedLocation.session)) || preferredKey || locations[0]?.key;
  const shown = candidates.filter(candidate => !locationText(candidate.session, text) || locationKey(candidate.session) === shownBranch);

  const describe = candidate => {
    const session = candidate.session;
    return [
      [locationText(session, text), formatWindow(session.start, session.end)].filter(Boolean).join(' – '),
      candidate.selectable === false && session.remainingCapacity <= 0 ? text.full : text.seatsLeft(session.remainingCapacity),
      session.remainingRescheduleQuota === 1 ? text.quotaLastOne : null,
      candidate.requiresManager && !mergedManager ? `${text.needsManager}${candidate.managerRules?.length ? ` (${managerNote(candidate.managerRules)})` : ''}` : null,
      Number(candidate.priceIncreaseAmountVnd) > 0 ? text.priceIncrease(formatMoney(candidate.priceIncreaseAmountVnd)) : null,
    ].filter(Boolean).join(' · ');
  };
  const dayLabel = ymd => {
    const [year, month, day] = ymd.split('-').map(Number);
    const weekday = text.weekdays[new Date(year, month - 1, day).getDay()];
    return `${weekday} ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
  };
  const showManager = !mergedManager && candidates.some(candidate => candidate.requiresManager);

  return (
    <fieldset style={{ border: 'none', padding: 0, margin: '8px 0', minWidth: 0 }}>
      <legend id={`${name}-legend`} style={{ fontSize: '13px', fontWeight: 600 }}>{legend}</legend>
      {locations.length > 1 ? (
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', margin: '4px 0 8px' }}>
          {text.branch}
          <select name={`${name}-branch`} value={shownBranch} onChange={event => setBranch(event.target.value)} style={{ fontSize: '13px', minWidth: 0 }}>
            {locations.map(item => <option key={item.key} value={item.key}>{item.name}</option>)}
          </select>
        </label>
      ) : (
        locations[0]?.name && <p style={{ fontSize: '13px', margin: '4px 0 8px' }}>{text.branch}: <strong>{locations[0].name}</strong></p>
      )}
      <SessionMatrixLegend items={[
        { tone: 'available', text: text.legendAvailable },
        { tone: 'selected', text: text.legendSelected },
        ...(showManager ? [{ tone: 'manager', text: text.legendManager }] : []),
        { tone: null, text: text.legendSeats },
      ]} />
      <div data-picker={name} style={{ marginTop: '8px' }}>
        <SessionMatrix
          labelledBy={`${name}-legend`}
          timeColLabel={text.timeCol}
          dayLabel={dayLabel}
          onToggle={key => onPick(key === picked ? null : candidates.find(candidate => candidate.key === key))}
          sessions={shown.map(candidate => ({
            key: candidate.key,
            start: candidate.session.start,
            seats: candidate.session.remainingCapacity > 0 ? candidate.session.remainingCapacity : null,
            selectable: candidate.selectable !== false,
            selected: candidate.key === picked,
            tone: candidate.requiresManager && !mergedManager ? 'manager' : null,
            label: describe(candidate),
          }))}
        />
      </div>
      {pickedLocation && (
        <p role="status" style={{ fontSize: '13px', margin: '8px 0 0' }}>
          <strong>{text.picked}:</strong> {describe(pickedLocation)}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Lists the sessions a ticket may move to (003.3 FR-044a) and lets the user pick one replacement per changed session, or
 * a pair when both sessions move. The list is advisory: the server re-checks everything when the change is confirmed.
 *
 * `loadOptions(fromSessionReferences)` returns the ChangeOptions of the contract (an empty array asks for every session
 * of the ticket, one by one; two references also ask for the valid pairs). `onSelect` receives
 * `{ fromSessionReferences, targetSessionReferences, requiresManager, managerRules, priceIncreaseAmountVnd }`, or null
 * when the choice is cleared. `preferredLocation` ({ reference, name }) is the ticket's own branch, shown first.
 */
export function TicketSessionPicker({ ticketCode, type, loadOptions, onSelect, labels, formatWindow = defaultWindow, formatMoney = defaultMoney, preferredLocation = null }) {
  const text = { ...EN, ...(labels || {}), rule: { ...EN.rule, ...(labels?.rule || {}) } };
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [scope, setScope] = useState(null);
  const [pairData, setPairData] = useState(null);
  const [picked, setPicked] = useState(null);
  const [pairFirst, setPairFirst] = useState(null);
  const latest = useRef(0);
  const loader = useRef(loadOptions);
  loader.current = loadOptions;
  const notify = useRef(onSelect);
  notify.current = onSelect;

  const load = () => {
    const ticket = ++latest.current;
    setState({ status: 'loading', data: null, error: null });
    setScope(null);
    setPairData(null);
    setPicked(null);
    setPairFirst(null);
    notify.current?.(null);
    Promise.resolve(loader.current([]))
      .then(data => { if (ticket === latest.current) setState({ status: 'ready', data, error: null }); })
      .catch(error => { if (ticket === latest.current) setState({ status: 'error', data: null, error }); });
  };

  // Reload whenever the ticket or the change type changes; a stale answer never replaces a newer one.
  useEffect(() => { load(); return () => { latest.current += 1; }; }, [ticketCode, type]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (selection, option) => {
    setPicked(selection);
    notify.current?.(option);
  };

  const pickScope = async next => {
    setScope(next);
    setPicked(null);
    setPairFirst(null);
    notify.current?.(null);
    if (next === BOTH) {
      const froms = state.data.perFromSession.map(item => item.fromSessionReference);
      setPairData(null);
      const ticket = ++latest.current;
      try {
        const data = await loader.current(froms);
        if (ticket === latest.current) setPairData(data);
      } catch (error) {
        if (ticket === latest.current) setState({ status: 'error', data: null, error });
      }
    }
  };

  // A ticket with a single changeable session has nothing to choose between: select it so the picker
  // goes straight to the new-session grid.
  const onlySession = state.status === 'ready' && state.data?.perFromSession?.length === 1
    && state.data.perFromSession[0].sourceChangeable ? state.data.perFromSession[0] : null;
  useEffect(() => {
    if (onlySession && scope === null) pickScope(onlySession.fromSessionReference);
  }, [onlySession, scope]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state.status === 'loading') return <p className="muted" role="status">{text.loading}</p>;
  if (state.status === 'error') {
    return (
      <div role="alert" style={{ color: '#b00', fontSize: '13px' }}>
        <p style={{ margin: '0 0 6px' }}>{state.error?.detail || state.error?.message || text.loadFailed}</p>
        <button type="button" className="button outline small" onClick={load}>{text.retry}</button>
      </div>
    );
  }

  const data = state.data;
  const sessions = data.perFromSession || [];
  const both = sessions.length === 2 && sessions.every(item => item.sourceChangeable);
  const managerNote = rules => (rules || []).map(rule => text.rule[rule] || rule).join('; ');

  // With labels.allNeedManager, a list whose every selectable choice needs a Manager for the same reasons says so once.
  const sharedManagerRules = rows => {
    const open = (rows || []).filter(row => row.selectable !== false);
    if (!text.allNeedManager || open.length < 2 || !open.every(row => row.requiresManager)) return null;
    const notes = new Set(open.map(row => managerNote(row.managerRules)));
    return notes.size === 1 ? [...notes][0] : null;
  };
  const managerBanner = shared => shared !== null && (
    <p role="note" style={{ margin: '0 0 6px', fontSize: '13px', color: '#874d00' }}>{text.allNeedManager(shared)}</p>
  );

  const selected = scope && scope !== BOTH ? sessions.find(item => item.fromSessionReference === scope) : null;
  const sharedSingle = sharedManagerRules(selected?.options);
  const sharedPair = sharedManagerRules(pairData?.pairs);
  const stepProps = { text, formatWindow, formatMoney, preferredLocation, managerNote };

  // Both sessions: first pick the new first session, then the second sessions that pair with it.
  const pairs = (pairData?.pairs || []).filter(pair => (pair.sessions || []).length === 2);
  const firstCandidates = [];
  pairs.forEach(pair => {
    const [first] = pair.sessions;
    const existing = firstCandidates.find(item => item.key === first.sessionReference);
    if (existing) {
      existing.selectable = existing.selectable || pair.selectable;
      existing.requiresManager = existing.requiresManager && pair.requiresManager;
    } else {
      firstCandidates.push({ key: first.sessionReference, session: first, selectable: pair.selectable, requiresManager: pair.requiresManager, managerRules: pair.managerRules || [] });
    }
  });
  const secondCandidates = pairs
    .filter(pair => pair.sessions[0].sessionReference === pairFirst)
    .map(pair => ({ ...pair, key: pair.sessionReferences.join('>'), session: pair.sessions[1] }));

  return (
    <div className="ticket-session-picker">
      {data.allowance?.exhausted && <p role="note" className="muted" style={{ fontSize: '13px' }}>{text.allowanceUsed}</p>}
      {data.windowOpen === false && type === 'ADVANCE' && <p role="note" className="muted" style={{ fontSize: '13px' }}>{text.windowClosed}</p>}
      {!onlySession && <fieldset style={{ border: 'none', padding: 0, margin: '8px 0' }}>
        <legend style={{ fontSize: '13px', fontWeight: 600 }}>{text.sessionToChange}</legend>
        {sessions.map((item, index) => (
          <label key={item.fromSessionReference} style={{ display: 'block', fontSize: '13px', margin: '4px 0' }}>
            <input
              type="radio"
              name={`from-${ticketCode}`}
              checked={scope === item.fromSessionReference}
              disabled={!item.sourceChangeable}
              onChange={() => pickScope(item.fromSessionReference)}
            />
            {' '}{text.sessionLabel(index + 1)}: {formatWindow(item.start, item.end)}
            {!item.sourceChangeable && <span className="muted"> ({text.notChangeable})</span>}
          </label>
        ))}
        {both && (
          <label style={{ display: 'block', fontSize: '13px', margin: '4px 0' }}>
            <input type="radio" name={`from-${ticketCode}`} checked={scope === BOTH} onChange={() => pickScope(BOTH)} />
            {' '}{text.bothSessions}
          </label>
        )}
      </fieldset>}

      {selected && (
        <>
          {selected.options.length === 0 && <p className="muted" style={{ fontSize: '13px' }}>{text.noOptions}</p>}
          {managerBanner(sharedSingle)}
          {selected.options.length > 0 && (
            <SessionChoiceStep
              key={`to-${selected.fromSessionReference}`}
              name={`to-${ticketCode}`}
              legend={text.choose}
              candidates={selected.options.map(option => ({ ...option, key: option.sessionReference, session: option }))}
              picked={picked}
              mergedManager={sharedSingle !== null}
              onPick={option => (option ? choose(option.sessionReference, {
                fromSessionReferences: [selected.fromSessionReference],
                targetSessionReferences: [option.sessionReference],
                targetLocationNames: [locationText(option, text)],
                requiresManager: option.requiresManager,
                managerRules: option.managerRules || [],
                priceIncreaseAmountVnd: option.priceIncreaseAmountVnd,
              }) : choose(null, null))}
              {...stepProps}
            />
          )}
        </>
      )}

      {scope === BOTH && (
        <>
          {!pairData && <p className="muted" role="status" style={{ fontSize: '13px' }}>{text.loading}</p>}
          {pairData && pairs.length === 0 && <p className="muted" style={{ fontSize: '13px' }}>{text.noPairs}</p>}
          {managerBanner(sharedPair)}
          {pairs.length > 0 && (
            <SessionChoiceStep
              name={`pair-first-${ticketCode}`}
              legend={text.chooseFirst}
              candidates={firstCandidates}
              picked={pairFirst}
              mergedManager={sharedPair !== null}
              onPick={first => { setPairFirst(first ? first.key : null); choose(null, null); }}
              {...stepProps}
            />
          )}
          {pairs.length > 0 && !pairFirst && <p className="muted" style={{ fontSize: '13px', margin: 0 }}>{text.pickFirstHint}</p>}
          {pairFirst && secondCandidates.length > 0 && (
            <SessionChoiceStep
              key={`pair-second-${pairFirst}`}
              name={`pair-${ticketCode}`}
              legend={text.chooseSecond}
              candidates={secondCandidates}
              picked={picked}
              mergedManager={sharedPair !== null}
              onPick={pair => (pair ? choose(pair.key, {
                fromSessionReferences: sessions.map(item => item.fromSessionReference),
                targetSessionReferences: pair.sessionReferences,
                targetLocationNames: (pair.sessions || []).map(item => locationText(item, text)),
                requiresManager: pair.requiresManager,
                managerRules: pair.managerRules || [],
                priceIncreaseAmountVnd: pair.priceIncreaseAmountVnd,
              }) : choose(null, null))}
              {...stepProps}
            />
          )}
        </>
      )}
    </div>
  );
}
