import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TicketSessionPicker } from './TicketSessionPicker';

const option = (reference, over = {}) => ({ sessionReference: reference, start: '2026-12-01T02:00:00Z', end: '2026-12-01T04:00:00Z', remainingCapacity: 3, remainingRescheduleQuota: 1, selectable: true, requiresManager: true, managerRules: ['ADVANCE_CHANGE_WINDOW_EXPIRED'], priceIncreaseAmountVnd: '0', ...over });
const show = (options, labels) => render(
  <TicketSessionPicker ticketCode="TK-1" type="ADVANCE" onSelect={vi.fn()} labels={labels}
    loadOptions={() => Promise.resolve({ perFromSession: [{ fromSessionReference: 'f1', sourceChangeable: true, options }] })} />,
);
const labels = { allNeedManager: rules => `All need approval (${rules})` };

describe('TicketSessionPicker Manager note (FR-044a)', () => {
  it('says once that every option needs a Manager', async () => {
    show([option('a'), option('b')], labels);
    expect(await screen.findByRole('note')).toHaveTextContent('All need approval (less than 24 hours before the session)');
    expect(screen.queryByRole('option', { name: /Needs a Manager/ })).not.toBeInTheDocument();
  });

  it('keeps the text on each option when only some need a Manager', async () => {
    show([option('a'), option('b', { requiresManager: false, managerRules: [] })], labels);
    expect(await screen.findAllByRole('option', { name: /Needs a Manager/ })).toHaveLength(1);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('keeps the text on each option for a screen that gives no shared label', async () => {
    show([option('a'), option('b')]);
    expect(await screen.findAllByRole('option', { name: /Needs a Manager/ })).toHaveLength(2);
  });
});
