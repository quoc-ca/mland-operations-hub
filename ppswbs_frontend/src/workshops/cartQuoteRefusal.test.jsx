import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { CartQuotePanel } from './CartQuotePanel';

const QUOTE = {
  quoteRef: 'q-1', grossVnd: 1000000, autoDiscountVnd: 0, voucherDiscountVnd: 0, pointsUsed: 0, pointDiscountVnd: 0,
  finalTotalVnd: 1000000, groupCollectionVnd: 400000, remainingAtCheckoutVnd: 600000, paymentMode: 'VNPAY', lines: [],
};
const CONTACT = { contactEmail: 'guest@mland.vn', contactPhoneCountry: 'VN', contactPhone: '0901234567' };

const renderPanel = props => render(
  <I18nProvider initialLanguage="vi">
    <CartQuotePanel quote={QUOTE} contact={CONTACT} onContactChange={() => {}} onConfirm={() => {}} onCancel={() => {}} {...props} />
  </I18nProvider>,
);

describe('003.1 FR-031 the quote window after a refused hold', () => {
  it('names each refused line with its reason and offers to drop them and quote the rest again', async () => {
    const onDropFailing = vi.fn();
    renderPanel({
      failingLines: [1], failingCode: 'CART_LINE_UNAVAILABLE', failingLabelOf: () => 'Wax Casting, 16:00 21/12',
      onDropFailing,
      confirmError: { code: 'CART_LINE_UNAVAILABLE', messageKey: 'cart.err.CART_LINE_UNAVAILABLE', known: true, correlationId: 'corr-9' },
    });
    expect(screen.getByText('Dòng 2 – Wax Casting, 16:00 21/12: ca không còn mở bán')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác nhận và giữ chỗ' })).toBeNull();
    expect(screen.queryByText(/corr-9/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Chọn lại' })).toHaveClass('wkc-btn-outline');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Bỏ dòng lỗi và báo giá lại' }));
    expect(onDropFailing).toHaveBeenCalledTimes(1);
  });

  it('only lets the customer choose again when no other line is left', () => {
    renderPanel({ failingLines: [0], failingCode: 'INSUFFICIENT_CAPACITY' });
    expect(screen.getByText('Dòng 1: không còn đủ chỗ')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác nhận và giữ chỗ' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bỏ dòng lỗi và báo giá lại' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Chọn lại' })).toHaveClass('wkc-btn-dark');
  });

  it('shows the support code only for an unexpected error', () => {
    renderPanel({ confirmError: { code: 'SERVER_ERROR', message: 'Boom', known: false, correlationId: 'corr-7' } });
    expect(screen.getByText(/Mã hỗ trợ .*corr-7/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận và giữ chỗ' })).toBeEnabled();
  });
});
