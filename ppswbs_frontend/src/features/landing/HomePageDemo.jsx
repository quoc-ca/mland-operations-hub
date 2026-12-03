import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useHttp } from '../../shared/api/useHttp';
import { useFormat, useLanguage, useT } from '../../shared/i18n/I18nProvider';
import { LanguageSwitch } from '../../shared/ui/components';
import { useCartCounts } from '../../shared/ui/useCartCounts';
import { useCurrentAccount } from '../accountmanagement/hooks/useCurrentAccount';
import { firebaseAuthClient } from '../accountmanagement/auth/FirebaseAuthClient';
import { listMemberBookingGroups, listWorkshopPackages } from '../../api/workshops';
import { listPublicProducts } from '../../api/catalogue';
import { publicImageUrl } from '../product-management/application/useCatalogueApi';
import { PriceRange } from '../product-management/ui/public/PriceRange';
import { CartIcon, QuickAddDialog } from '../product-management/ui/public/QuickAddDialog';
import { OfferBadges, OfferPrice, offersForProduct, usePublicProductPrograms } from '../loyalty-promotion';
import { offersForPackage, usePublicWorkshopPrograms, WorkshopOfferBadges, WorkshopOfferPrice } from '../loyalty-promotion/publicOffers';
import { usePreferredCategories } from '../personalization';
import { PackageImage } from '../../workshops/PackageImage';
import { useReviewManagementApi } from '../reviewmanagement/api/useReviewManagementApi';
import { formatStars } from '../reviewmanagement/rules';
import { orderTab } from '../retail-order/ui/orders/MemberOrdersPage';
import FloatingAiChatButton from '../designreview/public/FloatingAiChatButton';
import { homepageDemoMessages } from './homepageDemoMessages';
import './homepageDemo.css';

const LOCALES = { vi: 'vi-VN', en: 'en-US' };
const HERO_INTERVAL_MS = 10_000;
const REVIEW_TIMEOUT_MS = 15_000;

const STATIC_WORKSHOP_FALLBACKS = [
  { id: 'signature-silver-925', key: 'signatureSilver', price: 490000, url: '/workshops' },
  { id: 'signature-brass', key: 'signatureBrass', price: 350000, url: '/workshops' },
  { id: 'silver-clay-5g', key: 'silverClay', price: 690000, url: '/workshops' },
];

const HERO_SLIDES_META = [
  { key: 'slide1', layout: 'left', ctaPrimaryTo: '/workshops', ctaSecondaryTo: '/workshop-booking/lookup' },
  { key: 'slide2', layout: 'split', ctaPrimaryTo: '/workshops/PKG-COUPLE-SILVER/design', ctaSecondaryTo: '/workshops' },
  { key: 'slide3', layout: 'center', ctaPrimaryTo: '/products', ctaSecondaryTo: '/promotions' },
];

function pickRandomThree(items) {
  if (!Array.isArray(items) || items.length <= 3) return items || [];
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

export default function HomePageDemo() {
  const t = useT(homepageDemoMessages);
  const format = useFormat();
  const { language } = useLanguage();
  const { status, signOut, getIdToken } = useAuth();
  const http = useHttp();
  const { account } = useCurrentAccount();
  const cartCounts = useCartCounts();
  const reviewApi = useReviewManagementApi();

  const isAuthenticated = status === 'signed-in';
  const currentUser = firebaseAuthClient.getCurrentUser();

  const [isScrolled, setIsScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loyaltyPoints, setLoyaltyPoints] = useState(null);
  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [nextTicket, setNextTicket] = useState(null);
  const dropdownRef = useRef(null);

  // Hero slideshow state (10s L -> R loop)
  const slides = useMemo(
    () =>
      HERO_SLIDES_META.map((meta) => ({
        ...meta,
        eyebrow: t(`hero.slides.${meta.key}.eyebrow`),
        title: t(`hero.slides.${meta.key}.title`),
        desc: t(`hero.slides.${meta.key}.desc`),
        ctaPrimary: t(`hero.slides.${meta.key}.ctaPrimary`),
        ctaSecondary: t(`hero.slides.${meta.key}.ctaSecondary`),
      })),
    [t],
  );
  const [heroIndex, setHeroIndex] = useState(0);

  // Div 2: Featured Workshops
  const [livePackages, setLivePackages] = useState(null);
  const workshopPrograms = usePublicWorkshopPrograms();
  const workshopRefs = useRef([]);
  const [visibleWorkshops, setVisibleWorkshops] = useState({ 0: true, 1: false, 2: false });

  // Div 3: Ready Rings Carousel
  const preference = usePreferredCategories();
  const productPrograms = usePublicProductPrograms();
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [addedProduct, setAddedProduct] = useState(null);
  const [quickAddProduct, setQuickAddProduct] = useState(null);
  const [carouselPage, setCarouselPage] = useState(0);
  const touchStartXRef = useRef(null);

  // Div 4: Customer Reviews (loader + 15s timeout retry)
  const [reviewsState, setReviewsState] = useState({
    loading: true,
    timedOut: false,
    items: [],
  });
  const [reviewAttempt, setReviewAttempt] = useState(0);

  const userRole = isAuthenticated ? profileData?.role || account?.role || null : null;
  const isMember = userRole === 'MEMBER';

  const displayName =
    profileData?.fullName?.trim() ||
    account?.fullName?.trim() ||
    currentUser?.displayName?.trim() ||
    (account?.email ? account.email.split('@')[0] : '') ||
    (currentUser?.email ? currentUser.email.split('@')[0] : '') ||
    t('account.fallbackName');

  // Scroll listener for navbar glass elevation
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close account dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const onPointerDown = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [dropdownOpen]);

  // Member profile, loyalty points & active orders count (status != "Đã giao" && != "Đã hủy")
  useEffect(() => {
    if (!isAuthenticated) {
      setProfileData(null);
      setLoyaltyPoints(null);
      setActiveOrderCount(0);
      return undefined;
    }
    let active = true;
    http('/api/v1/accounts/me/profile')
      .then((prof) => {
        if (!active || !prof) return;
        setProfileData(prof);
        if (prof.role !== 'MEMBER') return;

        http('/api/v1/members/me/loyalty-accounts/current')
          .then((acc) => {
            if (active && acc) {
              setLoyaltyPoints(Number(acc.availablePoints ?? acc.balancePoints ?? 0));
            }
          })
          .catch(() => {});

        http('/api/v1/members/me/ready-ring-orders')
          .then((data) => {
            if (!active) return;
            const orders = Array.isArray(data) ? data : data?.items || [];
            const activeCount = orders.filter((order) => {
              const tab = orderTab(order);
              return tab !== 'COMPLETED' && tab !== 'CANCELLED';
            }).length;
            setActiveOrderCount(activeCount);
          })
          .catch(() => {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, http]);

  // Member upcoming workshop ticket
  useEffect(() => {
    if (!isAuthenticated || userRole !== 'MEMBER') {
      setNextTicket(null);
      return undefined;
    }
    let active = true;
    (async () => {
      try {
        const token = await getIdToken();
        if (!token) return;
        const groups = await listMemberBookingGroups({ authorization: `Bearer ${token}` });
        const now = Date.now();
        const upcoming = [];
        for (const group of groups) {
          for (const ticket of group.tickets || []) {
            if (ticket.ticketStatus !== 'CONFIRMED') continue;
            for (const session of ticket.sessions || []) {
              const start = new Date(session.scheduledStart).getTime();
              if (!Number.isNaN(start) && start >= now) {
                upcoming.push({ bookingCode: group.groupCode, start });
              }
            }
          }
        }
        upcoming.sort((a, b) => a.start - b.start);
        if (active) setNextTicket(upcoming[0] || null);
      } catch {
        if (active) setNextTicket(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [isAuthenticated, userRole, getIdToken]);

  // Hero 10s L -> R auto-advance loop
  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % slides.length);
    }, HERO_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  // Fetch top 3 workshop packages
  useEffect(() => {
    let active = true;
    listWorkshopPackages()
      .then((data) => {
        if (!active || !Array.isArray(data) || data.length === 0) return;
        setLivePackages(data.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Scroll-reveal IntersectionObserver for Div 2 workshop boxes
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setVisibleWorkshops({ 0: true, 1: true, 2: true });
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-box-index'));
            setVisibleWorkshops((prev) => ({ ...prev, [idx]: true }));
          }
        });
      },
      { threshold: 0.18 },
    );
    workshopRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [livePackages]);

  // Fetch Ready Rings with Feature 015 preferred categories
  const preferredCategoryIds = preference.ids.join(',');
  const preferredProductIds = preferredCategoryIds ? preference.productIds.join(',') : '';

  useEffect(() => {
    if (!preference.ready) return undefined;
    let active = true;
    setProductsLoading(true);
    listPublicProducts(
      preferredCategoryIds
        ? { page: 0, preferredCategoryIds, preferredProductIds: preferredProductIds || undefined }
        : { page: 0, sort: 'newest' },
    )
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res) ? res : res?.items || [];
        setProducts(items);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [preference.ready, preferredCategoryIds, preferredProductIds]);

  const productPages = useMemo(() => {
    const pages = [];
    for (let i = 0; i < products.length; i += 3) {
      pages.push(products.slice(i, i + 3));
    }
    return pages;
  }, [products]);

  useEffect(() => {
    setCarouselPage((prev) => (productPages.length === 0 ? 0 : Math.min(prev, productPages.length - 1)));
  }, [productPages.length]);

  const handleCarouselTouchStart = (event) => {
    touchStartXRef.current = event.touches?.[0]?.clientX ?? null;
  };

  const handleCarouselTouchEnd = (event) => {
    const startX = touchStartXRef.current;
    const endX = event.changedTouches?.[0]?.clientX;
    touchStartXRef.current = null;
    if (startX === null || typeof endX !== 'number') return;
    const delta = startX - endX;
    if (Math.abs(delta) < 40) return;
    if (delta > 0) {
      setCarouselPage((prev) => Math.min(prev + 1, Math.max(0, productPages.length - 1)));
    } else {
      setCarouselPage((prev) => Math.max(prev - 1, 0));
    }
  };

  // Fetch 3 random public reviews with 15s timeout fallback
  useEffect(() => {
    let active = true;
    setReviewsState({ loading: true, timedOut: false, items: [] });

    const timeoutId = setTimeout(() => {
      if (!active) return;
      setReviewsState((prev) => (prev.loading ? { loading: false, timedOut: true, items: [] } : prev));
    }, REVIEW_TIMEOUT_MS);

    reviewApi
      .listPublicReviews({ limit: 20, sort: 'recent' })
      .then((res) => {
        if (!active) return;
        clearTimeout(timeoutId);
        const items = Array.isArray(res) ? res : res?.items || [];
        setReviewsState({
          loading: false,
          timedOut: false,
          items: pickRandomThree(items),
        });
      })
      .catch(() => {
        // Keep loader until 15s timeout or let timeout handle retry UI
      });

    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, [reviewAttempt, reviewApi]);

  const workshopBoxes = useMemo(() => {
    if (!livePackages) {
      return STATIC_WORKSHOP_FALLBACKS.map((item) => ({
        id: item.id,
        title: t(`workshops.defaults.${item.key}.title`),
        description: t(`workshops.defaults.${item.key}.desc`),
        duration: t(`workshops.defaults.${item.key}.duration`),
        priceText: `${format.money(item.price)} ${t('workshops.perPerson')}`,
        actionUrl: item.url,
        offers: null,
      }));
    }
    return livePackages.map((pkg, idx) => ({
      id: pkg.packageId || String(idx),
      packageId: pkg.packageId,
      imageMediaId: pkg.imageMediaId,
      publicPrice: pkg.publicPrice,
      branchIds: pkg.branchIds,
      title: pkg.name,
      description: pkg.description,
      duration: t('workshops.durationLive', { sessions: pkg.requiredSessionCount || 1 }),
      priceText: `${format.money(pkg.publicPrice || 490000)} ${t('workshops.perPerson')}`,
      actionUrl: `/workshops/${encodeURIComponent(pkg.packageId || '')}`,
      offers: pkg.packageId ? offersForPackage(pkg, workshopPrograms) : null,
    }));
  }, [livePackages, workshopPrograms, t, format]);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      setDropdownOpen(false);
    } catch {
      setSignOutError(t('account.signOutFailed'));
    } finally {
      setIsSigningOut(false);
    }
  };

  const nextTicketFormatted = nextTicket
    ? new Date(nextTicket.start).toLocaleString(LOCALES[language] || LOCALES.vi, {
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : '';

  return (
    <div className="hd-root">
      {/* ====================================================================
          NAVBAR (OVERLAY FIXED col 2 -> col 11) + HÀNG TIỆN ÍCH FIXED
         ==================================================================== */}
      <div className="hd-fixed-chrome">
        <div className="hd-grid-12">
          <header className={`hd-navbar ${isScrolled ? 'is-scrolled' : ''}`} role="banner">
            {/* Cụm trái: Icon + "Mland vùng ký ức" */}
            <Link to="/homepage-demo" className="hd-nav-brand">
              <span className="hd-nav-brand-icon" aria-hidden="true">M</span>
              <span className="hd-nav-brand-text">{t('brand')}</span>
            </Link>

            {/* Cụm giữa: 5 links điều hướng (không có Đánh giá) */}
            <nav className="hd-nav-links" aria-label={t('nav.explore')}>
              <Link to="/workshops" className="hd-nav-link">{t('nav.workshop')}</Link>
              <Link to="/workshops/PKG-COUPLE-SILVER/design" className="hd-nav-link">{t('nav.ringConfig')}</Link>
              <Link to="/products" className="hd-nav-link">{t('nav.readyRings')}</Link>
              <Link to="/promotions" className="hd-nav-link">{t('nav.vouchers')}</Link>
              <Link to="/workshop-booking/lookup" className="hd-nav-link">{t('nav.lookup')}</Link>
            </nav>

            {/* Cụm phải: Account (cố định 2 cols) + VI/EN + Cart */}
            <div className="hd-nav-right">
              <div className="hd-nav-account-slot" ref={dropdownRef}>
                {isAuthenticated ? (
                  <>
                    <button
                      type="button"
                      className="hd-account-trigger"
                      onClick={() => setDropdownOpen((prev) => !prev)}
                      aria-expanded={dropdownOpen}
                      aria-haspopup="true"
                      aria-label={t('account.optionsFor', { name: displayName })}
                    >
                      <span className="hd-account-name">{displayName}</span>
                      <span aria-hidden="true">▾</span>
                    </button>

                    {dropdownOpen && (
                      <div className="hd-account-dropdown" role="menu">
                        <div className="hd-account-dropdown-head">
                          <span className="hd-account-dropdown-title">{displayName}</span>
                          {isMember && loyaltyPoints !== null && (
                            <span className="hd-account-dropdown-points">
                              {t('account.pointsLabel')}: {loyaltyPoints} pts
                            </span>
                          )}
                        </div>
                        <Link to="/profile" className="hd-account-dropdown-item" role="menuitem">
                          {t('account.profile')}
                        </Link>
                        {isMember && (
                          <>
                            <Link to="/my/designs" className="hd-account-dropdown-item" role="menuitem">
                              {t('account.savedDesigns')}
                            </Link>
                            <Link to="/account/my-custom-orders" className="hd-account-dropdown-item" role="menuitem">
                              {t('account.customOrders')}
                            </Link>
                            <Link to="/member/orders" className="hd-account-dropdown-item" role="menuitem">
                              {t('account.myOrders')}
                            </Link>
                            <Link to="/me/loyalty" className="hd-account-dropdown-item" role="menuitem">
                              {t('account.loyalty')}
                            </Link>
                            <Link to="/me/saved-vouchers" className="hd-account-dropdown-item" role="menuitem">
                              {t('account.myVouchers')}
                            </Link>
                          </>
                        )}
                        <div className="hd-account-dropdown-divider" />
                        <button
                          type="button"
                          className="hd-account-dropdown-item hd-account-dropdown-signout"
                          onClick={handleSignOut}
                          disabled={isSigningOut}
                          role="menuitem"
                        >
                          {isSigningOut ? t('account.signingOut') : t('account.signOut')}
                        </button>
                        {signOutError && (
                          <div style={{ color: '#b91c1c', fontSize: 12, padding: '4px 12px' }} role="alert">
                            {signOutError}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <Link to="/login" className="hd-login-btn">
                    {t('account.signIn')}
                  </Link>
                )}
              </div>

              <div className="hd-nav-tools">
                <LanguageSwitch />
                <Link
                  to="/cart"
                  className="hd-cart-link"
                  aria-label={t('cart.label', cartCounts)}
                >
                  <CartIcon />
                  {cartCounts.total > 0 && <span className="hd-cart-badge">{cartCounts.total}</span>}
                </Link>
              </div>
            </div>
          </header>
        </div>

        {/* Hàng tiện ích Fixed ngay dưới Navbar */}
        {isMember && (
          <div className="hd-grid-12 hd-utility-row">
            {nextTicket ? (
              <Link
                to={`/workshop-booking/lookup?code=${encodeURIComponent(nextTicket.bookingCode)}`}
                className="hd-upcoming-bar"
              >
                <span className="hd-upcoming-dot" aria-hidden="true" />
                <span className="hd-upcoming-text">
                  {t('utility.upcomingWorkshop', { time: nextTicketFormatted })}
                </span>
              </Link>
            ) : null}

            <div className="hd-orders-col">
              <Link
                to="/member/orders"
                className="hd-orders-fab"
                aria-label={t('utility.ordersAria', { count: activeOrderCount })}
              >
                <span className="hd-orders-fab-label">{t('utility.ordersButton')}</span>
                <span className="hd-orders-fab-icon" aria-hidden="true">
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>inventory_2</span>
                </span>
                {activeOrderCount > 0 && (
                  <span className="hd-orders-fab-badge">{activeOrderCount}</span>
                )}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Main 12-column page layout */}
      <main className="hd-grid-12" style={{ paddingInline: 0 }}>
        {/* ==================================================================
            DIV 1: HERO SLIDESHOW (col 1 -> col 12, 80vh, L -> R loop 10s)
           ================================================================== */}
        <section className="hd-hero-section" aria-roledescription="carousel" aria-label="Workshop Slideshow">
          <div
            className="hd-hero-track"
            style={{ transform: `translateX(-${heroIndex * 100}%)` }}
          >
            {slides.map((slide, idx) => {
              const layout = slide.layout;
              return (
                <article key={idx} className="hd-hero-slide" aria-hidden={heroIndex !== idx}>
                  <div className={`hd-hero-layer1 hd-hero-layer1--${idx % 3}`}>
                    <img src="/og-image.png" alt="" className="hd-hero-bg-img" />
                    <div className="hd-hero-scrim" />
                  </div>
                  <div className="hd-hero-layer2">
                    <div className={`hd-hero-content hd-hero-content--${layout}`}>
                      <span className="hd-hero-eyebrow">{slide.eyebrow}</span>
                      <h2 className="hd-hero-title">{slide.title}</h2>
                      <p className="hd-hero-desc">{slide.desc}</p>
                      <div className="hd-hero-actions">
                        <Link to={slide.ctaPrimaryTo} className="hd-btn-accent">
                          {slide.ctaPrimary}
                        </Link>
                        <Link to={slide.ctaSecondaryTo} className="hd-btn-ghost-light">
                          {slide.ctaSecondary}
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="hd-hero-controls">
            <button
              type="button"
              className="hd-hero-arrow"
              onClick={() => setHeroIndex((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label={t('hero.prevSlide')}
            >
              ‹
            </button>
            <div className="hd-hero-dots">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`hd-hero-dot ${heroIndex === idx ? 'is-active' : ''}`}
                  onClick={() => setHeroIndex(idx)}
                  aria-label={t('hero.slideDot', { n: idx + 1 })}
                />
              ))}
            </div>
            <button
              type="button"
              className="hd-hero-arrow"
              onClick={() => setHeroIndex((prev) => (prev + 1) % slides.length)}
              aria-label={t('hero.nextSlide')}
            >
              ›
            </button>
          </div>
        </section>

        {/* ==================================================================
            DIV 2: GÓI WORKSHOP NỔI BẬT (col 1 -> col 12, overflow-x: clip)
           ================================================================== */}
        <section className="hd-workshops-section" aria-labelledby="hd-workshops-title">
          <div className="hd-section-inner-12">
            <h1 id="hd-workshops-title" className="hd-section-h1">
              {t('workshops.heading')}
            </h1>

            <div className="hd-workshop-stack">
              {workshopBoxes.map((pkg, idx) => {
                const isRtl = idx === 1;
                const isVisible = Boolean(visibleWorkshops[idx]);
                return (
                  <article
                    key={pkg.id}
                    ref={(el) => {
                      workshopRefs.current[idx] = el;
                    }}
                    data-box-index={idx}
                    className={`hd-workshop-box ${isRtl ? 'dir-rtl' : 'dir-ltr'} ${isVisible ? 'is-visible' : ''}`}
                  >
                    <div className="hd-workshop-media">
                      <PackageImage
                        packageId={pkg.packageId}
                        imageMediaId={pkg.imageMediaId}
                        alt={pkg.title}
                        fallback={
                          <div className="hd-workshop-media-fallback">
                            <span>MLAND ATELIER</span>
                            <span style={{ fontSize: 12, color: '#ffffff', opacity: 0.8 }}>{pkg.title}</span>
                          </div>
                        }
                      />
                    </div>

                    <div className="hd-workshop-body">
                      <h3 className="hd-workshop-title">{pkg.title}</h3>
                      <p className="hd-workshop-desc">{pkg.description}</p>
                      <p className="hd-workshop-duration">{pkg.duration}</p>
                      <div className="hd-workshop-price-row">
                        <span className="hd-workshop-price">
                          <WorkshopOfferPrice offers={pkg.offers} fallback={pkg.priceText} />
                          {(pkg.offers?.discounted || pkg.offers?.bestVoucher) && (
                            <span> {t('workshops.perPerson')}</span>
                          )}
                        </span>
                        <WorkshopOfferBadges offers={pkg.offers} />
                      </div>
                      <div className="hd-workshop-cta-row">
                        <Link to={pkg.actionUrl} className="hd-btn-dark">
                          {t('workshops.bookNow')}
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==================================================================
            DIV 3: NHẪN CÓ SẴN (col 1 -> col 12, carousel L -> R)
           ================================================================== */}
        <section className="hd-rings-section" aria-labelledby="hd-rings-title">
          <div className="hd-section-inner-12">
            <div className="hd-section-header">
              <h2 id="hd-rings-title" className="hd-section-h2">{t('rings.heading')}</h2>
              <Link to="/products" className="hd-view-all-link">{t('rings.viewAll')}</Link>
            </div>

            {addedProduct && (
              <div className="hd-notice-added" role="status">
                <span>{t('rings.addedNotice', { name: addedProduct.name })}</span>
                <Link to="/cart" className="hd-view-all-link">{t('rings.viewCart')}</Link>
              </div>
            )}

            {productsLoading ? (
              <div className="hd-loader-box" role="status" aria-live="polite">
                <div className="hd-spinner" aria-hidden="true" />
                <span>{t('rings.loading')}</span>
              </div>
            ) : products.length === 0 ? (
              <div className="hd-loader-box">{t('rings.empty')}</div>
            ) : (
              <div className="hd-carousel-shell">
                <button
                  type="button"
                  className="hd-carousel-arrow hd-carousel-arrow--prev"
                  onClick={() => setCarouselPage((prev) => Math.max(prev - 1, 0))}
                  disabled={carouselPage === 0}
                  aria-label={t('rings.prev')}
                >
                  ←
                </button>

                <div
                  className="hd-carousel-viewport"
                  onTouchStart={handleCarouselTouchStart}
                  onTouchEnd={handleCarouselTouchEnd}
                >
                  <div
                    className="hd-carousel-pages"
                    style={{ transform: `translateX(-${carouselPage * 100}%)` }}
                    role="list"
                  >
                    {productPages.map((pageItems, pageIdx) => (
                      <div key={pageIdx} className="hd-carousel-page">
                        {pageItems.map((product) => {
                          const image = [...(product.images || [])].sort((a, b) => a.position - b.position)[0];
                          const offers = offersForProduct(product, productPrograms);
                          const to = `/products/${encodeURIComponent(product.id)}`;
                          return (
                            <article key={product.id} className="hd-ring-card" role="listitem">
                              <Link to={to} className="hd-ring-card-link">
                                <div className="hd-ring-img-wrap">
                                  {image ? (
                                    <img src={publicImageUrl(image.url)} alt={image.altText || product.name} />
                                  ) : (
                                    <span style={{ fontSize: 12, color: '#6b7280' }}>MLAND</span>
                                  )}
                                </div>
                                <h3 className="hd-ring-name">{product.name}</h3>
                              </Link>

                              <div className="hd-ring-price-block">
                                <OfferPrice
                                  offers={offers}
                                  fallback={<PriceRange range={product.priceRange} format={format} />}
                                />
                                <OfferBadges offers={offers} />
                              </div>

                              <div className="hd-ring-foot">
                                <span className={`hd-ring-status ${product.canBuy ? 'is-in-stock' : ''}`}>
                                  {product.canBuy ? t('rings.inStock') : t('rings.outOfStock')}
                                </span>
                                <button
                                  type="button"
                                  className="hd-ring-cart-btn"
                                  disabled={!product.canBuy}
                                  onClick={() => setQuickAddProduct(product)}
                                  aria-label={t('rings.addToCart')}
                                  title={t('rings.addToCart')}
                                >
                                  <CartIcon />
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="hd-carousel-arrow hd-carousel-arrow--next"
                  onClick={() => setCarouselPage((prev) => Math.min(prev + 1, Math.max(0, productPages.length - 1)))}
                  disabled={carouselPage >= productPages.length - 1}
                  aria-label={t('rings.next')}
                >
                  →
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ==================================================================
            DIV 4: ĐÁNH GIÁ KHÁCH HÀNG (col 1 -> col 12, loader + 15s timeout)
           ================================================================== */}
        <section className="hd-reviews-section" aria-labelledby="hd-reviews-title">
          <div className="hd-section-inner-12">
            <div className="hd-section-header">
              <h2 id="hd-reviews-title" className="hd-section-h2">{t('reviews.heading')}</h2>
            </div>

            {reviewsState.loading ? (
              <div className="hd-loader-box" role="status" aria-live="polite">
                <div className="hd-spinner" aria-hidden="true" />
                <span>{t('reviews.loading')}</span>
              </div>
            ) : reviewsState.timedOut ? (
              <div className="hd-loader-box" role="alert">
                <span>{t('reviews.timeoutError')}</span>
                <button
                  type="button"
                  className="hd-btn-dark"
                  onClick={() => setReviewAttempt((n) => n + 1)}
                >
                  {t('reviews.retry')}
                </button>
              </div>
            ) : reviewsState.items.length === 0 ? (
              <div className="hd-loader-box">{t('reviews.empty')}</div>
            ) : (
              <div className="hd-reviews-content">
                <div className="hd-reviews-grid">
                  {reviewsState.items.map((rev, idx) => (
                    <article key={rev.reviewId || rev.id || idx} className="hd-review-card">
                      <div>
                        <div className="hd-review-stars" aria-label={`${rev.rating || 5} / 5`}>
                          {formatStars(rev.rating || 5)}
                        </div>
                        <p className="hd-review-body" style={{ marginTop: 10 }}>
                          {rev.bodyText || ''}
                        </p>
                      </div>
                      <span className="hd-review-author">
                        {rev.maskedDisplayName || t('reviews.anonymous')}
                      </span>
                    </article>
                  ))}
                </div>
              </div>
            )}

            <div className="hd-reviews-content hd-reviews-footer">
              <Link to="/reviews" className="hd-btn-dark">
                {t('reviews.seeMore')}
              </Link>
            </div>
          </div>
        </section>

        {/* ==================================================================
            FOOTER (col 1 -> col 12)
           ================================================================== */}
        <footer className="hd-footer" role="contentinfo">
          <div className="hd-section-inner-12">
            <div className="hd-footer-inner">
              <div>
                <h3 className="hd-footer-brand">{t('footer.brand')}</h3>
                <p className="hd-footer-line">{t('footer.tagline')}</p>
              </div>
              <div>
                <p className="hd-footer-line">{t('footer.hanoi')}</p>
                <p className="hd-footer-line">{t('footer.hcm')}</p>
              </div>
              <div>
                <p className="hd-footer-line">{t('footer.hotline')}</p>
              </div>
            </div>
            <div className="hd-footer-bottom">{t('footer.copyright')}</div>
          </div>
        </footer>
      </main>

      {quickAddProduct && (
        <QuickAddDialog
          product={quickAddProduct}
          programs={productPrograms}
          onClose={() => setQuickAddProduct(null)}
          onAdded={() => {
            setAddedProduct(quickAddProduct);
            setQuickAddProduct(null);
          }}
        />
      )}

      <FloatingAiChatButton />
    </div>
  );
}
