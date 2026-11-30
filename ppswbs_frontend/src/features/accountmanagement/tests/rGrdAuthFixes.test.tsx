import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { resolveAuthDomain } from '../../../shared/auth/firebaseConfig';
import { AuthProvider, useAuth } from '../../../shared/auth/AuthProvider';
import { AccountManagementApiClient, accountManagementApiClient, mapAccountAuthError } from '../api/AccountManagementApiClient';
import { firebaseAuthClient } from '../auth/FirebaseAuthClient';
import { useCurrentAccount } from '../hooks/useCurrentAccount';
import { authMessages } from '../messages.auth';

const tVi = (key: string) => (authMessages.vi as Record<string, string>)[key] || key;

describe('R-GRD (T125-T130): Google Redirect-Only, Transient Cleanup, Error Taxonomy & Vercel authDomain', () => {
  it('resolveAuthDomain returns window.location.host on browser origins (both localhost and Vercel) when proxy is enabled', () => {
    expect(
      resolveAuthDomain('mland-operation-hub.firebaseapp.com', {
        host: 'mland-operations-hub-git-develop.vercel.app',
        hostname: 'mland-operations-hub-git-develop.vercel.app',
      })
    ).toBe('mland-operations-hub-git-develop.vercel.app');

    expect(
      resolveAuthDomain('mland-operation-hub.firebaseapp.com', {
        host: 'localhost:5173',
        hostname: 'localhost',
      })
    ).toBe('mland-operation-hub.firebaseapp.com');
  });

  it('AuthProvider.clearTransientAuthSession clears Firebase user without emitting SESSION_LOST', async () => {
    let observer: ((state: any) => void) | null = null;
    const outcomes: any[] = [];
    const signOutSpy = vi.fn(async () => {
      observer?.({ status: 'signed-out', userId: null });
    });

    const source = {
      watch: (cb: any) => {
        observer = cb;
        cb({ status: 'signed-in', userId: 'uid-temp-1' });
        return () => {};
      },
      getIdToken: async () => 'tok',
      signOut: signOutSpy,
    };

    function Probe() {
      const auth = useAuth() as any;
      React.useEffect(() => auth.subscribeOutcome((o: any) => outcomes.push(o)), [auth]);
      return (
        <div>
          <span data-testid="auth-status">{auth.status}</span>
          <button type="button" onClick={() => auth.clearTransientAuthSession()}>
            cleanup
          </button>
        </div>
      );
    }

    render(
      <AuthProvider source={source}>
        <Probe />
      </AuthProvider>
    );

    expect(screen.getByTestId('auth-status')).toHaveTextContent('signed-in');

    await act(async () => {
      screen.getByRole('button', { name: 'cleanup' }).click();
    });

    expect(signOutSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('auth-status')).toHaveTextContent('signed-out');
    expect(outcomes).toEqual([]);
  });

  it('mapAccountAuthError maps TOKEN_RETRIEVAL_FAILED, TOKEN_EXPIRED, ACCOUNT_NOT_FOUND, 403 SUSPENDED/PENDING_SETUP with correlationId', () => {
    const r1 = mapAccountAuthError({ code: 'TOKEN_RETRIEVAL_FAILED', status: 401, correlationId: 'corr-1' }, tVi);
    expect(r1.message).toContain('ID token');
    expect(r1.message).toContain('corr-1');
    expect(r1.retryable).toBe(true);

    const r2 = mapAccountAuthError({ code: 'TOKEN_EXPIRED', status: 401, correlationId: 'corr-2' }, tVi);
    expect(r2.message).toContain('hết hạn hoặc bị thu hồi');
    expect(r2.message).toContain('corr-2');

    const r3 = mapAccountAuthError({ code: 'ACCOUNT_NOT_FOUND', status: 401, correlationId: 'corr-3' }, tVi);
    expect(r3.message).toContain('Không tìm thấy hồ sơ');
    expect(r3.message).toContain('corr-3');

    const r4 = mapAccountAuthError({ code: 'ACCOUNT_SUSPENDED', status: 403, correlationId: 'corr-4' }, tVi);
    expect(r4.message).toContain('tạm khóa');
    expect(r4.message).toContain('corr-4');

    const r5 = mapAccountAuthError({ code: 'PENDING_SETUP', status: 403, correlationId: 'corr-5' }, tVi);
    expect(r5.message).toContain('thiết lập lời mời');
    expect(r5.message).toContain('corr-5');
  });

  it('AccountManagementApiClient.bootstrapOwnAccount deduplicates concurrent in-flight PUT /api/v1/accounts/me calls', async () => {
    let fetchCount = 0;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => {
      fetchCount += 1;
      await new Promise(r => setTimeout(r, 20));
      return new Response(JSON.stringify({ id: 'acc-1', role: 'MEMBER', status: 'ACTIVE' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as any;

    try {
      const client = new AccountManagementApiClient('http://localhost:8080', async () => 'fake-id-token');
      const [a, b] = await Promise.all([client.bootstrapOwnAccount(), client.bootstrapOwnAccount()]);
      expect(fetchCount).toBe(1);
      expect(a).toEqual(b);
      expect(a.id).toBe('acc-1');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('useCurrentAccount defers bootstrapOwnAccount while Google redirect is pending and resolves on mland:auth-bootstrap-complete', async () => {
    sessionStorage.setItem('mland_google_redirect_pending', 'true');
    const bootstrapSpy = vi.spyOn(accountManagementApiClient, 'bootstrapOwnAccount');
    const onAuthSpy = vi.spyOn(firebaseAuthClient, 'onAuthStateChanged').mockImplementation((cb: any) => {
      cb({ uid: 'uid-google-1' });
      return () => {};
    });

    function Probe() {
      const { status, account } = useCurrentAccount();
      return (
        <div>
          <span data-testid="ca-status">{status}</span>
          <span data-testid="ca-role">{account?.role || 'none'}</span>
        </div>
      );
    }

    try {
      render(<Probe />);
      expect(screen.getByTestId('ca-status')).toHaveTextContent('loading');
      expect(bootstrapSpy).not.toHaveBeenCalled();

      await act(async () => {
        sessionStorage.removeItem('mland_google_redirect_pending');
        window.dispatchEvent(
          new CustomEvent('mland:auth-bootstrap-complete', {
            detail: { userId: 'uid-google-1', account: { id: 'acc-g1', role: 'MEMBER', status: 'ACTIVE' } },
          })
        );
      });

      expect(screen.getByTestId('ca-status')).toHaveTextContent('authenticated');
      expect(screen.getByTestId('ca-role')).toHaveTextContent('MEMBER');
      expect(bootstrapSpy).not.toHaveBeenCalled();
    } finally {
      sessionStorage.removeItem('mland_google_redirect_pending');
      onAuthSpy.mockRestore();
      bootstrapSpy.mockRestore();
    }
  });
});
