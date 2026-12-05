import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useHttp } from '../../shared/api/useHttp';
import { useFormat, useLanguage, useT } from '../../shared/i18n/I18nProvider';
import { useCurrentAccount } from '../accountmanagement/hooks/useCurrentAccount';
import { listMemberBookingGroups, listWorkshopPackages } from '../../api/workshops';
import { listPublicProducts } from '../../api/catalogue';
import { publicImageUrl } from '../product-management/application/useCatalogueApi';
import { PriceRange } from '../product-management/ui/public/PriceRange';
import { CartIcon, QuickAddDialog } from '../product-management/ui/public/QuickAddDialog';
import { hasProductOffers, ProductOfferModal } from '../product-management/ui/public/ProductOfferModal';
import { messages as pmMessages } from '../product-management/ui/messages';
import { OfferBadges, OfferPrice, offersForProduct, usePublicProductPrograms } from '../loyalty-promotion';
import { offersForPackage, usePublicWorkshopPrograms, WorkshopOfferBadges, WorkshopOfferPrice } from '../loyalty-promotion/publicOffers';
import { usePreferredCategories } from '../personalization';
import MainTopbar from '../../shared/ui/MainTopbar';
import SiteFooter from '../../shared/ui/SiteFooter';
import { PackageImage } from '../../workshops/PackageImage';
import { hasWorkshopOffers, WorkshopOfferModal } from '../../workshops/WorkshopOfferModal';
import { messages as workshopMessages } from '../../workshops/messages';
import { useReviewManagementApi } from '../reviewmanagement/api/useReviewManagementApi';
import { formatStars } from '../reviewmanagement/rules';
import { orderTab } from '../retail-order/ui/orders/MemberOrdersPage';
import { landingMessages } from './messages';
import './landing.css';

const LOCALES = { vi: 'vi-VN', en: 'en-US' };
const HERO_INTERVAL_MS = 10_000;
const PHONE_CAROUSEL_INTERVAL_MS = 5_000;
const SESSION_NOTICE_TIMEOUT_MS = 10_000;
const REVIEW_TIMEOUT_MS = 15_000;
const MAX_CAROUSEL_PRODUCTS = 12;

function getViewportTier() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'laptop';
  }
  if (window.matchMedia('(max-width: 767px)').matches) return 'phone';
  if (window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches) return 'tablet';
  return 'laptop';
}

const STATIC_WORKSHOP_FALLBACKS = [
  { id: 'signature-silver-925', key: 'signatureSilver', url: '/workshops' },
  { id: 'signature-brass', key: 'signatureBrass', url: '/workshops' },
  { id: 'silver-clay-5g', key: 'silverClay', url: '/workshops' },
];

const HERO_SLIDES_META = [
  { key: 'slide1', layout: 'left', ctaPrimaryTo: '/workshops', ctaSecondaryTo: '/workshop-booking/lookup' },
  { key: 'slide2', layout: 'split', ctaPrimaryTo: '/design/rings', ctaSecondaryTo: '/workshops' },
  { key: 'slide3', layout: 'center', ctaPrimaryTo: '/products', ctaSecondaryTo: '/promotions' },
];

function pickRandomUpToThree(items) {
  if (!Array.isArray(items) || items.length <= 3) return items || [];
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

export default function HomePage() {
  const location = useLocation();
  const [dismissedNotice, setDismissedNotice] = useState(false);
  const sessionNotice = (!dismissedNotice && location.state?.sessionNotice) || null;
  const [noticePhase, setNoticePhase] = useState('hidden');
  const noticeTimersRef = useRef([]);

  const t = useT(landingMessages);
  const format = useFormat();
  const { language } = useLanguage();
  const { status, getIdToken } = useAuth();
  const http = useHttp();
  const { account } = useCurrentAccount();
  const reviewApi = useReviewManagementApi();

  const isAuthenticated = status === 'signed-in';
  const [profileRole, setProfileRole] = useState(null);
  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [nextTicket, setNextTicket] = useState(null);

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
  const [activeWorkshopOfferModal, setActiveWorkshopOfferModal] = useState(null);
  const tWorkshop = useT(workshopMessages);
  const workshopRefs = useRef([]);
  const [visibleWorkshops, setVisibleWorkshops] = useState({ 0: true, 1: false, 2: false });

  // Div 3: Ready Rings Carousel
  const preference = usePreferredCategories();
  const productPrograms = usePublicProductPrograms();
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [addedProduct, setAddedProduct] = useState(null);
  const [quickAddProduct, setQuickAddProduct] = useState(null);
  const [activeOfferModal, setActiveOfferModal] = useState(null);
  const tPm = useT(pmMessages);
  const [carouselPage, setCarouselPage] = useState(0);
  const [viewportTier, setViewportTier] = useState(getViewportTier);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const touchStartXRef = useRef(null);

  // Div 4: Customer Reviews
  const [reviewsState, setReviewsState] = useState({
    loading: true,
    timedOut: false,
    items: [],
  });
  const [reviewAttempt, setReviewAttempt] = useState(0);

  const userRole = isAuthenticated ? profileRole || account?.role || null : null;
  const isMember = userRole === 'MEMBER';

  // Fetch Member active orders count (excluding COMPLETED and CANCELLED)
  useEffect(() => {
    if (!isAuthenticated) {
      setProfileRole(null);
      setActiveOrderCount(0);
      return undefined;
    }
    let active = true;
    http('/api/v1/accounts/me/profile')
      .then((prof) => {
        if (!active || !prof) return;
        setProfileRole(prof.role || null);
        if (prof.role !== 'MEMBER') return;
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

  // Fetch Member upcoming confirmed workshop ticket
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

  // Fetch top 3 PUBLISHED workshop packages
  useEffect(() => {
    let active = true;
    listWorkshopPackages()
      .then((data) => {
        if (!active || !Array.isArray(data) || data.length === 0) return;
        const published = data.filter((pkg) => !pkg.status || pkg.status === 'PUBLISHED');
        if (published.length > 0) {
          setLivePackages(published.slice(0, 3));
        }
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

  // Fetch Ready Rings with Feature 015 preferred categories (max 12 items = 4 carousel pages)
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
        setProducts(items.slice(0, MAX_CAROUSEL_PRODUCTS));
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

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const phoneMq = window.matchMedia('(max-width: 767px)');
    const tabletMq = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
    const sync = () => setViewportTier(getViewportTier());
    sync();
    phoneMq.addEventListener('change', sync);
    tabletMq.addEventListener('change', sync);
    return () => {
      phoneMq.removeEventListener('change', sync);
      tabletMq.removeEventListener('change', sync);
    };
  }, []);

  const cardsPerPage = viewportTier === 'phone' ? 1 : viewportTier === 'tablet' ? 2 : 3;

  const productPages = useMemo(() => {
    const pages = [];
    for (let i = 0; i < products.length; i += cardsPerPage) {
      pages.push(products.slice(i, i + cardsPerPage));
    }
    return pages;
  }, [products, cardsPerPage]);

  useEffect(() => {
    setCarouselPage(0);
  }, [cardsPerPage]);

  useEffect(() => {
    setCarouselPage((prev) => (productPages.length === 0 ? 0 : Math.min(prev, productPages.length - 1)));
  }, [productPages.length]);

  useEffect(() => {
    if (viewportTier !== 'phone' || productPages.length <= 1 || carouselPaused || quickAddProduct || activeOfferModal) {
      return undefined;
    }
    const timer = setInterval(() => {
      setCarouselPage((prev) => (prev + 1) % productPages.length);
    }, PHONE_CAROUSEL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [viewportTier, productPages.length, carouselPaused, quickAddProduct, activeOfferModal]);

  const handleCarouselTouchStart = (event) => {
    setCarouselPaused(true);
    touchStartXRef.current = event.touches?.[0]?.clientX ?? null;
  };

  const handleCarouselTouchEnd = (event) => {
    setCarouselPaused(false);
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

  // Fetch up to 3 random PUBLIC reviews; empty -> immediate message; error/hang -> 15s timeout retry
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
        const rawItems = Array.isArray(res) ? res : res?.items || [];
        const publicItems = rawItems.filter((item) => !item.status || item.status === 'PUBLIC');
        setReviewsState({
          loading: false,
          timedOut: false,
          items: pickRandomUpToThree(publicItems),
        });
      })
      .catch(() => {
        // Keep loader until 15s timeout so user sees retry UI if service fails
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
        priceText: t('workshops.pricePending'),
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
      priceText: pkg.publicPrice != null ? `${format.money(pkg.publicPrice)} ${t('workshops.perPerson')}` : t('workshops.pricePending'),
      actionUrl: `/workshops/${encodeURIComponent(pkg.packageId || '')}`,
      offers: pkg.packageId ? offersForPackage(pkg, workshopPrograms) : null,
    }));
  }, [livePackages, workshopPrograms, t, format]);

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

  const homeUtility = isMember ? (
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
  ) : null;

  useEffect(() => {
    noticeTimersRef.current.forEach((id) => clearTimeout(id));
    noticeTimersRef.current = [];
    if (!sessionNotice) {
      setNoticePhase('hidden');
      return undefined;
    }
    setNoticePhase('entering');
    const enterId = setTimeout(() => setNoticePhase('visible'), 16);
    const leaveId = setTimeout(() => setNoticePhase('leaving'), SESSION_NOTICE_TIMEOUT_MS);
    const hideId = setTimeout(() => {
      setDismissedNotice(true);
      setNoticePhase('hidden');
    }, SESSION_NOTICE_TIMEOUT_MS + 450);
    noticeTimersRef.current = [enterId, leaveId, hideId];
    return () => {
      noticeTimersRef.current.forEach((id) => clearTimeout(id));
      noticeTimersRef.current = [];
    };
  }, [sessionNotice]);

  const handleDismissSessionNotice = () => {
    noticeTimersRef.current.forEach((id) => clearTimeout(id));
    setNoticePhase('leaving');
    const hideId = setTimeout(() => {
      setDismissedNotice(true);
      setNoticePhase('hidden');
    }, 450);
    noticeTimersRef.current = [hideId];
  };

  const sessionNoticeNode = sessionNotice && noticePhase !== 'hidden' ? (
    <div className="hd-session-notice-wrap">
      <div
        className={`hd-session-notice hd-session-notice--${noticePhase}`}
        role="status"
        aria-live="polite"
      >
        <span>{sessionNotice}</span>
        <button
          type="button"
          className="hd-session-notice-close"
          onClick={handleDismissSessionNotice}
          aria-label={t('notice.dismiss')}
        >
          ×
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div className="hd-root">
      <MainTopbar homeUtility={homeUtility} homeNotifications={sessionNoticeNode} />

      <main className="hd-grid-12">
        {/* ==================================================================
            DIV 1: HERO SLIDESHOW (col 1 -> col 12, 80vh, L -> R loop 10s)
           ================================================================== */}
        <section className="hd-hero-section" aria-roledescription="carousel" aria-label="Workshop Slideshow">
          <div
            className="hd-hero-track"
            style={{ transform: `translateX(-${heroIndex * 100}%)` }}
          >
            {slides.map((slide, idx) => (
              <article key={slide.key} className="hd-hero-slide" aria-hidden={heroIndex !== idx}>
                <div className={`hd-hero-layer1 hd-hero-layer1--${idx % 3}`}>
                  <img src="/og-image.png" alt="" className="hd-hero-bg-img" />
                  <div className="hd-hero-scrim" />
                </div>
                <div className="hd-hero-layer2">
                  <div className={`hd-hero-content hd-hero-content--${slide.layout}`}>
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
            ))}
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
                        {hasWorkshopOffers(pkg.offers) && (
                          <button
                            type="button"
                            className="wk-offer-trigger hd-workshop-offer-trigger"
                            onClick={() => setActiveWorkshopOfferModal({ pkg, offers: pkg.offers })}
                            aria-label={tWorkshop('list.offerTapHint')}
                            title={tWorkshop('list.offerTapHint')}
                          >
                            <WorkshopOfferBadges offers={pkg.offers} />
                          </button>
                        )}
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
            DIV 3: NHẪN CÓ SẴN (col 1 -> col 12, 3 card/trang, translateX)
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
                                {hasProductOffers(offers) && (
                                  <button
                                    type="button"
                                    className="pm-offer-trigger"
                                    onClick={() => setActiveOfferModal({ product, offers })}
                                    aria-label={tPm('offerModal.tapHint')}
                                    title={tPm('offerModal.tapHint')}
                                  >
                                    <OfferBadges offers={offers} />
                                  </button>
                                )}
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
            DIV 4: ĐÁNH GIÁ KHÁCH HÀNG (col 1 -> col 12, loader + 0/1-2/3 + 15s)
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
              <div className="hd-loader-box">{t('reviews.emptyFirst')}</div>
            ) : (
              <div className="hd-reviews-content">
                <div className="hd-reviews-grid">
                  {reviewsState.items.map((rev, idx) => {
                    const reviewId = rev.reviewId || rev.id;
                    const cardContent = (
                      <>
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
                      </>
                    );

                    return reviewId ? (
                      <Link
                        key={reviewId}
                        to={`/reviews/${encodeURIComponent(reviewId)}`}
                        className="hd-review-card"
                      >
                        {cardContent}
                      </Link>
                    ) : (
                      <article key={idx} className="hd-review-card">
                        {cardContent}
                      </article>
                    );
                  })}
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
            FOOTER (Shared SiteFooter, col 1 -> col 12)
           ================================================================== */}
        <SiteFooter />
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

      {activeOfferModal && (
        <ProductOfferModal
          product={activeOfferModal.product}
          offers={activeOfferModal.offers}
          onClose={() => setActiveOfferModal(null)}
        />
      )}

      {activeWorkshopOfferModal && (
        <WorkshopOfferModal
          pkg={activeWorkshopOfferModal.pkg}
          offers={activeWorkshopOfferModal.offers}
          onClose={() => setActiveWorkshopOfferModal(null)}
        />
      )}
    </div>
  );
}
