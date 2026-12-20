import React, { useEffect, useMemo, useRef, useState } from 'react';
import './sessionCalendarPicker.css';

const WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DEFAULT_RANGE_DAYS = 5;

export function vietnamDayKey(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function vietnamTimeKey(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}

function parseYmd(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysYmd(ymd, days) {
  const next = parseYmd(ymd);
  next.setDate(next.getDate() + days);
  return formatYmd(next);
}

function enumerateDates(fromYmd, toYmd, maxDays = 31) {
  if (!fromYmd || !toYmd) return [];
  const start = parseYmd(fromYmd);
  const end = parseYmd(toYmd);
  const list = [];
  const cur = new Date(start);
  while (cur <= end && list.length < maxDays) {
    list.push(formatYmd(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return list;
}

function formatShortDate(ymd) {
  if (!ymd) return '';
  const [, m, d] = ymd.split('-');
  return `${d}/${m}`;
}

function formatFullDate(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

function monthIndexOf(ymd) {
  const [y, m] = ymd.split('-').map(Number);
  return { year: y, month: m - 1 };
}

function monthKey(m) {
  return m.year * 12 + m.month;
}

export function buildMonthGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(formatYmd(new Date(year, monthIndex, day)));
  }
  return cells;
}

function formatSelectedSummary(session, language) {
  if (!session) return '';
  const day = vietnamDayKey(session.startAt);
  const start = vietnamTimeKey(session.startAt);
  const end = session.endAt ? vietnamTimeKey(session.endAt) : '';
  const timeText = end ? `${start} – ${end}` : start;
  const dateText = formatFullDate(day);
  const loc = session.locationName ? ` · ${session.locationName}` : '';
  return language === 'en'
    ? `${timeText}, ${dateText}${loc}`
    : `${timeText}, ngày ${dateText}${loc}`;
}

/**
 * Reusable Atelier Light Schedule Matrix Table matching WorkshopDetailPage:
 * - Branch selector (defaults to first available branch so each Time x Date cell shows 1 dot)
 * - Date-range popover picker (defaults to first 5 days from earliest available session)
 * - Time x Date matrix with dots (orange = available, green = selected, grey = unavailable)
 */
export function SessionCalendarPicker({
  sessions = [],
  places = [],
  selectedPlace = '',
  onPlaceChange,
  value = '',
  onChange,
  language = 'vi',
  emptyText = '',
  disabled = false,
}) {
  const isEn = language === 'en';
  const weekdays = isEn ? WEEKDAYS_EN : WEEKDAYS_VI;

  // Determine earliest and latest available session date in Vietnam timezone
  const { minDate, maxDate } = useMemo(() => {
    const days = sessions.map(s => vietnamDayKey(s.startAt)).filter(Boolean).sort();
    return {
      minDate: days[0] || '',
      maxDate: days[days.length - 1] || '',
    };
  }, [sessions]);

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [pickingEnd, setPickingEnd] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const pickerRef = useRef(null);

  useEffect(() => {
    if (!minDate) {
      setFrom('');
      setTo('');
      return;
    }
    const defaultTo = addDaysYmd(minDate, DEFAULT_RANGE_DAYS - 1);
    const nextTo = maxDate && defaultTo > maxDate ? maxDate : defaultTo;
    setFrom(prev => (prev && prev >= minDate && prev <= maxDate ? prev : minDate));
    setTo(prev => (prev && prev >= minDate && prev <= maxDate ? prev : nextTo));
    setCalMonth(monthIndexOf(minDate));
  }, [minDate, maxDate]);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onOutside = event => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) setPickerOpen(false);
    };
    const onKey = event => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  const openPicker = () => {
    setDraftFrom(from || minDate);
    setDraftTo(to || maxDate);
    setPickingEnd(false);
    if (from || minDate) setCalMonth(monthIndexOf(from || minDate));
    setPickerOpen(true);
  };

  const handleDayClick = ymd => {
    if (!pickingEnd) {
      setDraftFrom(ymd);
      setDraftTo(ymd);
      setPickingEnd(true);
      return;
    }
    if (ymd < draftFrom) {
      setDraftFrom(ymd);
      setDraftTo(draftFrom);
    } else {
      setDraftTo(ymd);
    }
    setPickingEnd(false);
  };

  const applyRange = () => {
    const nextFrom = draftFrom || minDate;
    const nextTo = draftTo || nextFrom;
    setFrom(nextFrom);
    setTo(nextTo);
    setPickerOpen(false);
    // Clear selected session if outside the newly applied range
    if (value) {
      const selected = sessions.find(s => s.sessionReference === value);
      const selectedDay = selected ? vietnamDayKey(selected.startAt) : '';
      if (selectedDay && (selectedDay < nextFrom || selectedDay > nextTo)) {
        onChange?.('');
      }
    }
  };

  const dateCols = useMemo(() => enumerateDates(from, to, 14), [from, to]);

  const { timeRows, matrixMap, visibleCount } = useMemo(() => {
    const map = new Map();
    const times = new Set();
    let count = 0;
    sessions.forEach(s => {
      const dk = vietnamDayKey(s.startAt);
      const tk = vietnamTimeKey(s.startAt);
      if (!dk || !tk) return;
      if (from && dk < from) return;
      if (to && dk > to) return;
      times.add(tk);
      const key = `${dk}|${tk}`;
      map.set(key, s);
      count += 1;
    });
    return {
      timeRows: [...times].sort(),
      matrixMap: map,
      visibleCount: count,
    };
  }, [sessions, from, to]);

  const selectedSession = useMemo(
    () => sessions.find(s => s.sessionReference === value) || null,
    [sessions, value],
  );

  const minMonth = minDate ? monthIndexOf(minDate) : calMonth;
  const maxMonth = maxDate ? monthIndexOf(maxDate) : calMonth;
  const canPrev = monthKey(calMonth) > monthKey(minMonth);
  const canNext = monthKey(calMonth) < monthKey(maxMonth);
  const calCells = useMemo(() => buildMonthGrid(calMonth.year, calMonth.month), [calMonth]);

  return (
    <div className="rmx-root">
      {/* Filter row matching WorkshopDetailPage */}
      <div className="rmx-filter-card">
        {places.length > 0 && (
          <div className="rmx-filter-field">
            <label className="rmx-filter-label" htmlFor="rmx-branch-select">
              {isEn ? 'Branch' : 'Chi nhánh'}
            </label>
            <select
              id="rmx-branch-select"
              className="rmx-select"
              value={selectedPlace}
              disabled={disabled || places.length <= 1}
              onChange={event => onPlaceChange?.(event.target.value)}
            >
              {places.map(name => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>
        )}

        {minDate && (
          <div className="rmx-filter-field rmx-date-wrap" ref={pickerRef}>
            <span className="rmx-filter-label">{isEn ? 'Date range' : 'Thời gian'}</span>
            <button
              type="button"
              className="rmx-date-trigger"
              disabled={disabled}
              aria-expanded={pickerOpen}
              onClick={() => (pickerOpen ? setPickerOpen(false) : openPicker())}
            >
              <span>{formatShortDate(from)} – {formatShortDate(to)}</span>
              <span className="material-symbols-outlined rmx-date-icon" aria-hidden="true">calendar_month</span>
            </button>

            {pickerOpen && (
              <div className="rmx-date-popover" role="dialog" aria-label={isEn ? 'Choose date range' : 'Chọn khoảng ngày'}>
                <div className="rmx-cal-header">
                  <button
                    type="button"
                    className="rmx-cal-nav"
                    aria-label={isEn ? 'Previous month' : 'Tháng trước'}
                    disabled={!canPrev}
                    onClick={() => setCalMonth(m => {
                      const d = new Date(m.year, m.month - 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
                  </button>
                  <span className="rmx-cal-month">
                    {isEn
                      ? `${String(calMonth.month + 1).padStart(2, '0')}/${calMonth.year}`
                      : `Tháng ${String(calMonth.month + 1).padStart(2, '0')}/${calMonth.year}`}
                  </span>
                  <button
                    type="button"
                    className="rmx-cal-nav"
                    aria-label={isEn ? 'Next month' : 'Tháng sau'}
                    disabled={!canNext}
                    onClick={() => setCalMonth(m => {
                      const d = new Date(m.year, m.month + 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                  </button>
                </div>

                <div className="rmx-cal-grid">
                  {weekdays.map(dayName => (
                    <div key={dayName} className="rmx-cal-weekday">{dayName}</div>
                  ))}
                  {calCells.map((ymd, idx) => {
                    if (!ymd) return <div key={`empty-${idx}`} />;
                    const outOfBounds = ymd < minDate || ymd > maxDate;
                    const isStart = ymd === draftFrom;
                    const isEnd = ymd === draftTo;
                    const isEndpoint = isStart || isEnd;
                    const isInRange = !isEndpoint && ymd > draftFrom && ymd < draftTo;
                    const cls = [
                      'rmx-cal-day',
                      isEndpoint ? 'is-endpoint' : '',
                      isStart ? 'is-range-start' : '',
                      isEnd ? 'is-range-end' : '',
                      isInRange ? 'is-in-range' : '',
                    ].filter(Boolean).join(' ');
                    return (
                      <button
                        key={ymd}
                        type="button"
                        className={cls}
                        disabled={outOfBounds}
                        aria-pressed={isEndpoint}
                        aria-label={formatFullDate(ymd)}
                        onClick={() => handleDayClick(ymd)}
                      >
                        {Number(ymd.slice(8))}
                      </button>
                    );
                  })}
                </div>

                <p className="rmx-cal-preview">
                  {formatFullDate(draftFrom)} – {formatFullDate(draftTo)}
                </p>

                <button type="button" className="rmx-btn-apply" onClick={applyRange}>
                  {isEn ? 'Apply' : 'Áp dụng'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Matrix Table Card */}
      <div className="rmx-schedule-card">
        <div className="rmx-schedule-head">
          <h4 className="rmx-h4">{isEn ? 'Available schedule' : 'Lịch khả dụng'}</h4>
          <span className="rmx-picked-badge">
            {isEn ? `(selected ${selectedSession ? 1 : 0}/1)` : `(đã chọn ${selectedSession ? 1 : 0}/1)`}
          </span>
        </div>

        <div className="rmx-legend">
          <span className="rmx-legend-item">
            <span className="rmx-dot-sample is-available" />
            {isEn ? 'Available' : 'Còn chỗ'}
          </span>
          <span className="rmx-legend-item">
            <span className="rmx-dot-sample is-selected" />
            {isEn ? 'Selected' : 'Đang chọn'}
          </span>
          <span className="rmx-legend-item">
            <span className="rmx-dot-sample is-full" />
            {isEn ? 'Unavailable' : 'Hết chỗ'}
          </span>
        </div>

        {visibleCount === 0 ? (
          <div className="rmx-empty">
            <span className="material-symbols-outlined rmx-empty-icon" aria-hidden="true">event_busy</span>
            <p>{emptyText || (isEn ? 'No available sessions in this date range.' : 'Không có ca phù hợp trong khoảng ngày đã chọn.')}</p>
          </div>
        ) : (
          <div className="rmx-table-scroll">
            <table className="rmx-matrix">
              <thead>
                <tr>
                  <th className="rmx-matrix-time">{isEn ? 'Time' : 'Giờ'}</th>
                  {dateCols.map(dk => (
                    <th key={dk}>{formatShortDate(dk)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {timeRows.map(tk => (
                  <tr key={tk}>
                    <td className="rmx-matrix-time">{tk}</td>
                    {dateCols.map(dk => {
                      const session = matrixMap.get(`${dk}|${tk}`);
                      if (!session) return <td key={dk} />;
                      const isSelected = value === session.sessionReference;
                      const selectable = session.selectable !== false;
                      const label = formatSelectedSummary(session, language);
                      return (
                        <td key={dk}>
                          <button
                            type="button"
                            className={`rmx-slot-btn${isSelected ? ' is-selected' : ''}`}
                            aria-pressed={isSelected}
                            aria-label={label}
                            title={label}
                            disabled={disabled || !selectable}
                            onClick={() => onChange?.(session.sessionReference)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedSession && (
          <div className="rmx-selected-summary" aria-live="polite">
            <strong>{isEn ? 'Selected session:' : 'Ca đã chọn:'}</strong>{' '}
            <span>{formatSelectedSummary(selectedSession, language)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
