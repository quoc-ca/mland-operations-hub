import React from 'react';
import { Navigate } from 'react-router';
import { RequireSession } from '../../shared/auth/RequireSession';
import RingDesignEntryPage from './ui/RingDesignEntryPage';
import RingModelSelectionPage from './ui/RingModelSelectionPage';
import RingConfigurationPage from './ui/RingConfigurationPage';
import RingConfiguration3DPage from './ui/RingConfiguration3DPage';
import DesignEvaluationPage from './ui/DesignEvaluationPage';
import BranchCompatibilityPage from './ui/BranchCompatibilityPage';
import MemberDesignHistoryPage from './ui/MemberDesignHistoryPage';
import ManagerRingModelsPage from './ui/ManagerRingModelsPage';
import ManagerRingModelEditorPage from './ui/ManagerRingModelEditorPage';
import ManagerTierMappingPage from './ui/ManagerTierMappingPage';
import './ring-design.css';
import { RoleArea } from '../../shared/auth/RoleArea';

export const ringDesignConfigurationRoutes = [
  {
    path: '/design/rings',
    element: <RingDesignEntryPage />,
  },
  {
    path: '/ring-design',
    element: <Navigate to="/design/rings" replace />,
  },
  {
    path: '/ring-designs',
    element: <Navigate to="/design/rings" replace />,
  },
  {
    path: '/design/rings/models',
    element: <RingModelSelectionPage />,
  },
  {
    path: '/design/rings/blank',
    element: <RingConfigurationPage />,
  },
  {
    path: '/design/rings/configure',
    element: <RingConfigurationPage />,
  },
  {
    path: '/design/rings/configure-3d',
    element: <RingConfiguration3DPage />,
  },
  {
    path: '/design/rings/recovery',
    element: <BranchCompatibilityPage />,
  },
  {
    path: '/design/rings/:designId',
    element: <DesignEvaluationPage />,
  },
  {
    path: '/workshops/:packageReference/design/*',
    element: <Navigate to="/design/rings" replace />,
  },
  {
    path: '/workshops/:packageReference/design',
    element: <Navigate to="/design/rings" replace />,
  },
  {
    path: '/my/designs',
    element: (
      <RoleArea roles={['MEMBER']} requiredText="Bạn cần đăng nhập để tiếp tục.">
        <MemberDesignHistoryPage />
      </RoleArea>
    ),
  },
  {
    path: '/catalogue-management/ring-models',
    element: (
      <RoleArea roles={['MANAGER']}>
        <ManagerRingModelsPage />
      </RoleArea>
    ),
  },
  {
    path: '/catalogue-management/ring-models/new',
    element: (
      <RoleArea roles={['MANAGER']}>
        <ManagerRingModelEditorPage />
      </RoleArea>
    ),
  },
  {
    path: '/catalogue-management/ring-models/:modelCode/edit',
    element: (
      <RoleArea roles={['MANAGER']}>
        <ManagerRingModelEditorPage />
      </RoleArea>
    ),
  },
  {
    path: '/catalogue-management/ring-difficulty-mapping',
    element: (
      <RoleArea roles={['MANAGER']}>
        <ManagerTierMappingPage />
      </RoleArea>
    ),
  },
];

