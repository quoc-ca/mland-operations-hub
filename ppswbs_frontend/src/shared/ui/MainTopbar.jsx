import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { useHttp } from '../api/useHttp';
import { useCurrentAccount } from '../../features/accountmanagement/hooks/useCurrentAccount';
import { firebaseAuthClient } from '../../features/accountmanagement/auth/FirebaseAuthClient';
import { LanguageSwitch } from './components';
import { useT } from '../i18n/I18nProvider';
import { topbarMessages } from './topbarMessages';
import { useCartCounts } from './useCartCounts';
import { PendingPaymentNotice } from '../../workshops/PendingPaymentNotice';
import FloatingAiChatButton from '../../features/designreview/public/FloatingAiChatButton';
import './topbar.css';

/**
 * Shared Topbar Navigation (Atelier Light Theme)
 * Follows Figma Page 01 · Public (Node 402:2821 / 402:2980)
 * Reusable across Landing Page and all application feature pages.
 */
export default function MainTopbar() {
  const t = useT(topbarMessages);
  const { status, signOut, getIdToken } = useAuth();
  const http = useHttp();
  const location = useLocation();
  const { account } = useCurrentAccount();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [loyaltyPoints, setLoyaltyPoints] = useState(null);
  const [fbUser, setFbUser] = useState(() => firebaseAuthClient.getCurrentUser());
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(null);
  const [emailVerifiedOverride, setEmailVerifiedOverride] = useState(null);
  const [dispatchOutcome, setDispatchOutcome] = useState(
    () => location.state?.verificationDispatch || null
  );
  const [floaterPhase, setFloaterPhase] = useState('hidden');
  const [floaterDismissed, setFloaterDismissed] = useState(false);
  const floaterTimersRef = useRef([]);
  const floaterRafRef = useRef([]);
  const dropdownRef = useRef(null);
  const cartCounts = useCartCounts();

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      setIsDropdownOpen(false);
      // Navigation to Home with transient flash notice is handled solely by SessionNavigationBoundary
    } catch (err) {
      setSignOutError(t('menu.signOutFailed'));
    } finally {
      setIsSigningOut(false);
    }
  };

  const isAuthenticated = status === 'signed-in';

  // Lắng nghe trạng thái thay đổi của Firebase Auth để cập nhật thông tin tài khoản tức thời
  useEffect(() => {
    const unsub = firebaseAuthClient.onAuthStateChanged((u) => {
      setFbUser(u);
    });
    return () => unsub();
  }, []);

  const currentUser = fbUser || firebaseAuthClient.getCurrentUser();

  // Đóng dropdown khi click ra ngoài hoặc khi chuyển route
  useEffect(() => {
    setIsDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lấy dữ liệu hồ sơ và điểm thưởng thực tế từ backend khi đã đăng nhập
  useEffect(() => {
    if (!isAuthenticated) {
      setProfileData(null);
      setLoyaltyPoints(null);
      return;
    }
    let active = true;

    // Lấy thông tin hồ sơ tài khoản (fullName, email), rồi mới lấy điểm.
    // Điểm tích lũy chỉ có ở Member: gọi API Member với Staff/Manager/Admin sẽ bị 403,
    // mà mọi 403 đều đưa người dùng về trang chủ (SessionNavigationBoundary).
    http('/api/v1/accounts/me/profile')
      .then((p) => {
        if (!active || !p) return;
        setProfileData(p);
        if (p.role !== 'MEMBER') {
          setLoyaltyPoints(null);
          return;
        }
        http('/api/v1/members/me/loyalty-accounts/current')
          .then((acc) => {
            if (active && acc) {
              const pts = Number(acc.availablePoints ?? acc.balancePoints ?? 0);
              setLoyaltyPoints(pts);
            }
          })
          .catch(() => { });
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, [isAuthenticated, http]);

  // Quy tắc ưu tiên tên hiển thị:
  // 1. Họ và tên từ Profile Backend (profileData.fullName)
  // 2. Họ và tên từ Account Backend (account.fullName)
  // 3. Tên hiển thị từ Firebase (currentUser.displayName)
  // 4. Phần username từ Email (email.split('@')[0])
  // 5. Fallback 'Tài khoản'
  const resolvedFullName =
    profileData?.fullName?.trim() ||
    account?.fullName?.trim() ||
    currentUser?.displayName?.trim() ||
    '';

  const userEmail =
    profileData?.email ||
    account?.email ||
    currentUser?.email ||
    '';

  const resolvedName =
    resolvedFullName ||
    (userEmail ? userEmail.split('@')[0] : t('account.fallbackName'));

  // Unknown while a signed-in profile loads: neither Member nor internal entries show until the role is known.
  const userRole = isAuthenticated ? profileData?.role || account?.role || null : null;
  const isMember = userRole === 'MEMBER';
  // Member journeys that a Guest may also start (route-access-matrix.md).
  const isCustomerView = !isAuthenticated || isMember;
  const isCarrier = userRole === 'CARRIER';
  const isInternal = ['STAFF', 'MANAGER', 'ADMIN'].includes(userRole);

  useEffect(() => {
    if (location.state?.verificationDispatch) {
      setDispatchOutcome(location.state.verificationDispatch);
      setFloaterDismissed(false);
    }
  }, [location.state?.verificationDispatch]);

  useEffect(() => {
    if (!isAuthenticated) {
      setEmailVerifiedOverride(null);
      setDispatchOutcome(null);
      setFloaterDismissed(false);
      setFloaterPhase('hidden');
      return;
    }
    const id = profileData?.id ?? account?.id ?? null;
    const verified =
      profileData?.emailVerified ??
      account?.emailVerified ??
      (currentUser ? currentUser.emailVerified : undefined);
    if (typeof window !== 'undefined' && (id != null || userRole || verified !== undefined)) {
      window.dispatchEvent(
        new CustomEvent('mland:account-snapshot', {
          detail: { id, role: userRole, emailVerified: verified },
        })
      );
    }
  }, [isAuthenticated, profileData, account, userRole, currentUser]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onVerified = (e) => {
      if (e?.detail?.emailVerified) {
        setEmailVerifiedOverride(true);
        setFloaterPhase('hidden');
      }
    };
    const onDispatch = (e) => {
      if (e?.detail?.outcome) {
        setDispatchOutcome(e.detail.outcome);
      }
    };
    window.addEventListener('mland:email-verification-updated', onVerified);
    window.addEventListener('mland:verification-dispatch', onDispatch);
    return () => {
      window.removeEventListener('mland:email-verification-updated', onVerified);
      window.removeEventListener('mland:verification-dispatch', onDispatch);
    };
  }, []);

  const isMemberUnverified = Boolean(
    isAuthenticated &&
      isMember &&
      (emailVerifiedOverride === null
        ? profileData?.emailVerified === false ||
          account?.emailVerified === false ||
          currentUser?.emailVerified === false
        : !emailVerifiedOverride)
  );

  const isOnProfilePage =
    location.pathname === '/profile' || location.pathname.startsWith('/profile/');

  const shouldShowFloater = isMemberUnverified && !isOnProfilePage && !floaterDismissed;

  const clearFloaterTimers = () => {
    floaterTimersRef.current.forEach((id) => clearTimeout(id));
    floaterTimersRef.current = [];
    if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      floaterRafRef.current.forEach((id) => window.cancelAnimationFrame(id));
    }
    floaterRafRef.current = [];
  };

  useEffect(() => {
    clearFloaterTimers();
    if (!shouldShowFloater) {
      setFloaterPhase('hidden');
      return undefined;
    }
    setFloaterPhase('entering');
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      const raf1 = window.requestAnimationFrame(() => {
        const raf2 = window.requestAnimationFrame(() => {
          setFloaterPhase('visible');
        });
        floaterRafRef.current.push(raf2);
      });
      floaterRafRef.current.push(raf1);
    } else {
      const enterTimer = setTimeout(() => setFloaterPhase('visible'), 16);
      floaterTimersRef.current.push(enterTimer);
    }
    const leaveTimer = setTimeout(() => setFloaterPhase('leaving'), 90_000);
    const hideTimer = setTimeout(() => setFloaterPhase('hidden'), 90_450);
    floaterTimersRef.current.push(leaveTimer, hideTimer);
    return clearFloaterTimers;
  }, [shouldShowFloater]);

  const handleDismissFloater = () => {
    clearFloaterTimers();
    setFloaterPhase('leaving');
    const hideTimer = setTimeout(() => {
      setFloaterDismissed(true);
      setFloaterPhase('hidden');
    }, 450);
    floaterTimersRef.current = [hideTimer];
  };

  const isRingDesignActive =
    (location.pathname.includes('/design') &&
      !location.pathname.startsWith('/design-requests') &&
      !location.pathname.startsWith('/design-review-requests')) ||
    location.pathname.startsWith('/ring-design') ||
    location.pathname === '/my/designs';

  const isWorkshopActive =
    (location.pathname === '/workshops' || location.pathname.startsWith('/workshops/')) &&
    !location.pathname.includes('/design');

  return (
    <div className="main-topbar-wrapper">
      <header className="main-topbar" role="banner">
        <Link to={isCarrier ? '/carrier' : '/'} className="main-topbar-brand">
          MLAND
        </Link>

        <nav className="main-topbar-nav" aria-label={t('nav.explore')}>
          {isCarrier ? (
            <Link
              to="/carrier"
              className={`main-topbar-link ${location.pathname.startsWith('/carrier') ? 'active' : ''}`}
            >
              {t('nav.carrier')}
            </Link>
          ) : (
            <>
              <Link
                to="/workshops"
                className={`main-topbar-link ${isWorkshopActive ? 'active' : ''}`}
              >
                Workshop
              </Link>
              {isCustomerView && (
                <Link
                  to="/workshops/PKG-COUPLE-SILVER/design"
                  className={`main-topbar-link ${isRingDesignActive ? 'active' : ''}`}
                  title={t('nav.ringConfigHint')}
                >
                  {t('nav.ringConfig')}
                </Link>
              )}
              <Link
                to="/products"
                className={`main-topbar-link ${location.pathname.startsWith('/products') ? 'active' : ''}`}
              >
                {t('nav.readyRings')}
              </Link>
              <Link
                to="/promotions"
                className={`main-topbar-link ${location.pathname.startsWith('/promotions') ? 'active' : ''}`}
              >
                {t('nav.vouchers')}
              </Link>
              <Link
                to="/workshop-booking/lookup"
                className={`main-topbar-link ${location.pathname.startsWith('/workshop-booking') && location.pathname !== '/workshop-booking/cart' ? 'active' : ''}`}
              >
                {t('nav.lookup')}
              </Link>

              <Link
                to="/reviews"
                className={`main-topbar-link ${location.pathname.startsWith('/reviews') ? 'active' : ''}`}
              >
                {t('nav.reviews')}
              </Link>
              {isMember && (
                <Link
                  to="/member/consultations"
                  className={`main-topbar-link ${location.pathname.startsWith('/member/consultations') ? 'active' : ''}`}
                >
                  {t('nav.consult')}
                </Link>
              )}
            </>
          )}
        </nav>

        <div className="main-topbar-tools">
          {isCustomerView && (
            <Link
              to="/cart"
              className="main-topbar-cart"
              aria-label={t('cart.label', cartCounts)}
              title={t('cart.title', cartCounts)}
            >
              <span aria-hidden="true">🛒</span>
              {cartCounts.total > 0 && <span className="main-topbar-cart-badge">{cartCounts.total}</span>}
            </Link>
          )}
          <LanguageSwitch />

          {isAuthenticated ? (
            <div className="main-topbar-user-menu-container" ref={dropdownRef}>
              <button
                type="button"
                className="main-topbar-user-chip"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                aria-expanded={isDropdownOpen}
                aria-haspopup="true"
                aria-label={t('account.optionsFor', { name: resolvedName })}
                title={t('account.options')}
              >
                <span>👤</span>
                <span className="main-topbar-chip-name">{resolvedName}</span>
                {loyaltyPoints !== null && (
                  <span className="main-topbar-chip-points">({loyaltyPoints} pts)</span>
                )}
                {(isInternal || isCarrier) && (
                  <span className="main-topbar-role-badge">{userRole}</span>
                )}
                <span className="main-topbar-caret" aria-hidden="true">▼</span>
              </button>

              {isDropdownOpen && (
                <div className="main-topbar-dropdown" role="menu">
                  <div className="main-topbar-dropdown-header">
                    <span className="main-topbar-dropdown-name">
                      {resolvedFullName || resolvedName}
                    </span>
                    {userEmail && (
                      <span className="main-topbar-dropdown-email">{userEmail}</span>
                    )}
                  </div>

                  {isCarrier ? (
                    <>
                      <Link to="/carrier" className="main-topbar-dropdown-item" role="menuitem">
                        <span>🚚</span> {t('menu.carrierPortal')}
                      </Link>
                      <Link to="/security/password" className="main-topbar-dropdown-item" role="menuitem">
                        <span>🔑</span> {t('menu.changePassword')}
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link to="/profile" className="main-topbar-dropdown-item" role="menuitem">
                        <span>👤</span> {t('menu.profile')}
                      </Link>
                      {isMember && (
                        <Link to="/my/designs" className="main-topbar-dropdown-item" role="menuitem">
                          <span>💍</span> {t('menu.savedDesigns')}
                        </Link>
                      )}
                      {isMember && (
                        <Link to="/account/my-custom-orders" className="main-topbar-dropdown-item" role="menuitem">
                          <span>🔨</span> {t('menu.customOrders')}
                        </Link>
                      )}
                      {isMember && (
                        <Link to="/member/orders" className="main-topbar-dropdown-item" role="menuitem">
                          <span>📦</span> {t('menu.myOrders')}
                        </Link>
                      )}
                      {isMember && (
                        <Link to="/me/loyalty" className="main-topbar-dropdown-item" role="menuitem">
                          <span>💎</span> {t('menu.loyalty')}
                        </Link>
                      )}
                      {isMember && (
                        <Link to="/me/saved-vouchers" className="main-topbar-dropdown-item" role="menuitem">
                          <span>🎟️</span> {t('menu.myVouchers')}
                        </Link>
                      )}

                      {/* Lối tắt quản trị cho nhân sự nội bộ */}
                      {isInternal && (
                        <>
                          <div className="main-topbar-dropdown-divider" />
                          <span className="main-topbar-dropdown-section-title">
                            {t('menu.workPortal')}
                          </span>
                          {userRole === 'STAFF' && (
                            <>
                              <Link
                                to="/operations/sessions"
                                className="main-topbar-dropdown-item"
                                role="menuitem"
                              >
                                <span>🏢</span> {t('menu.staffOps')}
                              </Link>
                              <Link
                                to="/staff/retail-orders"
                                className="main-topbar-dropdown-item"
                                role="menuitem"
                              >
                                <span>🏪</span> {t('menu.branchRetail')}
                              </Link>
                            </>
                          )}
                          {userRole === 'MANAGER' && (
                            <>
                              <Link
                                to="/catalogue-management/products"
                                className="main-topbar-dropdown-item"
                                role="menuitem"
                              >
                                <span>🛍️</span> {t('menu.productAdmin')}
                              </Link>
                              {userRole === 'MANAGER' && (
                                <Link
                                  to="/promotion-management/programs"
                                  className="main-topbar-dropdown-item"
                                  role="menuitem"
                                >
                                  <span>🏷️</span> {t('menu.promotionAdmin')}
                                </Link>
                              )}
                              {userRole === 'MANAGER' && (
                                <Link
                                  to="/manager/retail-payment-reconciliations"
                                  className="main-topbar-dropdown-item"
                                  role="menuitem"
                                >
                                  <span>💳</span> {t('menu.reconciliation')}
                                </Link>
                              )}
                            </>
                          )}
                          {(userRole === 'STAFF' || userRole === 'MANAGER') && (
                            <>
                              <Link
                                to="/design-review-requests"
                                className="main-topbar-dropdown-item"
                                role="menuitem"
                              >
                                <span>🔨</span> {t('menu.designReviewQuote')}
                              </Link>
                              <Link
                                to="/staff/custom-orders"
                                className="main-topbar-dropdown-item"
                                role="menuitem"
                              >
                                <span>⚙️</span> {t('menu.customOrdersOps')}
                              </Link>
                            </>
                          )}
                          {(userRole === 'STAFF' || userRole === 'MANAGER') && (
                            <Link
                              to="/review-moderation"
                              className="main-topbar-dropdown-item"
                              role="menuitem"
                            >
                              <span>⭐</span> {t('menu.reviewModeration')}
                            </Link>
                          )}
                          {userRole === 'ADMIN' && (
                            <Link
                              to="/admin/accounts"
                              className="main-topbar-dropdown-item"
                              role="menuitem"
                            >
                              <span>👥</span> {t('menu.adminAccounts')}
                            </Link>
                          )}
                        </>
                      )}
                    </>
                  )}

                  <div className="main-topbar-dropdown-divider" />
                  <button
                    type="button"
                    className="main-topbar-dropdown-item main-topbar-dropdown-signout"
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    aria-busy={isSigningOut}
                    role="menuitem"
                  >
                    <span>🚪</span> {isSigningOut ? t('menu.signingOut') : t('menu.signOut')}
                  </button>
                  {signOutError && (
                    <div style={{ color: '#dc2626', fontSize: '0.75rem', padding: '0.25rem 1rem' }} role="alert">
                      {signOutError}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="main-topbar-login-btn">
              {t('menu.signIn')}
            </Link>
          )}
        </div>
      </header>
      <PendingPaymentNotice enabled={isAuthenticated && account?.role === 'MEMBER'} userKey={currentUser?.uid || null} getIdToken={getIdToken} />
      {shouldShowFloater && floaterPhase !== 'hidden' && (
        <aside
          className={`unverified-email-floater unverified-email-floater--${floaterPhase}`}
          role="status"
          aria-live="polite"
          data-testid="global-unverified-email-floater"
        >
          <div className="unverified-email-floater-header">
            <p className="unverified-email-floater-title">{t('verifyFloater.title')}</p>
            <button
              type="button"
              className="unverified-email-floater-close"
              onClick={handleDismissFloater}
              aria-label={t('verifyFloater.close')}
              data-testid="global-unverified-email-floater-close"
            >
              <span className="material-symbols-outlined" aria-hidden="true">close</span>
            </button>
          </div>
          {dispatchOutcome === 'sent' && (
            <p className="unverified-email-floater-note">{t('verifyFloater.sentNote')}</p>
          )}
          {dispatchOutcome === 'failed' && (
            <p className="unverified-email-floater-note unverified-email-floater-note--error">
              {t('verifyFloater.failedNote')}
            </p>
          )}
          <Link to="/profile" className="unverified-email-floater-link">
            {t('verifyFloater.openProfile')}
          </Link>
        </aside>
      )}
      <FloatingAiChatButton />
    </div>
  );
}
