const whole = value => (/^\d+$/.test(String(value ?? '')) ? BigInt(value) : 0n);

/**
 * Quotes again after the server refused a quote as `QUOTE_CHANGED` (003.1 FR-031). A voucher or a point amount the new
 * quote no longer applies is dropped from the selection: confirming with it would be refused again. Every figure is
 * the server's; `ask(selection)` sends the quote request.
 */
export async function requoteAfterChange(ask, selection) {
  let current = selection;
  let result = await ask(current);
  if (current?.choice === 'VOUCHER' && whole(result.voucherDiscountVnd) === 0n) {
    current = { ...current, choice: 'NONE', voucherCode: '' };
    result = await ask(current);
  }
  if (whole(current?.requestedPoints) > 0n && whole(result.pointsUsed) !== whole(current.requestedPoints)) {
    current = { ...current, requestedPoints: '0' };
    result = await ask(current);
  }
  return { selection: current, result };
}
