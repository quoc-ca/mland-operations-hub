import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../shared/auth/AuthProvider';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { fakeSession, json, mockFetch } from '../test/render';
import HomePage from '../features/landing/HomePage';
import { addCartLine, clearCart } from './cartStorage';
import { WorkshopBookingPage } from './WorkshopBookingPage';
import { WorkshopCartPage } from './WorkshopCartPage';
import { WorkshopDetailPage } from './WorkshopDetailPage';
import { WorkshopListPage } from './WorkshopListPage';

/**
 * 003.1 T106 / FR-052: the five public package surfaces show one ticket's price after the best automatic discount,
 * drawn by Feature 006's public gate (publicOffers.js), never computed here. Package 7 costs 500 000 ₫; a 10 %
 * automatic discount capped at 80 000 ₫ makes it 450 000 ₫.
 */
const PACKAGE = { packageId: 7, name: 'Silverclay 2 phiên', description: 'Mô tả', publicPrice: 500000, requiredSessionCount: 1, minParticipants: 1, maxParticipants: 4 };
const auto = patch => ({
  id: '1', kind: 'AUTO_DISCOUNT', scope: 'WORKSHOP', name: 'Giảm workshop', code: null, createdAt: '2026-11-01T00:00:00Z',
  discount: { kind: 'PERCENT', percentage: '10', maxDiscountAmount: '80000' }, minimumEligibleAmount: '0',
  targets: { packageIds: ['7'] }, ...patch,
});
const voucher = patch => auto({ id: '3', kind: 'VOUCHER', code: 'MLWS2026', name: 'Voucher workshop', targets: {}, discount: { kind: 'PERCENT', percentage: '30', maxDiscountAmount: '200000' }, ...patch });

// One price after the best voucher: 500 000 -10 % automatic = 450 000, then the 30 % voucher = 315 000.
const DISCOUNTED = /450[.,\s]?000/;
const AFTER_VOUCHER = /315[.,\s]?000/;
const ORIGINAL = /500[.,\s]?000/;

function renderPage(element, handlers, session = fakeSession('signed-out')) {
  const calls = mockFetch(handlers);
  render(
    <I18nProvider initialLanguage="vi">
      <AuthProvider source={session}>
        <MemoryRouter>{element}</MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  );
  return calls;
}

const promotions = items => ({ 'GET /api/v1/promotions': json(200, { items }) });
const promotionsDown = { 'GET /api/v1/promotions': json(503, { code: 'UNAVAILABLE' }) };

async function expectDiscounted(container, amount = DISCOUNTED) {
  const now = await within(container).findByText(amount, { selector: '.offer-now' });
  expect(now).toBeInTheDocument();
  expect(within(container).getByText(ORIGINAL, { selector: 's' })).toHaveAccessibleName(/Giá gốc/);
}

describe('003.1 FR-052 discounted price on the public package surfaces', () => {
  beforeEach(() => { clearCart(); });

  it('package card: discounted price with the original struck through, voucher label and sign-in invitation', async () => {
    renderPage(<WorkshopListPage />, {
      'GET /api/v1/workshop-packages': json(200, [PACKAGE]),
      ...promotions([auto(), voucher()]),
    });
    const card = (await screen.findByRole('heading', { name: 'Silverclay 2 phiên' })).closest('article');
    await expectDiscounted(card, AFTER_VOUCHER);
    expect(within(card).getByText(/^Giảm 10% \(tối đa 80\.000/)).toBeInTheDocument();
    expect(within(card).getByText(/^Mã giảm 30% \(tối đa 200\.000/)).toBeInTheDocument();
    expect(within(card).getByText('Đăng nhập để dùng mã giảm')).toBeInTheDocument();
  });

  it('package card: plain price and no offer when the public offers cannot be read', async () => {
    const calls = renderPage(<WorkshopListPage />, {
      'GET /api/v1/workshop-packages': json(200, [PACKAGE]),
      ...promotionsDown,
    });
    const card = (await screen.findByRole('heading', { name: 'Silverclay 2 phiên' })).closest('article');
    expect(await within(card).findByText(ORIGINAL)).toBeInTheDocument();
    expect(calls.some(call => call.path === '/api/v1/promotions')).toBe(true);
    expect(card.querySelector('s')).toBeNull();
    expect(card.querySelector('.offer-badge')).toBeNull();
  });

  it('package detail: discounted price, voucher chips linking to the public voucher page and "cho đơn từ …"', async () => {
    renderPage(<WorkshopDetailPage packageId="7" />, {
      'GET /api/v1/workshop-packages/7': json(200, PACKAGE),
      'GET /api/v1/workshop-packages/7/locations': json(200, []),
      ...promotions([
        auto(),
        auto({ id: '2', name: 'Giảm đơn lớn', createdAt: '2026-11-02T00:00:00Z', minimumEligibleAmount: '1000000', discount: { kind: 'FIXED', amount: '100000', maxDiscountAmount: '100000' } }),
        voucher(),
      ]),
    });
    const main = await screen.findByRole('main');
    await expectDiscounted(main, AFTER_VOUCHER);
    const list = await screen.findByRole('region', { name: 'Ưu đãi và voucher hiện có' });
    expect(within(list).getByRole('button', { name: /Giảm đơn lớn/ })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /Voucher workshop/ })).toBeInTheDocument();
    // The dialog also names the discount already in the price.
    fireEvent.click(within(list).getByRole('button', { name: /Voucher workshop/ }));
    expect(within(screen.getByRole('dialog')).getByText('Giảm workshop')).toBeInTheDocument();
  });

  it('package detail: plain price when the offers cannot be read', async () => {
    renderPage(<WorkshopDetailPage packageId="7" />, {
      'GET /api/v1/workshop-packages/7': json(200, PACKAGE),
      'GET /api/v1/workshop-packages/7/locations': json(200, []),
      ...promotionsDown,
    });
    expect(await screen.findByText(ORIGINAL)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ưu đãi và voucher hiện có' })).toBeNull();
    expect(document.querySelector('s')).toBeNull();
  });

  it('booking screen: shows no unit-price summary or discount badge and computes no quote on screen', async () => {
    const calls = renderPage(<WorkshopBookingPage packageId="7" />, {
      'GET /api/v1/workshop-packages/7': json(200, PACKAGE),
      // FR-056: an empty branch list means "sold nowhere" and hides the booking controls, so one branch is sold here.
      'GET /api/v1/workshop-packages/7/locations': json(200, [{ id: 1, name: 'Thủ Đức' }]),
      ...promotions([auto()]),
    });
    expect(await screen.findByRole('heading', { name: 'Đặt vé' })).toBeInTheDocument();
    expect(screen.queryByText(/Đơn giá:/)).toBeNull();
    expect(screen.queryByText(/^Giảm 10%/)).toBeNull();
    expect(calls.some(call => call.path === '/api/v1/workshop-cart-quotes')).toBe(false);
  });

  it('cart: every line shows its discounted per-ticket price', async () => {
    addCartLine({ packageId: 7, packageName: 'Silverclay 2 phiên', pricePerParticipantVnd: 500000, sessionReferences: ['s-1'], participantCount: 2 });
    addCartLine({ packageId: 8, packageName: 'Wax Casting', pricePerParticipantVnd: 300000, sessionReferences: ['s-2'], participantCount: 1 });
    renderPage(<WorkshopCartPage />, promotions([auto()]));
    const rows = await screen.findAllByRole('row');
    const [, first, second] = rows;
    expect(await within(first).findByText(/900[.,\s]?000/)).toBeInTheDocument();
    expect(first.querySelector('s')?.textContent).toMatch(/1[.,\s]?000[.,\s]?000/);
    expect(within(second).getByText(/300[.,\s]?000/)).toBeInTheDocument();
    expect(second.querySelector('s')).toBeNull();
  });

  it('home page strip: the workshop card shows the discounted price', async () => {
    renderPage(<HomePage />, {
      'GET /api/v1/workshop-packages': json(200, [PACKAGE]),
      ...promotions([auto()]),
    });
    const card = (await screen.findByRole('heading', { name: 'Silverclay 2 phiên' })).closest('article');
    await expectDiscounted(card);
    expect(within(card).getByText(/^Giảm 10% \(tối đa 80\.000/)).toBeInTheDocument();
  });
});

describe('best-voucher estimate and minimum on voucher labels', () => {
  it('shows the price after the largest eligible voucher and the "cho đơn từ" minimum', async () => {
    renderPage(<WorkshopListPage />, {
      'GET /api/v1/workshop-packages': json(200, [{ ...PACKAGE, publicPrice: 900000 }]),
      ...promotions([
        voucher({ id: '8', code: 'BIG', targets: {}, minimumEligibleAmount: '1000000', discount: { kind: 'PERCENT', percentage: '15', maxDiscountAmount: '200000' } }),
        voucher({ id: '7', code: 'FIX', targets: {}, discount: { kind: 'FIXED', amount: '100000', maxDiscountAmount: '100000' } }),
      ]),
    });
    const card = (await screen.findByRole('heading', { name: 'Silverclay 2 phiên' })).closest('article');
    expect(await within(card).findByText(/800[.,\s]?000/, { selector: '.offer-now' })).toBeInTheDocument();
    expect(within(card).getByText(/Giá sau voucher FIX/)).toBeInTheDocument();
    expect(card.querySelectorAll('.offer-now')).toHaveLength(1);
    expect(within(card).getByText(/Mã giảm 15%.*cho đơn từ 1[.,\s]?000[.,\s]?000/)).toBeInTheDocument();
  });
});
