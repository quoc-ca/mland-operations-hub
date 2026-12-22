// Banks a refund can be transferred to. The code is what is sent and stored (max 32 characters); the name is only shown.
export const BANKS = [
  ['ABB', 'ABBANK'],
  ['ACB', 'ACB'],
  ['VBA', 'Agribank'],
  ['BAB', 'Bac A Bank'],
  ['BVB', 'BaoViet Bank'],
  ['BIDV', 'BIDV'],
  ['EIB', 'Eximbank'],
  ['HDB', 'HDBank'],
  ['KLB', 'KienlongBank'],
  ['LPB', 'LPBank'],
  ['MB', 'MB Bank'],
  ['MSB', 'MSB'],
  ['NAB', 'Nam A Bank'],
  ['NCB', 'NCB'],
  ['OCB', 'OCB'],
  ['PGB', 'PGBank'],
  ['PVCB', 'PVcomBank'],
  ['STB', 'Sacombank'],
  ['SGICB', 'Saigonbank'],
  ['SCB', 'SCB'],
  ['SEAB', 'SeABank'],
  ['SHB', 'SHB'],
  ['SHBVN', 'Shinhan Bank'],
  ['TCB', 'Techcombank'],
  ['TPB', 'TPBank'],
  ['VAB', 'VietABank'],
  ['VIETBANK', 'VietBank'],
  ['VCCB', 'BVBank (Bản Việt)'],
  ['VCB', 'Vietcombank'],
  ['ICB', 'VietinBank'],
  ['VIB', 'VIB'],
  ['VPB', 'VPBank'],
  ['WVN', 'Woori Bank'],
].map(([code, name]) => ({ code, name }));

// A request saved before the list existed holds free text: show it unchanged.
export function bankLabel(code) {
  const bank = BANKS.find(item => item.code === code);
  return bank ? `${bank.name} (${bank.code})` : code;
}
