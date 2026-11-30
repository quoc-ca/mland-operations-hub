// 003.1 Clarifications 2026-12-01: a limit refusal carries `limit`, `windowSeconds` and `retryAfterSeconds` in the
// problem body (WorkshopApiError.data). These helpers turn them into page-language text; without numbers the
// caller's plain key is used, as before.

const positive = value => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);

/** Human duration in the page language, rounded up to the minute from one minute on. */
export function formatDuration(t, seconds) {
  const s = Math.ceil(Number(seconds));
  if (s < 60) return t('limit.seconds', { n: s });
  const minutes = Math.ceil(s / 60);
  if (minutes < 60) return t('limit.minutes', { n: minutes });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? t('limit.hours', { n: h }) : t('limit.hoursMinutes', { h, m });
}

/** The numbers of a limit refusal, or null when the server sent none. */
export function limitDetails(error) {
  const data = error?.data;
  const limit = positive(data?.limit);
  const windowSeconds = positive(data?.windowSeconds);
  const retryAfterSeconds = positive(data?.retryAfterSeconds);
  if (!limit || !windowSeconds || !retryAfterSeconds) return null;
  return { limit, windowSeconds, retryAfterSeconds };
}

/** `${baseKey}N` with the numbers when present, otherwise `baseKey`. */
export function limitText(t, error, baseKey) {
  const details = limitDetails(error);
  if (!details) return t(baseKey);
  return t(`${baseKey}N`, {
    limit: details.limit,
    window: formatDuration(t, details.windowSeconds),
    wait: formatDuration(t, details.retryAfterSeconds),
  });
}
