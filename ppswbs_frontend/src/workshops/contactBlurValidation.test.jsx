import React, { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartQuotePanel } from './CartQuotePanel';
import { EMPTY_CONTACT } from './contactValidation';

const QUOTE = { paymentMode: 'FULL', lines: [], grossVnd: 0, finalTotalVnd: 0, groupCollectionVnd: 0, remainingAtCheckoutVnd: 0 };

function Host() {
  const [contact, setContact] = useState(EMPTY_CONTACT);
  return <CartQuotePanel quote={QUOTE} contact={contact} onContactChange={setContact} onConfirm={() => {}} onCancel={() => {}} />;
}

describe('booking contact is checked when a field loses focus', () => {
  it('shows the email and phone messages on blur and clears them once fixed', async () => {
    const user = userEvent.setup();
    const { container } = render(<Host />);
    const email = container.querySelector('input[type="email"]');
    const phone = container.querySelector('#booking-contact-phone');

    await user.type(email, 'abc');
    expect(screen.queryByText(/email/i, { selector: 'small' })).toBeNull();
    await user.click(phone);
    expect(container.querySelectorAll('small').length).toBe(1);

    await user.type(phone, '12');
    await user.click(email);
    expect(container.querySelectorAll('small').length).toBe(2);

    await user.type(email, '@mland.vn');
    await user.clear(phone);
    await user.type(phone, '0912345678');
    expect(container.querySelectorAll('small').length).toBe(0);
  });
});
