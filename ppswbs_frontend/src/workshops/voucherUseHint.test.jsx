import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { AuthProvider } from '../shared/auth/AuthProvider';
import { fakeSession } from '../test/render';
import { WorkshopOfferModal } from './WorkshopOfferModal';

const voucher = (id, extra) => ({ id, kind: 'VOUCHER', name: `V${id}`, code: `C${id}`, discount: { kind: 'PERCENT', percentage: 10 }, ...extra });
const offers = {
  auto: { id: '9', kind: 'AUTO_DISCOUNT', name: 'Auto', discount: { kind: 'PERCENT', percentage: 5 } }, // the shape offersForPackage returns
  vouchers: [voucher('1', { distribution: 'PUBLIC' }), voucher('2', { distribution: 'CLAIM_REQUIRED' }), voucher('3', { distribution: 'CLAIM_REQUIRED', saved: true })],
};
const open = session => render(
  <I18nProvider initialLanguage="vi"><AuthProvider source={fakeSession(session)}><MemoryRouter>
    <WorkshopOfferModal pkg={{ name: 'Brass' }} offers={offers} onClose={() => {}} />
  </MemoryRouter></AuthProvider></I18nProvider>,
);

describe('how each voucher of the offer dialog is used', () => {
  it('tells a Guest to sign in for a public voucher and to save a limited one', async () => {
    open('signed-out');
    expect((await screen.findByText('Không cần lưu. Đăng nhập để dùng khi đặt.')).closest('li')).toHaveTextContent('V1');
    expect(screen.getByText('Số lượt có hạn, cần lưu trước khi dùng.').closest('li')).toHaveTextContent('V2');
    expect(screen.getByText('Auto').closest('li')).not.toHaveTextContent(/lưu/);
  });

  it('tells a Member which vouchers are ready to pick', async () => {
    open('signed-in');
    expect((await screen.findByText('Không cần lưu, chọn khi đặt.')).closest('li')).toHaveTextContent('V1');
    expect(screen.getByText('Đã có trong voucher của bạn, chọn khi đặt.').closest('li')).toHaveTextContent('V3');
  });
});
