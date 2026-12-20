import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { AuthProvider } from '../shared/auth/AuthProvider';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';
import { WorkshopDetailPage } from './WorkshopDetailPage';

const futureDay = offset => {
  const d = new Date(Date.now() + offset * 24 * 3600 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const sessionsOf = count => Array.from({ length: count }, (_, i) => {
  const ymd = futureDay(i + 1);
  return {
    sessionReference: `s-${i + 1}`,
    scheduledStart: `${ymd}T09:00:00Z`,
    scheduledEnd: `${ymd}T11:00:00Z`,
    remainingCapacity: 8,
    customerSelectable: true,
  };
});

function renderPage(sessionCount, extra = {}) {
  const calls = mockFetch({
    'GET /api/v1/workshop-packages/145': json(200, {
      packageId: 145,
      name: 'Silver 925',
      description: 'Tự tay làm nhẫn bạc',
      publicPrice: 900000,
      requiredSessionCount: 1,
    }),
    'GET /api/v1/workshop-packages/145/locations': json(200, [{ id: 1, name: 'Thủ Đức' }]),
    'GET /api/v1/workshop-packages/145/sessions': json(200, sessionsOf(sessionCount)),
    ...extra,
  });
  render(
    <I18nProvider initialLanguage="vi">
      <AuthProvider source={fakeSession('signed-out')}>
        <MemoryRouter><WorkshopDetailPage packageId="145" /></MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  );
  return calls;
}

const sessionButtons = () => screen.getAllByRole('button', { pressed: false });

describe('schedule matrix & Sub div 4 reveal/disable lifecycle', () => {
  it('hides Sub div 4 initially, reveals on slot pick, and disables when unselected', async () => {
    const user = userEvent.setup();
    renderPage(4);

    await screen.findAllByRole('button', { pressed: false });
    expect(screen.queryByRole('button', { name: 'Đặt ngay' })).toBeNull();

    await user.click(sessionButtons()[0]);
    expect(screen.getByRole('button', { name: 'Đặt ngay' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Thêm vào giỏ' })).toBeEnabled();

    await user.click(screen.getByRole('button', { pressed: true }));
    expect(screen.getByRole('button', { name: 'Đặt ngay' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Thêm vào giỏ' })).toBeDisabled();
  });
});

describe('package reviews in Div 4 use cursor pagination (10 per load)', () => {
  it('loads 10 reviews and supports "Xem thêm đánh giá"', async () => {
    const user = userEvent.setup();
    let pageCall = 0;
    const calls = renderPage(3, {
      'GET /api/v1/reviews': () => {
        pageCall += 1;
        if (pageCall === 1) {
          return json(200, {
            aggregate: { count: 12, averageRating: 4.6 },
            nextCursor: 'cur-2',
            items: [{
              id: 'r1',
              rating: 5,
              bodyText: 'Rất đáng học',
              maskedDisplayName: 'H*** Quốc',
              createdAt: '2026-11-05T10:00:00Z',
            }],
          });
        }
        return json(200, {
          aggregate: { count: 12, averageRating: 4.6 },
          nextCursor: null,
          items: [{
            id: 'r2',
            rating: 4,
            bodyText: 'Rất vui',
            maskedDisplayName: 'M*** Anh',
            createdAt: '2026-11-06T10:00:00Z',
          }],
        });
      },
    });

    expect(await screen.findByText('Rất đáng học')).toBeInTheDocument();
    expect(calls.find(call => call.path === '/api/v1/reviews').query).toMatchObject({ packageId: '145', limit: '10' });
    expect(screen.getByText(/4\.6/)).toBeInTheDocument();
    expect(screen.getByText('12 Đánh giá')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Xem thêm đánh giá' }));
    expect(await screen.findByText('Rất vui')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem thêm đánh giá' })).toBeNull();
  });

  it('says so when the package has no review yet', async () => {
    renderPage(3, { 'GET /api/v1/reviews': json(200, { aggregate: { count: 0, averageRating: 0 }, items: [] }) });

    expect(await screen.findByText('Gói này chưa có đánh giá công khai.')).toBeInTheDocument();
  });
});

describe('"Đặt ngay" carries the chosen session to the checkout', () => {
  it('opens /book with the branch, the session, the ticket count and the dates', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/v1/workshop-packages/145': json(200, {
        packageId: 145,
        name: 'Silver 925',
        publicPrice: 900000,
        requiredSessionCount: 1,
        minParticipants: 1,
        maxParticipants: 4,
      }),
      'GET /api/v1/workshop-packages/145/locations': json(200, [{ id: 1, name: 'Thủ Đức' }]),
      'GET /api/v1/workshop-packages/145/sessions': json(200, sessionsOf(3)),
      'POST /api/v1/workshop-cart-quotes': json(503, { code: 'DEPENDENCY_UNAVAILABLE' }),
    });
    const { router } = renderRoutes(workshopRoutes, { path: '/workshops/145', session: fakeSession('signed-out') });

    await screen.findAllByRole('button', { pressed: false });
    await user.click(sessionButtons()[0]);
    await user.click(screen.getByRole('button', { name: 'Tăng số vé' }));
    await user.click(screen.getByRole('button', { name: 'Đặt ngay' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/workshops/145/book'));
    expect(router.state.location.search).toMatch(/^\?locationId=1&session=s-1&participants=2&from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$/);
  });
});

describe('deposit in force (003.1 FR-069)', () => {
  it('shows the amount read from the booking settings', async () => {
    renderPage(1, { 'GET /api/v1/workshop-booking-settings': json(200, { depositPerTicketVnd: 350000 }) });

    expect(await screen.findByText(/đặt cọc tối đa 350\.000\s₫ mỗi vé/)).toBeInTheDocument();
  });

  it('shows no number when the settings cannot be read', async () => {
    renderPage(1, { 'GET /api/v1/workshop-booking-settings': json(503, { code: 'DEPENDENCY_UNAVAILABLE' }) });

    expect(await screen.findByText(/đặt cọc mỗi vé khi giữ chỗ/)).toBeInTheDocument();
    expect(screen.queryByText(/200\.000/)).toBeNull();
  });
});
