/** "20% (tối đa 30.000 ₫)": a percentage is never shown without its cap, or it promises more than the quote takes off. */
export function offerValueText(discount, format, t) {
  if (!discount) return '';
  if (discount.kind !== 'PERCENT') return format.money(discount.amount);
  const value = `${discount.percentage}%`;
  return Number(discount.maxDiscountAmount || 0) > 0
    ? t('offer.valueCapped', { value, max: format.money(discount.maxDiscountAmount) })
    : value;
}
