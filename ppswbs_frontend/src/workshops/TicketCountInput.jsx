import React, { useState } from 'react';

/**
 * The ticket-count box between "−" and "+". What is being typed is kept as text until the box is left, so it can be
 * emptied and retyped ("12" is not read as 1 first). A whole number from `min` up is reported at once; one above `max`
 * is reported as `max`. Leaving the box shows the count in force again.
 */
export function TicketCountInput({ value, min = 1, max, onCommit, ...rest }) {
  const [draft, setDraft] = useState(null);
  const change = event => {
    const text = event.target.value;
    const next = Number(text);
    if (text === '' || !Number.isInteger(next) || next < min) {
      setDraft(text);
      return;
    }
    const held = max ? Math.min(next, max) : next;
    setDraft(held === next ? text : null);
    if (held !== value) onCommit(held);
  };
  return (
    <input
      {...rest}
      type="number"
      min={min}
      max={max || undefined}
      value={draft ?? value}
      onChange={change}
      onBlur={() => setDraft(null)}
    />
  );
}
