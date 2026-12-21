import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { TicketSessionPicker } from './TicketSessionPicker';
import { pickerGrid, slotLabels } from '../../test/sessionPicker';

const option = (reference, over = {}) => ({ sessionReference: reference, start: '2026-12-01T09:00:00', end: '2026-12-01T11:00:00', remainingCapacity: 3, remainingRescheduleQuota: 2, selectable: true, requiresManager: true, managerRules: ['ADVANCE_CHANGE_WINDOW_EXPIRED'], priceIncreaseAmountVnd: '0', ...over });
const show = (options, labels) => render(
  <TicketSessionPicker ticketCode="TK-1" type="ADVANCE" onSelect={vi.fn()} labels={labels}
    loadOptions={() => Promise.resolve({ perFromSession: [{ fromSessionReference: 'f1', sourceChangeable: true, options }] })} />,
);
const labels = { allNeedManager: rules => `All need approval (${rules})` };
const managerSlots = () => slotLabels(pickerGrid('to-TK-1')).filter(label => /Needs a Manager/.test(label));

describe('TicketSessionPicker Manager note (FR-044a)', () => {
  it('says once that every option needs a Manager', async () => {
    show([option('a'), option('b', { start: '2026-12-01T13:00:00', end: '2026-12-01T15:00:00' })], labels);
    expect(await screen.findByRole('note')).toHaveTextContent('All need approval (less than 24 hours before the session)');
    await waitFor(() => expect(pickerGrid('to-TK-1')).toBeTruthy());
    expect(managerSlots()).toHaveLength(0);
    expect(pickerGrid('to-TK-1').querySelector('.is-manager')).toBeNull();
  });

  it('keeps the text and the amber mark on each choice when only some need a Manager', async () => {
    show([option('a'), option('b', { start: '2026-12-01T13:00:00', end: '2026-12-01T15:00:00', requiresManager: false, managerRules: [] })], labels);
    await waitFor(() => expect(pickerGrid('to-TK-1')).toBeTruthy());
    expect(managerSlots()).toHaveLength(1);
    expect(pickerGrid('to-TK-1').querySelectorAll('.is-manager')).toHaveLength(1);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('keeps the text on each choice for a screen that gives no shared label', async () => {
    show([option('a'), option('b', { start: '2026-12-01T13:00:00', end: '2026-12-01T15:00:00' })]);
    await waitFor(() => expect(pickerGrid('to-TK-1')).toBeTruthy());
    expect(managerSlots()).toHaveLength(2);
  });
});
