import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useFormat, useT } from '../../../../shared/i18n/I18nProvider';
import { publicImageUrl } from '../../application/useCatalogueApi';
import { messages } from '../messages';
import { PriceRange } from './PriceRange';
import { CartIcon, QuickAddDialog } from './QuickAddDialog';
import { hasProductOffers, ProductOfferModal } from './ProductOfferModal';
import { OfferBadges, OfferPrice, offersForProduct, usePublicProductPrograms } from '../../../loyalty-promotion';
import '../product-management.css';

/**
 * Public product cards, shared by 002's catalogue (/products) and the home page's Ready Rings: price after the best
 * automatic discount (006, original struck through), offer badges, stock label and a cart button that opens the
 * quick add. "Added" is shown above the cards; the shopper stays on the page.
 *
 * @param products public products (GET /api/v1/products items)
 * @param standalone true outside 002's pages (home page): adds the 002 theme and shows the cards as a sideways
 *                   strip (three per view on a laptop, like the workshop cards above it) with ‹ › buttons, swipe and
 *                   a link to the whole catalogue
 * @param caption    optional (product) => text shown under the name of each card (015 recommendation reason line)
 */
export function PublicProductGrid({ products, standalone = false, caption }) {
  const t = useT(messages);
  const programs = usePublicProductPrograms();
  const [added, setAdded] = useState(null);
  const [activeOfferModal, setActiveOfferModal] = useState(null);
  const notice = added && (
    <p className="notice success cart-added" role="status">
      {t('quickAdd.added', { name: added.name })} <Link className="text-link" to="/member/cart">{t('quickAdd.viewCart')}</Link>
    </p>
  );
  const cards = products.map(product => (
    <PublicProductCard
      key={product.id}
      product={product}
      programs={programs}
      onAdded={setAdded}
      onOpenOffers={setActiveOfferModal}
      caption={caption?.(product)}
    />
  ));
  const offerModal = (
    <ProductOfferModal
      product={activeOfferModal?.product}
      offers={activeOfferModal?.offers}
      onClose={() => setActiveOfferModal(null)}
    />
  );
  if (!standalone) return <>{notice}<div className="catalogue-grid">{cards}</div>{offerModal}</>;
  return (
    <div className="pm-theme pm-public product-grid-standalone">
      {notice}
      <ProductStrip>{cards}</ProductStrip>
      {offerModal}
    </div>
  );
}

/** Sideways strip with ‹ › buttons (one view per press), swipe / trackpad scroll and snapping to a card. */
function ProductStrip({ children }) {
  const t = useT(messages);
  const track = useRef(null);
  const [ends, setEnds] = useState({ start: true, end: false });
  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return;
    setEnds({ start: element.scrollLeft <= 2, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, children]);
  const move = direction => track.current?.scrollBy({ left: direction * track.current.clientWidth, behavior: 'smooth' });
  return (
    <div className="product-strip">
      <div className="product-strip-tools">
        <Link className="text-link" to="/products">{t('strip.all')}</Link>
        <span>
          <button type="button" className="strip-arrow" onClick={() => move(-1)} disabled={ends.start} aria-label={t('strip.previous')}>‹</button>
          <button type="button" className="strip-arrow" onClick={() => move(1)} disabled={ends.end} aria-label={t('strip.next')}>›</button>
        </span>
      </div>
      <div className="product-strip-track" ref={track} onScroll={measure} role="list" aria-label={t('strip.label')}>
        {React.Children.map(children, child => <div role="listitem" className="product-strip-item">{child}</div>)}
      </div>
    </div>
  );
}

/**
 * A card: the image and name open the product page; the cart button opens the quick add over the page.
 */
export function PublicProductCard({ product, programs, onAdded, onOpenOffers, caption }) {
  const t = useT(messages);
  const format = useFormat();
  const [adding, setAdding] = useState(false);
  const image = [...(product.images || [])].sort((a, b) => a.position - b.position)[0];
  const offers = offersForProduct(product, programs);
  const to = `/products/${encodeURIComponent(product.id)}`;
  const price = <OfferPrice offers={offers} fallback={<PriceRange range={product.priceRange} format={format} />} />;
  return (
    <article className="ring-card product-card">
      <Link className="product-card-link" to={to}>
        {image ? <img className="product-image" src={publicImageUrl(image.url)} alt={image.altText} /> : <div className="ring-visual silver" aria-hidden="true"><span /></div>}
        {product.category && <span className="badge">{product.category.name}</span>}
        <strong>{product.name}</strong>
        {caption && <span className="product-card-caption">{caption}</span>}
      </Link>
      {/* Price and offers sit right under the name (same gap on every card); only the stock label and the cart
          button are pinned to the bottom, so a card with fewer offer badges does not open a gap above its price. */}
      <div className="product-card-info">
        {price}
        {hasProductOffers(offers) && (
          <button
            type="button"
            className="pm-offer-trigger"
            onClick={() => onOpenOffers?.({ product, offers })}
            aria-label={t('offerModal.tapHint')}
            title={t('offerModal.tapHint')}
          >
            <OfferBadges offers={offers} />
          </button>
        )}
      </div>
      <div className="product-card-foot">
        <span className={product.canBuy ? 'status ok' : 'status'}>{product.canBuy ? t('public.canBuy') : t('public.cannotBuy')}</span>
        <button type="button" className="cart-button" disabled={!product.canBuy} onClick={() => setAdding(true)}
          aria-label={t('quickAdd.open', { name: product.name })} title={product.canBuy ? t('cart.add') : t('public.cannotBuy')}>
          <CartIcon />
        </button>
      </div>
      {adding && <QuickAddDialog product={product} programs={programs} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); onAdded?.(product); }} />}
    </article>
  );
}
