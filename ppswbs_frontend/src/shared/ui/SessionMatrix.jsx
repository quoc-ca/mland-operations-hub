import React from 'react';
import './sessionMatrix.css';

const pad = value => String(value).padStart(2, '0');

/** "YYYY-MM-DD" of a local date. */
export const ymdOf = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Local "YYYY-MM-DD" of an ISO instant; '' when it does not parse. */
export function localDateKey(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : ymdOf(date);
}

/** Local "HH:mm" of an ISO instant; '' when it does not parse. */
export function localTimeKey(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const defaultDayLabel = ymd => {
  const [, month, day] = ymd.split('-');
  return `${day}/${month}`;
};

/**
 * The date × start-time schedule grid of the workshop pages: one column per day, one row per start time, one round
 * button per session showing its seats left. Used by the workshop detail page (pick sessions to book) and by the
 * ticket change picker (pick the new session), so both look and behave the same.
 *
 * `sessions`: [{ key, start, seats, selectable, selected, tone, label, hiddenText }]. `tone: 'manager'` marks a choice
 * that only a Manager can allow. `label` is the accessible name and the tooltip. `dates` lists the columns (a day with
 * no session still shows); without it the columns are the days that have a session.
 */
export function SessionMatrix({ sessions, dates, onToggle, timeColLabel = 'Time', dayLabel = defaultDayLabel, labelledBy }) {
  const cells = new Map();
  const times = new Set();
  const days = new Set();
  sessions.forEach(session => {
    const day = localDateKey(session.start);
    const time = localTimeKey(session.start);
    if (!day || !time) return;
    times.add(time);
    days.add(day);
    const key = `${day}|${time}`;
    cells.set(key, [...(cells.get(key) || []), session]);
  });
  const columns = dates || [...days].sort();
  const rows = [...times].sort();

  return (
    <div className="wkd-table-scroll" role="group" aria-labelledby={labelledBy}>
      <table className="wkd-matrix">
        <thead>
          <tr>
            <th className="wkd-matrix-time">{timeColLabel}</th>
            {columns.map(day => <th key={day}>{dayLabel(day)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(time => (
            <tr key={time}>
              <td className="wkd-matrix-time">{time}</td>
              {columns.map(day => {
                const here = cells.get(`${day}|${time}`) || [];
                if (here.length === 0) return <td key={day} />;
                return (
                  <td key={day}>
                    <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
                      {here.map(session => (
                        <button
                          key={session.key}
                          type="button"
                          className={['wkd-slot-btn', session.selected ? 'is-selected' : '', session.tone === 'manager' ? 'is-manager' : ''].filter(Boolean).join(' ')}
                          data-key={session.key}
                          aria-pressed={Boolean(session.selected)}
                          aria-label={session.label}
                          title={session.label}
                          disabled={!session.selectable}
                          onClick={() => onToggle(session.key)}
                        >
                          {session.hiddenText && <small className="wkd-sr-only">{session.hiddenText}</small>}
                          <span className="wkd-sr-only">{session.label}</span>
                          {session.seats != null && <span className="wkd-slot-seats" aria-hidden="true">{session.seats}</span>}
                        </button>
                      ))}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The colour key above a SessionMatrix. `items`: [{ tone: 'available'|'selected'|'full'|'manager'|null, text }]. */
export function SessionMatrixLegend({ items }) {
  return (
    <div className="wkd-legend">
      {items.map(item => (
        <span key={item.text} className="wkd-legend-item">
          {item.tone && <span className={`wkd-dot-sample is-${item.tone}`} />}
          {item.tone ? ' ' : ''}{item.text}
        </span>
      ))}
    </div>
  );
}
