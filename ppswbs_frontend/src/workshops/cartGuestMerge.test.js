import { beforeEach, describe, expect, it, vi } from 'vitest';

const account = vi.hoisted(() => ({ uid: null, listeners: [] }));
vi.mock('../shared/auth/firebaseSession', () => ({
  getFirebaseAuth: () => ({ currentUser: account.uid ? { uid: account.uid } : null }),
  watchSession: listener => { account.listeners.push(listener); return () => {}; },
}));
import { addCartLine, readCart, subscribeToCart } from './cartStorage';

// The cart invites a Guest to sign in for vouchers and points; the lines must still be there afterwards.
const line = (packageId, participantCount) => ({ packageId, locationId: 2, sessionReferences: [`s-${packageId}`], participantCount, maxParticipants: 8 });
const become = uid => { account.uid = uid; account.listeners.forEach(listener => listener({ status: uid ? 'signed-in' : 'signed-out' })); };

describe('the guest cart moves into the account cart on sign-in', () => {
  beforeEach(() => { window.localStorage.clear(); account.uid = null; });

  it('adds the same selection up, keeps the rest, and happens once', () => {
    const seen = vi.fn();
    subscribeToCart(seen);
    become('member-1');
    addCartLine(line(5, 1));
    become(null);
    addCartLine(line(5, 2));
    addCartLine(line(6, 1));

    become('member-1');
    expect(readCart().map(item => [item.packageId, item.participantCount])).toEqual([[5, 3], [6, 1]]);
    expect(seen.mock.calls.at(-1)[0]).toHaveLength(2);
    become('member-1');
    expect(readCart()[0].participantCount).toBe(3);

    become(null);
    expect(readCart()).toEqual([]);
    become('member-2');
    expect(readCart()).toEqual([]);
  });
});
