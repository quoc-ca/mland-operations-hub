import { useState, useEffect, useCallback } from 'react';
import { firebaseAuthClient } from '../auth/FirebaseAuthClient';
import {
  accountManagementApiClient,
  AccountResponse,
} from '../api/AccountManagementApiClient';
import { ApiError } from '../../../shared/api/http';

export type CurrentAccountStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'error';

export interface UseCurrentAccountResult {
  account: AccountResponse | null;
  status: CurrentAccountStatus;
  error: ApiError | Error | null;
  reloadAccount: () => Promise<AccountResponse | null>;
  signOut: () => Promise<void>;
  retry: () => Promise<void>;
}

function isGoogleRedirectPending(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      sessionStorage.getItem('mland_google_redirect_pending') === 'true' ||
      localStorage.getItem('mland_google_redirect_pending') === 'true'
    );
  } catch {
    return false;
  }
}

export function useCurrentAccount(): UseCurrentAccountResult {
  const [account, setAccount] = useState<AccountResponse | null>(null);
  const [status, setStatus] = useState<CurrentAccountStatus>('loading');
  const [error, setError] = useState<ApiError | Error | null>(null);

  const fetchAccount = useCallback(async (isBootstrap: boolean = true) => {
    const user = firebaseAuthClient.getCurrentUser();
    if (!user) {
      setAccount(null);
      setStatus('unauthenticated');
      setError(null);
      return null;
    }

    setStatus('loading');
    setError(null);

    try {
      // Bootstrap resolves or idempotently provisions the Account record
      const acc = isBootstrap
        ? await accountManagementApiClient.bootstrapOwnAccount()
        : await accountManagementApiClient.getOwnAccount();
      setAccount(acc);
      setStatus('authenticated');
      return acc;
    } catch (err: any) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setAccount(null);
          setStatus('unauthenticated');
          setError(err);
          return null;
        }
        if (err.status === 403) {
          setAccount(null);
          setStatus('error');
          setError(err);
          return null;
        }
      }
      setStatus('error');
      setError(err);
      return null;
    }
  }, []);

  useEffect(() => {
    const handleBootstrapComplete = (e: any) => {
      if (isGoogleRedirectPending()) return;
      const completedAccount = e?.detail?.account;
      if (completedAccount) {
        setAccount(completedAccount);
        setStatus('authenticated');
        setError(null);
        return;
      }
      const user = firebaseAuthClient.getCurrentUser();
      if (!user) {
        setAccount(null);
        setStatus('unauthenticated');
        setError(null);
      } else {
        fetchAccount(false);
      }
    };

    const handleVerificationUpdated = (e: any) => {
      if (e?.detail?.emailVerified) {
        setAccount(prev => {
          const nextAccount = e?.detail?.account
            ? { ...(prev || {}), ...e.detail.account, emailVerified: true }
            : prev
              ? { ...prev, emailVerified: true }
              : prev;
          return nextAccount;
        });
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('mland:auth-bootstrap-complete', handleBootstrapComplete);
      window.addEventListener('mland:email-verification-updated', handleVerificationUpdated);
    }

    const unsubscribe = firebaseAuthClient.onAuthStateChanged(user => {
      if (isGoogleRedirectPending()) {
        // FR-047: Defer bootstrap while AuthPage owns the Google redirect flow
        setStatus('loading');
        return;
      }
      if (!user) {
        setAccount(null);
        setStatus('unauthenticated');
        setError(null);
      } else {
        fetchAccount(true);
      }
    });

    return () => {
      unsubscribe();
      if (typeof window !== 'undefined') {
        window.removeEventListener('mland:auth-bootstrap-complete', handleBootstrapComplete);
        window.removeEventListener('mland:email-verification-updated', handleVerificationUpdated);
      }
    };
  }, [fetchAccount]);

  const reloadAccount = useCallback(async () => {
    return fetchAccount(false);
  }, [fetchAccount]);

  const signOut = useCallback(async () => {
    await firebaseAuthClient.signOut();
    setAccount(null);
    setStatus('unauthenticated');
    setError(null);
  }, []);

  const retry = useCallback(async () => {
    await fetchAccount(true);
  }, [fetchAccount]);

  return {
    account,
    status,
    error,
    reloadAccount,
    signOut,
    retry,
  };
}

export default useCurrentAccount;

