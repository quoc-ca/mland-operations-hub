import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../../shared/i18n/I18nProvider';
import { newCommandId } from '../../../shared/api/http';
import { useRetailApi } from '../application/useRetailApi';
import { messages as retailMessages } from '../messages';
import { shrinkProofPhoto } from './shrinkProofPhoto';
import { MAX_ATTEMPTS } from './shopDelivery';

export const PROOF_MAX = 3;

/**
 * FR-08-088 (amended 2026-12-20): the photos a step needs, or undefined when it takes none. "Giao thành công" 1–3,
 * "Đồng kiểm không đạt" 2–3, and only the failure that sends the goods back (the third) 1–3; a first or second
 * failure takes none.
 */
export function proofMinimum(kind, failedAttempts = 0) {
  if (kind === 'DELIVERED') return 1;
  if (kind === 'INSPECTION_FAILED') return 2;
  if (kind === 'FAIL' && (failedAttempts || 0) + 1 >= MAX_ATTEMPTS) return 1;
  return undefined;
}
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/** "HH:mm dd/MM/yyyy" in Vietnam time, the time the step was recorded (FR-08-093). */
export function captionTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hourCycle: 'h23',
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.hour}:${parts.minute} ${parts.day}/${parts.month}/${parts.year}`;
}

/**
 * FR-08-089: Staff choose existing photos; each is shrunk and uploaded as soon as it is chosen, with its own command
 * id so "Thử lại" sends the same upload again. Reports the uploaded media ids in order and whether the step may be
 * confirmed: nothing uploading or failed, and at least {@code minimum} photos.
 */
export function ProofPhotoPicker({ shipmentId, minimum, hint, onChange }) {
  const api = useRetailApi();
  const t = useT(retailMessages);
  const inputId = useId();
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState('');
  const latest = useRef(items);
  latest.current = items;
  const report = useRef(onChange);
  report.current = onChange;

  const mounted = useRef(true);

  useEffect(() => {
    const ids = items.filter(item => item.status === 'done').map(item => item.mediaId);
    report.current({ ids, ready: items.every(item => item.status === 'done') && ids.length >= minimum && ids.length <= PROOF_MAX });
  }, [items, minimum]);

  // The previews are local blob URLs; they are released when the form closes, and photos still being shrunk then
  // are neither shown nor uploaded.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      latest.current.forEach(item => item.previewUrl && URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const update = (key, change) => setItems(list => list.map(item => (item.key === key ? { ...item, ...change } : item)));

  const send = async item => {
    update(item.key, { status: 'uploading' });
    try {
      const result = await api.uploadProofPhoto(shipmentId, item.blob, item.name, item.commandId);
      update(item.key, { status: 'done', mediaId: result.mediaId });
    } catch {
      update(item.key, { status: 'failed' });
    }
  };

  const choose = async event => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    const accepted = files.filter(file => ACCEPTED.includes(file.type));
    const room = Math.max(0, PROOF_MAX - latest.current.length);
    setNotice(accepted.length < files.length ? t('proof.badType') : accepted.length > room ? t('proof.tooMany') : '');
    // Every slot is taken before the first photo is shrunk, so a second choice made meanwhile sees them.
    const placeholders = accepted.slice(0, room).map(file => ({ file, key: newCommandId(), commandId: newCommandId(), status: 'uploading', previewUrl: null }));
    if (!placeholders.length) return;
    latest.current = [...latest.current, ...placeholders];
    setItems(list => [...list, ...placeholders]);
    for (const placeholder of placeholders) {
      const { blob, name } = await shrinkProofPhoto(placeholder.file);
      // Closed meanwhile, or removed while it was being shrunk.
      if (!mounted.current || !latest.current.some(item => item.key === placeholder.key)) continue;
      const ready = { ...placeholder, file: undefined, blob, name, previewUrl: URL.createObjectURL(blob) };
      setItems(list => list.map(item => (item.key === placeholder.key ? ready : item)));
      send(ready);
    }
  };

  const remove = item => {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    setItems(list => list.filter(other => other.key !== item.key));
    setNotice('');
  };

  return <fieldset className="proof-picker">
    <legend>{t('proof.title')} · {t('proof.count', { count: items.length })}</legend>
    {hint && <p className="proof-hint">{hint}</p>}
    {items.length > 0 && <ul className="proof-thumbs">{items.map((item, index) => <li key={item.key} className={`proof-thumb is-${item.status}`}>
      {item.previewUrl ? <img src={item.previewUrl} alt={t('proof.photo', { n: index + 1 })} /> : <span className="proof-thumb-empty" aria-hidden="true" />}
      {item.status === 'uploading' && <span className="proof-state" role="status">{t('proof.uploading')}</span>}
      {item.status === 'failed' && <span className="proof-state" role="alert">{t('proof.failed')}
        <button type="button" className="button outline" onClick={() => send(item)}>{t('proof.retry')}</button></span>}
      <button type="button" className="proof-remove" aria-label={t('proof.remove', { n: index + 1 })}
        disabled={item.status === 'uploading' && !item.blob} onClick={() => remove(item)}>×</button>
    </li>)}</ul>}
    {items.length < PROOF_MAX && <span className="proof-add">
      <label htmlFor={inputId} className="button outline">{t('proof.add')}</label>
      <input id={inputId} className="proof-input" type="file" accept={ACCEPTED.join(',')} multiple onChange={choose} />
    </span>}
    {notice && <p className="proof-notice" role="alert">{notice}</p>}
  </fieldset>;
}

/**
 * The proof photos of one order (FR-08-092), read when {@code enabled}; {@code version} reads them again after a new
 * step added photos. {@code load} must keep its identity between renders.
 */
export function useProofPhotos(load, enabled, version = 0) {
  const [state, setState] = useState({ photos: [], error: false });
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    load().then(result => active && setState({ photos: result?.photos || [], error: false }))
      .catch(() => active && setState({ photos: [], error: true }));
    return () => { active = false; };
  }, [load, enabled, version]);
  return state;
}

/** Session 2026-12-20 (FR-08-093): the caption names the step that took the photo; only these three take photos. */
function captionOf(t, photo) {
  const step = ['DELIVERED', 'INSPECTION_FAILED'].includes(photo.action) ? photo.action : 'FAIL';
  return t(`proof.caption.${step}`, { code: photo.orderCode, time: captionTime(photo.recordedAt), name: photo.recordedByName });
}

/**
 * Photos with the overlay "order code · <step> lúc … · Nhân viên …" from the server (FR-08-093). A photo opens in
 * its own viewer, which moves between the photos of the same step.
 */
export function ProofPhotoGallery({ photos, open }) {
  const [urls, setUrls] = useState({});
  const [viewing, setViewing] = useState(null);
  const opener = useRef(null);
  const loaded = useCallback((id, url) => setUrls(map => ({ ...map, [id]: url })), []);
  if (!photos.length) return null;
  const view = index => event => {
    opener.current = event.currentTarget;
    setViewing(index);
  };
  return <>
    <ul className="proof-gallery">{photos.map((photo, index) => <li key={photo.id}>
      <ProofPhotoImage photo={photo} index={index} open={open} onLoaded={loaded} onView={view(index)} />
    </li>)}</ul>
    {viewing !== null && photos[viewing]
      && <ProofPhotoViewer photos={photos} index={viewing} urls={urls} opener={opener} onMove={setViewing} onClose={() => setViewing(null)} />}
  </>;
}

function ProofPhotoImage({ photo, index, open, onLoaded, onView }) {
  const t = useT(retailMessages);
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  // The image needs the bearer, so it is read as bytes and shown from a blob URL released on unmount.
  useEffect(() => {
    let objectUrl = null;
    let active = true;
    open(photo.id).then(result => {
      if (!active || !result?.blob) return;
      objectUrl = URL.createObjectURL(result.blob);
      setUrl(objectUrl);
      onLoaded(photo.id, objectUrl);
    }).catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, photo.id, onLoaded]);

  return <figure className="proof-figure">
    <button type="button" className="proof-zoom" disabled={!url} aria-label={t('proof.enlarge', { n: index + 1 })} onClick={onView}>
      {url ? <img src={url} alt={t('proof.photo', { n: index + 1 })} /> : <span className="proof-thumb-empty">{failed ? t('proof.loadFailed') : '…'}</span>}
    </button>
    <figcaption className="proof-caption">{captionOf(t, photo)}</figcaption>
  </figure>;
}

/** One photo over the page; closed by ×, Escape or a click outside; ‹ › and the arrow keys move between photos. */
function ProofPhotoViewer({ photos, index, urls, opener, onMove, onClose }) {
  const t = useT(retailMessages);
  const closeButton = useRef(null);
  const photo = photos[index];
  const many = photos.length > 1;
  const move = step => onMove((index + step + photos.length) % photos.length);

  // The page behind does not scroll; focus returns to the photo that was opened.
  useEffect(() => {
    const back = opener.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (back && back.isConnected) back.focus();
    };
  }, [opener]);

  const keys = event => {
    if (event.key === 'Escape') onClose();
    else if (many && event.key === 'ArrowLeft') move(-1);
    else if (many && event.key === 'ArrowRight') move(1);
  };

  // React passes clicks in a portal up to the card that opened it, which would fold the card; they stop here.
  return createPortal(<div className="proof-viewer" onKeyDown={keys}
    onClick={event => {
      event.stopPropagation();
      if (event.target === event.currentTarget) onClose();
    }}>
    <figure className="proof-viewer-dialog" role="dialog" aria-modal="true"
      aria-label={t('proof.viewer', { n: index + 1, total: photos.length })}>
      <button ref={closeButton} type="button" className="proof-viewer-close" aria-label={t('proof.close')} onClick={onClose}>×</button>
      <div className="proof-viewer-stage">
        {many && <button type="button" className="proof-viewer-nav is-previous" aria-label={t('proof.previous')} onClick={() => move(-1)}>‹</button>}
        {urls[photo.id]
          ? <img src={urls[photo.id]} alt={t('proof.photo', { n: index + 1 })} />
          : <span className="proof-viewer-empty">…</span>}
        {many && <button type="button" className="proof-viewer-nav is-next" aria-label={t('proof.next')} onClick={() => move(1)}>›</button>}
      </div>
      <figcaption className="proof-viewer-caption">
        <span>{captionOf(t, photo)}</span>
        {many && <span className="proof-viewer-count">{index + 1}/{photos.length}</span>}
      </figcaption>
    </figure>
  </div>, document.body);
}

/** Blob URLs of the given photos, read with the bearer and released when the photos change or the caller unmounts. */
function useProofImageUrls(photos, open) {
  const [urls, setUrls] = useState({});
  useEffect(() => {
    let active = true;
    const made = [];
    photos.forEach(photo => open(photo.id).then(result => {
      if (!active || !result?.blob) return;
      const url = URL.createObjectURL(result.blob);
      made.push(url);
      setUrls(map => ({ ...map, [photo.id]: url }));
    }).catch(() => {}));
    return () => {
      active = false;
      made.forEach(url => URL.revokeObjectURL(url));
    };
  }, [photos, open]);
  return urls;
}

/**
 * Session 2026-12-20: "Xem ảnh giao hàng" beside the delivered line of the Member card opens the photos of "Giao
 * thành công" at once, as a delivery app does; every photo stays in the order details.
 */
export function MemberDeliveryPhotosLink({ orderId, count }) {
  const t = useT(retailMessages);
  const [viewing, setViewing] = useState(false);
  const opener = useRef(null);
  return <>
    <button type="button" className="proof-link" onClick={event => {
      opener.current = event.currentTarget;
      setViewing(true);
    }}>{t('proof.viewDelivery')}</button>
    {viewing && <MemberDeliveryPhotosViewer orderId={orderId} count={count} opener={opener} onClose={() => setViewing(false)} />}
  </>;
}

function MemberDeliveryPhotosViewer({ orderId, count, opener, onClose }) {
  const api = useRetailApi();
  const t = useT(retailMessages);
  const load = useCallback(() => api.listMemberProofPhotos(orderId), [api, orderId]);
  const openImage = useCallback(photoId => api.memberProofPhoto(orderId, photoId), [api, orderId]);
  const { photos, error } = useProofPhotos(load, true, count);
  const shown = useMemo(() => {
    const delivered = photos.filter(photo => photo.action === 'DELIVERED');
    return delivered.length ? delivered : photos;
  }, [photos]);
  const urls = useProofImageUrls(shown, openImage);
  const [index, setIndex] = useState(0);
  if (error) return <span className="proof-notice" role="alert"> {t('proof.loadFailed')}</span>;
  if (!shown[index]) return null;
  return <ProofPhotoViewer photos={shown} index={index} urls={urls} opener={opener} onMove={setIndex} onClose={onClose} />;
}

/** FR-08-092: the proof photos in the details of the Member's own order; read only when the details are open. */
export function MemberProofPhotos({ orderId, count }) {
  const api = useRetailApi();
  const t = useT(retailMessages);
  const load = useCallback(() => api.listMemberProofPhotos(orderId), [api, orderId]);
  const open = useCallback(photoId => api.memberProofPhoto(orderId, photoId), [api, orderId]);
  const { photos, error } = useProofPhotos(load, true, count);
  return error ? <p className="proof-notice" role="alert">{t('proof.loadFailed')}</p> : <ProofPhotoGallery photos={photos} open={open} />;
}
