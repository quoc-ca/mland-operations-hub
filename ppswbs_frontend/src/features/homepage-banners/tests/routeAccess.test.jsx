import React from 'react';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearRoleCache } from '../../../shared/auth/useRole';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { signInAs } from '../../../test/signInAs';
import { homepageBannerRoutes } from '../routes';

const routes = [...homepageBannerRoutes, { path: '/404', element: <p>Không tìm thấy trang</p> }];

function setupFetch(role) {
  return mockFetch({
    'GET /api/v1/accounts/me/profile': json(200, { role, status: 'ACTIVE' }),
    'GET /api/v1/banner-management/studio': json(200, {
      hasDraft: false,
      editableByCaller: true,
      draftVersion: 0,
      publishedRevision: 0,
      draftSlides: [],
      publishedSlides: [],
      staleWarnings: [],
      ctaAllowlist: { pages: [], products: [], workshopPackages: [] },
    }),
  });
}

describe('homepage-banners route access masking', () => {
  beforeEach(() => clearRoleCache());

  it.each(['MEMBER', 'STAFF', 'ADMIN', 'CARRIER'])(
    'masks %s on /operations/banners to /404 before calling studio API',
    async (role) => {
      signInAs(role);
      const calls = setupFetch(role);
      const { router } = renderRoutes(routes, { path: '/operations/banners' });

      expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/404');
      expect(calls.some((c) => c.path.includes('/banner-management'))).toBe(false);
    },
  );
});
