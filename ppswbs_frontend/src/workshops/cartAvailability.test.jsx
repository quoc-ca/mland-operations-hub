import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';
import { addCartLine, clearCart } from './cartStorage';

const SESSION = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const add = participantCount => addCartLine({
  packageId: 5, packageName: 'Gói A', pricePerParticipantVnd: 500000, locationId: 2,
  sessionReferences: [SESSION], participantCount, maxParticipants: 8,
});
const sessions = list => ({
  'GET /api/v1/workshop-packages/5/locations': json(200, [{ id: 2, name: 'MLAND Quận 1' }]),
  'GET /api/v1/workshop-packages/5/sessions': json(200, list),
});
const open = () => renderRoutes(workshopRoutes, { path: '/workshop-booking/cart', session: fakeSession('signed-out') });

describe('003.1 cart seat availability', () => {
  beforeEach(() => { clearCart(); });

  it('blocks a line whose session is no longer open for sale', async () => {
    add(6);
    mockFetch(sessions([]));
    open();

    expect(await screen.findByText(/đã hết chỗ hoặc không còn mở đặt/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Chọn dòng 1' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Chọn tất cả các dòng' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' })).toBeDisabled();
  });

  it('asks to reduce the tickets, and frees the line once they fit', async () => {
    const user = userEvent.setup();
    add(3);
    mockFetch(sessions([{ sessionReference: SESSION, customerSelectable: true, remainingCapacity: 2 }]));
    open();

    expect(await screen.findByText(/chỉ còn 2 chỗ/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Giảm.*1/ }));

    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Chọn dòng 1' })).toBeEnabled());
    expect(screen.queryByText(/chỉ còn 2 chỗ/)).not.toBeInTheDocument();
  });

  it('marks the line a refused quote names and words it for the customer', async () => {
    const user = userEvent.setup();
    add(1);
    mockFetch({
      ...sessions([{ sessionReference: SESSION, customerSelectable: true, remainingCapacity: 4 }]),
      'POST /api/v1/workshop-cart-quotes': json(409, {
        code: 'CART_LINE_UNAVAILABLE', detail: 'A session in the cart is not currently available', failingLines: [0],
      }),
    });
    open();

    await user.click(await screen.findByRole('checkbox', { name: 'Chọn dòng 1' }));
    await user.click(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' }));

    expect(await screen.findByText(/Có dòng trong giỏ hiện không đặt được/)).toBeInTheDocument();
    expect(screen.getByText(/đã hết chỗ hoặc không còn mở đặt/)).toBeInTheDocument();
  });
});
