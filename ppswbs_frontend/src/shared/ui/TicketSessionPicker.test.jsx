import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicketSessionPicker } from './TicketSessionPicker';
import { pickerGrid, slotLabels, slotOf } from '../../test/sessionPicker';

/** 003.3 FR-044a (T181): a two-session ticket is answered one session at a time; both together returns pairs. */

const A = 'aaaaaaaa-0000-4000-8000-000000000001';
const B = 'aaaaaaaa-0000-4000-8000-000000000002';
const A2 = 'bbbbbbbb-0000-4000-8000-000000000001';
const B2 = 'bbbbbbbb-0000-4000-8000-000000000002';
const C2 = 'bbbbbbbb-0000-4000-8000-000000000003';
const at = (day, hour) => `2026-12-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00`;
const win = (start, end) => `${start}|${end}`;
const option = (reference, day, hour, over = {}) => ({ sessionReference: reference, start: at(day, hour), end: at(day, hour + 2), remainingCapacity: 2, selectable: true, ...over });

const base = {
  allowance: { exhausted: false }, windowOpen: true,
  perFromSession: [
    { fromSessionReference: A, start: at(1, 9), end: at(1, 11), sourceChangeable: true, options: [option(A2, 3, 9)] },
    { fromSessionReference: B, start: at(2, 9), end: at(2, 11), sourceChangeable: true, options: [] },
  ],
};

describe('TicketSessionPicker', () => {
  it('lists one session at a time and reports the choice as one from and one target', async () => {
    const loadOptions = vi.fn(async () => base);
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={loadOptions} onSelect={onSelect} formatWindow={win} />);

    await user.click((await screen.findAllByRole('radio'))[0]);
    await user.click(slotOf(pickerGrid('to-T1'), A2));

    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ fromSessionReferences: [A], targetSessionReferences: [A2], requiresManager: undefined }));
    expect(loadOptions).toHaveBeenCalledWith([]);
    expect(screen.getByRole('status')).toHaveTextContent(`Chosen: ${at(3, 9)}|${at(3, 11)} · 2 seats left`);
  });

  it('shows the sessions as a date × time grid: one column per day, one row per start time', async () => {
    const data = { ...base, perFromSession: [{ ...base.perFromSession[0], options: [option(A2, 3, 9), option(B2, 3, 13), option(C2, 4, 9)] }] };
    render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={async () => data} onSelect={() => {}} formatWindow={win} />);

    await waitFor(() => expect(pickerGrid('to-T1')).toBeTruthy());
    const headers = Array.from(pickerGrid('to-T1').querySelectorAll('th')).map(cell => cell.textContent);
    expect(headers).toEqual(['Time', 'Thu 03/12', 'Fri 04/12']);
    const rows = Array.from(pickerGrid('to-T1').querySelectorAll('tbody tr')).map(row => row.firstChild.textContent);
    expect(rows).toEqual(['09:00', '13:00']);
  });

  it('shows the ticket’s own branch first and lets the user switch branch', async () => {
    const data = { ...base, perFromSession: [{ ...base.perFromSession[0], options: [
      option(A2, 3, 9, { locationReference: 1, locationName: 'Hoàn Kiếm' }),
      option(B2, 3, 9, { locationReference: 2, locationName: 'Tây Hồ' }),
    ] }] };
    const user = userEvent.setup();
    render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={async () => data} onSelect={() => {}} formatWindow={win} preferredLocation={{ reference: 2, name: 'Tây Hồ' }} />);

    await waitFor(() => expect(pickerGrid('to-T1')).toBeTruthy());
    expect(slotLabels(pickerGrid('to-T1'))).toEqual([expect.stringMatching(/^Tây Hồ – /)]);
    await user.selectOptions(document.querySelector('select[name="to-T1-branch"]'), 'ref:1');
    expect(slotLabels(pickerGrid('to-T1'))).toEqual([expect.stringMatching(/^Hoàn Kiếm – /)]);
  });

  it('names the change quota of a session only when it takes one more change', async () => {
    const data = { ...base, perFromSession: [{ ...base.perFromSession[0], options: [option(A2, 3, 9, { remainingRescheduleQuota: 2 }), option(B2, 3, 13, { remainingRescheduleQuota: 1 })] }] };
    render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={async () => data} onSelect={() => {}} formatWindow={win} />);

    await waitFor(() => expect(pickerGrid('to-T1')).toBeTruthy());
    const [two, one] = slotLabels(pickerGrid('to-T1'));
    expect(two).not.toMatch(/change/);
    expect(one).toMatch(/this session takes one more change only$/);
  });

  it('asks for both sessions, then picks the new first session and a second one that pairs with it', async () => {
    const pair = (second, over = {}) => ({ sessionReferences: [A2, second], selectable: true, requiresManager: false, managerRules: [], priceIncreaseAmountVnd: '0',
      sessions: [{ sessionReference: A2, start: at(3, 9), end: at(3, 11), remainingCapacity: 2 }, { sessionReference: second, start: at(5, 9), end: at(5, 11), remainingCapacity: 1 }], ...over });
    const loadOptions = vi.fn(async from => (from.length === 2
      ? { ...base, pairs: [pair(B2, { requiresManager: true, managerRules: ['RESCHEDULE_QUOTA_EXHAUSTED'] })] }
      : base));
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={loadOptions} onSelect={onSelect} formatWindow={win} />);

    await user.click(await screen.findByRole('radio', { name: /Both sessions together/ }));
    expect(loadOptions).toHaveBeenLastCalledWith([A, B]);
    await waitFor(() => expect(pickerGrid('pair-first-T1')).toBeTruthy());
    expect(pickerGrid('pair-T1')).toBeNull();
    await user.click(slotOf(pickerGrid('pair-first-T1'), A2));
    await user.click(slotOf(pickerGrid('pair-T1'), `${A2}>${B2}`));

    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({
      fromSessionReferences: [A, B], targetSessionReferences: [A2, B2], requiresManager: true,
    }));
  });

  it('disables a session that cannot be changed and offers no pair option then', async () => {
    const data = { ...base, perFromSession: [{ ...base.perFromSession[0], sourceChangeable: false, sourceReasonCode: 'INVALID_REPLACEMENT', options: [] }, base.perFromSession[1]] };
    render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={async () => data} onSelect={() => {}} formatWindow={win} />);

    const radios = await screen.findAllByRole('radio');
    expect(radios[0]).toBeDisabled();
    expect(screen.queryByRole('radio', { name: /Both sessions together/ })).toBeNull();
  });

  it('skips the session choice for a one-session ticket and shows the new sessions straight away', async () => {
    const data = { ...base, perFromSession: [base.perFromSession[0]] };
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={async () => data} onSelect={onSelect} formatWindow={win} />);

    await waitFor(() => expect(pickerGrid('to-T1')).toBeTruthy());
    expect(screen.queryByRole('radio')).toBeNull();
    await user.click(slotOf(pickerGrid('to-T1'), A2));
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ fromSessionReferences: [A], targetSessionReferences: [A2] }));

    // Pressing the chosen session again clears the choice.
    await user.click(slotOf(pickerGrid('to-T1'), A2));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('clears the choice when the type changes and reloads the list', async () => {
    const loadOptions = vi.fn(async () => base);
    const onSelect = vi.fn();
    const { rerender } = render(<TicketSessionPicker ticketCode="T1" type="ADVANCE" loadOptions={loadOptions} onSelect={onSelect} formatWindow={win} />);
    await screen.findAllByRole('radio');
    rerender(<TicketSessionPicker ticketCode="T1" type="LATE_ARRIVAL" loadOptions={loadOptions} onSelect={onSelect} formatWindow={win} />);
    await screen.findAllByRole('radio');

    expect(loadOptions).toHaveBeenCalledTimes(2);
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });
});
