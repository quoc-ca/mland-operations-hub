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
import './ring-design.css';
import { RoleArea } from '../../shared/auth/RoleArea';

export const ringDesignConfigurationRoutes = [
  {
    path: '/design/rings',
    element: <Navigate to="/workshops/PKG-COUPLE-SILVER/design" replace />,
  },
  {
    path: '/ring-design',
    element: <Navigate to="/workshops/PKG-COUPLE-SILVER/design" replace />,
  },
  {
    path: '/ring-designs',
    element: <Navigate to="/workshops/PKG-COUPLE-SILVER/design" replace />,
  },
  {
    path: '/workshops/:packageReference/design',
    element: <RingDesignEntryPage />,
  },
  {
    path: '/workshops/:packageReference/design/models',
    element: <RingModelSelectionPage />,
  },
  {
    path: '/workshops/:packageReference/design/blank',
    element: <RingConfigurationPage />,
  },
  {
    path: '/workshops/:packageReference/design/configure',
    element: <RingConfigurationPage />,
  },
  {
    path: '/workshops/:packageReference/design/configure-3d',
    element: <RingConfiguration3DPage />,
  },
  {
    path: '/workshops/:packageReference/design/recovery',
    element: <BranchCompatibilityPage />,
  },
  {
    path: '/workshops/:packageReference/design/:designId',
    element: <DesignEvaluationPage />,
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
];

