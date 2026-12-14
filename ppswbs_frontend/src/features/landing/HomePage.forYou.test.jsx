import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../../shared/i18n/I18nProvider';
import { AuthProvider } from '../../shared/auth/AuthProvider';
import * as catalogueApi from '../../api/catalogue';
import HomePage from './HomePage';

// 015 (thinh 2026-12-01): the home page "ready rings" follow the Member's own order like /products; everyone else
// keeps the newest rings. The personalization answer is stubbed here; its own logic is tested in 015's tests.
let mockPreference = { ready: true, ids: [], productIds: [] };
vi.mock('../personalization', async importOriginal => ({
  ...(await importOriginal()),
  usePreferredCategories: () => mockPreference,
}));

const session = {
  watch: listener => { listener({ status: 'signed-out' }); return () => {}; },
  getIdToken: vi.fn().mockResolvedValue(null),
  signOut: vi.fn().mockResolvedValue(undefined),
};

function renderHome() {
  return render(
    <I18nProvider>
      <AuthProvider source={session}>
        <MemoryRouter><HomePage /></MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  );
}

const ring = { id: 'p1', name: 'Nhẫn đá quý A', priceRange: { minimum: '100000' }, images: [], variants: [], canBuy: true };

describe('home page ready rings in the Member "for you" order', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPreference = { ready: true, ids: [], productIds: [] };
  });

  it('asks for the Member order (default sort with categories and best sellers) when there are interests', async () => {
    mockPreference = { ready: true, ids: ['12', '14'], productIds: ['18', '26'] };
    const list = vi.spyOn(catalogueApi, 'listPublicProducts').mockResolvedValue({ items: [ring] });
    renderHome();

    await waitFor(() => expect(screen.getByText('Nhẫn đá quý A')).toBeInTheDocument());
    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledWith({ page: 0, preferredCategoryIds: '12,14', preferredProductIds: '18,26' });
  });

  it('keeps the newest rings without interests (Guest, personalization off or a failed call)', async () => {
    const list = vi.spyOn(catalogueApi, 'listPublicProducts').mockResolvedValue({ items: [ring] });
    renderHome();

    await waitFor(() => expect(screen.getByText('Nhẫn đá quý A')).toBeInTheDocument());
    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledWith({ page: 0, sort: 'newest' });
  });

  it('waits for the answer before loading, so the rings load once', async () => {
    mockPreference = { ready: false, ids: [], productIds: [] };
    const list = vi.spyOn(catalogueApi, 'listPublicProducts').mockResolvedValue({ items: [ring] });
    renderHome();

    await waitFor(() => expect(document.querySelector('.hd-hero-title')).not.toBeNull());
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(list).not.toHaveBeenCalled();
  });
});
