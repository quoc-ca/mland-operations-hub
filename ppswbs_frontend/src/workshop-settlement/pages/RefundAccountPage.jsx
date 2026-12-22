import React, { useState } from 'react';
import { useLocation } from 'react-router';
import { useHttp } from '../../shared/api/useHttp';
import { Field, Loading, useCommand, useResource } from '../../shared/ui/components';
import { createSettlementApi } from '../api/settlementApi';
import BankSelect from '../BankSelect';
import { CustomerPage } from '../OpsPage';
import { useT } from '../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import {
  isValidAccountNumber,
  isValidHolderName,
  sanitizeAccountNumber,
  sanitizeHolderName,
} from '../refundAccountValidation';
import { AccountReviewStep, ProblemNotice } from '../ui';

/**
 * Customer refund-account page (FR-040). The single-use link from email 7 is /refund-account#TOKEN: the token stays in the
 * URL fragment, is sent only in the request path, and is never stored or logged. The page asks for the payer's own account;
 * the holder name is not compared with the payer, and the account number is never shown again after it is sent.
 * The link's state is read first, so a link already answered or no longer usable never shows an empty form.
 */
export default function RefundAccountPage() {
  const t = useT(messages);
  const api = createSettlementApi(useHttp());
  const token = decodeURIComponent(useLocation().hash.replace(/^#/, ''));
  const [form, setForm] = useState({ bankCode: '', accountNumber: '', holderName: '' });
  const [fieldErrors, setFieldErrors] = useState({ accountNumber: '', holderName: '' });
  const [done, setDone] = useState(false);
  // T151: the form is reviewed before it is sent; a refused attempt (422) keeps the user on the review step with the values.
  const [reviewing, setReviewing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const command = useCommand();
  const link = useResource(() => (token ? api.getRefundAccountLink(token) : Promise.resolve(null)), [token]);
  const ready = form.bankCode.trim()
    && isValidAccountNumber(form.accountNumber)
    && isValidHolderName(form.holderName);

  const handleAccountChange = event => {
    const { value, rejected } = sanitizeAccountNumber(event.target.value);
    setForm(v => ({ ...v, accountNumber: value }));
    setFieldErrors(e => ({ ...e, accountNumber: rejected ? t('ra.err.accountDigitsOnly') : '' }));
  };

  const handleHolderChange = event => {
    const { value, rejected } = sanitizeHolderName(event.target.value);
    setForm(v => ({ ...v, holderName: value }));
    setFieldErrors(e => ({ ...e, holderName: rejected ? t('ra.err.holderAsciiOnly') : '' }));
  };

  const review = event => {
    event.preventDefault();
    const accountErr = isValidAccountNumber(form.accountNumber) ? '' : t('ra.err.accountDigitsOnly');
    const holderErr = isValidHolderName(form.holderName) ? '' : t('ra.err.holderAsciiOnly');
    setFieldErrors({ accountNumber: accountErr, holderName: holderErr });
    if (accountErr || holderErr || !form.bankCode.trim()) return;
    setConfirmed(false);
    setReviewing(true);
  };
  const edit = () => { setReviewing(false); setConfirmed(false); command.reset(); };
  const submit = async () => {
    const out = await command.run(key => api.submitRefundAccount(token, {
      bankCode: form.bankCode.trim(), accountNumber: form.accountNumber.trim(), holderName: form.holderName.trim(),
      accountDetailsConfirmed: confirmed,
    }, key));
    if (out.ok) finish();
  };
  const finish = () => { setForm({ bankCode: '', accountNumber: '', holderName: '' }); setFieldErrors({ accountNumber: '', holderName: '' }); setReviewing(false); setConfirmed(false); setDone(true); };
  // A retry resends the same Idempotency-Key (FR-022a), so a lost response replays instead of writing twice.
  const retry = async () => { const out = await command.retry(); if (out?.ok) finish(); };

  if (!token) {
    return <CustomerPage title={t('ra.title')}><div className="notice error" role="alert"><p>{t('ra.incomplete')}</p></div></CustomerPage>;
  }
  if (done) {
    return <CustomerPage title={t('ra.title')}><div className="notice success" role="status"><p>{t('ra.thanks')}</p></div></CustomerPage>;
  }
  const error = command.error;
  const notice = (kind, key) => (
    <CustomerPage title={t('ra.title')}>
      <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}><p>{t(key)}</p></div>
    </CustomerPage>
  );
  if (link.loading) return <CustomerPage title={t('ra.title')}><Loading /></CustomerPage>;
  if (link.error?.status === 404 || error?.status === 404) return notice('error', 'ra.invalid');
  if (link.error) return <CustomerPage title={t('ra.title')}><ProblemNotice error={link.error} onRetry={link.reload} /></CustomerPage>;
  if (link.data?.state === 'REFUNDED') return notice('success', 'ra.refunded');
  if (link.data?.state === 'ACCOUNT_RECEIVED') return notice('success', 'ra.received');
  // 410: the link was spent or replaced after this page was opened.
  if (link.data?.state !== 'OPEN' || error?.status === 410) return notice('error', 'ra.used');
  return (
    <CustomerPage title={t('ra.titleAsk')} intro={t('ra.intro')}>
      <ProblemNotice error={error} onRetry={retry} />
      {reviewing ? (
        <AccountReviewStep details={form} confirmed={confirmed} onConfirmedChange={setConfirmed} onEdit={edit} pending={command.pending} submitLabel={t('ra.sendAccount')} onSubmit={submit} />
      ) : (
        <form className="wsp-form" aria-label={t('ra.formAria')} onSubmit={review}>
          <Field label={t('ra.bank')}><BankSelect value={form.bankCode} placeholder={t('ra.bankPlaceholder')} onChange={bankCode => setForm(v => ({ ...v, bankCode }))} /></Field>
          <Field label={t('ra.accountNumber')} error={fieldErrors.accountNumber || undefined}>
            <input
              inputMode="numeric"
              pattern="[0-9]*"
              value={form.accountNumber}
              maxLength={32}
              autoComplete="off"
              aria-invalid={fieldErrors.accountNumber ? 'true' : undefined}
              onChange={handleAccountChange}
            />
          </Field>
          <Field label={t('ra.holder')} error={fieldErrors.holderName || undefined}>
            <input
              value={form.holderName}
              maxLength={128}
              autoComplete="off"
              aria-invalid={fieldErrors.holderName ? 'true' : undefined}
              onChange={handleHolderChange}
            />
          </Field>
          <button className="button primary" type="submit" disabled={command.pending || !ready}>{t('ra.review')}</button>
        </form>
      )}
    </CustomerPage>
  );
}
