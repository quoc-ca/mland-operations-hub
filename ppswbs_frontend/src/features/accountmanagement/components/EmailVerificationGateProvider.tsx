import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import { useT } from '../../../shared/i18n/I18nProvider';
import { accountManagementApiClient } from '../api/AccountManagementApiClient';
import { firebaseAuthClient } from '../auth/FirebaseAuthClient';
import { accountMessages } from '../messages';
import '../accountmanagement.css';

const COOLDOWN_MS = 90 * 1000;

export function isEmailNotVerifiedError(err: any): boolean {
  return Boolean(err && err.status === 403 && err.code === 'EMAIL_NOT_VERIFIED');
}

export interface EnsureVerifiedEmailOptions {
  knownEmailVerified?: boolean | null;
  accountId?: string | number | null;
  role?: string | null;
}

export interface EmailVerificationGateContextValue {
  ensureVerifiedEmail: (options?: EnsureVerifiedEmailOptions) => Promise<boolean>;
  openVerificationRequiredNotice: (options?: { accountId?: string | number | null }) => void;
  closeVerificationRequiredNotice: () => void;
}

const EmailVerificationGateContext = createContext<EmailVerificationGateContextValue | null>(null);

function readCooldownSeconds(accountId: string | number | null | undefined): number {
  if (!accountId || typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(`account_resend_cooldown_${accountId}`);
    if (!raw) return 0;
    const expiresAt = parseInt(raw, 10);
    return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
  } catch {
    return 0;
  }
}

type ModalPhase = 'closed' | 'entering' | 'open' | 'leaving-card' | 'leaving-backdrop';

export const EmailVerificationGateProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const t = useT(accountMessages);
  const auth = useContext(AuthContext) as any;

  const [modalPhase, setModalPhase] = useState<ModalPhase>('closed');
  const [accountId, setAccountId] = useState<string | number | null>(null);
  const [resending, setResending] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(null);

  const accountSnapshotRef = useRef<{ id?: string | number | null; emailVerified?: boolean; role?: string } | null>(null);
  const inFlightCheckRef = useRef<Promise<boolean> | null>(null);
  const modalTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const modalRafRef = useRef<number[]>([]);
  const modalOpen = modalPhase === 'entering' || modalPhase === 'open';
  const isModalMounted = modalPhase !== 'closed';

  const clearModalTimers = useCallback(() => {
    modalTimersRef.current.forEach(id => clearTimeout(id));
    modalTimersRef.current = [];
    if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      modalRafRef.current.forEach(id => window.cancelAnimationFrame(id));
    }
    modalRafRef.current = [];
  }, []);

  useEffect(() => () => clearModalTimers(), [clearModalTimers]);

  const closeVerificationRequiredNotice = useCallback(() => {
    setModalPhase(prev => {
      if (prev === 'closed' || prev === 'leaving-card' || prev === 'leaving-backdrop') {
        return prev;
      }
      clearModalTimers();
      const backdropTimer = setTimeout(() => {
        setModalPhase('leaving-backdrop');
      }, 260);
      const unmountTimer = setTimeout(() => {
        setModalPhase('closed');
        setFeedback(null);
      }, 510);
      modalTimersRef.current = [backdropTimer, unmountTimer];
      return 'leaving-card';
    });
  }, [clearModalTimers]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSnapshot = (e: any) => {
      const detail = e?.detail;
      if (detail) {
        accountSnapshotRef.current = {
          ...(accountSnapshotRef.current || {}),
          ...detail,
        };
        if (detail.id != null) {
          setAccountId(detail.id);
        }
      }
    };
    const handleVerifiedUpdate = (e: any) => {
      if (e?.detail?.emailVerified) {
        accountSnapshotRef.current = {
          ...(accountSnapshotRef.current || {}),
          ...(e?.detail?.account || {}),
          emailVerified: true,
        };
        closeVerificationRequiredNotice();
      }
    };
    const handleCooldownSync = (e: any) => {
      const id = e?.detail?.accountId ?? accountId;
      if (id != null) {
        setCooldownSeconds(readCooldownSeconds(id));
      }
    };

    window.addEventListener('mland:account-snapshot', handleSnapshot);
    window.addEventListener('mland:email-verification-updated', handleVerifiedUpdate);
    window.addEventListener('mland:email-resend-cooldown', handleCooldownSync);
    return () => {
      window.removeEventListener('mland:account-snapshot', handleSnapshot);
      window.removeEventListener('mland:email-verification-updated', handleVerifiedUpdate);
      window.removeEventListener('mland:email-resend-cooldown', handleCooldownSync);
    };
  }, [accountId, closeVerificationRequiredNotice]);

  useEffect(() => {
    if (auth?.status === 'signed-out') {
      accountSnapshotRef.current = null;
      setAccountId(null);
      clearModalTimers();
      setModalPhase('closed');
      setFeedback(null);
    }
  }, [auth?.status, clearModalTimers]);

  useEffect(() => {
    if (!modalOpen || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeVerificationRequiredNotice();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, closeVerificationRequiredNotice]);

  useEffect(() => {
    if (!modalOpen || !accountId) return;
    setCooldownSeconds(readCooldownSeconds(accountId));
  }, [modalOpen, accountId]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const resolveAccountId = useCallback(async (explicitId?: string | number | null) => {
    const known = explicitId ?? accountId ?? accountSnapshotRef.current?.id ?? null;
    if (known != null) {
      setAccountId(known);
      return known;
    }
    try {
      const profile = await accountManagementApiClient.getOwnProfile();
      if (profile?.id != null) {
        accountSnapshotRef.current = {
          ...(accountSnapshotRef.current || {}),
          id: profile.id,
          role: profile.role,
          emailVerified: profile.emailVerified,
        };
        setAccountId(profile.id);
        return profile.id;
      }
    } catch {
      // Best-effort opaque accountId lookup for cooldown key
    }
    return null;
  }, [accountId]);

  const openVerificationRequiredNotice = useCallback(
    (options?: { accountId?: string | number | null }) => {
      clearModalTimers();
      setFeedback(null);
      setModalPhase('entering');
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        const raf1 = window.requestAnimationFrame(() => {
          const raf2 = window.requestAnimationFrame(() => {
            setModalPhase('open');
          });
          modalRafRef.current.push(raf2);
        });
        modalRafRef.current.push(raf1);
      } else {
        const openTimer = setTimeout(() => {
          setModalPhase('open');
        }, 16);
        modalTimersRef.current = [openTimer];
      }
      resolveAccountId(options?.accountId).then(resolved => {
        if (resolved != null) {
          setCooldownSeconds(readCooldownSeconds(resolved));
        }
      });
    },
    [clearModalTimers, resolveAccountId]
  );

  const runRecheck = useCallback(async (explicitAccountId?: string | number | null): Promise<boolean> => {
    if (inFlightCheckRef.current) {
      return inFlightCheckRef.current;
    }
    const promise = (async () => {
      try {
        await firebaseAuthClient.reloadUser();
        const user = firebaseAuthClient.getCurrentUser();
        if (!user) {
          if (auth?.status === 'signed-in') {
            auth?.reportSessionLost?.({ code: 'UNAUTHENTICATED' });
          }
          return false;
        }
        if (user.emailVerified) {
          const synced = await accountManagementApiClient.syncOwnEmail();
          accountSnapshotRef.current = {
            ...(accountSnapshotRef.current || {}),
            ...(synced || {}),
            emailVerified: true,
          };
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('mland:email-verification-updated', {
                detail: { emailVerified: true, account: synced },
              })
            );
          }
          closeVerificationRequiredNotice();
          return true;
        }
        openVerificationRequiredNotice({ accountId: explicitAccountId });
        return false;
      } catch (err: any) {
        if (err?.status === 401 || err?.code === 'auth/user-token-expired' || err?.code === 'auth/invalid-user-token') {
          auth?.reportSessionLost?.({ code: err?.code || 'UNAUTHENTICATED' });
          return false;
        }
        openVerificationRequiredNotice({ accountId: explicitAccountId });
        return false;
      } finally {
        inFlightCheckRef.current = null;
      }
    })();

    inFlightCheckRef.current = promise;
    return promise;
  }, [auth, closeVerificationRequiredNotice, openVerificationRequiredNotice]);

  const ensureVerifiedEmail = useCallback(
    async (options: EnsureVerifiedEmailOptions = {}): Promise<boolean> => {
      const role = options.role ?? accountSnapshotRef.current?.role;
      if (role && role !== 'MEMBER') {
        return true;
      }

      const fbUser = firebaseAuthClient.getCurrentUser();
      const snapshotVerified =
        options.knownEmailVerified !== undefined && options.knownEmailVerified !== null
          ? options.knownEmailVerified
          : accountSnapshotRef.current?.emailVerified;

      if (snapshotVerified === true && (!fbUser || fbUser.emailVerified === true)) {
        return true;
      }

      const isExplicitlyUnverified =
        snapshotVerified === false || Boolean(fbUser && fbUser.emailVerified === false);

      if (!isExplicitlyUnverified) {
        return true;
      }

      return runRecheck(options.accountId);
    },
    [runRecheck]
  );

  const handleResend = async () => {
    if (cooldownSeconds > 0 || resending) return;
    setResending(true);
    setFeedback(null);
    try {
      await firebaseAuthClient.sendVerificationEmail();
      const resolvedId = await resolveAccountId(accountId);
      const expiresAt = Date.now() + COOLDOWN_MS;
      if (resolvedId != null && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(`account_resend_cooldown_${resolvedId}`, String(expiresAt));
        } catch {
          // ignore storage failure
        }
        window.dispatchEvent(
          new CustomEvent('mland:email-resend-cooldown', {
            detail: { accountId: resolvedId, expiresAt },
          })
        );
      }
      setCooldownSeconds(90);
      setFeedback({ kind: 'success', text: t('verifyGate.resendSent') });
    } catch {
      setFeedback({ kind: 'error', text: t('verifyGate.resendFailed') });
    } finally {
      setResending(false);
    }
  };

  const handleManualRecheck = async () => {
    if (rechecking) return;
    setRechecking(true);
    setFeedback(null);
    const verified = await runRecheck(accountId);
    setRechecking(false);
    if (!verified) {
      setFeedback({ kind: 'info', text: t('verifyGate.stillUnverified') });
    }
  };

  const value = useMemo(
    () => ({
      ensureVerifiedEmail,
      openVerificationRequiredNotice,
      closeVerificationRequiredNotice,
    }),
    [ensureVerifiedEmail, openVerificationRequiredNotice, closeVerificationRequiredNotice]
  );

  return (
    <EmailVerificationGateContext.Provider value={value}>
      {children}
      {isModalMounted && (
        <div
          className={`evg-modal-backdrop evg-modal-backdrop--${modalPhase}`}
          role="presentation"
          onClick={closeVerificationRequiredNotice}
          data-testid="email-verification-required-modal"
          data-phase={modalPhase}
        >
          <div
            className={`evg-modal-card evg-modal-card--${modalPhase}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="verify-gate-modal-title"
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '0.75rem' }}>
              <h2 id="verify-gate-modal-title" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                {t('verifyGate.modalTitle')}
              </h2>
              <button
                type="button"
                className="evg-modal-close-btn"
                onClick={closeVerificationRequiredNotice}
                aria-label={t('verifyGate.close')}
                data-testid="verify-gate-close-btn"
              >
                <span className="material-symbols-outlined" aria-hidden="true">close</span>
              </button>
            </div>

            <p style={{ margin: '0 0 1rem', color: '#334155', lineHeight: 1.55, fontSize: '0.95rem' }}>
              {t('verifyGate.modalBody')}
            </p>

            {feedback && (
              <div
                className={`account-alert ${
                  feedback.kind === 'success'
                    ? 'account-alert-success'
                    : feedback.kind === 'error'
                      ? 'account-alert-error'
                      : 'account-alert-warning'
                }`}
                role="status"
                style={{ marginBottom: '1rem' }}
              >
                <span>{feedback.text}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="account-btn account-btn-secondary account-btn-sm"
                onClick={handleManualRecheck}
                disabled={rechecking || resending}
              >
                {rechecking ? t('profile.checking') : t('verifyGate.recheckNow')}
              </button>
              <button
                type="button"
                className="account-btn account-btn-secondary account-btn-sm"
                onClick={handleResend}
                disabled={cooldownSeconds > 0 || resending || rechecking}
                data-testid="verify-gate-resend-btn"
              >
                {resending
                  ? t('profile.sending')
                  : cooldownSeconds > 0
                    ? t('profile.resendAfter', { seconds: cooldownSeconds })
                    : t('profile.resend')}
              </button>
              <Link
                to="/profile"
                className="account-btn account-btn-primary account-btn-sm"
                onClick={closeVerificationRequiredNotice}
                data-testid="verify-gate-profile-link"
              >
                {t('verifyGate.openProfile')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </EmailVerificationGateContext.Provider>
  );
};

export function useEmailVerificationGate(): EmailVerificationGateContextValue {
  const ctx = useContext(EmailVerificationGateContext);
  if (ctx) return ctx;

  // Safe fallback when a component is rendered in an isolated unit test without EmailVerificationGateProvider.
  return {
    ensureVerifiedEmail: async (options: EnsureVerifiedEmailOptions = {}) => {
      if (options.role && options.role !== 'MEMBER') return true;
      if (options.knownEmailVerified === false) {
        try {
          await firebaseAuthClient.reloadUser();
          const user = firebaseAuthClient.getCurrentUser();
          if (user?.emailVerified) {
            await accountManagementApiClient.syncOwnEmail();
            return true;
          }
          return false;
        } catch {
          return false;
        }
      }
      return true;
    },
    openVerificationRequiredNotice: () => {},
    closeVerificationRequiredNotice: () => {},
  };
}
