import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import RingConfigurationPage from '../ui/RingConfigurationPage';
import { EmailVerificationGateProvider, firebaseAuthClient } from '../../accountmanagement';

describe('Feature 012 (T036): Ring Configuration Email Verification Gate', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps RingConfigurationPage viewable/editable for unverified Member and blocks Save with verification modal', async () => {
    vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-unv',
      email: 'unv@mland.vn',
      emailVerified: false,
    });

    const fetchSpy = vi.fn(async (url) => {
      if (String(url).includes('/api/v1/workshop-design-options')) {
        return new Response(
          JSON.stringify({
            materials: [{ reference: 'MAT-SILVER-925', label: 'Bạc 925', enabled: true }],
            shapes: [{ reference: 'SHAPE-ROUND', label: 'Tròn', enabled: true }],
            components: [],
            attachments: [],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    globalThis.fetch = fetchSpy;

    render(
      <I18nProvider>
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-unv', getIdToken: async () => 'tok' }}>
          <MemoryRouter initialEntries={['/workshops/PKG-1/design']}>
            <EmailVerificationGateProvider>
              <Routes>
                <Route path="/workshops/:packageReference/design" element={<RingConfigurationPage />} />
              </Routes>
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    const saveBtn = await screen.findByTestId('save-and-evaluate-btn');
    fireEvent.click(saveBtn);

    expect(await screen.findByTestId('email-verification-required-modal')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/v1/workshop-designs'))).toBe(false);
  });
});
