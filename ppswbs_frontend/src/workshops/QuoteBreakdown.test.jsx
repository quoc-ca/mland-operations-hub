import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { QuoteBreakdown, QuoteSavingsLine } from './QuoteBreakdown';

const QUOTE = {
  grossVnd: '3000000', autoDiscountVnd: '30000', voucherDiscountVnd: '20000', pointDiscountVnd: '0', pointsUsed: '0',
  finalTotalVnd: '2950000', groupCollectionVnd: '400000', remainingAtCheckoutVnd: '2550000',
};
const inVietnamese = node => render(<I18nProvider initialLanguage="vi">{node}</I18nProvider>);

describe('003.1 shared quote breakdown', () => {
  it('names every row the same way and hides a discount that takes nothing off', () => {
    inVietnamese(<QuoteBreakdown quote={QUOTE} autoDiscountName="Đếm Ngược 2027" voucherName="Quà Tặng Đêm Noel" />);
    expect(screen.getByText('Tổng giá gói')).toBeInTheDocument();
    expect(screen.getByText('Giảm tự động: Đếm Ngược 2027')).toBeInTheDocument();
    expect(screen.getByText('Voucher: Quà Tặng Đêm Noel')).toBeInTheDocument();
    expect(screen.queryByText(/Điểm thưởng/)).not.toBeInTheDocument();
    expect(screen.getByText('Tổng sau ưu đãi')).toBeInTheDocument();
    expect(screen.getByText('Thanh toán khi đặt')).toBeInTheDocument();
    expect(screen.getByText('Còn lại thanh toán tại quầy')).toBeInTheDocument();
  });

  it('sums what the offers take off in one line', () => {
    inVietnamese(<QuoteSavingsLine quote={QUOTE} />);
    expect(screen.getByText('Bạn được giảm')).toBeInTheDocument();
    expect(screen.getByText(/−50\.000/)).toBeInTheDocument();
  });

  it('shows no savings line when nothing is taken off', () => {
    const { container } = inVietnamese(<QuoteSavingsLine quote={{ ...QUOTE, autoDiscountVnd: '0', voucherDiscountVnd: '0' }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
