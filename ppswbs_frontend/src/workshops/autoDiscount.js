/**
 * Names the automatic discount of a price (003.1 FR-052a, 006 FR-044): "Tên chương trình (4%)". The quote only carries
 * the programme's ID; its name comes from the public programmes already read for the displayed prices.
 */
export function autoDiscountLabel(program, format) {
  if (!program?.name) return '';
  const discount = program.discount || {};
  const value = discount.kind === 'PERCENT' ? `${discount.percentage}%` : discount.amount ? format.money(discount.amount) : '';
  return value ? `${program.name} (${value})` : program.name;
}

/**
 * The label of the programme a quote applied, or '' when the server names none or it is no longer public. The amount
 * taken off always stands next to it, so a fixed amount is not written a second time inside the name.
 */
export function quotedAutoDiscountLabel(quote, programs, format) {
  if (!quote?.autoProgramId) return '';
  const program = (programs || []).find(item => String(item.id) === String(quote.autoProgramId));
  return program?.discount?.kind === 'PERCENT' ? autoDiscountLabel(program, format) : program?.name || '';
}
