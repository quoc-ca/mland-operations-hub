import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { CartBenefitPicker } from './CartBenefitPicker';

const percent = (code, percentage, cap) => ({
  code, name: `Voucher ${code}`, scope: 'WORKSHOP', packageIds: [],
  discount: { kind: 'PERCENT', percentage, maxDiscountAmount: cap },
});
const OFFERS = [percent('SMALL', '15', '15000'), percent('MID', '10', '20000'), percent('BIG', '20', '30000')];
const QUOTE = {
  grossVnd: '3000000', autoDiscountVnd: '30000', voucherDiscountVnd: '0', pointDiscountVnd: '0',
  finalTotalVnd: '2970000', groupCollectionVnd: '2970000', remainingAtCheckoutVnd: '0', maxPoints: '0',
};

const codesInPicker = () => screen.getAllByText(/^Voucher (SMALL|MID|BIG) - /).map(node => node.textContent.match(/(SMALL|MID|BIG)$/)[1]);

async function openPicker(selection) {
  render(
    <I18nProvider initialLanguage="vi">
      <CartBenefitPicker selection={selection} onChange={() => {}} offers={OFFERS} quote={QUOTE} />
    </I18nProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: /Voucher MLAND/i }));
}

describe('003.1 voucher picker order', () => {
  it('lists the largest discount on this quote first', async () => {
    await openPicker({ choice: 'NONE', voucherCode: '', requestedPoints: '0' });
    expect(codesInPicker()).toEqual(['BIG', 'MID', 'SMALL']);
  });

  it('puts the applied voucher on top', async () => {
    await openPicker({ choice: 'VOUCHER', voucherCode: 'SMALL', requestedPoints: '0' });
    expect(codesInPicker()).toEqual(['SMALL', 'BIG', 'MID']);
  });
});
