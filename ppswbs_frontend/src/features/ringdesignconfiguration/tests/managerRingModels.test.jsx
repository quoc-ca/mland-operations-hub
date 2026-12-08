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

describe('012 Phase 11 ManagerRingModelsPage & retirement of suggestedModels', () => {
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

  it('updates lock status from SSE events and surfaces activation validation errors', async () => {
    mockFetch({
      'GET /api/v1/catalogue-management/ring-models': json(200, [
        {
          modelCode: 'MOD-01',
          name: 'Classic Band',
          materialReference: 'MAT-SILVER-925',
          shapeReference: 'SHAPE-ROUND',
          active: false,
          editStatus: 'IDLE',
          lockedBy: null,
          lockedByName: null,
          referencedByDesigns: false,
          selectable: true,
          stalePackageWarning: true,
        },
      ]),
      'POST /api/v1/catalogue-management/ring-models/MOD-01/edit-lock': json(200, {
        modelCode: 'MOD-01',
        name: 'Classic Band',
        materialReference: 'MAT-SILVER-925',
        shapeReference: 'SHAPE-ROUND',
        active: false,
        editStatus: 'UPDATING',
        lockedBy: '1',
        lockedByName: 'Manager A',
        referencedByDesigns: false,
        selectable: true,
        stalePackageWarning: true,
      }),
      'PUT /api/v1/catalogue-management/ring-models/MOD-01': json(422, {
        code: 'DESIGN_MODEL_ACTIVATION_INVALID',
        message: 'Difficulty score exceeds threshold',
      }),
    });

    render(
      <MemoryRouter>
        <I18nProvider>
          <AuthProvider source={fakeSession()}>
            <ManagerRingModelsPage />
          </AuthProvider>
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Classic Band')).toBeInTheDocument();
    expect(screen.getByText(/Gói 003\.2 đã ngừng phát hành|Linked 003\.2 package unpublished/)).toBeInTheDocument();

    // SSE broadcast locks MOD-01 by another Manager
    act(() => {
      mockSseListeners[0]?.({ modelCode: 'MOD-01', editStatus: 'UPDATING', lockedBy: '2', lockedByName: 'Manager B' });
    });
    expect(await screen.findByText(/Manager B/)).toBeInTheDocument();

    // SSE broadcast unlocks MOD-01
    act(() => {
      mockSseListeners[0]?.({ modelCode: 'MOD-01', editStatus: 'IDLE', lockedBy: null, lockedByName: null });
    });

    const editBtn = await screen.findByRole('button', { name: /Sửa mẫu|Edit/i });
    expect(editBtn).not.toBeDisabled();
    fireEvent.click(editBtn);

    const saveBtn = await screen.findByRole('button', { name: /Lưu & Xuất bản|Save & Publish/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('DESIGN_MODEL_ACTIVATION_INVALID');
    });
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
