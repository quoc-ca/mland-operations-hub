import { describe, expect, it } from 'vitest';
import { packagesBelowCapacity } from './components/SessionAdminForms';

const PACKAGES = [
  { packageId: 1, name: 'Wax', maxParticipants: 8, branchIds: [1, 2] },
  { packageId: 2, name: 'Ring', maxParticipants: 12, branchIds: [1] },
  { packageId: 3, name: 'Other', maxParticipants: 4, branchIds: [9] },
];

describe('003.2 FR-005d capacity above a package maximum is only flagged', () => {
  it('lists the packages sellable at the location whose maximum is below the capacity', () => {
    expect(packagesBelowCapacity(PACKAGES, 1, 10).map(p => p.packageId)).toEqual([1]);
    expect(packagesBelowCapacity(PACKAGES, '1', 20).map(p => p.packageId)).toEqual([1, 2]);
    expect(packagesBelowCapacity({ items: PACKAGES }, 2, 9).map(p => p.packageId)).toEqual([1]);
  });

  it('flags nothing at or below every maximum, or without a location or valid capacity', () => {
    expect(packagesBelowCapacity(PACKAGES, 1, 8)).toEqual([]);
    expect(packagesBelowCapacity(PACKAGES, '', 50)).toEqual([]);
    expect(packagesBelowCapacity(PACKAGES, 1, 'abc')).toEqual([]);
  });
});
