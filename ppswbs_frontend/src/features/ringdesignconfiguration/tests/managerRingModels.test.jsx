import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AuthProvider } from '../../../shared/auth/AuthProvider';
import { clearRoleCache } from '../../../shared/auth/useRole';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { signInAs } from '../../../test/signInAs';
import { ringDesignConfigurationRoutes } from '../routes';
import ManagerRingModelsPage from '../ui/ManagerRingModelsPage';
import ManagerTierMappingPage from '../ui/ManagerTierMappingPage';
import { useWorkshopDesignOptions } from '../application/useWorkshopDesignOptions';

const mockSseListeners = [];

vi.mock('../api/managerRingModelApi', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    openRingModelSseStream: vi.fn(({ onEvent }) => {
      mockSseListeners.push(onEvent);
      return Promise.resolve();
    }),
  };
});

describe('012 Phase 11 ManagerRingModelsPage, TierMappingPage & EditorPage', () => {
  beforeEach(() => {
    clearRoleCache();
    mockSseListeners.length = 0;
  });

  it.each(['STAFF', 'ADMIN', 'MEMBER', 'CARRIER'])(
    'masks %s on /catalogue-management/ring-models to /404',
    async (role) => {
      const routes = [
        ...ringDesignConfigurationRoutes,
        { path: '/404', element: <p>Không tìm thấy trang</p> },
      ];
      clearRoleCache();
      signInAs(role);
      const calls = mockFetch({
        'GET /api/v1/accounts/me/profile': json(200, { role, status: 'ACTIVE' }),
        'GET /api/v1/catalogue-management/ring-models': json(200, []),
      });
      const { router } = renderRoutes(routes, { path: '/catalogue-management/ring-models' });
      expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/404');
      expect(calls.some((c) => c.path.includes('/catalogue-management/ring-models'))).toBe(false);
    },
  );

  it('renders 3-div col 2-11 layout, updates SSE lock status, and navigates to dedicated edit page', async () => {
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MANAGER', status: 'ACTIVE' }),
      'GET /api/v1/catalogue-management/ring-models': json(200, [
        {
          modelCode: 'MOD-01',
          renderMode: '2D',
          name: 'Classic Band',
          materialReference: 'MAT-SILVER-925',
          shapeReference: 'SHP-CLASSIC-ROUND',
          active: false,
          editStatus: 'IDLE',
          lockedBy: null,
          lockedByName: null,
          referencedByDesigns: false,
          selectable: true,
        },
        {
          modelCode: 'MOD-3D',
          renderMode: '3D',
          name: 'Ring 3D',
          materialReference: 'MAT-SILVER-925',
          shapeReference: 'SHP-CLASSIC-ROUND',
          active: false,
          editStatus: 'IDLE',
          referencedByDesigns: false,
        },
      ]),
      'GET /api/v1/workshop-design-options': json(200, {
        materials: [{ reference: 'MAT-SILVER-925', name: 'Bạc 925' }],
        shapes: [{ reference: 'SHP-CLASSIC-ROUND', name: 'Tròn' }],
        components: [],
        attachments: [],
        models: [],
      }),
      'POST /api/v1/catalogue-management/ring-models/MOD-01/edit-lock': json(200, {
        modelCode: 'MOD-01',
        renderMode: '2D',
        name: 'Classic Band',
        materialReference: 'MAT-SILVER-925',
        shapeReference: 'SHP-CLASSIC-ROUND',
        active: false,
        editStatus: 'UPDATING',
        lockedBy: '1',
        lockedByName: 'Manager A',
        referencedByDesigns: false,
        selectable: true,
      }),
      'PUT /api/v1/catalogue-management/ring-models/MOD-01': json(422, {
        code: 'DESIGN_MODEL_ACTIVATION_INVALID',
        message: 'Difficulty score exceeds threshold',
      }),
    });

    signInAs('MANAGER');
    const { router } = renderRoutes(ringDesignConfigurationRoutes, {
      path: '/catalogue-management/ring-models',
      session: fakeSession('signed-in'),
    });

    expect(await screen.findByTestId('manager-models-div1')).toBeInTheDocument();
    expect(screen.getByTestId('manager-models-div2')).toBeInTheDocument();
    expect(screen.getByTestId('manager-models-div3')).toBeInTheDocument();
    expect(screen.getByText('Classic Band')).toBeInTheDocument();
    expect(screen.queryByText('Ring 3D')).not.toBeInTheDocument();

    // Switch to 3D tab
    fireEvent.click(screen.getByTestId('manager-tab-3d'));
    expect(await screen.findByText('Ring 3D')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('manager-tab-2d'));

    // SSE broadcast locks MOD-01 by another Manager
    act(() => {
      mockSseListeners[0]?.({ modelCode: 'MOD-01', editStatus: 'UPDATING', lockedBy: '2', lockedByName: 'Manager B' });
    });
    expect(await screen.findByText(/Manager B/)).toBeInTheDocument();

    // SSE broadcast unlocks MOD-01
    act(() => {
      mockSseListeners[0]?.({ modelCode: 'MOD-01', editStatus: 'IDLE', lockedBy: null, lockedByName: null });
    });

    const editBtn = await screen.findByRole('button', { name: /^(Sửa mẫu|Edit)$/i });
    expect(editBtn).not.toBeDisabled();
    fireEvent.click(editBtn);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/catalogue-management/ring-models/MOD-01/edit');
    });

    const saveBtn = await screen.findByTestId('manager-editor-save-btn');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('DESIGN_MODEL_ACTIVATION_INVALID');
    });
  });

  it('renders 3D create editor (/catalogue-management/ring-models/new?renderMode=3D) cleanly without GemstoneControls3D crash', async () => {
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MANAGER', status: 'ACTIVE' }),
      'GET /api/v1/catalogue-management/ring-models': json(200, []),
      'GET /api/v1/workshop-design-options': json(200, {
        materials: [{ reference: 'MAT-SILVER-925', name: 'Bạc 925', selectable: true }],
        shapes: [{ reference: 'SHP-CLASSIC-ROUND', name: 'Tròn', selectable: true }],
        components: [{ reference: 'GEM-CZ-WHITE-2MM', name: 'CZ', selectable: true, maxQuantity: 10 }],
        attachments: [{ reference: 'ATT-BEAD-EDGE', name: 'Viền bi', selectable: true }],
        models: [],
      }),
    });

    signInAs('MANAGER');
    renderRoutes(ringDesignConfigurationRoutes, {
      path: '/catalogue-management/ring-models/new?renderMode=3D',
      session: fakeSession('signed-in'),
    });

    expect(await screen.findByTestId('manager-ring-model-editor-page')).toBeInTheDocument();
    expect(await screen.findByTestId('sector-controls-3d')).toBeInTheDocument();
    expect(screen.getByTestId('attachment-controls-3d')).toBeInTheDocument();
  });

  it('renders dedicated Difficulty-Tier Workshop Mapping tab with alignment popup and stale warnings', async () => {
    mockFetch({
      'GET /api/v1/manager/workshop-ring-difficulty-recommendations': json(200, [
        { difficultyLevel: 'EASY', packageReference: 'PKG-1', packageName: 'Gói Cơ Bản', stalePackageWarning: true },
        { difficultyLevel: 'MEDIUM', packageReference: 'PKG-2', packageName: 'Gói Trung Bình', stalePackageWarning: false },
        { difficultyLevel: 'HARD', packageReference: 'PKG-3', packageName: 'Gói Nâng Cao', stalePackageWarning: false },
        { difficultyLevel: 'VERY_HARD', packageReference: 'PKG-4', packageName: 'Gói Chuyên Sâu', stalePackageWarning: false },
      ]),
      'GET /api/v1/workshop-packages': json(200, [
        { packageId: 1, packageReference: 'PKG-1', name: 'Gói Cơ Bản', status: 'PUBLISHED' },
      ]),
    });

    render(
      <MemoryRouter>
        <I18nProvider>
          <AuthProvider source={fakeSession()}>
            <ManagerTierMappingPage />
          </AuthProvider>
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('manager-tier-mapping-page')).toBeInTheDocument();
    expect(await screen.findByTestId('tier-stale-EASY')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('tier-edit-btn'));
    expect(screen.getByTestId('tier-alignment-popup')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tier-alignment-confirm-btn'));
    expect(screen.getByTestId('tier-select-EASY')).toBeInTheDocument();
  });

  it('uses /api/v1/workshop-design-options as sole source of truth without static fallback or MOD-WS-TRON-TRON-LAZER exclusion', async () => {
    mockFetch({
      'GET /api/v1/workshop-design-options': json(200, {
        models: [{ modelReference: 'MOD-WS-TRON-TRON-LAZER', name: 'Tron Lazer' }],
        materials: [],
        shapes: [],
      }),
    });

    function OptionsHarness() {
      const { options, loading } = useWorkshopDesignOptions('PKG-COUPLE-SILVER');
      if (loading) return <div>loading</div>;
      return <div data-testid="models">{(options?.models || []).map((m) => m.modelReference).join(',')}</div>;
    }

    render(
      <MemoryRouter>
        <AuthProvider source={fakeSession('signed-out')}>
          <OptionsHarness />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('models')).toHaveTextContent('MOD-WS-TRON-TRON-LAZER');
  });
});
