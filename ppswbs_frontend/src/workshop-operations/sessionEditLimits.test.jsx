import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SessionEditForm } from './components/SessionAdminForms';

const SESSION = {
  id: 7, locationId: 1, slotId: 'S1', workshopDate: '2026-12-10', capacity: 10, version: 1,
  scheduledStartAt: '2026-12-10T02:00:00Z', scheduledEndAt: '2026-12-10T04:00:00Z',
  checkInOpensAt: '2026-12-10T01:00:00Z', checkInOpeningSource: 'DEFAULT',
};

function setup() {
  const api = { updateSession: vi.fn(() => Promise.resolve({})) };
  const { container } = render(<SessionEditForm api={api} session={SESSION} />);
  const capacity = container.querySelector('input[type="number"]');
  const opening = container.querySelector('input[type="datetime-local"]');
  const submit = () => fireEvent.submit(container.querySelector('form'));
  return { api, capacity, opening, submit };
}

describe('SessionEditForm limits', () => {
  it('refuses a capacity beyond what the server can store without calling the API', () => {
    const { api, capacity, submit } = setup();
    fireEvent.change(capacity, { target: { value: '100000000000000000000' } });
    submit();
    expect(api.updateSession).not.toHaveBeenCalled();
    expect(screen.getByText(/1 trở lên|1 or more/)).toBeInTheDocument();
  });

  it('refuses a check-in opening after the session start', () => {
    const { api, opening, submit } = setup();
    // 23:00 local on the session day is after the 02:00Z start in any common test time zone.
    fireEvent.change(opening, { target: { value: '2026-12-10T23:00' } });
    submit();
    expect(api.updateSession).not.toHaveBeenCalled();
  });
});
