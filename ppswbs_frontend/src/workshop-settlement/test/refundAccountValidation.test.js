import { describe, expect, it } from 'vitest';
import {
  isValidAccountNumber,
  isValidHolderName,
  sanitizeAccountNumber,
  sanitizeHolderName,
} from '../refundAccountValidation';

describe('refundAccountValidation', () => {
  it('accepts digits only for account number and flags rejected characters', () => {
    expect(sanitizeAccountNumber('1234-5678 abc')).toEqual({ value: '12345678', rejected: true });
    expect(sanitizeAccountNumber('0011223344')).toEqual({ value: '0011223344', rejected: false });
    expect(sanitizeAccountNumber('9'.repeat(40)).value).toHaveLength(32);
    expect(isValidAccountNumber('0011223344')).toBe(true);
    expect(isValidAccountNumber('123abc')).toBe(false);
    expect(isValidAccountNumber('')).toBe(false);
  });

  it('accepts unaccented English letters and spaces only and auto-uppercases holder name', () => {
    expect(sanitizeHolderName('NGUYỄN VĂN A 123!')).toEqual({ value: 'NGUYN VN A ', rejected: true });
    expect(sanitizeHolderName('Nguyen Van A')).toEqual({ value: 'NGUYEN VAN A', rejected: false });
    expect(isValidHolderName('NGUYEN VAN A')).toBe(true);
    expect(isValidHolderName('Nguyễn Văn A')).toBe(false);
    expect(isValidHolderName('Nguyen 123')).toBe(false);
    expect(isValidHolderName('   ')).toBe(false);
  });
});
