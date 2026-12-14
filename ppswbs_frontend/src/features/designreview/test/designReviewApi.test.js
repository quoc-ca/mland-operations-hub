import { describe, expect, it, vi } from 'vitest';
import { designReviewApi } from '../api/designReviewApi';

describe('Feature-004 REST operations', () => {
  const request = vi.fn(async () => ({}));
  const api = designReviewApi(request);
  const last = () => request.mock.calls.at(-1);

  it('askAiSupport supports guest and member calls', async () => {
    await api.askAiSupport({ message: 'Hello AI', auth: false });
    expect(last()).toEqual([
      '/api/v1/ai-support/messages',
      { method: 'POST', body: { message: 'Hello AI' }, auth: false, headers: {}, suppressAccessDenied: true },
    ]);

    await api.askAiSupport({ message: 'Hello Member', auth: true });
    expect(last()).toEqual([
      '/api/v1/ai-support/messages',
      { method: 'POST', body: { message: 'Hello Member' }, auth: true, headers: {}, suppressAccessDenied: true },
    ]);
  });

  it('keeps a guest session returned on a post-admission error', async () => {
    const failingRequest = vi.fn(async () => {
      const error = new Error('provider unavailable');
      error.status = 503;
      error.guestSessionToken = 'opaque-session-from-error';
      throw error;
    });
    const failingApi = designReviewApi(failingRequest);
    sessionStorage.removeItem('mland_guest_ai_session');

    await expect(failingApi.askAiSupport({ message: 'Retry me', auth: false })).rejects.toThrow('provider unavailable');
    expect(sessionStorage.getItem('mland_guest_ai_session')).toBe('opaque-session-from-error');
  });

  it('submitDesignRequest sends multipart FormData with Idempotency-Key', async () => {
    const file = new File(['fake-image-bytes'], 'ring.png', { type: 'image/png' });
    await api.submitDesignRequest('key-123', {
      description: 'Nhẫn bạc đính đá',
      catalogueReference: 'REF-001',
      consentVersion: '2026-12-10-v2',
      consentPurpose: 'INDEPENDENT_DESIGN_IMAGE_ANALYSIS',
      designVersion: 1,
      image: file,
    });

    const [path, options] = last();
    expect(path).toBe('/api/v1/design-requests');
    expect(options.method).toBe('POST');
    expect(options.idempotencyKey).toBe('key-123');
    expect(options.auth).toBe(true);

    const form = options.form;
    expect(form.get('description')).toBe('Nhẫn bạc đính đá');
    expect(form.get('catalogueReference')).toBe('REF-001');
    expect(form.get('consentVersion')).toBe('2026-12-10-v2');
    expect(form.get('consentPurpose')).toBe('INDEPENDENT_DESIGN_IMAGE_ANALYSIS');
    expect(form.get('designVersion')).toBe('1');
    expect(form.get('image')).toBe(file);
  });

  it('getDesignRequest calls GET /api/v1/design-requests/:id with auth', async () => {
    await api.getDesignRequest('req-456');
    expect(last()).toEqual([
      '/api/v1/design-requests/req-456',
      { method: 'GET', auth: true },
    ]);
  });

  it('getMyDesignRequests calls GET /api/v1/design-requests with auth', async () => {
    await api.getMyDesignRequests();
    expect(last()).toEqual([
      '/api/v1/design-requests',
      { method: 'GET', auth: true },
    ]);
  });

  it('getReviewQueue calls GET /api/v1/design-review-requests with auth', async () => {
    await api.getReviewQueue();
    expect(last()).toEqual([
      '/api/v1/design-review-requests',
      { method: 'GET', auth: true },
    ]);
  });

  it('recordReviewDecision posts human decision with optimistic designVersion and requestVersion', async () => {
    await api.recordReviewDecision('req-789', {
      decision: 'ACCEPTED',
      designVersion: 2,
      reason: 'Thiết kế đạt tiêu chuẩn sản xuất.',
    });
    expect(last()).toEqual([
      '/api/v1/design-review-requests/req-789/decisions',
      {
        method: 'POST',
        body: {
          decision: 'ACCEPTED',
          requestVersion: 2,
          designVersion: 2,
          reason: 'Thiết kế đạt tiêu chuẩn sản xuất.',
        },
        auth: true,
      },
    ]);
  });

  it('requestPriceSuggestion sends targetType as query and bodyContext', async () => {
    await api.requestPriceSuggestion('prop-101', {
      targetType: 'WORKSHOP_PACKAGE',
      bodyContext: '{"estimatedCost": 500000}',
    });
    expect(last()).toEqual([
      '/api/v1/price-proposals/prop-101/ai-suggestions',
      {
        method: 'POST',
        query: { targetType: 'WORKSHOP_PACKAGE' },
        body: '{"estimatedCost": 500000}',
        auth: true,
      },
    ]);
  });

  it('getPriceSuggestion calls GET /api/v1/price-proposals/:id/ai-suggestions with auth', async () => {
    await api.getPriceSuggestion('prop-101');
    expect(last()).toEqual([
      '/api/v1/price-proposals/prop-101/ai-suggestions',
      { method: 'GET', auth: true },
    ]);
  });

  it('recordPriceDecision posts manager decision and numeric finalPrice', async () => {
    await api.recordPriceDecision('prop-101', {
      decision: 'ADJUSTED',
      finalPrice: '1200000',
      note: 'Điều chỉnh theo chi phí nguyên liệu mới.',
    });
    expect(last()).toEqual([
      '/api/v1/price-proposals/prop-101/ai-suggestions/decisions',
      {
        method: 'POST',
        body: {
          decision: 'ADJUSTED',
          finalPrice: 1200000,
          note: 'Điều chỉnh theo chi phí nguyên liệu mới.',
        },
        auth: true,
      },
    ]);
  });

  it('reviseCustomDesignRequest sends multipart FormData with consentVersion, removedImageReferences, and If-Match-Version without calling clarification-images', async () => {
    request.mockClear();
    const file = new File(['sharp-bytes'], 'revised.png', { type: 'image/png' });
    await api.reviseCustomDesignRequest(
      'DR-001',
      {
        description: 'Updated description',
        designReference: 'DSG-2',
        designVersion: 2,
        clarificationResponse: 'Added new photo',
        consentVersion: '2026-12-10-v2',
        removedImageReferences: ['IMG-OLD-1'],
        images: [file],
      },
      { idempotencyKey: 'idem-rev-1', ifMatchVersion: 3 }
    );

    expect(request).toHaveBeenCalledTimes(1);
    const [path, options] = last();
    expect(path).toBe('/api/v1/custom-design-requests/DR-001');
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({ 'If-Match-Version': '3' });
    expect(options.idempotencyKey).toBe('idem-rev-1');
    expect(options.form.get('consentVersion')).toBe('2026-12-10-v2');
    expect(options.form.getAll('removedImageReferences')).toEqual(['IMG-OLD-1']);
    expect(options.form.getAll('images')).toEqual([file]);
    expect(api.getClarificationImages).toBeUndefined();
    expect(api.saveClarificationImages).toBeUndefined();
  });

  it('reviseCustomDesignRequest propagates multipart errors directly without JSON fallback', async () => {
    const err = Object.assign(new Error('Image too blurry'), { status: 422, code: 'TOO_BLURRY' });
    const failingRequest = vi.fn().mockRejectedValue(err);
    const failingApi = designReviewApi(failingRequest);
    const file = new File(['blurry'], 'blur.png', { type: 'image/png' });

    await expect(
      failingApi.reviseCustomDesignRequest(
        'DR-001',
        { clarificationResponse: 'Retry', consentVersion: '2026-12-10-v2', images: [file] },
        { idempotencyKey: 'idem-rev-2', ifMatchVersion: 1 }
      )
    ).rejects.toThrow('Image too blurry');
    expect(failingRequest).toHaveBeenCalledTimes(1);
  });
});

